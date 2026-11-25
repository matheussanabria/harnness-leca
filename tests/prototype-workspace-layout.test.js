// @ts-check
import test from "node:test";
import assert from "node:assert/strict";

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value))
};

const { setPanelCollapsed, applyAllWidths, initWorkspaceLayout } = await import("../ui/public/js/modules/prototype-workspace-layout.js");

function fakeRoot() {
  const cols = {};
  return {
    cols,
    querySelector: (sel) => {
      const name = sel.replace(".proto-col-", "");
      cols[name] ||= {
        collapsed: false,
        style: {},
        classList: { toggle(_c, on) { cols[name].collapsed = on; } }
      };
      return cols[name];
    }
  };
}

test("Ateliê: minimizar o chat recolhe a coluna e é idempotente", () => {
  const root = fakeRoot();
  applyAllWidths(root);
  setPanelCollapsed(root, "chat", true);
  assert.equal(root.cols.chat.collapsed, true);
  assert.equal(root.cols.chat.style.width, "36px");

  setPanelCollapsed(root, "chat", true);
  assert.equal(root.cols.chat.collapsed, true, "Segunda chamada não deve reexpandir");

  setPanelCollapsed(root, "chat", false);
  assert.equal(root.cols.chat.collapsed, false);
});

/** Root with the wiring hooks `initWorkspaceLayout` touches (delegation, resizers, columns). */
function wiredRoot() {
  const root = fakeRoot();
  root.dataset = {};
  root.listeners = {};
  root.querySelectorAll = () => [];
  root.addEventListener = (type, fn) => {
    root.listeners[type] = fn;
  };
  return root;
}

/** Fake button with `data-panel`, as clicked (the event target is usually the inner icon). */
function collapseButton(panel) {
  const btn = { dataset: { panel }, closest: (sel) => (sel.includes("btn-collapse-panel") ? btn : null) };
  return btn;
}

test("Canvas: recolher o catálogo funciona mesmo com o botão injetado depois da ligação", () => {
  const root = wiredRoot();
  initWorkspaceLayout(root); // runs before the catalog header exists, as in the Canvas workspace

  root.listeners.click({ target: collapseButton("catalog") });
  assert.equal(root.cols.catalog.collapsed, true, "o botão do catálogo recolhe a coluna");
  assert.equal(root.cols.catalog.style.width, "36px");

  root.listeners.click({ target: collapseButton("catalog") });
  assert.equal(root.cols.catalog.collapsed, false, "o mesmo botão reexpande");
});

test("Wiring do layout é idempotente: ligar duas vezes não alterna duas vezes", () => {
  const root = wiredRoot();
  initWorkspaceLayout(root);
  initWorkspaceLayout(root);

  root.listeners.click({ target: collapseButton("chat") });
  assert.equal(root.cols.chat.collapsed, true, "um clique recolhe uma vez só");
});
