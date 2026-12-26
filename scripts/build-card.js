// Makes one person's card, in their folder: npm run card maria (no name: PROFILE in .env)
//   profiles/maria/qr.svg                  QR code for PAGE_URL, made again only when PAGE_URL changes
//   profiles/maria/card.html               card/card.template.html with the details filled in
//   profiles/maria/emergency-card-a4.pdf   the one to print, made with Chrome, Edge or Chromium (or the browser at CHROME_PATH)
// Runs by itself after a deploy (scripts/deploy-cloudflare.js).
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const path = require('path');
const { pathToFileURL } = require('url');
const { ROOT, stop, open } = require('../src/profile');
const config = require('../src/config');
const render = require('../src/page');

const p = open(process.argv[2]);
if (!p.name || p.name === 'example') stop('Whose card? For example: npm run card maria\nTo add someone first: copy the folder profiles/example, name it after them and fill in details.env');
const cfg = config.fromEnv(p.env, p.local);
// Stop on a missing or example address: a card with the wrong QR code is worse than no card
const problem = config.pageUrlProblem(cfg.url);
if (problem) {
  stop(`No card was made. ${problem}\nTo put the page online and get its address, run: npm run deploy:cloudflare ${p.name}\n` +
    `With another host, put the address in ${p.dir}/details.env, after PAGE_URL=.`);
}

// QR code: qr.svg remembers its address in data-page-url
const QR = path.join(ROOT, p.dir, 'qr.svg');
const mark = `data-page-url="${render.esc(cfg.url)}"`;
if (!fs.existsSync(QR) || !fs.readFileSync(QR, 'utf8').includes(mark)) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-qr-')), 'qr.svg');
  let svg = '';
  try {
    execFileSync('npx', ['--yes', 'qrcode@1', '-t', 'svg', '-e', 'Q', '-q', '0', '-o', tmp, cfg.url], { stdio: ['ignore', 'ignore', 'inherit'] });
    svg = fs.readFileSync(tmp, 'utf8').replace('<svg ', `<svg ${mark} `);
  } catch {} finally {
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  }
  if (!svg) stop(`No card was made: could not make the QR code. Check your internet connection and run: npm run card ${p.name}`);
  fs.writeFileSync(QR, svg);
}
console.log('The QR code opens ' + cfg.url);

// The fonts go inside card.html, so it works from any folder
const font = (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'card', f)).toString('base64')})`;
const tpl = fs.readFileSync(path.join(ROOT, 'card/card.template.html'), 'utf8').replace(/url\((fonts\/[\w.-]+)\)/g, font);
const html = path.join(ROOT, p.dir, 'card.html'), pdf = path.join(ROOT, p.dir, 'emergency-card-a4.pdf');
fs.writeFileSync(html, render.card(tpl, cfg, require('../strings/say.json')));

// PDF: print card.html with a headless browser
const BROWSERS = [p.base.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
const browser = BROWSERS.find(b => fs.existsSync(b));
const byHand = `Print ${p.dir}/card.html at 100% on A4`;
if (!browser) {
  console.log(`No Chrome, Edge or Chromium found, so no PDF. ${byHand}, or set CHROME_PATH.`);
} else {
  try {
    execFileSync(browser, ['--headless', '--no-pdf-header-footer', '--print-to-pdf=' + pdf, pathToFileURL(html).href], { stdio: 'ignore' });
  } catch { stop(`Could not make the PDF. ${byHand}, or try again: npm run card ${p.name}`); }
  console.log(`Print ${p.dir}/emergency-card-a4.pdf at 100%, then scan the QR code with your phone.`);
}
