// The country decides the language and the local number. Detection must work and fail safe to English.
const test = require('node:test');
const assert = require('node:assert');
const { detect, COUNTRY_LANG } = require('../src/geo');
const SAY = require('../strings/say.json');

const req = (headers = {}) => ({ headers, socket: { remoteAddress: '8.8.8.8' } });
const url = q => new URL('http://x/api/geo' + q);

test('country from the host header (Cloudflare) picks the language', async () => {
  const g = await detect(req({ 'cf-ipcountry': 'MX' }), url(''));
  assert.strictEqual(g.country, 'MX');
  assert.strictEqual(g.code, 'es');
  assert.strictEqual(g.source, 'host');
});

test('test overrides: ?country and ?lang', async () => {
  assert.strictEqual((await detect(req(), url('?country=BR'))).code, 'pt');
  assert.strictEqual((await detect(req({ 'cf-ipcountry': 'BR' }), url('?lang=fr'))).code, 'fr');
});

test('unmapped country falls back to English', async () => {
  const g = await detect(req({ 'cf-ipcountry': 'US' }), url(''));
  assert.strictEqual(g.code, 'en');
});

test('no country at all: browser language, never a crash', async () => {
  const real = global.fetch;
  global.fetch = async () => { throw new Error('offline'); };
  try {
    const g = await detect(req({ 'accept-language': 'pt-BR,pt;q=0.9' }), url(''));
    assert.strictEqual(g.code, 'pt');
    assert.strictEqual(g.source, 'browser');
  } finally { global.fetch = real; }
});

test('main countries map to a language we have', () => {
  for (const c of ['BR', 'PT', 'ES', 'MX', 'AR', 'CO', 'FR', 'DE', 'IT', 'JP', 'CN', 'TW', 'TH', 'SA', 'IL', 'IN', 'ID', 'VN', 'TR', 'RU']) {
    assert.ok(SAY[COUNTRY_LANG[c]], `${c} -> ${COUNTRY_LANG[c]} has no translation`);
  }
  assert.strictEqual(COUNTRY_LANG.TW, 'zh-TW');
});
