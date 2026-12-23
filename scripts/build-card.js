// Fills card/card.template.html with the details in .env and writes card/card.html (git-ignored).
// Then makes card/emergency-card-a4.pdf (git-ignored) with Chrome, Edge or Chromium if one is installed
// (or the browser at CHROME_PATH). Runs by itself after every git pull: see .githooks/post-merge.
// The QR code (card/qr.svg) is made from PAGE_URL, and made again only when PAGE_URL changes.
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const path = require('path');
const ROOT = path.join(__dirname, '..');
require('../src/env').load(path.join(ROOT, '.env'));
const config = require('../src/config');
const render = require('../src/page');
const { pageUrlProblem } = config;

const cfg = config.fromEnv(process.env, require('../data/local-numbers.json'));
// Stop on a missing or example address: a card with the wrong QR code is worse than no card
const problem = pageUrlProblem(cfg.url);
if (problem) {
  console.error('\nNo card was made. ' + problem +
    '\nOpen .env and set PAGE_URL to the address of YOUR page: the one ending in .workers.dev that "npm run deploy:cloudflare" printed.\n');
  process.exit(1);
}

// QR code: qr.svg remembers its address in data-page-url
const QR = path.join(ROOT, 'card/qr.svg');
const mark = `data-page-url="${render.esc(cfg.url)}"`;
if (!fs.existsSync(QR) || !fs.readFileSync(QR, 'utf8').includes(mark)) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-qr-')), 'qr.svg');
  try {
    execFileSync('npx', ['--yes', 'qrcode@1', '-t', 'svg', '-e', 'Q', '-q', '0', '-o', tmp, cfg.url], { stdio: ['ignore', 'ignore', 'inherit'] });
    fs.writeFileSync(QR, fs.readFileSync(tmp, 'utf8').replace('<svg ', `<svg ${mark} `));
  } catch {
    console.error('\nNo card was made: could not make the QR code. Check your internet connection and run "npm run card" again.\n');
    process.exit(1);
  } finally {
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  }
}
console.log('The QR code opens ' + cfg.url);

const tpl = fs.readFileSync(path.join(ROOT, 'card/card.template.html'), 'utf8');
const say = require('../strings/say.json');
fs.writeFileSync(path.join(ROOT, 'card/card.html'), render.card(tpl, cfg, say));
console.log('Wrote card/card.html for ' + (cfg.name || '(no PATIENT_NAME in .env)'));

// PDF: print card/card.html with a headless browser
const BROWSERS = [process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
const browser = BROWSERS.find(b => fs.existsSync(b));
if (!browser) {
  console.log('No Chrome, Edge or Chromium found, so no PDF. Print card/card.html at 100% on A4, or set CHROME_PATH.');
} else {
  execFileSync(browser, ['--headless', '--no-pdf-header-footer', '--print-to-pdf=' + path.join(ROOT, 'card/emergency-card-a4.pdf'),
    'file://' + path.join(ROOT, 'card/card.html')], { stdio: 'ignore' });
  console.log('Wrote card/emergency-card-a4.pdf');
}
