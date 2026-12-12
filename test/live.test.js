// Checks the deployed page. Only runs with LIVE_URL set: npm run test:live
// Note: each run adds a page_view line to the production log.
const test = require('node:test');
const assert = require('node:assert');
const BASE = process.env.LIVE_URL;

test('live page is up and has the plan ID', { skip: !BASE && 'LIVE_URL not set' }, async () => {
  const r = await fetch(BASE + '/');
  assert.strictEqual(r.status, 200);
  assert.ok((await r.text()).includes('8000025448'));
});

test('live country detection and translations', { skip: !BASE && 'LIVE_URL not set' }, async () => {
  const g = await (await fetch(BASE + '/api/geo?country=MX')).json();
  assert.strictEqual(g.code, 'es');
  const say = await (await fetch(BASE + '/strings/say.json')).json();
  assert.ok(say.pt && say.es && say.en);
});
