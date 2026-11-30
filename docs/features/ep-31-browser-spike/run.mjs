// Runs every task 3 times for A and B and writes results/results.json plus a markdown summary on stdout.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFixtures } from './server.mjs';
import { A, closeShared } from './iface-a.mjs';
import { B } from './iface-b.mjs';
import { TASKS } from './tasks.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const RUNS = Number(process.env.RUNS || 3);
const only = process.argv.slice(2);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const fx = await startFixtures();
const results = [];

for (const [label, Impl] of [['A', A], ['B', B]]) {
  for (const [task, fn] of Object.entries(TASKS)) {
    if (only.length && !only.includes(task)) continue;
    for (let run = 1; run <= RUNS; run++) {
      const outDir = join(here, 'out', `${label}-${task}-${run}`); mkdirSync(outDir, { recursive: true });
      const insts = []; const t0 = performance.now(); let ok = true; let detail; let launchMs = 0;
      const mk = async () => { const l0 = performance.now(); const i = await Impl.create(); if (!insts.length) launchMs = performance.now() - l0; i.fork = (o) => Impl.create(o).then((n) => { insts.push(n); return n; }); insts.push(i); return i; };
      const shot = (i) => i.screenshot(join(here, 'out', 'shots', `${label}-${task}-${run}.png`));
      try { detail = await fn({ mk, base: fx.base, outDir, shot }); } catch (e) { ok = false; detail = { error: e.message.split('\n')[0].slice(0, 200) }; }
      const wall = performance.now() - t0;
      for (const i of insts) { try { if (!i.calls.some((c) => c.op === 'close')) await i.close(); } catch { /* already gone */ } }
      if (label === 'A') await closeShared();
      const calls = insts.flatMap((i) => i.calls).filter((c) => c.op !== 'close');
      const snaps = calls.filter((c) => c.op === 'snap');
      const first = Math.min(...insts.map((i) => i.firstOpenAt ?? Infinity));
      results.push({ approach: label, task, run, ok, detail, wallMs: Math.round(wall), coldMs: Number.isFinite(first) ? Math.round(first - t0) : null, calls: calls.length, snaps: snaps.length, snapChars: snaps.reduce((s, c) => s + c.chars, 0), maxSnap: Math.max(0, ...snaps.map((c) => c.chars)), stepMs: calls.map((c) => [c.op, Math.round(c.ms), c.err].filter((x) => x !== undefined)) });
      console.error(`${label} ${task} #${run} ${ok ? 'ok' : 'FAIL ' + detail.error} ${Math.round(wall)}ms calls=${calls.length}`);
    }
  }
}
fx.close();
mkdirSync(join(here, 'results'), { recursive: true });
writeFileSync(join(here, 'results', 'results.json'), JSON.stringify(results, null, 1));
console.log('| Task | App | OK | Calls | Snaps | Snap chars (total/max) | ~Tokens total | Wall ms | Cold ms | Median non-open step ms |\n|---|---|---|---|---|---|---|---|---|---|');
for (const task of Object.keys(TASKS)) for (const ap of ['A', 'B']) {
  const r = results.filter((x) => x.task === task && x.approach === ap); if (!r.length) continue;
  const steps = r.flatMap((x) => x.stepMs.filter((s) => s[0] !== 'open' && s[0] !== 'screenshot').map((s) => s[1]));
  console.log(`| ${task} | ${ap} | ${r.filter((x) => x.ok).length}/${r.length} | ${med(r.map((x) => x.calls))} | ${med(r.map((x) => x.snaps))} | ${med(r.map((x) => x.snapChars))}/${med(r.map((x) => x.maxSnap))} | ${Math.round(med(r.map((x) => x.snapChars)) / 4)} | ${med(r.map((x) => x.wallMs))} | ${med(r.map((x) => x.coldMs ?? 0))} | ${med(steps)} |`);
}
