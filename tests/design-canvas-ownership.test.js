// EP-25.13: move/copy in the Canvas catalog: pure view rules, API client and catalog markup. CP numbers follow
// docs/features/janelas-criacao/02-bdd.feature.
import test from "node:test";
import assert from "node:assert/strict";
import { canSubmit, dialogHtml, errorMessage, ownerLabel, previewHtml } from "../ui/public/js/modules/design-canvas-ownership-view.js";
import { OwnershipError, canvasSourceKey, createOwnershipApi } from "../ui/public/js/modules/design-canvas-ownership-api.js";
import { canvasCatalogHtml } from "../ui/public/js/modules/design-canvas-catalog.js";

const move = { mode: "move", from: "alfa", to: "_pessoal", canProceed: true };

test("CP-05 a move needs the confirmation, a copy does not, and nothing submits without a preview", () => {
  assert.equal(canSubmit({ mode: "move", preview: move, confirmed: false, busy: false }), false);
  assert.equal(canSubmit({ mode: "move", preview: move, confirmed: true, busy: false }), true);
  assert.equal(canSubmit({ mode: "copy", preview: { canProceed: true }, confirmed: false, busy: false }), true);
  assert.equal(canSubmit({ mode: "copy", preview: null, confirmed: true, busy: false }), false);
  assert.equal(canSubmit({ mode: "move", preview: move, confirmed: true, busy: true }), false);
});

test("CP-06 a collision blocks the button and the preview explains it", () => {
  const colliding = { ...move, canProceed: false, collisions: ["_pessoal/canvas/x.json"] };
  assert.equal(canSubmit({ mode: "move", preview: colliding, confirmed: true, busy: false }), false);
  const html = previewHtml(colliding, "_pessoal");
  assert.match(html, /Não é possível continuar/);
  assert.doesNotMatch(html, /data-own-confirm/, "no confirmation box when the move cannot happen");
});

test("CP-04 the preview lists what changes, the links that break and the derived copies, escaped", () => {
  const html = previewHtml({ ...move, brokenReferences: [{ title: "<b>Quadro</b>" }], derivatives: [{ title: "Cópia", owner: "beta" }] }, "_pessoal");
  assert.match(html, /Sem projeto/, "the personal slug reads as Sem projeto");
  assert.match(html, /Links que vão quebrar/);
  assert.match(html, /&lt;b&gt;Quadro&lt;\/b&gt;/);
  assert.match(html, /Cópias derivadas/);
  assert.match(html, /data-own-confirm/);
  const copy = previewHtml({ ...move, mode: "copy", brokenReferences: [{ title: "X" }] }, "_pessoal");
  assert.doesNotMatch(copy, /Links que vão quebrar/, "a copy breaks nothing");
  assert.doesNotMatch(copy, /data-own-confirm/);
});

test("server error codes become plain messages and unknown ones keep the server text", () => {
  assert.match(errorMessage({ code: "COLLISION" }), /Nada foi alterado/);
  assert.match(errorMessage({ code: "UNDO_NOT_ALLOWED" }), /mudou depois/);
  assert.equal(errorMessage({ code: "X", message: "texto do servidor" }), "texto do servidor");
  assert.match(errorMessage({}), /Nada foi alterado/);
  assert.equal(ownerLabel("_pessoal", "_pessoal"), "Sem projeto");
  assert.equal(ownerLabel("alfa", "_pessoal"), "alfa");
});

test("the dialog markup escapes the title and lists every destination", () => {
  const html = dialogHtml({ title: "<x>", mode: "move", destinations: [{ slug: "a", titulo: "a" }, { slug: "_pessoal", titulo: "Sem projeto" }] });
  assert.match(html, /Mover “&lt;x&gt;”/);
  assert.match(html, /role="dialog" aria-modal="true"/);
  assert.equal((html.match(/<option/g) || []).length, 2);
  assert.match(html, /data-own-go disabled/);
});

test("the API client sends confirmado true only for a move and indexes artifacts by source key", async () => {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push([url, init.method || "GET", init.body ? JSON.parse(init.body) : null]);
    const body = url.startsWith("/api/artifacts?")
      ? { artifacts: [{ id: "art_1", sourceKey: "canvas:alfa:b1", derivedFrom: null }, { id: "art_2", sourceKey: null }] }
      : url === "/api/state" ? { projects: ["alfa"], personal: { slug: "_pessoal", titulo: "Sem projeto" } } : { ok: true, logId: 7 };
    return { ok: true, json: async () => body };
  };
  const api = createOwnershipApi(fetcher);
  const map = await api.listBySource("alfa", "canvas.mindmap");
  assert.deepEqual([...map.keys()], [canvasSourceKey("alfa", "b1")]);
  await api.move("art_1", "beta");
  await api.copy("art_1", "beta");
  await api.undo("art_1", 7);
  assert.deepEqual(calls[1], ["/api/artifacts/art_1/reassign", "POST", { destino: "beta", confirmado: true }]);
  assert.deepEqual(calls[2][2], { destino: "beta" });
  assert.deepEqual(calls[3][2], { logId: 7 });
  assert.deepEqual(await api.destinations(), { list: [{ slug: "alfa", titulo: "alfa" }, { slug: "_pessoal", titulo: "Sem projeto" }], personalSlug: "_pessoal" });
});

test("a failed request raises OwnershipError with the server code", async () => {
  const api = createOwnershipApi(async () => ({ ok: false, status: 409, json: async () => ({ error: "x", code: "COLLISION" }) }));
  await assert.rejects(() => api.move("art_1", "b"), (e) => e instanceof OwnershipError && e.code === "COLLISION" && e.status === 409);
});

test("the catalog shows move and copy buttons and the copy mark only for registered items", () => {
  const items = [{ id: "b1", title: "Um", kind: "mindmap", rev: 1, updatedAt: "2026-01-01T00:00:00Z" }, { id: "b2", title: "Dois", kind: "mindmap", rev: 1, updatedAt: "2026-01-01T00:00:00Z" }];
  const refs = new Map([[canvasSourceKey("alfa", "b1"), { id: "art_1", derivedFrom: "art_0" }]]);
  const html = canvasCatalogHtml(items, { kind: "mindmap", refs, owner: "alfa" });
  assert.match(html, /data-canvas-move="art_1"/);
  assert.match(html, /data-canvas-copy="art_1"/);
  assert.equal((html.match(/data-canvas-move=/g) || []).length, 1, "b2 is not registered");
  assert.equal((html.match(/Cópia/g) || []).length, 1);
  assert.doesNotMatch(canvasCatalogHtml(items, { kind: "mindmap" }), /data-canvas-move/, "without the registry the catalog is unchanged");
});
