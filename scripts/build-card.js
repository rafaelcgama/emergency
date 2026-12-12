// Fills card/card.template.html with the details in .env and writes card/card.html (git-ignored).
// Then print card/card.html at 100% on A4, or make the PDF (see README).
// The QR code (card/qr.svg) must point to PAGE_URL: regenerate it if you host the page elsewhere.
const fs = require('fs');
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
