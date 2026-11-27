// @ts-check
// Chat manager browser calls (GET projects/chats/suggestions, POST move). Every call returns { ok, data|error }.

/** @param {string} url @param {RequestInit} [init] */
async function call(url, init) {
  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, error: data.error || `HTTP ${res.status}` };
  } catch (error) {
    return { ok: false, error: String(/** @type {any} */ (error).message || error) };
  }
}

export const loadProjects = () => call("/api/chat-manager/projects");
export const loadChats = (/** @type {string} */ project, q = "", limit = 150) =>
  call(`/api/chat-manager/chats?project=${encodeURIComponent(project)}&q=${encodeURIComponent(q)}&limit=${limit}`);
export const loadSuggestions = (/** @type {string} */ project) =>
  call(`/api/chat-manager/suggestions?project=${encodeURIComponent(project)}&limit=200`);
export const moveChats = (/** @type {string} */ from, /** @type {string} */ to, /** @type {string[]} */ files) =>
  call("/api/chat-manager/move", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from, to, files }) });
