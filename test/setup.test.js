// Automation and privacy: GitHub Actions (test, deploy), the card PDF, and what must never reach git.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, read } = require('./helpers');
const { parse, read: readEnv } = require('../src/env');
const profile = require('../src/profile');

const ci = read('.github/workflows/ci.yml');
const readme = read('README.md');

test('GitHub Actions: tests on every pull request, deploy only from main', () => {
  assert.match(ci, /^\s*pull_request:/m);
  assert.match(ci, /push:\s*\n\s*branches: \[main\]/);
  assert.match(ci, /run: npm test/);
  assert.match(ci, /deploy:cloudflare -- --dry-run/, 'pull requests get a build check that does not deploy');
  const deploy = ci.slice(ci.indexOf('\n  deploy:'));
  assert.match(deploy, /needs: test/, 'no deploy when the tests fail');
  assert.match(deploy, /github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  assert.match(deploy, /run: npm run deploy:cloudflare\n/);
  assert.match(deploy, /run: npm run test:live/, 'the live page is checked after each deploy');
});

test('GitHub Actions: every secret it uses is explained in the README', () => {
  const secrets = [...new Set([...ci.matchAll(/secrets\.(\w+)/g)].map(m => m[1]))].sort();
  assert.deepStrictEqual(secrets, ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'ENV_FILE']);
  for (const s of secrets) assert.ok(readme.includes('`' + s + '`'), `README explains ${s}`);
  assert.match(ci, /umask 077/, '.env written from ENV_FILE is private on the runner');
});

test('Cloudflare deploy: every setting is in .env.example, wrangler pinned and non-interactive', () => {
  const example = parse(read('.env.example'));
  for (const [, k] of read('wrangler.template.jsonc').matchAll(/\{\{(\w+)\}\}/g)) {
    if (k !== 'CLOUDFLARE_WORKER_NAME') assert.ok(k in example, `.env.example has ${k}`);   // that one is the person's page
  }
  assert.match(read('scripts/deploy-cloudflare.js'), /'--yes', 'wrangler@4'/);
});

test('.env has only hosting settings, and a profile only the details of one person', () => {
  const { KEY } = require('../src/config');
  for (const k of Object.keys(parse(read('.env.example')))) assert.ok(!KEY.test(k), `${k} belongs in profiles/`);
  for (const k of Object.keys(parse(read('profiles/example/details.env')))) assert.ok(KEY.test(k) || /^LOCAL_NUMBER/.test(k) || k === 'CLOUDFLARE_WORKER_NAME', `${k} belongs in .env`);
});

test('card PDF: npm run card makes it', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.strictEqual(pkg.scripts.card, 'node scripts/build-card.js');
  assert.match(read('scripts/build-card.js'), /emergency-card-a4\.pdf'[\s\S]*--print-to-pdf=/);
});

test('card: refuses a missing or example page address, so nobody prints a wrong QR code', () => {
  const { pageUrlProblem } = require('../src/config');
  const example = parse(read('profiles/example/details.env')).PAGE_URL;
  const readmeUrls = readme.match(/https:\/\/[\w.-]+\.workers\.dev/g);
  assert.ok(readmeUrls.length, 'the README shows an example address');
  for (const bad of ['', example, ...readmeUrls, 'https://emergency.your-name.workers.dev', 'http://localhost:3100', 'my page']) {
    assert.ok(pageUrlProblem(bad), `refused: ${bad || '(empty)'}`);
  }
  assert.strictEqual(pageUrlProblem('https://emergency.someone.workers.dev'), '');
});

test('setup reminders: what is still an example or made for another insurer, without showing any value', () => {
  const { reminders } = require('../src/setup');
  const example = { INSURER_NAME: 'Acme', INSURER_PHONE: '+1 555', PATIENT_NAME: 'Jane Doe', PLAN_ID: '123', LOCAL_NUMBER_1: 'Brazil | +55 11' };
  const maria = { name: 'maria', dir: 'profiles/maria', where: f => `data/${f}`, email: 'Written for: Acme\n' };
  const say = (env, p) => reminders({ ...maria, ...p, env }, example);

  assert.deepStrictEqual(say({ INSURER_NAME: 'Acme Travel', INSURER_PHONE: '+1 555', PATIENT_NAME: 'Me', PLAN_ID: '9' }), [], 'nothing left to change');
  assert.match(say({}, { name: '', dir: '' })[0], /whose page/, 'npm start without a name');

  const copied = say(example);
  assert.strictEqual(copied.length, 1);
  assert.match(copied[0], /^profiles\/maria\/details\.env .*PATIENT_NAME, PLAN_ID/);
  assert.doesNotMatch(copied[0], /INSURER_PHONE|Jane|123/, 'the insurer\'s phone is right for this insurer, and values stay out of the log');

  const other = { INSURER_NAME: 'Other', INSURER_PHONE: '+1 555', LOCAL_NUMBER_1: 'Brazil | +55 11', PATIENT_NAME: 'Me', PLAN_ID: '9' };
  for (const s of ['INSURER_PHONE', 'Copy data/insurer-email.txt to profiles/maria/', 'LOCAL_NUMBER_1=']) {
    assert.ok(say(other).join('\n').includes(s), s);
  }
  assert.match(say(other, { where: f => `profiles/maria/${f}` }).join('\n'), /Change it in profiles\/maria\/insurer-email\.txt/, 'she already has her own copy');
  for (const f of ['server.js', 'scripts/deploy-cloudflare.js']) assert.match(read(f), /\bremind\(/, `${f} shows them`);
});

const git = (...args) => execFileSync('git', ['-c', 'core.excludesFile=/dev/null', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 });

test('files with personal data are git-ignored: of all the profiles, only the example goes to GitHub', () => {
  const ignored = f => { try { git('check-ignore', '-q', '--no-index', f); return true; } catch { return false; } };
  for (const f of ['.env', 'profiles/maria/details.env', 'profiles/maria/qr.svg', 'profiles/maria/emergency-card-a4.pdf', 'wrangler.jsonc', 'card/qr.svg', 'logs/x.log']) {
    assert.ok(ignored(f), `${f} is git-ignored`);
  }
  assert.ok(!ignored('profiles/example/details.env'));
});

test('no file in git says where a real page is, or has anything from your profiles', () => {
  const files = git('ls-files', '-z').split('\0').filter(f => f && fs.existsSync(path.join(ROOT, f))).map(f => [f, read(f).toLowerCase()]);
  for (const [f, text] of files) {
    for (const [, account] of text.matchAll(/[\w-]+\.([\w-]+)\.workers\.dev/g)) {
      assert.ok(['maria-silva', 'your-name', 'someone'].includes(account), `${f} has the address of a real page`);
    }
  }
  // Only on your computer: GitHub has no profiles to compare with. It names the setting, never its value.
  const madeUp = read('profiles/example/details.env').toLowerCase();
  for (const who of profile.names().filter(n => n !== 'example')) {
    const env = readEnv(path.join(ROOT, 'profiles', who, 'details.env'));
    for (const k of Object.keys(env).filter(k => /^(PATIENT_NAME|PATIENT_DOB|PLAN_ID|CONTACT_\d+)$/.test(k))) {
      const values = k.startsWith('CONTACT_') ? env[k].split('|').slice(2) : [env[k]];   // of a contact: phone and email
      for (const v of values.map(s => s.trim().toLowerCase()).filter(s => s.length > 7 && !madeUp.includes(s))) {
        for (const [f, text] of files) assert.ok(!text.includes(v), `${f} has the ${k} of profiles/${who}`);
      }
    }
  }
});

test('no tracked file holds personal data from the old design files', () => {
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
  assert.ok(!tracked.some(f => f.startsWith('card/design/')), 'card/design/ was removed: the card is built from card/card.template.html');
});
