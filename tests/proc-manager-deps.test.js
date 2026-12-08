// @ts-check
// Dependências entre serviços: o túnel sobe antes da API e a API só inicia com as portas abertas.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "harness-deps-"));
process.env.HARNESS_ROOT = tmpRoot;
const { runningServices } = require("../tools/lib/proc-manager-store");
const persist = require("../tools/lib/proc-manager-persist");
const { startService, stopService } = require("../tools/lib/proc-manager-run");

const SLUG = "proj-deps";
const q = (/** @type {string} */ s) => JSON.stringify(s);

/** Porta livre escolhida pelo SO. */
function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = /** @type {net.AddressInfo} */ (s.address());
      s.close(() => resolve(port));
    });
  });
}

/** @param {any[]} services */
function writeApp(services) {
  const dir = path.join(tmpRoot, "projects", SLUG);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "app.json"), JSON.stringify({ url: "http://localhost:1", services }));
}

/** Comando que abre a porta após `delayMs` e fica vivo. */
const listener = (/** @type {number} */ port, /** @type {number} */ delayMs) =>
  `node -e ${q(`setTimeout(()=>require("net").createServer().listen(${port},"127.0.0.1"),${delayMs});setInterval(()=>{},1e3)`)}`;
const idle = `node -e ${q("setInterval(()=>{},1e3)")}`;

test.beforeEach(() => {
  runningServices.clear();
  persist.resetAdoptionForTests();
});
test.afterEach(() => stopService(SLUG));
test.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

test("inicia a dependência e espera a porta antes do serviço", async () => {
  const port = await freePort();
  writeApp([
    { id: "tunnel", name: "Túnel", command: listener(port, 600), waitPorts: [port] },
    { id: "api", name: "API", command: idle, dependsOn: ["tunnel"] },
  ]);
  const r = await startService(SLUG, "api");
  assert.equal(r.ok, true, r.error);
  assert.ok(runningServices.get(`${SLUG}:tunnel`), "túnel deveria estar rodando");
  assert.ok(runningServices.get(`${SLUG}:api`), "API deveria estar rodando");
});

test("não reinicia a dependência se a porta já responde (túnel aberto à mão)", async () => {
  const port = await freePort();
  const external = net.createServer().listen(port, "127.0.0.1");
  try {
    writeApp([
      { id: "tunnel", name: "Túnel", command: idle, waitPorts: [port] },
      { id: "api", name: "API", command: idle, dependsOn: ["tunnel"] },
    ]);
    const r = await startService(SLUG, "api");
    assert.equal(r.ok, true, r.error);
    assert.equal(runningServices.has(`${SLUG}:tunnel`), false);
  } finally {
    external.close();
  }
});

test("falha sem subir a API quando o túnel morre antes de abrir a porta", async () => {
  const port = await freePort();
  writeApp([
    { id: "tunnel", name: "Túnel", command: `node -e ${q("process.exit(1)")}`, waitPorts: [port] },
    { id: "api", name: "API", command: idle, dependsOn: ["tunnel"] },
  ]);
  const r = await startService(SLUG, "api");
  assert.equal(r.ok, false);
  assert.match(String(r.error), /não abriu as portas/);
  assert.equal(runningServices.has(`${SLUG}:api`), false);
});

test("recusa dependência inexistente e circular", async () => {
  writeApp([
    { id: "a", name: "A", command: idle, dependsOn: ["b"] },
    { id: "b", name: "B", command: idle, dependsOn: ["a"] },
    { id: "c", name: "C", command: idle, dependsOn: ["zzz"] },
  ]);
  const circ = await startService(SLUG, "a");
  assert.equal(circ.ok, false);
  const missing = await startService(SLUG, "c");
  assert.match(String(missing.error), /não existe/);
});
