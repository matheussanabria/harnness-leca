// @ts-check
// Dependências entre serviços (ex.: túnel SSH antes da API): portas locais e espera de prontidão.
const net = require("net");

/**
 * Tenta uma conexão TCP em 127.0.0.1.
 * @param {number} port
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
function isPortOpen(port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: "127.0.0.1", port });
    const done = (/** @type {boolean} */ ok) => { sock.destroy(); resolve(ok); };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once("connect", () => done(true));
    sock.once("error", () => done(false));
  });
}

/**
 * @param {number[]} ports
 * @returns {Promise<boolean>} true se todas as portas aceitam conexão
 */
async function allPortsOpen(ports) {
  if (!ports.length) return false;
  const results = await Promise.all(ports.map((p) => isPortOpen(p)));
  return results.every(Boolean);
}

/**
 * Espera as portas abrirem; desiste se o processo morrer ou o prazo estourar.
 * @param {number[]} ports
 * @param {{ timeoutMs?: number, stillAlive?: () => boolean, intervalMs?: number }} [opts]
 * @returns {Promise<boolean>}
 */
async function waitForPorts(ports, opts = {}) {
  const { timeoutMs = 30000, stillAlive = () => true, intervalMs = 500 } = opts;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await allPortsOpen(ports)) return true;
    if (!stillAlive()) return false;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

/**
 * @param {unknown} v
 * @returns {number[]}
 */
function toPortList(v) {
  return Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 65536) : [];
}

module.exports = { isPortOpen, allPortsOpen, waitForPorts, toPortList };
