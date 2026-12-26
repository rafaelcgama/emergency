// Several people in one project: each has their own page, address and card, and nobody's replaces another's.
// Runs the real commands in a copy of the project, with a fake npx, browser and internet: nothing goes online.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT } = require('./helpers');
const { parse } = require('../src/env');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-profiles-'));
const at = f => path.join(TMP, f);
const text = f => fs.readFileSync(at(f), 'utf8');

const NO_PAGE = 'This Worker does not exist on your account. [code: 10007]';   // what Cloudflare says
// wrangler: keeps what would go online in online/<page>.json and reports the address, like the real one, or deletes it.
// qrcode: an empty image.
const NPX = String.raw`#!/usr/bin/env node
const fs = require('fs'), args = process.argv.slice(2), after = x => args[args.indexOf(x) + 1];
if (args.includes('qrcode@1')) fs.writeFileSync(after('-o'), '<svg viewBox="0 0 1 1"></svg>');
else if (args.includes('delete')) {
  const file = 'online/' + after('--name') + '.json', error = process.env.FAIL || (fs.existsSync(file) ? '' : '${NO_PAGE}');
  if (error) { console.error(error); process.exit(1); }
  fs.rmSync(file);
}
else {
  const page = fs.readFileSync('wrangler.jsonc', 'utf8').match(/"name": "([^"]+)"/)[1];
  fs.mkdirSync('online', { recursive: true });
  fs.copyFileSync(after('--secrets-file'), 'online/' + page + '.json');
  fs.writeFileSync(process.env.WRANGLER_OUTPUT_FILE_PATH, JSON.stringify({ type: 'deploy', targets: ['https://' + page + '.someone.workers.dev'] }));
}
`;
const BROWSER = `#!/usr/bin/env node
require('fs').writeFileSync(process.argv.find(a => a.startsWith('--print-to-pdf=')).split('=')[1], 'PDF');
`;
// The internet: an address opens while its page is in online/. Nobody waits.
const NET = String.raw`const fs = require('fs'), path = require('path'), later = setTimeout;
globalThis.fetch = async url => ({ status: fs.existsSync(path.join(__dirname, '../online', new URL(url).hostname.split('.')[0] + '.json')) ? 200 : 404 });
globalThis.setTimeout = (f, ms, ...rest) => later(f, 0, ...rest);
`;

function change(name, settings) {
  const f = at(`profiles/${name}/details.env`);
  let t = fs.readFileSync(f, 'utf8');
  for (const [k, v] of Object.entries(settings)) t = t.replace(new RegExp(`^${k}=.*$`, 'm'), () => `${k}=${v}`);
  fs.writeFileSync(f, t);
}
const copy = (from, to) => fs.cpSync(at(`profiles/${from}`), at(`profiles/${to}`), { recursive: true });
const details = name => parse(text(`profiles/${name}/details.env`));
const files = name => Object.fromEntries(fs.readdirSync(at(`profiles/${name}`)).map(f => [f, text(`profiles/${name}/${f}`)]));
// what the page of this person shows
function online(page) {
  const s = JSON.parse(text(`online/${page}.json`));
  return { ...JSON.parse(s.DETAILS), email: s.EMAIL_TEXT, local: JSON.parse(s.LOCAL_NUMBERS) };
}
const page = name => online(details(name).CLOUDFLARE_WORKER_NAME);

// run('deploy-cloudflare', 'bia') is npm run deploy:cloudflare bia
function run(script, args = '', env = {}, typed = '') {
  const r = spawnSync(process.execPath, [at(`scripts/${script}.js`), ...args.split(' ').filter(Boolean)], {
    encoding: 'utf8', input: typed,
    env: { PATH: at('bin') + path.delimiter + process.env.PATH, TMPDIR: os.tmpdir(), CHROME_PATH: at('bin/browser'), NODE_OPTIONS: '--require=' + at('bin/net.js'), ...env }
  });
  return { ok: r.status === 0, out: r.stdout + r.stderr };
}
function works(...command) { const r = run(...command); assert.ok(r.ok, r.out); return r.out; }
function refused(...command) { const r = run(...command); assert.ok(!r.ok, 'refused'); return r.out; }

test.before(() => {
  for (const f of ['card/card.template.html', 'card/fonts', 'data', 'profiles/example', 'scripts', 'src', 'strings', 'wrangler.template.jsonc']) {
    fs.mkdirSync(path.dirname(at(f)), { recursive: true });
    fs.cpSync(path.join(ROOT, f), at(f), { recursive: true });
  }
  fs.mkdirSync(at('bin'));
  fs.writeFileSync(at('bin/npx'), NPX, { mode: 0o755 });
  fs.writeFileSync(at('bin/browser'), BROWSER, { mode: 0o755 });
  fs.writeFileSync(at('bin/net.js'), NET);
  fs.writeFileSync(at('.env'), 'PROFILE=ana\nCLOUDFLARE_D1_NAME=logs\nCLOUDFLARE_D1_ID=1\nCLOUDFLARE_WORKER_NAME=not-this\nCONTACT_2=Not this | friend\n');
  copy('example', 'ana');
  copy('example', 'bia');
  change('ana', { PATIENT_NAME: 'Ana A', PLAN_ID: 'PLAN-A' });
  change('bia', { PATIENT_NAME: 'Bia B', PLAN_ID: 'PLAN-B' });
});
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

test('one command puts a page online and makes the card, and does not touch anyone else', () => {
  works('deploy-cloudflare');   // no name: PROFILE in .env
  const ana = files('ana');
  works('deploy-cloudflare', 'bia');
  assert.deepStrictEqual(files('ana'), ana);
  assert.strictEqual(page('ana').PLAN_ID, 'PLAN-A');
  assert.strictEqual(page('bia').PLAN_ID, 'PLAN-B');
  assert.notStrictEqual(details('ana').PAGE_URL, details('bia').PAGE_URL);
  for (const who of ['ana', 'bia']) {
    const { PAGE_URL, PLAN_ID } = details(who);
    assert.match(PAGE_URL, /^https:\/\/emergency-[a-z2-9]{5}-[a-z2-9]{5}\.someone\.workers\.dev$/, 'an address nobody can guess');
    assert.ok(text(`profiles/${who}/qr.svg`).includes(`data-page-url="${PAGE_URL}"`), 'the QR code opens that address');
    assert.ok(text(`profiles/${who}/card.html`).includes(PLAN_ID));
    assert.strictEqual(text(`profiles/${who}/emergency-card-a4.pdf`), 'PDF');
  }
});

test('an update keeps the address, so printed cards still work. What was removed is gone, not replaced with someone else\'s', () => {
  const { PAGE_URL } = details('bia');
  change('bia', { CONTACT_2: '', ALLERGY: 'None known', LOCAL_NUMBER_1: 'Japan | +81 1' });
  works('deploy-cloudflare', 'bia');
  assert.strictEqual(details('bia').PAGE_URL, PAGE_URL);
  assert.strictEqual(page('bia').ALLERGY, 'None known');
  assert.ok(!('CONTACT_2' in page('bia')));
  assert.deepStrictEqual(page('bia').local.numbers.JP, ['+81 1']);
  assert.ok(!page('ana').local.numbers.JP, 'each person has their own local numbers');
});

test('a file from data/ copied to a profile changes only that person\'s page', () => {
  fs.writeFileSync(at('profiles/bia/insurer-email.txt'), 'Written for: Acme\nSubject: Hallo\n\nHallo {{NAME}}');
  works('deploy-cloudflare', 'bia');
  works('deploy-cloudflare', 'ana');
  assert.match(page('bia').email, /^Subject: Hallo/m);
  assert.strictEqual(page('ana').email, text('data/insurer-email.txt'));
});

test('refuses to put someone on another person\'s page', () => {
  copy('bia', 'caio');   // the address was copied too
  change('caio', { PLAN_ID: 'PLAN-C' });
  assert.match(refused('deploy-cloudflare', 'caio'), /caio and bia have the same page/);
  assert.strictEqual(page('bia').PLAN_ID, 'PLAN-B');
  fs.rmSync(at('profiles/caio'), { recursive: true });
});

test('new-address moves the page, makes a new QR code and says how to delete the old page', () => {
  const old = details('bia');
  const out = works('deploy-cloudflare', 'bia new-address');
  const now = details('bia');
  assert.notStrictEqual(now.PAGE_URL, old.PAGE_URL);
  assert.ok(text('profiles/bia/qr.svg').includes(now.PAGE_URL));
  assert.strictEqual(page('bia').PLAN_ID, 'PLAN-B');
  assert.ok(out.includes(`wrangler@4 delete --name ${old.CLOUDFLARE_WORKER_NAME}\n`));
});

test('a wrong name lists who there is, and the example is never used', () => {
  assert.match(refused('deploy-cloudflare', 'bea'), /no profile "bea"\. You have: ana, bia\./);
  for (const script of ['deploy-cloudflare', 'build-card']) assert.match(refused(script, 'example'), /copy the folder profiles\/example/);
  copy('example', 'dora');
  assert.match(refused('build-card', 'dora'), /PAGE_URL is empty/, 'no card before the page has an address');
  change('dora', { LOCAL_NUMBER_1: 'Nowhere | +1 555' });
  assert.match(refused('deploy-cloudflare', 'dora'), /LOCAL_NUMBER_1: there is no country called "Nowhere"/);
  fs.rmSync(at('profiles/dora'), { recursive: true });
});

test('npm run delete: one person\'s page and folder are gone, and nobody else\'s', () => {
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts.delete, 'node scripts/delete-person.js');
  const ana = files('ana');
  let name;
  const add = () => { copy('example', 'eva'); works('deploy-cloudflare', 'eva'); name = details('eva').CLOUDFLARE_WORKER_NAME; };
  const del = (how, who, typed = 'yes', FAIL = '') => how('delete-person', who, { FAIL }, typed + '\n');
  const left = () => [`profiles/eva`, `online/${name}.json`].filter(f => fs.existsSync(at(f))).length;

  assert.match(del(refused, ''), /Delete who\?/, 'it never uses the PROFILE in .env');
  assert.match(del(refused, 'example'), /never deleted/);
  assert.match(del(refused, 'bea'), /no profile "bea"/);

  add();
  assert.match(del(works, 'eva', 'no'), /Nothing was deleted/);
  assert.match(del(refused, 'eva', 'yes', 'Not signed in'), /Not signed in[\s\S]*profiles\/eva is still there/, 'the reason, and the folder stays');
  assert.match(del(refused, 'eva', 'yes', NO_PAGE), /still opens[\s\S]*profiles\/eva is still there/, 'the page is in another Cloudflare account');
  copy('eva', 'fred');
  assert.match(del(refused, 'eva'), /eva and fred have the same page/);
  fs.rmSync(at('profiles/fred'), { recursive: true });
  assert.strictEqual(left(), 2, 'nothing was deleted until now');

  assert.match(del(works, 'eva'), /Deleted for good:\n- the page https:\/\/emergency-\S+\. .*\n- the folder profiles\/eva\./);
  assert.strictEqual(left(), 0);
  assert.ok(!fs.existsSync(at('wrangler.jsonc')), 'the settings of the last deploy had the name of the page');

  add();
  fs.rmSync(at(`online/${name}.json`));   // someone deleted the page on Cloudflare before
  del(works, 'eva');
  assert.strictEqual(left(), 0);
  assert.deepStrictEqual(files('ana'), ana);
  assert.strictEqual(page('ana').PLAN_ID, 'PLAN-A');
});

test('GitHub Actions: details in .env (the ENV_FILE secret), and the address stays out of the log', () => {
  const env = { ...parse(text('profiles/example/details.env')), PROFILE: '', PLAN_ID: 'PLAN-G', PAGE_URL: 'https://emergency-gh.someone.workers.dev', GITHUB_ACTIONS: 'true' };
  const out = works('deploy-cloudflare', '', env);
  assert.match(out, /^::add-mask::emergency-gh$/m);
  assert.strictEqual(online('emergency-gh').PLAN_ID, 'PLAN-G');
});
