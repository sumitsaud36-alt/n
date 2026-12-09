// Pegboard: zero-dependency server. Node's built-in SQLite does the data work.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const ROOT = import.meta.dirname;
const PUBLIC = join(ROOT, 'public');
const DB_FILE = join(ROOT, 'pegboard.db');
const PORT = process.env.PORT || 3000;

const fresh = !existsSync(DB_FILE);
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON');
if (fresh) {
  db.exec(readFileSync(join(ROOT, 'db/schema.sql'), 'utf8'));
  db.exec(readFileSync(join(ROOT, 'db/seed.sql'), 'utf8'));
  console.log('Created pegboard.db with sample data');
}

const q = {
  tools: db.prepare(`SELECT * FROM tool_status
                     WHERE (name LIKE ? OR category LIKE ?) AND (? = '' OR category = ?)
                     ORDER BY category, name`),
  members: db.prepare('SELECT id, name, street FROM members ORDER BY name'),
  stats: db.prepare(`SELECT
      (SELECT COUNT(*) FROM tools) AS total,
      (SELECT COUNT(*) FROM tool_status WHERE status != 'in') AS out,
      (SELECT COUNT(*) FROM tool_status WHERE status = 'overdue') AS overdue,
      (SELECT COALESCE(SUM(late_fee_cents),0) FROM loans) AS fees_cents,
      (SELECT COUNT(*) FROM loans) AS loans_total`),
  categories: db.prepare('SELECT DISTINCT category FROM tools ORDER BY category'),
  checkout: db.prepare(`INSERT INTO loans (tool_id, member_id, due_on)
                        VALUES (?, ?, date('now', '+' || ? || ' days'))`),
  giveBack: db.prepare(`UPDATE loans SET returned_on = date('now')
                        WHERE id = ? AND returned_on IS NULL`),
  loan: db.prepare('SELECT late_fee_cents FROM loans WHERE id = ?'),
};

const send = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};
const readBody = (req) => new Promise((ok) => {
  let s = '';
  req.on('data', (c) => (s += c));
  req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch { ok({}); } });
});

async function api(req, res, url) {
  const { pathname, searchParams } = url;
  if (req.method === 'GET' && pathname === '/api/tools') {
    const text = `%${searchParams.get('q') || ''}%`;
    const cat = searchParams.get('category') || '';
    return send(res, 200, q.tools.all(text, text, cat, cat));
  }
  if (req.method === 'GET' && pathname === '/api/members') return send(res, 200, q.members.all());
  if (req.method === 'GET' && pathname === '/api/stats') {
    return send(res, 200, { ...q.stats.get(), categories: q.categories.all().map((r) => r.category) });
  }
  if (req.method === 'POST' && pathname === '/api/loans') {
    const { tool_id, member_id, days } = await readBody(req);
    if (![tool_id, member_id].every(Number.isInteger) || !(days >= 1 && days <= 30)) {
      return send(res, 400, { error: 'Pick a member and a loan length of 1 to 30 days.' });
    }
    try {
      q.checkout.run(tool_id, member_id, Math.floor(days));
      return send(res, 201, { ok: true });
    } catch (e) {
      if (/UNIQUE/.test(e.message)) return send(res, 409, { error: 'Someone just checked this tool out.' });
      return send(res, 400, { error: 'That tool or member does not exist.' });
    }
  }
  const m = pathname.match(/^\/api\/loans\/(\d+)\/return$/);
  if (req.method === 'POST' && m) {
    const info = q.giveBack.run(Number(m[1]));
    if (!info.changes) return send(res, 404, { error: 'That loan is already closed.' });
    return send(res, 200, { fee_cents: q.loan.get(Number(m[1])).late_fee_cents });
  }
  send(res, 404, { error: 'Not found' });
}

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    try { return await api(req, res, url); }
    catch (e) { console.error(e); return send(res, 500, { error: 'Server error' }); }
  }
  const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!file.startsWith(PUBLIC) || !existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`Pegboard running at http://localhost:${PORT}`));
