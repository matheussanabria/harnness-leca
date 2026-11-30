// EP-31.01: browser-job@1 validator, step validator and URL rules (pure).
const test = require("node:test");
const assert = require("node:assert/strict");

const { validateBrowserJob, hasSubmittingStep, LIMITS } = require("../ui/server/services/browser/browser-job-schema");
const { validateStep, redactStep } = require("../ui/server/services/browser/browser-job-steps");

function scriptJob(over = {}) {
  return {
    schema: "browser-job@1",
    title: "Consultar situacao cadastral",
    requestedBy: { kind: "agent", id: "radar", engine: "claude" },
    mode: "script",
    startUrl: "https://portal.example.gov.br/consulta",
    allowDomains: ["*.example.gov.br"],
    steps: [
      { op: "fill", target: { label: "CNPJ" }, value: "00000000000191" },
      { op: "click", target: { role: "button", name: "Consultar" }, submits: false },
      { op: "waitFor", text: "Situacao", timeoutMs: 5000 },
      { op: "extract", name: "situacao", target: { css: "#resultado" }, as: "text" },
      { op: "screenshot", name: "comprovante" },
    ],
    ...over,
  };
}
const codes = (r) => r.errors.map((e) => `${e.path}:${e.code}`);

test("CP-01: a valid script job is accepted and normalized with defaults", () => {
  const r = validateBrowserJob(scriptJob());
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.job.timeoutMs, LIMITS.timeoutDefault);
  assert.equal(r.job.priority, "normal");
  assert.equal(r.job.steps.length, 5);
  assert.equal(hasSubmittingStep(r.job), false);
  assert.equal(hasSubmittingStep(validateBrowserJob(scriptJob({ steps: [{ op: "click", target: { ref: "e3" }, submits: true }] })).job), true);
});

test("CP-02: unknown keys are refused at the job and at the step", () => {
  const job = scriptJob({ script: "x" });
  job.steps[0].force = true;
  job.steps[1].target.nth = 2;
  const r = validateBrowserJob(job);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r).filter((c) => c.endsWith("unknown_key")).sort(), ["script:unknown_key", "steps[0].force:unknown_key", "steps[1].target.nth:unknown_key"]);
});

test("CP-03: URLs outside allowDomains are refused, the wildcard never matches the bare domain", () => {
  const r = validateBrowserJob(scriptJob({ startUrl: "https://evil.test/", steps: [{ op: "goto", url: "https://example.gov.br/" }] }));
  assert.deepEqual(codes(r), ["startUrl:domain_not_allowed", "steps[0].url:domain_not_allowed"]);
  assert.equal(validateBrowserJob(scriptJob({ allowDomains: ["*.com"] })).errors[0].code, "invalid_domains");
  assert.equal(validateBrowserJob(scriptJob({ startUrl: "https://user:pw@portal.example.gov.br/" })).errors[0].code, "invalid_url"); // allow-secret: refusal fixture
});

test("CP-04: http only on the local machine", () => {
  assert.deepEqual(codes(validateBrowserJob(scriptJob({ startUrl: "http://portal.example.gov.br/" }))), ["startUrl:insecure_url"]);
  const local = validateBrowserJob(scriptJob({ startUrl: "http://127.0.0.1:4500/form", allowDomains: ["127.0.0.1"] }));
  assert.equal(local.ok, true, JSON.stringify(local.errors));
  assert.equal(validateBrowserJob(scriptJob({ startUrl: "file:///C:/x.html", allowDomains: ["localhost"] })).errors[0].code, "invalid_url");
});

test("CP-05: fill takes value or secret, never both and never neither", () => {
  const ctx = { allowDomains: ["example.com"] };
  const fill = (extra) => validateStep({ op: "fill", target: { label: "Senha" }, ...extra }, ctx).map((e) => e.code);
  assert.deepEqual(fill({ value: "a", secret: "portal.senha" }), ["invalid_fill"]);
  assert.deepEqual(fill({}), ["invalid_fill"]);
  assert.deepEqual(fill({ secret: "Portal Senha" }), ["invalid_fill"]);
  assert.deepEqual(fill({ secret: "portal.senha" }), []);
  assert.deepEqual(redactStep({ op: "fill", target: { label: "x" }, value: "segredo" }).value, "[redacted]");
});

test("CP-06: interactive jobs carry no steps; later steps follow the same rules", () => {
  const { steps, ...rest } = scriptJob();
  const r = validateBrowserJob({ ...rest, mode: "interactive" });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(r.job.steps, []);
  assert.equal(validateBrowserJob({ ...rest, mode: "interactive", steps }).errors[0].code, "invalid_steps");
  const ctx = { allowDomains: r.job.allowDomains };
  assert.deepEqual(validateStep({ op: "click", target: { ref: "e12" } }, ctx), []);
  assert.equal(validateStep({ op: "goto", url: "https://evil.test/" }, ctx)[0].code, "domain_not_allowed");
  assert.equal(validateStep({ op: "click", target: { ref: "e1", text: "x" } }, ctx)[0].code, "invalid_target");
  assert.equal(validateStep({ op: "eval", script: "x" }, ctx)[0].code, "invalid_op");
});

test("requester, limits and priority are checked", () => {
  assert.ok(codes(validateBrowserJob(scriptJob({ requestedBy: { kind: "agent", id: "radar" } }))).includes("requestedBy.engine:invalid_requester"));
  assert.ok(codes(validateBrowserJob(scriptJob({ timeoutMs: 1000 }))).includes("timeoutMs:invalid_timeout"));
  assert.ok(codes(validateBrowserJob(scriptJob({ priority: "urgent" }))).includes("priority:invalid_priority"));
  assert.ok(codes(validateBrowserJob(scriptJob({ steps: [] }))).includes("steps:invalid_steps"));
  assert.ok(codes(validateBrowserJob(scriptJob({ title: " " }))).includes("title:invalid_title"));
  assert.equal(validateBrowserJob(null).errors[0].code, "invalid_document");
});
