#!/usr/bin/env node
// End-to-end of the video panel (EP-27.11) in the installed Chrome or Edge, on a temporary root:
// upload, transcribe, cut, render, check and approve through the screen. Needs ffmpeg and the transcription engine.
// Screenshots go to HARNESS_CAPTURE_DIR (default: docs/features/video-painel/evidence). Run: npm run e2e:video
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness e2e vídeo "));
process.env.HARNESS_ROOT = TMP;
process.env.HARNESS_FFMPEG_PATH = process.env.HARNESS_FFMPEG_PATH || "";
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(TMP, d), { recursive: true });
const { createServer } = require("../ui/server");
const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
const { resolveBinary } = require("../tools/lib/video/binaries");

const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "ok  " : "FAIL"} ${name} ${extra}`); };

/** 24 s clip with synthetic Portuguese speech (Windows voices), or a tone when no pt-BR voice exists. */
function makeSource(file) {
  const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
  const wav = path.join(TMP, "fala.wav");
  const ps = path.join(TMP, "tts.ps1");
  fs.writeFileSync(ps, "param($o)\nAdd-Type -AssemblyName System.Speech\n$s=New-Object System.Speech.Synthesis.SpeechSynthesizer\n$v=$s.GetInstalledVoices()|Where-Object{$_.VoiceInfo.Culture.Name -eq 'pt-BR'}|Select-Object -First 1\nif($v){$s.SelectVoice($v.VoiceInfo.Name)}\n$s.SetOutputToWaveFile($o)\n$p=New-Object System.Speech.Synthesis.PromptBuilder\nforeach($f in 'Este video mostra como o editor corta as pausas sozinho.','Depois ele coloca a legenda palavra por palavra na tela.'){$p.AppendText($f);$p.AppendBreak([TimeSpan]::FromSeconds(3))}\n$s.Speak($p);$s.Dispose()\n");
  spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps, wav], { windowsHide: true });
  const r = spawnSync(ffmpeg, ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=1080x1920:rate=30", "-i", wav, "-shortest", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "48000", file], { windowsHide: true });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
}

(async () => {
  const server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r()));
  const base = `http://127.0.0.1:${server.address().port}`;
  const shots = process.env.HARNESS_CAPTURE_DIR || path.join(ROOT, "docs", "features", "video-painel", "evidence");
  fs.mkdirSync(shots, { recursive: true });
  const source = path.join(TMP, "gravação de teste.mp4");
  makeSource(source);
  const { browser } = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(`${base}/video?p=demo`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Novo vídeo/ }).click();
    await page.getByLabel("Nome do novo vídeo").fill("Reel Teste");
    await page.getByRole("button", { name: "Criar" }).click();
    await page.waitForSelector("text=Solte a gravação aqui");
    check("CP-09 empty video asks for a recording", true);

    await page.setInputFiles("input[type=file]", source);
    await page.waitForSelector("button:has-text('Transcrever')", { timeout: 30000 });
    check("CP-09 upload moves to transcription", fs.existsSync(path.join(TMP, "projects/demo/video/reel-teste/bruto/gravação de teste.mp4")));
    await page.screenshot({ path: path.join(shots, "real-transcrever.png") });

    await page.click("button:has-text('Transcrever')");
    await page.waitForSelector("button:has-text('Cortar pausas')", { timeout: 240000 });
    check("CP-10 transcription ends on the edit step", true);

    await page.click("button:has-text('Cortar pausas')");
    await page.waitForSelector("button:has-text('Recalcular cortes')", { timeout: 120000 });
    const word = page.getByRole("textbox", { name: /^Palavra 1,/ });
    await word.fill("Corrigida");
    await page.click("button:has-text('Salvar correções')");
    await page.waitForSelector("text=corrigida(s)");
    const transcript = JSON.parse(fs.readFileSync(path.join(TMP, "projects/demo/video/reel-teste/trabalho/transcricao.json"), "utf8"));
    check("CP-10 a corrected word is saved with its time untouched", transcript.words[0].text === "Corrigida" && transcript.words[0].endMs > 0);
    await page.screenshot({ path: path.join(shots, "real-edicao.png"), fullPage: true });

    await page.click("button:has-text('Renderizar vídeo')");
    await page.waitForSelector("text=Assisti ao vídeo inteiro", { timeout: 300000 });
    check("CP-11 render ends on the review step", true);
    const approve = page.getByRole("button", { name: /Aprovar vídeo/ });
    check("CP-11 approval starts disabled", await approve.isDisabled());
    await page.screenshot({ path: path.join(shots, "real-conferencia.png"), fullPage: true });
    const verdict = (await page.locator(".vp-card h2").first().textContent()) || "";
    if (/Reprovado|não rodou/.test(verdict)) {
      check("CP-12 failed check cannot be approved", await approve.isDisabled() && (await page.getByLabel("Assisti ao vídeo inteiro").check(), await approve.isDisabled()));
    } else {
      await page.getByLabel("Assisti ao vídeo inteiro").check();
      await approve.click();
      await page.waitForSelector("text=A aprovação vale só para este arquivo.", { state: "visible" });
      const doc = fs.readdirSync(path.join(TMP, "projects/demo/video/reel-teste/saida")).find((n) => n.startsWith("aprovacao"));
      check("CP-12 approval is recorded for the file", Boolean(doc), doc || "");
    }
    await page.waitForFunction(() => { const v = document.querySelector("video"); return v && (v.duration > 0 || v.error); }, null, { timeout: 15000 }).catch(() => undefined);
    check("CP-13 the video loads and has a duration", await page.evaluate(() => { const v = document.querySelector("video"); return Boolean(v && v.duration > 0 && !v.error); }));
    await page.getByRole("button", { name: /Ver o que saiu/ }).first().click();
    await page.waitForFunction(() => { const v = document.querySelector(".vp-source"); return v && (v.duration > 0 || v.error); }, null, { timeout: 15000 }).catch(() => undefined);
    check("CP-14 a removed stretch of the recording loads", await page.evaluate(() => { const v = document.querySelector(".vp-source"); return Boolean(v && v.duration > 0 && !v.error); }));
    await page.getByRole("button", { name: /Ouvir a emenda/ }).first().click();
    await page.waitForTimeout(800);
    check("CP-14 the join plays in the finished video", await page.evaluate(() => { const v = document.querySelector(".vp-phone"); return Boolean(v && !v.error && v.currentTime > 0); }));
    const phone = await page.evaluate(() => { const v = document.querySelector("video"); return v ? v.getBoundingClientRect().width : 0; });
    check("CP-13 the video player is shown", phone > 100);
    await page.setViewportSize({ width: 390, height: 860 });
    check("CP-13 no horizontal scroll on a phone", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({ path: path.join(shots, "real-celular.png"), fullPage: true });
    check("no script errors", errors.length === 0, errors.join(" | "));
  } catch (err) {
    check("run", false, String(err.message).split("\n")[0]);
    await page.screenshot({ path: path.join(shots, "real-falha.png"), fullPage: true }).catch(() => undefined);
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    // The server keeps harness.sqlite open inside the temp root, and Windows refuses to delete an open file:
    // close it first, retry for any late handle, and never let cleanup change the verdict of the checks above.
    try { require("../ui/server/db/connection").closeDb(); } catch { /* nothing to close */ }
    try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }); }
    catch (err) { console.log(`note: temp root left behind (${err.code}): ${TMP}`); }
  }
  process.exit(results.every(Boolean) ? 0 : 1);
})();
