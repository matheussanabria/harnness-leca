// EP-31.06: what the browser may load, against a real installed Chrome or Edge and local fixture sites.
const test = require("node:test");
const assert = require("node:assert/strict");

const { startSites, startRunner } = require("./helpers/browser-policy-harness");

let sites, runner;
test.before(async () => { sites = await startSites(); runner = await startRunner(); });
test.after(async () => { await runner.close(); await sites.close(); });
const skip = (t) => !runner.available && (t.skip("no Chrome or Edge available"), true);
const open = { role: "link", name: "abrir" };

test("CP-01: a job inside the policy on a local port that is not the Harness's runs to the end", async (t) => {
  if (skip(t)) return;
  const { job } = await runner.run({ startUrl: `${sites.base}/ok`, steps: [{ op: "extract", name: "titulo", target: { css: "h1" } }] });
  assert.equal(job.status, "succeeded", job.error);
  assert.equal(job.result.extracts.titulo, "Dentro");
});

test("CP-05: a redirect chain never reaches a destination outside the list", async (t) => {
  if (skip(t)) return;
  sites.reset();
  const { job } = await runner.run({ startUrl: `${sites.base}/redirect`, steps: [{ op: "snapshot" }] });
  assert.equal(job.status, "failed");
  assert.equal(job.code, "domain_blocked");
  assert.deepEqual(sites.hits.inside, ["/redirect", "/redirect-2"]);
  assert.deepEqual(sites.hits.outside, []);
});

test("CP-05: the operator policy also stops a redirect hop", async (t) => {
  if (skip(t)) return;
  const strict = await startRunner({ policy: { blockedLocalPorts: [sites.outsidePort] } });
  try {
    sites.reset();
    const { job } = await strict.run({ startUrl: `${sites.base}/redirect`, allowDomains: ["127.0.0.1", "localhost"], steps: [{ op: "snapshot" }] });
    assert.equal(job.code, "policy_blocked", job.error);
    assert.deepEqual(sites.hits.outside, []);
  } finally {
    await strict.close();
  }
});

test("CP-05: a sub-resource on a blocked port is stopped by the proxy", async (t) => {
  if (skip(t)) return;
  const strict = await startRunner({ policy: { blockedLocalPorts: [sites.outsidePort] } });
  try {
    sites.reset();
    const { job } = await strict.run({ startUrl: `${sites.base}/subresource`, steps: [{ op: "screenshot", name: "tela" }] });
    assert.equal(job.status, "succeeded", job.error);
    assert.deepEqual(sites.hits.outside, []);
  } finally {
    await strict.close();
  }
});

test("CP-06: a new window outside the list is not loaded and ends the job", async (t) => {
  if (skip(t)) return;
  sites.reset();
  const { job } = await runner.run({ startUrl: `${sites.base}/popup`, steps: [{ op: "click", target: open }] });
  assert.equal(job.status, "failed", JSON.stringify(job));
  assert.equal(job.code, "domain_blocked");
  assert.deepEqual(sites.hits.outside, []);
});

test("CP-06: a new window cannot be used to follow a redirect", async (t) => {
  if (skip(t)) return;
  sites.reset();
  await runner.run({ startUrl: `${sites.base}/popup-redirect`, steps: [{ op: "click", target: open }] });
  assert.equal(sites.hits.inside.includes("/redirect"), false, "new windows are never loaded");
  assert.deepEqual(sites.hits.outside, []);
});

test("CP-07: frames from outside, direct or by redirect, stay out of the snapshot and of extracts", async (t) => {
  if (skip(t)) return;
  sites.reset();
  const { job, events } = await runner.run({ startUrl: `${sites.base}/frames`, steps: [{ op: "snapshot" }, { op: "extract", name: "corpo" }] });
  assert.equal(job.status, "succeeded", job.error);
  const snapshot = events.find((e) => e.snapshot).snapshot;
  assert.match(snapshot, /Dentro/);
  assert.doesNotMatch(snapshot, /texto de fora|chrome-error|ERR_BLOCKED/i);
  assert.doesNotMatch(String(job.result.extracts.corpo), /texto de fora/);
  assert.deepEqual(sites.hits.outside, []);
});
