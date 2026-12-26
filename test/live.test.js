// Checks the online page of the PROFILE in .env, of someone else (PROFILE=maria npm run test:live) or at LIVE_URL.
// Note: each run adds a page_view line to the production log.
const test = require('node:test');
const assert = require('node:assert');
const env = process.env.LIVE ? require('../src/profile').open().env : {};
const BASE = process.env.LIVE && (process.env.LIVE_URL || env.PAGE_URL || '').replace(/\/$/, '');
const skip = !BASE && 'run with npm run test:live, for a profile that has a PAGE_URL';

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
