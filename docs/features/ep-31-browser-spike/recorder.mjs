// Shared call recorder: every agent-facing operation is one "tool call" with a wall time and, for snapshots, a size.
export class Recorder {
  constructor() { this.calls = []; }
  async rec(op, fn) {
    const t0 = performance.now();
    try { const r = await fn(); this.calls.push({ op, ms: performance.now() - t0, chars: typeof r === 'string' && op === 'snap' ? r.length : undefined }); if (op === 'open') this.firstOpenAt ??= performance.now(); return r; }
    catch (e) { this.calls.push({ op, ms: performance.now() - t0, err: String(e.message).split('\n')[0] }); throw e; }
  }
}

