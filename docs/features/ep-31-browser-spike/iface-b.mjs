// Approach B: the agent-browser native CLI (one process per command, one daemon + browser per --session).
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdirSync, existsSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Recorder } from './recorder.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const EXE = join(here, 'node_modules/@agent-browser/cli-win32-x64-msvc/bin/agent-browser.exe');
const ENV = { ...process.env, AGENT_BROWSER_EXECUTABLE_PATH: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', AGENT_BROWSER_DEFAULT_TIMEOUT: '30000' };
let seq = 0;
export const bRaw = (args) => new Promise((ok, no) => execFile(EXE, args, { env: ENV, maxBuffer: 1 << 26, windowsHide: true, timeout: 60000 }, (e, so, se) => (e ? no(new Error((se || so || e.message).trim())) : ok(so))));

export class B extends Recorder {
  name = 'B';
  constructor(state) { super(); this.s = `spk${process.pid}-${++seq}`; this.state = state; this.boundaries = false; }
  static async create(o = {}) { return new B(o.state ?? null); }
  fork(o) { return B.create(o); }
  run(args) { return bRaw(['--session', this.s, ...(this.boundaries ? ['--content-boundaries'] : []), ...args]); }
  open(url) { return this.rec('open', async () => { await bRaw(['--session', this.s, ...(this.state ? ['--state', this.state] : []), ...(this.dlDir ? ['--download-path', this.dlDir] : []), 'open', url]); }); }
  snap(mode = 'full', opts = {}) { return this.rec('snap', async () => { this.boundaries = !!opts.boundaries; try { return await this.run(mode === 'i' ? ['snapshot', '-i'] : ['snapshot']); } finally { this.boundaries = false; } }); }
  click(ref) { return this.rec('click', () => this.run(['click', '@' + ref])); }
  fillBy(label, text) { return this.rec('fill', () => this.run(['find', 'label', label, 'fill', text])); }
  fill(ref, text) { return this.rec('fill', () => this.run(['fill', '@' + ref, text])); }
  select(ref, label) { return this.rec('select', () => this.run(['select', '@' + ref, '--by', 'label', label])); }
  check(ref) { return this.rec('check', () => this.run(['check', '@' + ref])); }
  press(key) { return this.rec('press', () => this.run(['press', key])); }
  waitText(text) { return this.rec('wait', () => this.run(['wait', '--text', text])); }
  screenshot(path) { return this.rec('screenshot', async () => { mkdirSync(dirname(path), { recursive: true }); await this.run(['screenshot', path]); }); }
  setDownloadDir(d) { this.dlDir = d; }
  // Documented 'download <ref> <path>' is canceled on this setup; fallback = plain click, the file lands in --download-path.
  async download(ref, path) {
    mkdirSync(dirname(path), { recursive: true });
    try { await this.rec('download', () => this.run(['download', '@' + ref, path]).then(() => undefined)); return; } catch (e) { this.dlCmdError = e.message; }
    await this.click(ref); // fallback: the file lands in --download-path under its own name
    const landed = join(this.dlDir, 'report.csv');
    for (let i = 0; i < 40 && !existsSync(landed); i++) await new Promise((r) => setTimeout(r, 100));
    if (landed !== path) renameSync(landed, path);
  }
  saveState(path) { return this.rec('saveState', async () => { mkdirSync(dirname(path), { recursive: true }); await this.run(['state', 'save', path]); }); }
  close() { return this.rec('close', () => this.run(['close'])); }
}

