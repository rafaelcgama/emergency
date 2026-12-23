// Automation and privacy: GitHub Actions (test, deploy), the card PDF hook, and what must never reach git.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, read } = require('./helpers');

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

test('Cloudflare deploy: every config key is in .env.example, wrangler pinned and non-interactive', () => {
  const example = read('.env.example');
  for (const [, k] of read('wrangler.template.jsonc').matchAll(/\{\{(\w+)\}\}/g)) {
    assert.match(example, new RegExp('^' + k + '=', 'm'), `.env.example has ${k}`);
  }
  assert.match(read('scripts/deploy-cloudflare.js'), /'--yes', 'wrangler@4'/);
});

test('card PDF: npm run card makes it, and every git pull rebuilds it (npm run setup)', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.strictEqual(pkg.scripts.card, 'node scripts/build-card.js');
  assert.strictEqual(pkg.scripts.setup, 'git config core.hooksPath .githooks');
  assert.match(read('scripts/build-card.js'), /--print-to-pdf=.*card\/emergency-card-a4\.pdf/);
  const hook = path.join(ROOT, '.githooks/post-merge');
  assert.ok(fs.statSync(hook).mode & 0o111, 'the hook is executable');
  assert.match(read('.githooks/post-merge'), /npm run --silent card/);
});

test('card: refuses a missing or example page address, so nobody prints a wrong QR code', () => {
  const { pageUrlProblem } = require('../src/config');
  const example = require('../src/env').parse(read('.env.example')).PAGE_URL;
  const readmeUrls = readme.match(/https:\/\/[\w.-]+\.workers\.dev/g);
  assert.ok(readmeUrls.length, 'the README shows an example address');
  for (const bad of ['', example, ...readmeUrls, 'https://emergency.your-name.workers.dev', 'http://localhost:3100', 'my page']) {
    assert.ok(pageUrlProblem(bad), `refused: ${bad || '(empty)'}`);
  }
  assert.strictEqual(pageUrlProblem('https://emergency.someone.workers.dev'), '');
});

test('files with personal data are git-ignored', () => {
  for (const f of ['.env', 'wrangler.jsonc', 'card/card.html', 'card/emergency-card-a4.pdf', 'logs/x.log']) {
    assert.doesNotThrow(() => execFileSync('git', ['check-ignore', '-q', f], { cwd: ROOT }), `${f} is git-ignored`);
  }
});

test('no tracked file holds personal data from the old design files', () => {
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
  assert.ok(!tracked.some(f => f.startsWith('card/design/')), 'card/design/ was removed: the card is built from card/card.template.html');
});
