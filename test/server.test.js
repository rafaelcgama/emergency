// Runs the real server on a free port with a temporary log folder.
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT } = require('./helpers');
const { verify } = require('../src/log');
const SAMPLE = require('../src/env').read(path.join(ROOT, 'profiles/example/details.env'));

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const LOG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-logs-'));
let srv;

test.before(async () => {
  srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, ...SAMPLE, PROFILE: '', PORT: String(PORT), LOG_DIR }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(BASE + '/healthz')).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});
test.after(() => { srv && srv.kill(); fs.rmSync(LOG_DIR, { recursive: true, force: true }); });

test('page, script, styles and strings are served', async () => {
  for (const [p, type] of [['/', 'text/html'], ['/app.js', 'javascript'], ['/style.css', 'text/css'], ['/strings/say.json', 'json']]) {
    const r = await fetch(BASE + p);
    assert.strictEqual(r.status, 200, p);
    assert.match(r.headers.get('content-type'), new RegExp(type), p);
  }
  const page = await (await fetch(BASE + '/')).text();
  assert.ok(page.includes(SAMPLE.PLAN_ID) && page.includes(SAMPLE.PATIENT_NAME));
  assert.doesNotMatch(page, /\{\{[A-Z_]+\}\}/);
});

test('/api/geo and /api/countries', async () => {
  const g = await (await fetch(BASE + '/api/geo?country=MX')).json();
  assert.strictEqual(g.code, 'es');
  const c = await (await fetch(BASE + '/api/countries')).json();
  assert.strictEqual(c.BR, 'pt');
});

test('page opens and taps are logged with an intact hash chain', async () => {
  await fetch(BASE + '/api/geo?country=BR');
  const r = await fetch(BASE + '/api/event', { method: 'POST', body: JSON.stringify({ type: 'call_tap', detail: 'tel:+15550100001' }) });
  assert.strictEqual(r.status, 204);
  await fetch(BASE + '/api/event', { method: 'POST', body: JSON.stringify({ type: 'not_allowed' }) });
  await fetch(BASE + '/api/event', { method: 'POST', body: 'garbage' });
  const text = fs.readFileSync(path.join(LOG_DIR, 'events.jsonl'), 'utf8');
  const types = text.trim().split('\n').map(l => JSON.parse(l).type);
  assert.ok(types.includes('page_view'));
  assert.ok(types.includes('call_tap'));
  assert.ok(!types.includes('not_allowed'));
  assert.deepStrictEqual(verify(text).ok, true);
});

test('editing an old log line is detected', () => {
  const text = fs.readFileSync(path.join(LOG_DIR, 'events.jsonl'), 'utf8');
  const lines = text.trim().split('\n');
  const e = JSON.parse(lines[0]); e.country = 'XX'; lines[0] = JSON.stringify(e);
  assert.strictEqual(verify(lines.join('\n')).ok, false);
  assert.strictEqual(verify(text.trim().split('\n').slice(1).join('\n')).ok, false, 'deleting the first line is detected');
});

test('unknown paths are 404', async () => {
  assert.strictEqual((await fetch(BASE + '/nope')).status, 404);
});
