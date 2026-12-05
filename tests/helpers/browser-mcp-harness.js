// Test harness for EP-31.05: an in-process engine host (host routes, in-memory queue, browser pool, worker and
// interactive sessions) on a free port with a temporary token file, and a client that runs tools/browser-mcp.js as a
// child process over stdio, the way an engine starts it.
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const readline = require("readline");

const { createTestDatabase } = require("../../ui/server/db/connection");
const { createBrowserJobsRepo } = require("../../ui/server/db/repos/browser-jobs.repo");
const { createBrowserPool } = require("../../ui/server/services/browser/browser-launch");
const { createBrowserWorker } = require("../../ui/server/services/browser/browser-worker.service");
const { createInteractiveSessions } = require("../../ui/server/services/browser/browser-interactive.service");
const { createHostHandler } = require("../../ui/server/services/engine-host/host-routes");
const { attachEvidence } = require("../../ui/server/services/browser/browser-evidence");

const MCP = path.join(__dirname, "..", "..", "tools", "browser-mcp.js");

/** @param {{ idleMs?: number, pool?: any, evidence?: { artifacts?: any } }} [o] evidence: register the evidence of ended jobs (EP-31.04) */
async function startTestHost(o = {}) {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const pool = o.pool || createBrowserPool({ idleCloseMs: 50 });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "browser-mcp-"));
  if (o.evidence) attachEvidence(repo, { jobsDir: dir, rootDir: dir, artifacts: o.evidence.artifacts, log: () => {} });
  const interactive = createInteractiveSessions({ repo, pool, jobsDir: dir, idleMs: o.idleMs });
  const worker = createBrowserWorker({ repo, pool, jobsDir: dir, pollMs: 50, log: () => {}, othersActive: () => interactive.activeIds().length });
  worker.start();
  const token = "test-token";
  const tokenFile = path.join(dir, "host.token");
  fs.writeFileSync(tokenFile, token);
  const handler = createHostHandler({ token, version: "test", startedAt: "now", onShutdown: () => {}, browser: { repo, worker, interactive, jobsDir: dir } });
  const server = http.createServer((req, res) => handler(req, res));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    repo, worker, interactive, pool, dir, url, tokenFile,
    env: { HARNESS_ENGINE_HOST_URL: url, HARNESS_ENGINE_HOST_TOKEN_FILE: tokenFile, HARNESS_BROWSER_ENGINE: "claude", HARNESS_BROWSER_AGENT_ID: "tester" },
    async close() {
      await interactive.closeAll();
      await worker.stop();
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await pool.close?.();
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Runs the MCP server as a child and returns a request helper. @param {Record<string, string>} env */
function startMcpClient(env) {
  const child = spawn(process.execPath, [MCP], { env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "inherit"] });
  const pending = new Map();
  let next = 1;
  readline.createInterface({ input: child.stdout }).on("line", (line) => {
    const msg = JSON.parse(line);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  });
  /** @param {string} method @param {any} [params] */
  const request = (method, params) => new Promise((resolve) => {
    const id = next++;
    pending.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  /** Calls a tool and returns { result, json, isError }. @param {string} name @param {any} args */
  async function tool(name, args) {
    const msg = await request("tools/call", { name, arguments: args });
    const result = msg.result;
    return { result, isError: Boolean(result && result.isError), json: result ? JSON.parse(result.content[0].text) : null, text: result?.content?.[1]?.text };
  }
  return { request, tool, close: () => { child.stdin.end(); child.kill(); } };
}

module.exports = { startTestHost, startMcpClient };
