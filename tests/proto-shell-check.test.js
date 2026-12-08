// Prototype shell consistency: header, side nav and footer follow the reference screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { compareShell, shellGuardScreen, auditPrototype } = require("../ui/server/services/proto-shell-check.service");
const { decide } = require("../.claude/hooks/proto-shell");

const HEADER = '<header class="ds-header"><a href="#"><img src="data:image/png;base64,AAA" alt="DIS"></a><nav><a aria-current="page" href="#">Pesquisar</a></nav></header>';
const SIDENAV = (active) => `<aside class="dis-sidenav"><button class="dis-sidenav__item${active ? " dis-sidenav__item--active" : ""}" data-pid="p-1">Visão geral</button><div class="dis-sidenav__foot"><button class="ds-iconbtn">x</button></div></aside>`;
const FOOTER = '<footer class="ds-footer"><img alt="Procempa"></footer>';
const screen = (parts) => `<div class="ds dis-shell">${parts.join("\n")}</div>`;
const REF = screen([HEADER, SIDENAV(true), FOOTER]);

test("CP-01 identical shell, only active item and pids differ: no findings", () => {
  const own = screen([HEADER.replace("<header", '<header data-pid="p-9"'), SIDENAV(false), FOOTER]);
  assert.deepEqual(compareShell(own, REF), []);
});

test("CP-02 missing header and footer are reported", () => {
  const found = compareShell(screen([SIDENAV(false)]), REF).map((f) => `${f.block}:${f.problem}`);
  assert.deepEqual(found, ["header:ausente", "footer:ausente"]);
});

test("CP-03 side nav without the collapse footer diverges; a screen without side nav is allowed", () => {
  const noFoot = SIDENAV(false).replace(/<div class="dis-sidenav__foot">.*<\/div>/, "");
  assert.deepEqual(compareShell(screen([HEADER, noFoot, FOOTER]), REF).map((f) => f.block), ["sidenav"]);
  assert.deepEqual(compareShell(screen([HEADER, FOOTER]), REF), []);
});

test("CP-04 text brand instead of the logo image diverges", () => {
  const own = screen([HEADER.replace(/<img[^>]*>/, "<b>DIS</b>"), FOOTER]);
  assert.deepEqual(compareShell(own, REF).map((f) => f.block), ["header"]);
});

function protoWith(shell, screens) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-"));
  fs.mkdirSync(path.join(dir, "screens"));
  fs.writeFileSync(path.join(dir, "proto.json"), JSON.stringify({ metadata: shell ? { shell } : {} }));
  for (const [id, html] of Object.entries(screens)) fs.writeFileSync(path.join(dir, "screens", `${id}.html`), html);
  return dir;
}

test("CP-05 write guard refuses a divergent screen and names the fix; off without the rule", () => {
  const on = protoWith({ reference: "ref" }, { ref: REF });
  const msg = shellGuardScreen(on, "nova", screen([SIDENAV(false)]));
  assert.match(msg, /cabeçalho/);
  assert.match(msg, /screens\/ref\.html/);
  assert.equal(shellGuardScreen(on, "nova", screen([HEADER, FOOTER])), null);
  assert.equal(shellGuardScreen(on, "ref", "<div></div>"), null);
  assert.equal(shellGuardScreen(protoWith(null, { ref: REF }), "nova", "<div></div>"), null);
});

test("CP-06 audit lists each screen and the editor hook flags a divergent prototype file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "shell-hook-"));
  const dir = path.join(root, "prototypes", "p1");
  fs.mkdirSync(path.join(dir, "screens"), { recursive: true });
  fs.writeFileSync(path.join(dir, "proto.json"), JSON.stringify({ metadata: { shell: { reference: "ref" } } }));
  for (const [id, html] of Object.entries({ ref: REF, ok: REF, ruim: screen([SIDENAV(false)]) })) fs.writeFileSync(path.join(dir, "screens", id + ".html"), html);
  assert.deepEqual(auditPrototype(dir).results.filter((r) => r.findings.length).map((r) => r.screenId), ["ruim"]);
  assert.match(decide({ tool_input: { file_path: path.join(dir, "screens", "ruim.html") } }), /"ruim"/);
  assert.equal(decide({ tool_input: { file_path: path.join(root, "notes.txt") } }), null);
});
