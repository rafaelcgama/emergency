// The page and the card must give a stranger the right numbers and IDs to reach the insurer.
// Rendered with the sample details in profiles/example, so the tests never need anyone's real data.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { ROOT, read, digits } = require('./helpers');
const { read: readEnv } = require('../src/env');
const config = require('../src/config');
const render = require('../src/page');
const { localNumbers } = require('../src/profile');

const SAY = JSON.parse(read('strings/say.json'));
const ENV = { ...readEnv(path.join(ROOT, 'profiles/example/details.env')), PAGE_URL: 'https://emergency.example.com' };
const LOCAL = localNumbers(ENV);
const cfg = config.fromEnv(ENV, LOCAL, read('data/insurer-email.txt'));
const html = render.page(read('templates/page.html'), cfg, SAY);
const card = render.card(read('card/card.template.html'), cfg, SAY);
const app = read('public/app.js');

test('the example profile fills every placeholder', () => {
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(card, /\{\{[A-Z_]+\}\}/);
  assert.ok(cfg.contacts.length >= 1 && cfg.emails.length >= 1 && cfg.backups.length >= 1);
});

test('page shows plan ID, main number, blood type, allergy and the deadline', () => {
  for (const s of [ENV.PLAN_ID, ENV.INSURER_PHONE, ENV.BLOOD_TYPE, ENV.ALLERGY, ENV.PATIENT_NAME]) assert.ok(html.includes(s), s);
  assert.ok(html.includes(`within ${ENV.NOTIFY_HOURS} hours`));
  assert.ok(html.includes(`(${ENV.INSURER_NAME})`));
});

test('data/insurer-email.txt: has a subject and a message, says who the patient is, and every {{...}} is known', () => {
  const { subject, body } = cfg.email;
  assert.ok(subject && body, 'a "Subject:" line, then the message');
  for (const k of ['PATIENT_NAME', 'PLAN_ID']) assert.ok((subject + body).includes(ENV[k]), `the email has the ${k}`);
  assert.doesNotMatch(subject + body, /\{\{|\}\}/);
});

// With its own wording, so these pass whatever anyone writes in data/insurer-email.txt
test('email to the insurer: notes stay out, each ______ is a box, and the button opens the whole email', () => {
  const text = '# a note\nWritten for: Acme\nSubject: Help {{NAME}} & co\n\nTo {{INSURER}}, plan {{PLAN}}:\n\nCity and country: ______\nRoom: ____ Floor: ___ (if known)\n<b>Bye</b>\n';
  const c = config.fromEnv({ ...ENV, INSURER_NAME: 'Acme' }, LOCAL, text);
  assert.strictEqual(c.email.writtenFor, 'Acme');
  assert.strictEqual(c.email.subject, `Help ${ENV.PATIENT_NAME} & co`);
  assert.strictEqual(c.email.body, `To Acme, plan ${ENV.PLAN_ID}:\n\nCity and country: ______\nRoom: ____ Floor: ___ (if known)\n<b>Bye</b>`);

  const page = render.page(read('templates/page.html'), c, SAY);
  const shown = page.match(/<div class="body"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.strictEqual(shown.match(/<label>[^<]+(<small.*?<\/small>)?<textarea/g).length, 3, 'one box for each blank, with its label');
  assert.ok(shown.includes('data-t="s2where"'), 'a label that strings/say.json has is shown in the reader\'s language too');
  assert.ok(shown.includes('&lt;b&gt;Bye') && !shown.includes('<b>'), 'escaped');

  const link = new URL(page.match(/id="send" href="([^"]+)"/)[1].replace(/&amp;/g, '&'));
  assert.strictEqual(link.protocol + link.pathname, 'mailto:' + c.emails.join(','));
  assert.strictEqual(link.searchParams.get('subject'), c.email.subject);
  assert.strictEqual(link.searchParams.get('body'), c.email.body.replace(/\n/g, '\r\n'));
});

test('what is typed in the email is not logged', () => {
  assert.match(app, /getAttribute\('href'\)\.split\('\?'\)\[0\]/, 'the log gets only who the email is for');
});

test('the page shows every contact, and the card the first 4', () => {
  const env = { ...ENV };
  for (let i = 1; i <= 6; i++) env['CONTACT_' + i] = `Person ${i} | friend | +1 555 010 020${i} | p${i}@example.com`;
  const c = config.fromEnv(env, LOCAL, ''), page = render.page(read('templates/page.html'), c, SAY), printed = render.card(read('card/card.template.html'), c, SAY);
  for (let i = 1; i <= 6; i++) {
    assert.ok(page.includes(`>+1 555 010 020${i}</a>`) && page.includes(`mailto:p${i}@example.com`), 'page: ' + i);
    assert.strictEqual(printed.includes('Person ' + i), i <= 4, 'card: ' + i);
  }
});

test('page carries the browser config, safely escaped', () => {
  const m = html.match(/<script id="cfg" type="application\/json">([\s\S]*?)<\/script>/);
  const c = JSON.parse(m[1]);
  assert.strictEqual(c.plan, ENV.PLAN_ID);
  assert.deepStrictEqual(c.local.numbers, LOCAL.numbers);
  const evil = render.page(read('templates/page.html'), config.fromEnv({ ...ENV, PATIENT_NAME: '</script><b>x' }, LOCAL), SAY);
  assert.ok(!evil.includes('</script><b>x'));
});

test('every tel: link dials the number it shows', () => {
  const links = [...html.matchAll(/<a[^>]*href="tel:([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.strictEqual(links.length, 1 + cfg.backups.length + cfg.contacts.length);
  for (const [, href, text] of links) {
    assert.strictEqual(digits(href), digits(text.replace(/<[^>]+>/g, '')), `tel:${href} shows "${text}"`);
  }
});

test('family contacts are on the page with working links and translated relations', () => {
  for (const c of cfg.contacts) {
    assert.ok(html.includes(c.phone), c.phone);
    assert.ok(html.includes(`tel:${digits(c.phone)}`), `tel link for ${c.phone}`);
    assert.ok(html.includes(`mailto:${c.email}`), c.email);
    assert.ok(html.includes(`data-t="${c.relation}"`), c.relation);
  }
});

test('page lists all insurer email addresses; app.js has no personal data', () => {
  for (const e of cfg.emails) assert.ok(html.includes(`<code>${e}</code>`), e);
  assert.doesNotMatch(app, /@\w+\.(com|org|net)|\+\d{2}/, 'app.js must get emails and numbers from the config');
});

test('every language has every text the page and app.js use, with the same placeholders', () => {
  const used = new Set([
    ...[...html.matchAll(/data-t(?:ph)?="([^"]+)"/g)].map(m => m[1]),   // page elements
    ...[...app.matchAll(/\btr\('(\w+)'/g)].map(m => m[1]),              // texts app.js shows
    ...[...app.matchAll(/key: '(\w+)'/g)].map(m => m[1]),                // notes under the country list
    ...[...app.matchAll(/copy\(this, [^;]*?'(\w+)'\)/g)].map(m => m[1]),  // copy confirmations
    'copyfail', 'title', 'localnum', 'localnumpaid'
  ]);
  const en = SAY.en;
  for (const k of used) assert.ok(en[k] && en[k].trim(), `strings/say.json has no English text for "${k}"`);
  assert.strictEqual(Object.keys(SAY).length, 33);
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(' ');
  for (const [lang, t] of Object.entries(SAY)) {
    assert.deepStrictEqual(Object.keys(t).sort(), Object.keys(en).sort(), `${lang} has the same keys as English`);
    for (const k of Object.keys(en)) {
      assert.ok(t[k] && t[k].trim(), `${lang} is missing "${k}"`);
      assert.strictEqual(ph(t[k]), ph(en[k]), `${lang} "${k}" keeps the placeholders ${ph(en[k])}`);
    }
    assert.ok(t.why.includes('{hours}'), `${lang}: contact deadline`);
    assert.ok(t.intro.includes('{insurer}'), `${lang}: insurer name`);
    assert.ok(!('allergyv' in t), `${lang}: allergy belongs in the profile`);
  }
});

test('app.js has no English text of its own (it all comes from strings/say.json)', () => {
  const code = app.replace(/\/\/.*$/gm, '');
  for (const s of ['Message copied', 'Addresses copied', 'Copy failed', 'Test mode', 'IP address', 'Choose your country', 'Google Translate', 'translation for', 'Plan ID']) {
    assert.ok(!code.includes(s), `app.js still says "${s}"`);
  }
});

test('everything app.js looks for is on the page', () => {
  for (const [, id] of app.matchAll(/\$\('#([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('local numbers: normal country names, in any language the page has, with one number or more', () => {
  const { numbers, tollFree } = localNumbers({ LOCAL_NUMBER_10: 'スペイン | +34 1', LOCAL_NUMBER_2: 'costa rica | +506 1, +506 2', LOCAL_NUMBER_3: 'México|+52 1', LOCAL_NUMBER_4: '' });
  assert.deepStrictEqual(Object.entries(numbers), [['CR', ['+506 1', '+506 2']], ['MX', ['+52 1']], ['ES', ['+34 1']]], 'in the order of the file');
  assert.strictEqual(tollFree, false);
  assert.strictEqual(localNumbers({ LOCAL_NUMBERS_FREE: 'yes' }).tollFree, true);
  const example = Object.values(LOCAL.numbers).flat();
  assert.ok(example.length && example.every(n => /^\+[\d ()]+$/.test(n)));
  const none = render.card(read('card/card.template.html'), config.fromEnv(ENV, localNumbers({}), ''), SAY);
  assert.ok(!none.includes('LOCAL'), 'an insurer without local numbers leaves no empty title on the card');
});

test('card has the essentials for use without internet', () => {
  const text = card.replace(/<[^>]+>/g, ' ');
  for (const s of [ENV.PLAN_ID, ENV.INSURER_PHONE, ENV.NOTIFY_HOURS, ENV.BLOOD_TYPE, ENV.ALLERGY.toUpperCase(), ENV.PATIENT_NAME.toUpperCase(), cfg.dobShort.toUpperCase(), 'emergency.example.com']) {
    assert.ok(text.includes(s), `card is missing "${s}"`);
  }
  for (const c of cfg.contacts) assert.ok(digits(text).includes(digits(c.phone).slice(1)), `card is missing ${c.phone}`);
  for (const e of cfg.emails) assert.ok(text.includes(e), `card is missing ${e}`);
  const nums = Object.values(LOCAL.numbers).flat();
  for (const n of nums) assert.ok(digits(text).includes(digits(n).slice(1)), `card is missing local number ${n}`);
  assert.ok(card.includes('src="qr.svg"'));
});
