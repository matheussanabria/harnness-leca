// @ts-check
// Mensagens que o iframe do protótipo manda ao Ateliê (seleção, árvore, atalhos, navegação entre telas).
import { $, showToast } from "../shared/dom.js";
import { updatePropsMetrics } from "./prototype-props-panel.js";
import { selectLayerNode } from "./prototype-layer-tree.js";
import { renderElementMapping } from "./prototype-element-map.js";
import { canvasHandleMessage } from "./prototype-atelier-canvas.js";
import { runHistory } from "./prototype-history-panel.js";
import { isInspectorOn, singleScreenMode } from "./prototype-inspector-toggle.js";
import { persistAtelierNode, persistAtelierScreen } from "./prototype-atelier-adoption.js";
import { resolveScreenTarget } from "./prototype-nav-resolve.js";
import { ctx, host } from "./prototype-atelier-ctx.js";
import { applyEdit } from "./prototype-edit-api.js";
import { onMultiClick, setMulti, paintSelectionBar, runBatch, runGroupAction } from "./prototype-atelier-multi.js";
import { setupMotionPlayer } from "./prototype-motion-player.js";
import { paintGrid } from "./video-grid-toggle.js";
import { bindAtelierDrawer } from "./prototype-atelier-drawer.js";

let listenerInstalled = false;

export function setupBridgeListener() {
  setupMotionPlayer(); // EP-24.03: paints the Motion button and bar on every render; installs its own listeners once
  if (listenerInstalled) return;
  listenerInstalled = true;
  window.addEventListener("message", handleBridgeMessage);
}

function handleBridgeMessage(event) {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (canvasHandleMessage(event)) return;
  if (data.type === "HARNESS_PROTO_SELECT") {
    ctx.node = data;
    if (ctx.multi.pids.length && !ctx.multi.pids.includes(data.pid)) setMulti([], data.pid);
    else if (!ctx.multi.pids.length) { ctx.multi.anchor = data.pid; paintSelectionBar(); }
    persistAtelierNode(data.pid || "");
    host.details();
    void renderElementMapping({ slug: ctx.slug, protoId: ctx.protoId, screenId: ctx.screen, node: data });
    const tree = $("atelierLayerTreeContainer");
    if (tree && data.pid) selectLayerNode(data.pid, tree);
  } else if (data.type === "HARNESS_PROTO_METRICS") {
    updatePropsMetrics(data);
  } else if (data.type === "HARNESS_PROTO_SHORTCUT") {
    if (data.action === "undo" || data.action === "redo") void runHistory(data.action);
    else if (data.action === "group" || data.action === "ungroup") void runGroupAction(data.action);
    else if (data.action === "clear" && ctx.multi.pids.length) setMulti([], ctx.multi.anchor);
    else if ((data.action === "remove" || data.action === "duplicate") && ctx.multi.pids.length >= 2) void runBatch(data.action);
  } else if (data.type === "HARNESS_PROTO_MULTI_CLICK") {
    onMultiClick(data.pid, { ctrl: Boolean(data.ctrl), shift: Boolean(data.shift) });
  } else if (data.type === "HARNESS_PROTO_REORDER") {
    void host.move(data.pid, data.targetPid, data.position);
  } else if (data.type === "HARNESS_PROTO_FLAG") {
    // Ocultar/bloquear pelo olho e pelo cadeado: grava data-hidden / data-locked na tela.
    if (!data.pid || !["data-hidden", "data-locked"].includes(data.name)) return;
    void applyEdit({ slug: ctx.slug, protoId: ctx.protoId, screenId: ctx.screen, pid: data.pid, op: { type: "setAttr", name: data.name, value: data.value } })
      .then((res) => { if (!res.ok) showToast(`Não foi possível salvar: ${res.error}`); });
  } else if (data.type === "HARNESS_PROTO_TREE") {
    ctx.tree = data.tree || [];
    host.tree(ctx.tree);
    paintSelectionBar();
  } else if (data.type === "HARNESS_PROTO_READY") {
    if (!isInspectorOn()) host.post({ type: "HARNESS_PROTO_MODE", mode: singleScreenMode() });
    host.post({ type: "HARNESS_PROTO_REQUEST_TREE" });
    bindAtelierDrawer(); // binds once per render (guarded)
    paintGrid(); // the grid overlay lives in the iframe and is gone after a reload
    if (ctx.pendingPid) {
      const pid = ctx.pendingPid;
      ctx.pendingPid = "";
      setTimeout(() => host.post({ type: "HARNESS_PROTO_SELECT_BY_PID", pid }), 120);
    }
  } else if (data.type === "HARNESS_PROTO_GOTO") {
    // Destino de link (EP-16.02): `target` é o href cru, `screen` vem de data-action="goto:". Os dois passam pela mesma checagem.
    const raw = data.target || data.screen;
    if (!raw) return;
    const screenIds = (ctx.data?.screens || []).map((screen) => screen.id);
    const resolved = resolveScreenTarget(raw, screenIds);
    if (resolved.kind === "screen") gotoAtelierScreen(resolved.screen);
    else if (resolved.kind === "planned") showToast(`A tela "${resolved.screen}" ainda não existe neste protótipo.`);
  }
}

/** Troca a tela do Ateliê e recarrega o preview. */
function gotoAtelierScreen(screen) {
  ctx.screen = screen;
  const select = /** @type {HTMLSelectElement} */ ($("atelierScreenSelect"));
  if (select) select.value = screen;
  persistAtelierScreen(ctx.screen);
  host.reload();
}
