// Whose page it is. Each person has a folder in profiles/ with their details.env and, when the email in data/ doesn't fit
// them, their own copy of it. Say who in the command (npm start maria) or with PROFILE in .env.
// With neither, the details come from .env or the environment: that is how GitHub Actions and other hosts give them.
const fs = require('fs');
const path = require('path');
const { randomInt } = require('crypto');
const { read } = require('./env');

const ROOT = path.join(__dirname, '..');
const details = name => path.join(ROOT, 'profiles', name, 'details.env');
const names = () => fs.readdirSync(path.join(ROOT, 'profiles')).filter(n => fs.existsSync(details(n)));

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// "Costa Rica" -> CR. Knows the country names in every language the page has, English first
const codes = new Map(), langs = ['en', ...Object.keys(require('../strings/say.json'))];
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
function countryCode(name) {
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', old = ' AC CP DG EA EU EZ IC TA UN QO XA XB ZZ AN BU CS DD FX SU TP UK VD YD YU ZR ';
  while (!codes.has(norm(name)) && langs.length) {   // one more language each time, until one knows the name
    const lang = langs.shift();
    for (const style of ['long', 'short']) {
      const names = new Intl.DisplayNames([lang], { type: 'region', style });
      for (const a of AZ) for (const b of AZ) {
        const c = a + b, n = names.of(c);   // the code itself when it is not a country
        if ((n !== c || c === 'US') && !old.includes(` ${c} `) && !codes.has(norm(n))) codes.set(norm(n), c);
      }
    }
  }
  return codes.get(norm(name)) || '';
}

// LOCAL_NUMBER_1=Costa Rica | +506 4 001 5364 becomes { CR: ['+506 4 001 5364'] }
function localNumbers(env) {
  const numbers = {}, split = (s, by) => s.split(by).map(x => x.trim()).filter(Boolean);
  const keys = Object.keys(env).filter(k => /^LOCAL_NUMBER_\d+$/.test(k) && env[k]).sort((a, b) => a.slice(13) - b.slice(13));
  for (const k of keys) {
    const [country = '', list = ''] = split(env[k], '|'), code = countryCode(country), nums = split(list, ',');
    if (!code) stop(`${k}: there is no country called "${country}". Check how it is written, for example: ${k}=Costa Rica | +506 4 001 5364`);
    if (!nums.length) stop(`${k} has no number. For example: ${k}=Costa Rica | +506 4 001 5364`);
    numbers[code] = (numbers[code] || []).concat(nums);
  }
  return { numbers, tollFree: /^yes$/i.test(env.LOCAL_NUMBERS_FREE || '') };
}

function open(wanted, base = { ...read(path.join(ROOT, '.env')), ...process.env }) {
  wanted = wanted || base.PROFILE || '';
  const name = names().find(n => n.toLowerCase() === wanted.toLowerCase()) || '';
  if (wanted && !name) {
    stop(`There is no profile "${wanted}". You have: ${names().filter(n => n !== 'example').join(', ') || 'none yet'}.\n` +
      `To add someone: copy the folder profiles/example, name it ${wanted} and fill in details.env`);
  }
  const dir = name && `profiles/${name}`;
  // their own copy of a file in data/, or the one in data/
  const where = f => (name && fs.existsSync(path.join(ROOT, dir, f)) ? `${dir}/${f}` : `data/${f}`);
  const text = f => fs.readFileSync(path.join(ROOT, where(f)), 'utf8');
  // never mixed with .env: what is missing here must not come from someone else
  const env = name ? read(details(name)) : base;
  return {
    name, dir, base, where, env,
    email: text('insurer-email.txt'),
    local: localNumbers(env)
  };
}

// Writes these settings of p.env in the person's details.env
function save(p, ...keys) {
  let text = fs.readFileSync(details(p.name), 'utf8');
  for (const k of keys) {
    const line = new RegExp(`^[ \\t]*${k}[ \\t]*=.*$`, 'gm'), now = `${k}=${p.env[k]}`;
    text = text.match(line) ? text.replace(line, () => now) : `${now}\n${text}`;
  }
  fs.writeFileSync(details(p.name), text);
}

// The page's name on Cloudflare is the first part of its address, so a page always goes where its QR code points
function pageName(env) {
  const own = /^https:\/\/([a-z0-9-]+)\.[a-z0-9-]+\.workers\.dev\/?$/.exec((env.PAGE_URL || '').trim().toLowerCase());
  return own ? own[1] : (env.CLOUDFLARE_WORKER_NAME || '').trim();
}

// A name nobody can guess, because whoever has the address can open the page.
// It is also printed on the card, so it has no 0, o, 1, l or i.
function newPageName() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const five = () => Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join('');
  return `emergency-${five()}-${five()}`;
}

// Someone else with this page: deploying one would replace the other
const owner = (page, me) => names().find(n => n !== me && pageName(read(details(n))) === page);

module.exports = { ROOT, stop, names, localNumbers, open, save, pageName, newPageName, owner };
