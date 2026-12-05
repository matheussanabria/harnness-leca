// @ts-check
// usage.observed body for engines billed through a direct HTTP API (today: Gemini on Google AI Studio). Those calls
// leave no local transcript to ingest, so the chat run publishes the counters the API returned. Metadata only.
const { costOf } = require("./usage-cost");

const API_PROVIDERS = Object.freeze({ gemini: "google" });

/**
 * @param {any} usage `{ model, tokens }` from the engine onDone; anything else yields null
 * @param {{ engine: string, runId: string, sessionKey: string, host: string, at?: string }} ctx
 * @returns {Record<string, any> | null} body for ingestEvent
 */
function toApiUsageEvent(usage, ctx) {
  const provider = API_PROVIDERS[/** @type {keyof typeof API_PROVIDERS} */ (ctx.engine)];
  if (!provider || !usage?.tokens || typeof usage.model !== "string") return null;
  const at = ctx.at || new Date().toISOString();
  const { model, tokens } = usage;
  return {
    type: "usage.observed",
    at,
    source: { provider: ctx.engine, kind: "api" },
    trust: "observed",
    relation: "native",
    sessionId: `${ctx.engine}:${ctx.sessionKey}`,
    runId: ctx.runId,
    engineInstanceId: `${ctx.engine}@${ctx.host}`.slice(0, 200),
    idempotencyKey: `usage|${ctx.engine}|${ctx.runId}`,
    payload: {
      callId: ctx.runId,
      provider,
      model,
      tokens,
      cost: costOf({ provider, model, tokens, at }),
      semantics: "final",
      quality: "api",
      engine: ctx.engine,
      sidechain: false,
    },
  };
}

module.exports = { toApiUsageEvent };
