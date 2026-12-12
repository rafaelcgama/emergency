// The page and the card must give a stranger the right numbers and IDs to reach the insurer.
const test = require('node:test');
const assert = require('node:assert');
const { read, digits } = require('./helpers');

const html = read('public/index.html');
const app = read('public/app.js');
const card = read('card/card.html');
const SAY = JSON.parse(read('strings/say.json'));

const PLAN = '8000025448';
const MAIN = '+1 855 276 8864';
const FAMILY = ['+55 (48) 98493-9385', '+55 (48) 98498-3887', '+1 (347) 504-3988', '+55 (12) 99623-3283'];
const EMAILS = ['rhnotify@safetywing.com', 'rhpreapproval@safetywing.com', 'rhclaims@safetywing.com', 'remotehealthclaims@safetywing.com'];

test('page shows plan ID, main number, blood type and allergy', () => {
  assert.ok(html.includes(PLAN));
  assert.ok(html.includes(MAIN));
  assert.ok(html.includes('A+'));
  assert.match(html, /Aspirin/);
});

test('every tel: link dials the number it shows', () => {
  const links = [...html.matchAll(/<a[^>]*href="tel:([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.ok(links.length >= 8, 'expected phone links');
  for (const [, href, text] of links) {
    assert.strictEqual(digits(href), digits(text.replace(/<[^>]+>/g, '')), `tel:${href} shows "${text}"`);
  }
});

test('family contacts are on the page with working links', () => {
  for (const n of FAMILY) {
    assert.ok(html.includes(n), n);
    assert.ok(html.includes(`tel:${digits(n)}`), `tel link for ${n}`);
  }
});

test('page lists all four insurer email addresses and the copy button copies them', () => {
  for (const e of EMAILS) {
    assert.ok(html.includes(e), e);
    assert.ok(app.includes(e), `copy button: ${e}`);
  }
  assert.match(html, /Plan ID 8000025448/, 'email template has the plan ID');
});

test('every language has every text the page uses', () => {
  const keys = [...new Set([...html.matchAll(/data-t="([^"]+)"/g)].map(m => m[1]))];
  assert.ok(keys.length > 20);
  assert.strictEqual(Object.keys(SAY).length, 33);
  for (const [lang, t] of Object.entries(SAY)) {
    for (const k of keys) assert.ok(t[k] && t[k].trim(), `${lang} is missing "${k}"`);
    assert.ok(t.why.includes('72'), `${lang}: 72-hour rule`);
  }
});

test('local SafetyWing numbers on the page are also on the card', () => {
  const block = app.slice(app.indexOf('var LOCAL = {'), app.indexOf('};', app.indexOf('var LOCAL = {')));
  const nums = [...block.matchAll(/'(\+[^']+)'/g)].map(m => digits(m[1]));
  assert.strictEqual(nums.length, 14);
  const cardDigits = digits(card.replace(/<[^>]+>/g, ' ')).split('+').map(x => '+' + x);
  for (const n of nums) assert.ok(card.replace(/\s/g, '').includes(n) || cardDigits.some(c => c.startsWith(n)), `card is missing ${n}`);
});

test('card has the essentials for use without internet', () => {
  const text = card.replace(/<[^>]+>/g, ' ');
  for (const s of [PLAN, MAIN, '72', 'A+', 'ASPIRIN', 'RAFAEL GAMA', '6 JUL 1984', 'emergency.rafaelcgama.workers.dev']) {
    assert.ok(text.includes(s), `card is missing "${s}"`);
  }
  for (const n of FAMILY) assert.ok(digits(text).includes(digits(n).slice(1)), `card is missing family number ${n}`);
  for (const e of EMAILS) assert.ok(text.includes(e), `card is missing ${e}`);
  assert.ok(card.includes('src="qr.svg"'));
});
