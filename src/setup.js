// Reminds whoever sets up their own copy what is still an example, or still made for another insurer.
// Shown by npm start and npm run deploy:cloudflare. It names the settings but never shows their values:
// the deploy also runs on GitHub, where anyone can read the log of a public repository.
const fs = require('fs');
const path = require('path');
const { read } = require('./env');
const { readEmail } = require('./config');
const ROOT = path.join(__dirname, '..');

const MADE_UP = ['PATIENT_NAME', 'PATIENT_DOB', 'PLAN_ID', 'INSURER_EMAILS', 'CONTACT_1', 'CONTACT_2'];   // wrong for everyone
const INSURERS = ['INSURANCE_PRODUCT', 'INSURER_PHONE', 'INSURER_PHONES_BACKUP'];   // right only for the insurer in .env.example

const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// "SafetyWing", "Safety Wing" and "SafetyWing Nomad Insurance" are the same insurer; an empty name matches any
const same = (a, b) => norm(a).includes(norm(b)) || norm(b).includes(norm(a));

function reminders(env, example, email, local) {
  const mine = env.INSURER_NAME, out = [];
  const keys = MADE_UP.concat(same(mine, example.INSURER_NAME) ? [] : INSURERS).filter(k => env[k] && env[k] === example[k]);
  if (keys.length) out.push(`.env still has the example ${keys.join(', ')}. Put yours.`);
  if (!same(mine, email.writtenFor)) {
    out.push(`The email to the insurer was written for ${email.writtenFor}. You can change all of it in data/insurer-email.txt: check what your insurer asks for.`);
  }
  if (!same(mine, local.insurer) && Object.keys(local.numbers || {}).length) {
    out.push(`The local phone numbers in data/local-numbers.json are ${local.insurer}'s. Put your insurer's, or "numbers": {} if it has none.`);
  }
  return out;
}

function remind(env) {
  const email = readEmail(fs.readFileSync(path.join(ROOT, 'data/insurer-email.txt'), 'utf8'));
  const list = reminders(env, read(path.join(ROOT, '.env.example')), email, require('../data/local-numbers.json'));
  if (list.length) console.log('\nBefore anyone uses your page, check this:\n' + list.map(x => '- ' + x).join('\n') + '\n');
}

module.exports = { MADE_UP, INSURERS, reminders, remind };
