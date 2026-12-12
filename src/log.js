// Append-only activity log (logs/events.jsonl), one JSON object per line.
// Each line stores the hash of the previous line, so editing or deleting an old line breaks the chain.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { clientIp } = require('./geo');

const DIR = process.env.LOG_DIR || path.join(__dirname, '..', 'logs');
const FILE = path.join(DIR, 'events.jsonl');
const EVENTS = new Set(['call_tap', 'email_tap', 'copy_email', 'copy_addresses', 'country_change', 'typed_search', 'english']);

let prev = '0'.repeat(64);
try {
  const lines = fs.readFileSync(FILE, 'utf8').trim().split('\n');
  prev = JSON.parse(lines[lines.length - 1]).hash || prev;
} catch {}

function record(type, req, extra) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const e = { t: new Date().toISOString(), type, ip: clientIp(req), ua: String(req.headers['user-agent'] || '').slice(0, 200), ...extra, prev };
    e.hash = crypto.createHash('sha256').update(JSON.stringify(e)).digest('hex');
    fs.appendFileSync(FILE, JSON.stringify(e) + '\n');
    prev = e.hash;
  } catch (err) { console.error('log failed', err.message); }
}

// Check a log: every line's hash must match its content and point to the line before.
// Returns {ok: true, count} or {ok: false, line, reason}. Line numbers start at 1.
function verify(text) {
  let prevHash = '0'.repeat(64), n = 0;
  let lines = String(text).split('\n');
  if (String(text).trim().startsWith('[')) {
    // output of: wrangler d1 execute emergency-logs --remote --json --command "select data from events order by id"
    lines = JSON.parse(text).flatMap(r => (r.results || []).map(x => x.data));
  }
  for (const raw of lines) {
    if (!raw.trim()) continue;
    n++;
    let e;
    try { e = JSON.parse(raw); } catch { return { ok: false, line: n, reason: 'not JSON' }; }
    const { hash, ...rest } = e;
    if (rest.prev !== prevHash) return { ok: false, line: n, reason: 'prev does not match the line before' };
    if (crypto.createHash('sha256').update(JSON.stringify(rest)).digest('hex') !== hash) return { ok: false, line: n, reason: 'hash does not match the content' };
    prevHash = hash;
  }
  return { ok: true, count: n };
}

module.exports = { record, verify, EVENTS };

// node src/log.js verify [file]  -> checks logs/events.jsonl (or the file given)
if (require.main === module && process.argv[2] === 'verify') {
  const r = verify(fs.readFileSync(process.argv[3] || FILE, 'utf8'));
  console.log(r.ok ? `OK: ${r.count} lines, chain intact` : `BROKEN at line ${r.line}: ${r.reason}`);
  process.exit(r.ok ? 0 : 1);
}
