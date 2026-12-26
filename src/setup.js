// Reminds whoever sets up a page what is still an example, or still made for another insurer.
// Shown by npm start and npm run deploy:cloudflare. It names the settings but never shows their values:
// the deploy also runs on GitHub, where anyone can read the log of a public repository.
const { open } = require('./profile');
const { readEmail } = require('./config');

const MADE_UP = ['PATIENT_NAME', 'PATIENT_DOB', 'PLAN_ID', 'INSURER_EMAILS', 'CONTACT_1', 'CONTACT_2'];   // wrong for everyone
const INSURERS = ['INSURANCE_PRODUCT', 'INSURER_PHONE', 'INSURER_PHONES_BACKUP'];   // right only for the insurer in the example

const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// "SafetyWing", "Safety Wing" and "SafetyWing Nomad Insurance" are the same insurer; an empty name matches any
const same = (a, b) => norm(a).includes(norm(b)) || norm(b).includes(norm(a));

// p: a profile (src/profile.js). example: the details in profiles/example
function reminders(p, example) {
  const { env } = p, mine = env.INSURER_NAME, out = [];
  if (p.name === 'example') return ['These details are made up. To add a real person: copy the folder profiles/example, name it after them and fill in details.env'];
  if (!p.name && !env.PATIENT_NAME) return ['It is empty. Say whose page it is, for example: npm start maria'];
  const change = f => (p.name && p.where(f) === `data/${f}` ? `Copy data/${f} to ${p.dir}/ and change it there` : `Change it in ${p.where(f)}`);
  const keys = MADE_UP.concat(same(mine, example.INSURER_NAME) ? [] : INSURERS).filter(k => env[k] && env[k] === example[k]);
  if (keys.length) out.push(`${p.name ? p.dir + '/details.env' : '.env'} still has the example ${keys.join(', ')}. Put the real ones.`);
  const { writtenFor } = readEmail(p.email);
  if (!same(mine, writtenFor)) {
    out.push(`The email to the insurer was written for ${writtenFor}. ${change('insurer-email.txt')}: check what this insurer asks for.`);
  }
  if (!same(mine, example.INSURER_NAME) && Object.keys(env).some(k => k.startsWith('LOCAL_NUMBER_') && env[k] && env[k] === example[k])) {
    out.push(`The local phone numbers are still ${example.INSURER_NAME}'s. Change them after LOCAL_NUMBER_1= and so on, or empty them if this insurer has none.`);
  }
  return out;
}

function remind(p) {
  const list = reminders(p, open('example').env);
  if (list.length) console.log('\nBefore anyone uses this page, check:\n' + list.map(x => '- ' + x).join('\n') + '\n');
}

module.exports = { MADE_UP, INSURERS, reminders, remind };
