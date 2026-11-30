// Fixture HTTP server for the browser worker tests (EP-31.02). Serves tests/fixtures/browser on 127.0.0.1 and
// redirects /redirect-out to the same server under "localhost", a host outside an allow list of ["127.0.0.1"].
const http = require("http");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "fixtures", "browser");

/** @returns {Promise<{ base: string, port: number, close: () => Promise<void> }>} */
function startFixtureServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://x");
    const port = /** @type {import("net").AddressInfo} */ (server.address()).port;
    if (url.pathname === "/redirect-out") {
      res.writeHead(302, { Location: `http://localhost:${port}/form.html` });
      return res.end();
    }
    if (url.pathname === "/dados.csv") {
      res.writeHead(200, { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="dados.csv"' });
      return res.end("campo,valor\nsituacao,ATIVA\n");
    }
    const file = path.join(DIR, path.basename(url.pathname));
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = /** @type {import("net").AddressInfo} */ (server.address());
      resolve({ base: `http://127.0.0.1:${port}`, port, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) });
    });
  });
}

module.exports = { startFixtureServer };
