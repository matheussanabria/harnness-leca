// @ts-check
"use strict";
/**
 * Loopback filtering proxy that every browser context goes through (EP-31.06 RF2 and RF3). It applies the operator
 * policy to each connection the browser opens (documents, sub-resources, redirects, new windows, WebSockets) and
 * connects to the address that was checked, so a second DNS answer cannot move the target. It does not know the job
 * allow list: that one covers documents only and is enforced by browser-guard.js.
 * Known limit: WebRTC traffic over UDP does not use an HTTP proxy.
 */
const http = require("http");
const net = require("net");

const CONNECT_TIMEOUT_MS = 15_000;
const HOP_HEADERS = ["proxy-connection", "proxy-authorization"];

/** @param {string[]} addresses @param {number} port @returns {Promise<import("net").Socket>} the first that answers */
async function connectFirst(addresses, port) {
  let last = new Error("no address");
  for (const host of addresses) {
    try {
      return await new Promise((resolve, reject) => {
        const socket = net.connect({ host, port });
        socket.setTimeout(CONNECT_TIMEOUT_MS, () => socket.destroy(new Error("connect timeout")));
        socket.once("error", reject);
        socket.once("connect", () => { socket.setTimeout(0); socket.off("error", reject); resolve(socket); });
      });
    } catch (error) {
      last = /** @type {Error} */ (error);
    }
  }
  throw last;
}

/**
 * @param {{ check: (host: string, port: number) => Promise<any> }} policy
 * @returns {Promise<{ url: string, close: () => Promise<void> }>}
 */
async function startPolicyProxy(policy) {
  /** @type {Set<import("net").Socket>} */
  const sockets = new Set();
  const track = (/** @type {import("net").Socket} */ s) => { sockets.add(s); s.on("close", () => sockets.delete(s)); s.on("error", () => s.destroy()); };

  const server = http.createServer(async (req, res) => {
    const refuse = (/** @type {number} */ status, /** @type {string} */ message) => {
      res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(message);
    };
    try {
      const url = new URL(req.url || "");
      if (url.protocol !== "http:") return refuse(400, "unsupported protocol");
      const port = Number(url.port) || 80;
      const verdict = await policy.check(url.hostname, port);
      if (!verdict.ok) return refuse(403, `blocked by the Harness browser policy: ${verdict.message}`);
      const socket = await connectFirst(verdict.addresses, port);
      track(socket);
      const headers = { ...req.headers };
      for (const h of HOP_HEADERS) delete headers[h];
      const upstream = http.request({ method: req.method, path: url.pathname + url.search, headers, createConnection: () => socket }, (answer) => {
        res.writeHead(answer.statusCode || 502, answer.headers);
        answer.pipe(res);
        answer.on("end", () => socket.end()); // one upstream connection per request
      });
      upstream.on("error", () => res.destroy());
      req.pipe(upstream);
    } catch {
      if (!res.headersSent) refuse(502, "upstream not reachable"); else res.destroy();
    }
  });

  server.on("connect", async (req, client, head) => {
    const socket = /** @type {import("net").Socket} */ (client);
    track(socket);
    const answer = (/** @type {string} */ status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    try {
      const url = new URL(`http://${req.url}`);
      const port = Number(url.port) || 80; // CONNECT always names a port; URL drops ":80" because it is the default
      const verdict = await policy.check(url.hostname, port);
      if (!verdict.ok) return answer("403 Forbidden");
      const upstream = await connectFirst(verdict.addresses, port);
      track(upstream);
      socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
      socket.on("close", () => upstream.destroy());
      upstream.on("close", () => socket.destroy());
    } catch {
      answer("502 Bad Gateway");
    }
  });
  server.on("connection", track);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(undefined));
  });
  server.unref();
  const { port } = /** @type {import("net").AddressInfo} */ (server.address());
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => {
      for (const s of sockets) s.destroy();
      server.close(() => resolve());
    }),
  };
}

module.exports = { startPolicyProxy };
