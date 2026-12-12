// Checks the deployed page at PAGE_URL (from .env) or LIVE_URL. Only runs with: npm run test:live
// Note: each run adds a page_view line to the production log.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { ROOT } = require('./helpers');
const env = { ...require('../src/env').read(path.join(ROOT, '.env')), ...process.env };
const BASE = process.env.LIVE && (env.LIVE_URL || env.PAGE_URL || '').replace(/\/$/, '');
const skip = !BASE && 'run with npm run test:live and PAGE_URL in .env';

test('live page is up and has the plan ID', { skip }, async () => {
  const r = await fetch(BASE + '/');
  assert.strictEqual(r.status, 200);
  assert.ok((await r.text()).includes(env.PLAN_ID));
});

test('live country detection and translations', { skip }, async () => {
  const g = await (await fetch(BASE + '/api/geo?country=MX')).json();
  assert.strictEqual(g.code, 'es');
  const say = await (await fetch(BASE + '/strings/say.json')).json();
  assert.ok(say.pt && say.es && say.en);
});
