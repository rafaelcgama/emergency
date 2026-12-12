// Fills card/card.template.html with the details in .env and writes card/card.html (git-ignored).
// Then makes card/emergency-card-a4.pdf (git-ignored) with Chrome, Edge or Chromium if one is installed
// (or the browser at CHROME_PATH). Runs by itself after every git pull: see .githooks/post-merge.
// The QR code (card/qr.svg) must point to PAGE_URL: regenerate it if you host the page elsewhere.
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const ROOT = path.join(__dirname, '..');
require('../src/env').load(path.join(ROOT, '.env'));
const config = require('../src/config');
const render = require('../src/page');

const cfg = config.fromEnv(process.env, require('../data/local-numbers.json'));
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
