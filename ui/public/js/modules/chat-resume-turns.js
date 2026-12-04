// @ts-check
// Rebuilds chat turns from a saved chat (output of parseChat). A saved assistant turn interleaves narration text,
// :::thinking and :::tool blocks; the live chat shows narration and thinking in the thinking panel and only the final
// text as the answer, so resuming must group them the same way instead of showing each piece as its own answer.

/**
 * @param {any[]} items parseChat output
 * @param {Set<string>} assistantEngines
 */
export function buildResumeTurns(items, assistantEngines) {
  /** @type {any[]} */
  const turns = [];
  let i = 0;
  while (i < items.length) {
    const it = items[i];
    if (it.who === "user") {
      turns.push({ role: "user", text: it.text });
      i++;
      continue;
    }
    if (!assistantEngines.has(it.who) && it.who !== "internal") {
      i++;
      continue;
    }
    // One run: consecutive internal blocks and texts of the same engine, until a user turn or another engine speaks.
    const engine = it.who === "internal" ? "" : it.who;
    let run = [];
    let eng = engine;
    while (i < items.length) {
      const cur = items[i];
      if (cur.who === "user") break;
      if (cur.who !== "internal") {
        if (!assistantEngines.has(cur.who)) break;
        if (eng && cur.who !== eng) break;
        eng = cur.who;
      }
      run.push(cur);
      i++;
    }
    const texts = run.filter((r) => r.who !== "internal");
    if (!texts.length) continue; // tools with no answer text: nothing to show
    const final = texts[texts.length - 1];
    const thinkingParts = [];
    const tools = [];
    for (const r of run) {
      if (r === final) continue;
      if (r.who === "internal") {
        for (const t of r.tools) (t.thinking ? thinkingParts.push(t.input) : tools.push(t));
      } else thinkingParts.push(r.text);
    }
    /** @type {any} */
    const turn = { role: "assistant", engine: eng, text: final.text, thinking: thinkingParts.filter(Boolean).join("\n\n"), phase: "done" };
    const hia = tools.find((t) => /^hia-/.test(t.name));
    if (hia) {
      turn.hiaRoute = hia.name.replace(/^hia-/, "");
      turn.hiaTool = hia.hint;
      turn.tokensSaved = Number(hia.result) || 0;
    }
    turns.push(turn);
  }
  return turns;
}
