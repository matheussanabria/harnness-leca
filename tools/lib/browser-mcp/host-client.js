// @ts-check
"use strict";
// HTTP client from the harness-browser MCP server to the engine host (EP-31.05). Loopback only, with the host token
// from data/engine-host.token (HARNESS_ENGINE_HOST_URL and HARNESS_ENGINE_HOST_TOKEN_FILE override, as for the web
// server). Never throws: a host that is down or refuses the token becomes { ok: false, code }.
const { hostUrl, readToken, TOKEN_HEADER } = require("../../../ui/server/services/engine-host/protocol");

const TIMEOUT_MS = 120_000;

/**
 * @param {"GET" | "POST"} method @param {string} path @param {unknown} [body]
 * @returns {Promise<{ ok: boolean, status: number, body: any, code?: string, message?: string }>}
 */
async function callHost(method, path, body) {
  const token = readToken();
  if (!token) return { ok: false, status: 0, body: null, code: "host_unavailable", message: "the engine host never started here (no token file); run npm run host" };
  let res;
  try {
    res = await fetch(`${hostUrl()}${path}`, {
      method,
      headers: { [TOKEN_HEADER]: token, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    return { ok: false, status: 0, body: null, code: "host_unavailable", message: `engine host not reachable: ${String((error && /** @type {any} */ (error).message) || error)}` };
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty or not JSON */ }
  if (res.status === 401) return { ok: false, status: 401, body: data, code: "host_token_refused", message: "the engine host refused the token (a host of another checkout?)" };
  return { ok: res.ok, status: res.status, body: data, code: data && data.code, message: data && (data.message || data.error) };
}

module.exports = { callHost };
