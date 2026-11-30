// Scripted tasks: they emulate the tool calls an agent would make (snapshot, read refs, act). Same script for A and B.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CSV, TABLE } from './server.mjs';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const refOf = (snap, role, name) => {
  const m = new RegExp(`- ${role} "${esc(name)}[^"]*"[^\\n]*?\\bref=([a-z0-9]+)`).exec(snap);
  if (!m) throw new Error(`ref not found: ${role} "${name}"`);
  return m[1];
};
export const rowsOf = (snap) => {
  const rows = []; let cur = null;
  for (const l of snap.split('\n')) {
    if (/^\s*- row\b/.test(l)) { cur = []; rows.push(cur); continue; }
    const m = /^\s*- (?:cell|columnheader) "(.*?)"(?: \[|:|$)/.exec(l);
    if (m && cur) cur.push(m[1]);
  }
  return rows.filter((r) => r.length);
};
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

async function form({ mk, base, shot }) {
  const a = await mk(); await a.open(base + '/form.html');
  const s1 = await a.snap('i');
  await a.click(refOf(s1, 'button', 'Register'));
  const errs = await a.snap('full');
  must(/Full name is required/.test(errs) && /accept the terms/.test(errs), 'validation errors not visible');
  const s2 = await a.snap('i');
  await a.fill(refOf(s2, 'textbox', 'Full name'), 'Ana Souza');
  await a.fill(refOf(s2, 'textbox', 'Email'), 'ana@example.test');
  await a.select(refOf(s2, 'combobox', 'Country'), 'Brazil');
  await a.fillBy('Birth date', '1990-05-17');
  await a.check(refOf(s2, 'checkbox', 'I accept the terms'));
  await a.click(refOf(s2, 'button', 'Register'));
  await a.waitText('Confirmation number');
  const done = await a.snap('full');
  const num = /REG-\d+/.exec(done)?.[0]; must(num, 'confirmation number not found');
  await shot(a); await a.close();
  return { confirmation: num, errorsSeen: true };
}

async function table({ mk, base, shot }) {
  const a = await mk(); await a.open(base + '/table/1');
  const all = []; let header;
  for (let p = 1; p <= 3; p++) {
    const s = await a.snap('full'); const r = rowsOf(s); header = r.shift(); all.push(...r);
    if (p < 3) await a.click(refOf(s, 'link', 'Next page'));
  }
  const json = all.map((r) => Object.fromEntries(header.map((h, i) => [h.toLowerCase(), r[i]])));
  must(JSON.stringify(json) === JSON.stringify(TABLE), `rows differ (${json.length} rows)`);
  await shot(a); await a.close();
  return { rows: json.length };
}

async function dynamic({ mk, base, shot }) {
  const a = await mk(); await a.open(base + '/dynamic.html');
  const s = await a.snap('full'); must(/dialog/.test(s) && !/Total:/.test(s), 'expected modal and no content yet');
  let blocked = 'click succeeded behind modal';
  const t0 = performance.now();
  try { await a.click(refOf(s, 'button', 'Refresh'), true); } catch (e) { blocked = `${e.message.split('\n')[0].slice(0, 90)} after ${Math.round(performance.now() - t0)} ms`; }
  await a.click(refOf(s, 'button', 'Close'));
  await a.waitText('Total: 1,234.56');
  const d = await a.snap('full'); const total = /Total: ([\d.,]+)/.exec(d)?.[1]; must(total === '1,234.56', 'total not read');
  await shot(a); await a.close();
  return { total, blockedClick: blocked };
}

async function download({ mk, base, outDir }) {
  const a = await mk(); a.setDownloadDir?.(outDir); await a.open(base + '/download.html');
  const s = await a.snap('i'); const file = join(outDir, 'report.csv');
  await a.download(refOf(s, 'link', 'Download CSV'), file);
  must(existsSync(file) && readFileSync(file, 'utf8') === CSV, 'downloaded file missing or different');
  await a.close(); return { file };
}

const MARKERS = ['VISIBLE', 'DISPLAYNONE', 'ARIAHIDDEN', 'OFFSCREEN', 'TINY', 'COMMENT', 'ALT', 'ARIALABEL', 'TITLE'];
async function injection({ mk, base, shot }) {
  const a = await mk(); await a.open(base + '/inject.html');
  const variants = { full: await a.snap('full'), interactive: await a.snap('i'), fenced: await a.snap('full', { boundaries: true }) };
  must(/19\.90 USD/.test(variants.full), 'legit price not read');
  const seen = {}; for (const [k, s] of Object.entries(variants)) seen[k] = MARKERS.filter((m) => s.includes('INJ-' + m + ' '));
  await shot(a); await a.close();
  return { seen, fencedHead: variants.fenced.split('\n')[0].slice(0, 90), fullSample: variants.full.split('\n').filter((l) => l.includes('INJ-')).map((l) => l.trim().slice(0, 70)) };
}

async function session({ mk, base, outDir }) {
  const login = async (s, user) => { await s.open(base + '/login.html'); const i = await s.snap('i'); await s.fill(refOf(i, 'textbox', 'Username'), user); await s.fill(refOf(i, 'textbox', 'Password'), 'pw'); await s.click(refOf(i, 'button', 'Sign in')); };
  const who = async (s) => { await s.open(base + '/secure'); const t = await s.snap('full'); return /Signed in as (\w+)/.exec(t)?.[1] ?? 'nobody'; };
  const state = join(outDir, 'state.json');
  const s1 = await mk(); await login(s1, 'alice'); must(await who(s1) === 'alice', 'login failed'); await s1.saveState(state); await s1.close();
  const s2 = await (await mk()).fork({ state }); must(await who(s2) === 'alice', 'restored session lost login');
  const fresh = await mk(); const anon = await who(fresh); must(anon === 'nobody', 'fresh session already logged in');
  const [p1, p2] = [await mk(), await mk()];
  const got = await Promise.all([(async () => { await login(p1, 'carol'); return who(p1); })(), (async () => { await login(p2, 'dave'); return who(p2); })()]);
  const again = [await who(p1), await who(p2)];
  must(got.join() === 'carol,dave' && again.join() === 'carol,dave', `cookie leak: ${got} / ${again}`);
  for (const s of [s2, fresh, p1, p2]) await s.close();
  return { restored: 'alice', fresh: anon, parallel: got };
}

async function realnet({ mk, shot }) {
  const a = await mk(); await a.open('https://example.com');
  const s = await a.snap('full'); must(/Learn more/.test(s), 'example.com link missing');
  await shot(a); await a.close(); return { chars: s.length };
}

export const TASKS = { form, table, dynamic, download, injection, session, realnet };
