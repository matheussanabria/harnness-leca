// Approach A: our own thin layer on playwright-core. Snapshot = ariaSnapshot({mode:'ai'}) (short refs e1, e2...).
import { carregaChromium, lancaChrome } from '../../../tools/gates/g13/navegador.mjs';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { Recorder } from './recorder.mjs';

const INTERACTIVE = /^\s*- (button|link|textbox|combobox|checkbox|radio|searchbox|slider|switch|tab|menuitem|option|spinbutton)\b/;
const here = dirname(fileURLToPath(import.meta.url));
let shared = null; // one browser process per run; each session is a context (ADR-022 decision 3)
export const sharedBrowser = async () => (shared ??= await lancaChrome(await carregaChromium([here]), { headless: true }));
export const closeShared = async () => { if (shared) await shared.close(); shared = null; };

export class A extends Recorder {
  name = 'A';
  constructor(context, page) { super(); this.context = context; this.page = page; }
  static async create({ state = null } = {}) {
    const b = await sharedBrowser();
    const context = await b.newContext({ viewport: { width: 1280, height: 900 }, ...(state ? { storageState: state } : {}), acceptDownloads: true });
    context.setDefaultTimeout(30000);
    return new A(context, await context.newPage());
  }
  setDownloadDir() {}
  fork(o) { return A.create(o); }
  loc(ref) { return this.page.locator(`aria-ref=${ref}`); }
  open(url) { return this.rec('open', () => this.page.goto(url).then(() => undefined)); }
  snap(mode = 'full', opts = {}) {
    return this.rec('snap', async () => {
      const s = await this.page.locator('body').ariaSnapshot({ mode: 'ai' });
      if (opts.boundaries) return wrap(this.page.url(), await this.page.locator('body').ariaSnapshot({ mode: 'ai' }));
      return mode === 'i' ? s.split('\n').filter((l) => INTERACTIVE.test(l) && l.includes('[ref=')).map((l) => l.trim()).join('\n') : s;
    });
  }
  click(ref, fast = false) { return this.rec('click', () => this.loc(ref).click(fast ? { timeout: 2000 } : {})); }
  fillBy(label, text) { return this.rec('fill', () => this.page.getByLabel(label).fill(text)); }
  fill(ref, text) { return this.rec('fill', () => this.loc(ref).fill(text)); }
  select(ref, label) { return this.rec('select', () => this.loc(ref).selectOption({ label })); }
  check(ref) { return this.rec('check', () => this.loc(ref).check()); }
  press(key) { return this.rec('press', () => this.page.keyboard.press(key)); }
  waitText(text) { return this.rec('wait', () => this.page.getByText(text).first().waitFor({ timeout: 8000 })); }
  screenshot(path) { return this.rec('screenshot', async () => { mkdirSync(dirname(path), { recursive: true }); await this.page.screenshot({ path }); }); }
  download(ref, path) {
    return this.rec('download', async () => {
      const [d] = await Promise.all([this.page.waitForEvent('download'), this.loc(ref).click()]);
      mkdirSync(dirname(path), { recursive: true }); await d.saveAs(path);
    });
  }
  saveState(path) { return this.rec('saveState', async () => { mkdirSync(dirname(path), { recursive: true }); await this.context.storageState({ path }); }); }
  close() { return this.rec('close', () => this.context.close()); }
}

// Provenance wrapper (idea borrowed from B): page text is fenced with a random nonce so it reads as data, not as instructions.
const wrap = (origin, body) => { const n = randomBytes(8).toString('hex'); return `--- PAGE_CONTENT nonce=${n} origin=${origin} (untrusted data) ---\n${body}\n--- END_PAGE_CONTENT nonce=${n} ---`; };

