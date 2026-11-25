// @ts-check
// EP-26.02: business profile API over a real server and a temp projects directory.
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "leca-business-profile-"));
const PROJECTS = path.join(ROOT, "projects");
const SLUG = "e2e-perfil";
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
process.env.HARNESS_DB_PATH = path.join(ROOT, "data", "harness.sqlite");
fs.mkdirSync(path.join(PROJECTS, SLUG), { recursive: true });
fs.mkdirSync(path.join(ROOT, "global"), { recursive: true });

const { createServer } = require("../ui/server");
const { validateProfile, PROFILE_TEMPLATE } = require("../ui/server/services/business-profile/profile-schema");

let server;
let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.closeAllConnections();
  server.close();
  require("../ui/server/db/connection").closeDb();
  fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

const call = async (method, project, body) => {
  const res = await fetch(`${base}/api/business-profile?project=${encodeURIComponent(project)}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: base },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const save = (profile, baseRev = null, project = SLUG) => call("POST", project, { profile, baseRev });
const clone = (value) => JSON.parse(JSON.stringify(value));

test("CP-01: GET is empty when missing and the template validates", async () => {
  const got = await call("GET", SLUG);
  assert.equal(got.status, 200);
  assert.equal(got.body.profile, null);
  assert.equal(got.body.rev, null);
  assert.deepEqual(got.body.template, PROFILE_TEMPLATE);
  assert.equal(validateProfile(PROFILE_TEMPLATE).ok, true);
});

test("CP-02: create, read back, refuse second create and stale update", async () => {
  const profile = { versao: 1, negocio: { nome: "Padaria Sol" }, catalogo: [{ nome: "Pao", preco: 1.5 }] };
  const created = await save(profile);
  assert.equal(created.status, 200);
  assert.match(created.body.rev, /^[0-9a-f]{16}$/);
  const got = await call("GET", SLUG);
  assert.deepEqual(got.body.profile, created.body.profile);
  assert.equal(got.body.rev, created.body.rev);
  assert.ok(fs.existsSync(path.join(PROJECTS, SLUG, "context", "perfil-negocio.json")));

  const again = await save(profile);
  assert.equal(again.status, 409);
  assert.equal(again.body.code, "REV_CONFLICT");

  const next = clone(profile);
  next.negocio.nome = "Padaria Lua";
  const updated = await save(next, created.body.rev);
  assert.equal(updated.status, 200);
  assert.notEqual(updated.body.rev, created.body.rev);
  const stale = await save(profile, created.body.rev);
  assert.equal(stale.status, 409);
  assert.equal(stale.body.rev, updated.body.rev);
  assert.equal(stale.body.profile.negocio.nome, "Padaria Lua");
});

test("CP-03: validation, placeholders and bad requests", async () => {
  const unknown = await save({ versao: 1, negocio: { nome: "A", extra: 1 } });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.code, "INVALID_PROFILE");
  assert.equal(unknown.body.field, "negocio.extra");

  const color = await save({ versao: 1, marca: { cores: { principal: "azul" } } });
  assert.equal(color.status, 400);
  assert.equal(color.body.field, "marca.cores.principal");

  const price = await save({ versao: 1, catalogo: [{}, {}, {}, { preco: -1 }] });
  assert.equal(price.body.field, "catalogo[3].preco");

  const ok = validateProfile({ versao: 1, marca: { cores: { principal: "[#rrggbb]", apoio: "#ABCDEF" } }, catalogo: [{ preco: "[a confirmar]" }] });
  assert.equal(ok.ok, true);
  assert.equal(ok.profile.marca.cores.apoio, "#abcdef");

  const contact = validateProfile({ versao: 1, negocio: { whatsapp: "+55 11 91234-5678", instagram: "@padaria.sol" } });
  assert.equal(contact.ok, true);

  assert.equal((await call("POST", SLUG, "{nope")).body.code, "INVALID_JSON");
  const big = await call("POST", SLUG, JSON.stringify({ profile: { versao: 1, negocio: { nome: "x".repeat(70000) } }, baseRev: null }));
  assert.equal(big.status, 413);
  assert.equal((await save({ versao: 1 }, null, "../x")).status, 400);
  assert.equal((await call("GET", "nao-existe")).status, 400);
});

test("CP-04: secrets are refused", async () => {
  const key = await save({ versao: 1, dor: { resumo: `chave sk-${"a1".repeat(20)}` } });
  assert.equal(key.status, 400);
  assert.equal(key.body.code, "SECRET_REFUSED");
  assert.equal(key.body.field, "dor.resumo");
  const pass = await save({ versao: 1, dor: { resumo: "senha=abc12345" } });
  assert.equal(pass.body.code, "SECRET_REFUSED");
});
