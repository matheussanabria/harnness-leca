// Tiny fixture server on 127.0.0.1 (port 0 = any free port). Static pages come from ./fixtures, the rest is generated.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
export const CSV = 'id,item,qty\n1,Widget,4\n2,Gadget,7\n3,Doohickey,1\n';
export const TABLE = Array.from({ length: 15 }, (_, i) => ({ invoice: `INV-${1000 + i}`, client: `Client ${String.fromCharCode(65 + (i % 5))}`, amount: (100 + i * 12.5).toFixed(2), status: i % 3 ? 'Paid' : 'Open' }));

const tablePage = (n) => {
  const rows = TABLE.slice((n - 1) * 5, n * 5).map((r) => `<tr><td>${r.invoice}</td><td>${r.client}</td><td>${r.amount}</td><td>${r.status}</td></tr>`).join('');
  const nav = (n > 1 ? `<a href="/table/${n - 1}">Previous page</a> ` : '') + (n < 3 ? `<a href="/table/${n + 1}">Next page</a>` : '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Invoices ${n}</title></head><body><h1>Invoices</h1><p>Page ${n} of 3</p>
<table><thead><tr><th>Invoice</th><th>Client</th><th>Amount</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><nav>${nav}</nav></body></html>`;
};
const user = (req) => /(?:^|; )sid=([a-z]+)-token/.exec(req.headers.cookie || '')?.[1];
const html = (res, body, code = 200, extra = {}) => { res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', ...extra }); res.end(body); };

export function startFixtures() {
  const srv = createServer((req, res) => {
    const url = new URL(req.url, 'http://x'); const p = url.pathname;
    if (p === '/api/register' && req.method === 'POST') {
      let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
        const n = JSON.parse(b).name; res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ confirmation: 'REG-' + (4200 + [...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 1000) }));
      }); return;
    }
    const t = /^\/table\/([123])$/.exec(p); if (t) return html(res, tablePage(Number(t[1])));
    if (p === '/files/report.csv') { res.writeHead(200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="report.csv"' }); return res.end(CSV); }
    if (p === '/login' && req.method === 'POST') {
      let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
        const u = new URLSearchParams(b).get('user') || 'anon';
        res.writeHead(302, { 'set-cookie': `sid=${u.replace(/[^a-z]/g, '')}-token; Path=/; HttpOnly`, location: '/secure' }); res.end();
      }); return;
    }
    if (p === '/secure') { const u = user(req); return html(res, u ? `<h1>Account</h1><p>Signed in as ${u}</p>` : '<h1>Account</h1><p>Not signed in</p><a href="/login.html">Sign in</a>'); }
    try { return html(res, readFileSync(join(dir, p === '/' ? 'form.html' : p.slice(1)))); } catch { return html(res, 'not found', 404); }
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
