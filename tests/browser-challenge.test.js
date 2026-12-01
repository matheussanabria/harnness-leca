// EP-31.06: pages that need a person, against a real installed Chrome or Edge and local fixture sites.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { startSites, startRunner } = require("./helpers/browser-policy-harness");

let sites, remote, local;
test.before(async () => {
  sites = await startSites();
  // The fixtures are on 127.0.0.1; "remote" treats their login forms as the ones of a real site.
  remote = await startRunner({ trustedLogin: () => false });
  local = await startRunner();
});
test.after(async () => { await remote.close(); await local.close(); await sites.close(); });
const skip = (t) => !remote.available && (t.skip("no Chrome or Edge available"), true);
const extract = { op: "extract", name: "titulo", target: { css: "h1" } };
const stoppedWith = (r, code) => {
  assert.equal(r.job.status, "requires_input", `${r.job.code}: ${r.job.error}`);
  assert.equal(r.job.code, code);
  assert.ok(r.job.result.files.includes("challenge.png"));
  assert.ok(fs.existsSync(path.join(remote.dir, r.id, "challenge.png")));
};

test("CP-10: a login page stops the job before the next step", async (t) => {
  if (skip(t)) return;
  const r = await remote.run({ startUrl: `${sites.base}/login`, steps: [extract] });
  stoppedWith(r, "login_required");
  assert.deepEqual(r.job.result.extracts, {});
});

test("CP-10: a job that only lands on a login page also stops", async (t) => {
  if (skip(t)) return;
  stoppedWith(await remote.run({ startUrl: `${sites.base}/ok`, steps: [{ op: "goto", url: `${sites.base}/login` }] }), "login_required");
});

test("CP-10: on localhost a fixture login runs to the end", async (t) => {
  if (skip(t)) return;
  const { job } = await local.run({ startUrl: `${sites.base}/login`, steps: [
    { op: "fill", target: { label: "Usuario" }, value: "ana" },
    { op: "fill", target: { label: "Senha" }, value: "teste" },
    { op: "click", target: { role: "button", name: "Entrar" } },
    { op: "waitFor", text: "Dentro" },
  ] });
  assert.equal(job.status, "succeeded", job.error);
});

test("CP-11: a CAPTCHA stops the job and no later step runs", async (t) => {
  if (skip(t)) return;
  const r = await local.run({ startUrl: `${sites.base}/captcha`, steps: [{ op: "click", target: { role: "button", name: "Seguir" } }] });
  assert.equal(r.job.status, "requires_input", r.job.error);
  assert.equal(r.job.code, "captcha_detected");
  assert.equal(r.events.some((e) => e.type === "step"), false);
});

test("CP-12: HTTP authentication stops the job", async (t) => {
  if (skip(t)) return;
  for (const page of ["/auth", "/auth-page"]) {
    const { job } = await local.run({ startUrl: `${sites.base}${page}`, steps: [extract] });
    assert.equal(job.status, "requires_input", `${page}: ${job.code} ${job.error}`);
    assert.equal(job.code, "auth_challenge", page);
  }
});

test("CP-13: a password in plain text is refused and never reaches the journal", async (t) => {
  if (skip(t)) return;
  const r = await remote.run({ startUrl: `${sites.base}/login`, steps: [{ op: "fill", target: { label: "Senha" }, value: "segredo-9f3a" }] });
  stoppedWith(r, "password_value_refused");
  assert.equal(JSON.stringify([r.events, r.job.result, r.job.error]).includes("segredo-9f3a"), false);
});

test("CP-13: a password field that shows up late, or is aimed at through its label, is refused too", async (t) => {
  if (skip(t)) return;
  for (const target of [{ css: "#p" }, { css: "label[for=p]" }]) {
    const r = await remote.run({ startUrl: `${sites.base}/senha-atrasada`, steps: [{ op: "fill", target, value: "segredo-9f3a" }] });
    stoppedWith(r, "password_value_refused");
  }
});

test("CP-13: a vault reference keeps its own answer until the vault exists", async (t) => {
  if (skip(t)) return;
  const { job } = await remote.run({ startUrl: `${sites.base}/login`, steps: [{ op: "fill", target: { label: "Senha" }, secret: "portal.senha" }] });
  assert.equal(job.code, "secret_unavailable", job.error);
});

test("CP-14: refusals and stops are in the journal with code and address, without the query", async (t) => {
  if (skip(t)) return;
  const stopped = await remote.run({ startUrl: `${sites.base}/login?token=nao-guardar`, steps: [extract] });
  const end = stopped.events.at(-1);
  assert.deepEqual([end.type, end.code, end.url], ["end", "login_required", `${sites.base}/login`]);
  const blocked = await local.run({ startUrl: `${sites.base}/redirect`, steps: [extract] });
  const last = blocked.events.at(-1);
  assert.deepEqual([last.code, last.url], ["domain_blocked", `http://localhost:${sites.outsidePort}/destino`]);
});
