// EP-26.01: pure carousel core (normalize, sanitize, render, commands, chat bridge, zip). No DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/carousel", name), "utf8"));

test("CP-02: an MVP roteiro becomes a normalized carousel", async () => {
  const { normalize } = await load("normalize.ts");
  const data = normalize(fixture("carrossel-1-apresentacao.json"));
  assert.equal(data.schema, "carousel@1");
  assert.equal(data.slides.length, 7);
  assert.equal(data.meta.template, "brand");
  assert.equal(data.meta.destaque, "#ff9a5a");
  assert.equal(data.meta.destaqueClaro, "#b93d0b");
  const [cover, me, problem] = data.slides;
  assert.equal(cover.tipo, "capa");
  assert.equal(cover.icone, "fa-code");
  assert.match(cover.titulo, /^<span class="hl">Codificadores de Negócios<\/span>: código/);
  assert.deepEqual(me.chips, ["Java", "Spring Boot", "React"]);
  assert.equal(problem.layout, "riscados");
  assert.equal(problem.blocos.length, 3);
  assert.equal(data.slides.at(-1).tipo, "cta");
  assert.equal(data.slides.at(-1).alinhamento.titulo, "center");
  // A stored document is read as HTML: normalizing twice changes nothing (no double escaping of &).
  const again = normalize(normalize({ slides: [{ titulo: "P&D *já*" }] }));
  assert.equal(again.slides[0].titulo, 'P&amp;D <span class="hl">já</span>');
  assert.deepEqual(normalize(again), again);
});

test("CP-03: plain text with --- becomes slides", async () => {
  const { parseImport } = await load("normalize.ts");
  const data = parseImport("# Capa *forte*\nSub\n---\nMeio\nTexto do meio\n---\nFim\nSalve");
  assert.deepEqual(data.slides.map((s) => s.tipo), ["capa", "conteudo", "cta"]);
  assert.equal(data.slides[0].titulo, 'Capa <span class="hl">forte</span>');
  assert.equal(data.slides[1].texto, "Texto do meio");
  assert.throws(() => parseImport("{ quebrado"), SyntaxError);
});

test("CP-04: dangerous HTML never reaches the slide", async () => {
  const { sanitizeHtml } = await load("sanitize.ts");
  const { normalize } = await load("normalize.ts");
  const dirty = '<img src=x onerror="alert(1)">Oi <script>alert(2)</script><b onclick="x()">forte</b>'
    + '<span class="hl" style="background:url(javascript:alert(3));color:#ff0000">hl</span>'
    + '<a href="javascript:alert(4)">link</a><font color="red">c</font><span style="color:rgb(1, 2, 3)">rgb</span><div>linha</div>';
  const clean = sanitizeHtml(dirty);
  assert.equal(clean, 'Oi <b>forte</b><span class="hl" style="color:#ff0000">hl</span>linkc<span style="color:rgb(1, 2, 3)">rgb</span><br>linha');
  assert.doesNotMatch(clean, /script|onerror|onclick|javascript|<img|<a /i);
  assert.equal(sanitizeHtml("<b>sem fechar"), "<b>sem fechar</b>");
  assert.equal(sanitizeHtml("a </span> b <span>c</span>"), "a  b c");
  const stored = normalize({ schema: "carousel@1", meta: {}, slides: [{ titulo: '<svg onload="x()"><b>t</b></svg>ok', icone: 'fa-code" onclick="x' }] });
  assert.equal(stored.slides[0].titulo, "ok");
  assert.equal(stored.slides[0].icone, "");
});

test("CP-05: the drawn slide follows template, theme and footer", async () => {
  const { normalize } = await load("normalize.ts");
  const { highlightOf, slideClass, slideInnerHtml, themeOf } = await load("render.ts");
  const data = normalize(fixture("carrossel-2-llm-no-trabalho.json"));
  assert.equal(themeOf(data, 0), "escuro");
  assert.equal(themeOf(data, 3), "claro");
  assert.equal(highlightOf(data, 0), "#ff7a1a");
  assert.equal(highlightOf(data, 3), "#c2410c");
  assert.equal(slideClass(data, 0), "slide tpl-ia escuro tipo-capa");
  const fourth = slideInnerHtml(data, 3);
  assert.match(fourth, /<span>04\/10<\/span>/);
  assert.match(fourth, /ARRASTA <i class="fa-solid fa-arrow-right"><\/i>/);
  assert.match(fourth, /<i class="fa-solid fa-clipboard-list"><\/i>/);
  assert.doesNotMatch(fourth, /contenteditable/);
  assert.match(slideInnerHtml(data, 9), /SALVE <i class="fa-regular fa-bookmark"><\/i>/);
  assert.match(slideInnerHtml(data, 1, { editable: true }), /data-campo="titulo"[^>]*contenteditable="true"/);
  const withImage = { ...data, slides: data.slides.map((s, k) => (k === 1 ? { ...s, imagem: `${"a".repeat(64)}.jpg` } : s)) };
  assert.equal(themeOf(withImage, 1), "escuro");
  assert.match(slideInnerHtml(withImage, 1, { assetUrl: (f) => `/a/${f}` }), /background-image:url\('\/a\/a{64}\.jpg'\)/);
});

test("CP-06: slide commands and history", async () => {
  const { normalize } = await load("normalize.ts");
  const cmd = await load("commands.ts");
  const { createHistory, push, undo } = await import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/mindmap/history.ts")).href);
  const start = normalize({ slides: [{ titulo: "A" }, { titulo: "B" }, { titulo: "C" }] });
  const titles = (d) => d.slides.map((s) => s.titulo).join("");
  let h = createHistory(start);
  const added = cmd.addSlide(h.present, 0);
  h = push(h, added.data);
  assert.equal(added.index, 1);
  assert.equal(titles(h.present), "ABC");
  assert.equal(h.present.slides.length, 4);
  const dup = cmd.duplicateSlide(h.present, 3);
  h = push(h, dup.data);
  assert.equal(titles(h.present), "ABCC");
  assert.notEqual(h.present.slides[3].id, h.present.slides[4].id);
  h = push(h, cmd.moveSlide(h.present, 0, 1).data);
  assert.equal(h.present.slides[0].titulo, "");
  h = push(h, cmd.removeSlide(h.present, 0).data);
  assert.equal(titles(h.present), "ABCC");
  h = push(h, cmd.setField(h.present, 0, "titulo", '<b onclick="x">Novo</b>'));
  assert.equal(h.present.slides[0].titulo, "<b>Novo</b>");
  for (let k = 0; k < 5; k += 1) h = undo(h);
  assert.equal(h.present, start);
  assert.equal(cmd.removeSlide(normalize({ slides: [{}] }), 0).data.slides.length, 1);
  const tpl = cmd.setTemplate(normalize(fixture("carrossel-1-apresentacao.json")), "neon");
  assert.equal(tpl.meta.destaque, "#39ff88");
  assert.equal(tpl.meta.destaqueClaro, undefined);
  assert.equal(cmd.resize(start, 0, "titulo", true).slides[0].tamanho.titulo, 1.08);
});

test("CP-07: a <carrossel> chat block replaces slides and keeps the brand", async () => {
  const { normalize } = await load("normalize.ts");
  const { applyCarouselBlocks, carouselStatePayload, htmlToRoteiro } = await load("chatBridge.ts");
  const current = normalize(fixture("carrossel-1-apresentacao.json"));
  const body = JSON.stringify({ meta: { handle: "outro" }, slides: [{ tipo: "capa", titulo: "Novo *tema*" }, { titulo: "Dois" }] });
  const slidesMode = applyCarouselBlocks(current, [{ mode: "slides", body }]);
  assert.equal(slidesMode.applied, true);
  assert.equal(slidesMode.data.meta.handle, "codificadoresdenegocios");
  assert.equal(slidesMode.data.slides[0].titulo, 'Novo <span class="hl">tema</span>');
  const replaced = applyCarouselBlocks(current, [{ mode: "replace", body }]);
  assert.equal(replaced.data.meta.handle, "outro");
  const broken = applyCarouselBlocks(current, [{ mode: "slides", body: "{ nope" }]);
  assert.equal(broken.applied, false);
  assert.equal(broken.data, current);
  assert.match(broken.error, /JSON válido/);
  // A model that sends a draft and then a fixed block: the last valid one wins.
  const twice = applyCarouselBlocks(current, [{ mode: "slides", body }, { mode: "slides", body: "{x" }]);
  assert.equal(twice.data.slides.length, 2);
  assert.equal(htmlToRoteiro('<span class="hl">a</span> <b>b</b><br>c &amp; d'), "*a* **b**\nc & d");
  const state = carouselStatePayload(current, "id-1", "Apresentação", 1);
  assert.equal(state.kind, "carousel");
  assert.match(state.selectedText, /^slide 2: Eu sou o Matheus/);
  assert.equal(JSON.parse(state.outline).slides[0].titulo, "*Codificadores de Negócios*: código que resolve problema de negócio");
});

test("CP-08: the zip carries every file with the right CRC", async () => {
  const { buildZip, crc32 } = await load("zip.ts");
  const enc = new TextEncoder();
  const a = enc.encode("primeiro arquivo");
  const b = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const zip = buildZip([{ name: "slide-01.png", data: b }, { name: "roteiro-ção.json", data: a }]);
  const buf = Buffer.from(zip);
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  assert.equal(crc32(a), zlib.crc32(a));
  assert.equal(buf.readUInt32LE(14), zlib.crc32(b));
  const end = buf.length - 22;
  assert.equal(buf.readUInt32LE(end), 0x06054b50);
  assert.equal(buf.readUInt16LE(end + 10), 2);
  assert.ok(buf.includes(Buffer.from("roteiro-ção.json")));
  assert.ok(buf.includes(Buffer.from("primeiro arquivo")));
});
