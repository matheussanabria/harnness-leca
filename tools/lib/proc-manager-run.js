// @ts-check
// Início, parada e logs dos serviços.
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const { PROJECTS, runningServices } = require("./proc-manager-store");
const { killTree } = require("./proc-manager-core");
const { getProjectRepoDir } = require("./proc-manager-config");
const { listProjectServices } = require("./proc-manager-services");
const { recordStart, recordStop, ensureAdopted } = require("./proc-manager-persist");
const { allPortsOpen, waitForPorts } = require("./proc-manager-deps");

/**
 * Sobe os serviços de que `srv` depende (ex.: túnel SSH) e espera as portas locais abrirem.
 * Se as portas já respondem (túnel aberto à mão), a dependência não é iniciada de novo.
 * @param {string} slug
 * @param {{ id: string, dependsOn?: string[] }} srv
 * @param {string[]} chain ids em início, para detectar ciclo
 * @returns {Promise<string|null>} mensagem de erro ou null
 */
async function ensureDependencies(slug, srv, chain) {
  const services = listProjectServices(slug);
  for (const depId of srv.dependsOn || []) {
    const dep = /** @type {(typeof services)[number] & { waitPorts?: number[], startTimeoutMs?: number }|undefined} */ (services.find((s) => s.id === depId));
    if (!dep) return `Dependência "${depId}" não existe no app.json`;
    if (chain.includes(depId) || depId === srv.id) return `Dependência circular envolvendo "${depId}"`;
    const ports = dep.waitPorts || [];
    if (ports.length && (await allPortsOpen(ports))) continue;

    const started = await startService(slug, depId, [...chain, srv.id]);
    if (!started.ok) return `Falha ao iniciar "${dep.name}": ${started.error || started.status}`;
    if (!ports.length) continue;

    const info = runningServices.get(`${slug}:${depId}`);
    const ready = await waitForPorts(ports, {
      timeoutMs: dep.startTimeoutMs || 30000,
      stillAlive: () => !!info && !!info.child && info.child.exitCode === null,
    });
    if (!ready) {
      const tail = (info?.logs || []).slice(-3).join(" | ");
      return `"${dep.name}" não abriu as portas ${ports.join(", ")}${tail ? ` (${tail})` : ""}`;
    }
  }
  return null;
}

/**
 * Inicia a execução de um serviço de desenvolvimento para um projeto
 * @param {string} slug
 * @param {string} [serviceId="default"]
 * @param {string[]} [chain] ids já em início (uso interno, ciclos)
 * @returns {Promise<{ ok: boolean, status: string, pid?: number, error?: string }>}
 */
async function startService(slug, serviceId = "default", chain = []) {
  const services = listProjectServices(slug);
  const srv = services.find((s) => s.id === serviceId) || services[0];
  if (!srv) {
    return { ok: false, status: "error", error: "Serviço não encontrado" };
  }

  const key = `${slug}:${srv.id}`;
  const existing = runningServices.get(key);
  if (existing && existing.child && existing.child.exitCode === null) {
    return { ok: true, status: existing.status, pid: existing.pid };
  }

  const depError = await ensureDependencies(slug, srv, chain);
  if (depError) return { ok: false, status: "error", error: depError };

  const targetCwd = fs.existsSync(srv.cwd) ? srv.cwd : (getProjectRepoDir(slug) || path.join(PROJECTS, slug));

  // Executa o comando via shell
  const child = cp.spawn(srv.command, [], {
    cwd: targetCwd,
    shell: true,
    windowsHide: true,
    env: { ...process.env, FORCE_COLOR: "1" },
  });

  const logs = [];
  /**
   * @param {string} text
   * @param {'stdout'|'stderr'|'status'} [type]
   */
  const addLog = (text, type = "stdout") => {
    const lines = text.split(/\r?\n/);
    for (const l of lines) {
      if (!l.trim()) continue;
      const entry = `[${new Date().toLocaleTimeString()}] ${l}`;
      logs.push(entry);
      if (logs.length > 400) logs.shift(); // Mantém últimas 400 linhas
      for (const listener of info.listeners) {
        try { listener({ type, text: entry }); } catch {}
      }
    }
  };

  /** @type {typeof runningServices extends Map<any, infer V> ? V : never} */
  const info = {
    slug,
    serviceId: srv.id,
    name: srv.name,
    command: srv.command,
    cwd: targetCwd,
    url: srv.url,
    child,
    pid: child.pid || 0,
    startedAt: Date.now(),
    logs,
    status: "starting",
    exitCode: null,
    listeners: new Set(),
  };
  runningServices.set(key, info);
  recordStart(key, { slug, serviceId: srv.id, name: srv.name, command: srv.command, cwd: targetCwd, url: srv.url, pid: info.pid, startedAt: info.startedAt });

  addLog(`🚀 Iniciando: ${srv.command} em ${targetCwd}`);

  child.stdout?.on("data", (chunk) => {
    addLog(chunk.toString(), "stdout");
    info.status = "running";
  });

  child.stderr?.on("data", (chunk) => {
    addLog(chunk.toString(), "stderr");
  });

  child.on("error", (err) => {
    info.status = "failed";
    addLog(`❌ Falha ao iniciar processo: ${err.message}`, "stderr");
  });

  child.on("close", (code) => {
    info.exitCode = code;
    info.status = code === 0 ? "stopped" : "failed";
    if (runningServices.get(key) === info) recordStop(key);
    addLog(`⏹ Processo finalizado com código ${code}`);
    for (const listener of info.listeners) {
      try { listener({ type: "status", text: `STATUS: ${info.status}` }); } catch {}
    }
  });

  return { ok: true, status: info.status, pid: info.pid };
}

/**
 * Interrompe a execução de um serviço
 * @param {string} slug
 * @param {string} [serviceId]
 */
function stopService(slug, serviceId) {
  ensureAdopted();
  let stoppedAny = false;
  for (const [key, info] of runningServices.entries()) {
    if (info.slug === slug && (!serviceId || info.serviceId === serviceId)) {
      if (info.child && info.child.exitCode === null) {
        killTree(info.child);
        info.status = "stopped";
        stoppedAny = true;
      }
      runningServices.delete(key);
      recordStop(key);
    }
  }
  return { ok: true, stopped: stoppedAny };
}

/**
 * Obtém os logs recentes de um serviço
 * @param {string} slug
 * @param {string} [serviceId="default"]
 * @returns {{ logs: string[], status: string, pid?: number }}
 */
function getServiceLogs(slug, serviceId = "default") {
  ensureAdopted();
  const key = `${slug}:${serviceId}`;
  const info = runningServices.get(key);
  if (info) {
    return { logs: info.logs, status: info.status, pid: info.pid };
  }
  return { logs: [], status: "stopped" };
}

/**
 * Inscreve um ouvinte para streaming de logs em tempo real
 * @param {string} slug
 * @param {string} serviceId
 * @param {(chunk: { type: 'stdout'|'stderr'|'status', text: string }) => void} callback
 * @returns {() => void} Função para cancelar a inscrição
 */
function subscribeLogs(slug, serviceId, callback) {
  const key = `${slug}:${serviceId}`;
  const info = runningServices.get(key);
  if (!info) return () => {};
  info.listeners.add(callback);
  return () => info.listeners.delete(callback);
}

module.exports = { startService, stopService, getServiceLogs, subscribeLogs };
