// Personal and insurer details come from environment variables (.env locally, secrets on Cloudflare).
// See .env.example for every key. Local numbers by country come from data/local-numbers.json.

// Keys that belong to the page (the deploy script uploads only these).
const KEY = /^(PATIENT_|BLOOD_TYPE$|ALLERGY$|INSURER_|INSURANCE_PRODUCT$|PLAN_ID$|NOTIFY_HOURS$|CONTACT_\d+$|PAGE_URL$)/;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

function fromEnv(env, local) {
  const get = k => String(env[k] || '').trim();
  const contacts = Object.keys(env)
    .filter(k => /^CONTACT_\d+$/.test(k) && get(k))
    .sort((a, b) => a.slice(8) - b.slice(8))
    .map(k => {
      const [name, relation, phone, email] = get(k).split('|').map(x => x.trim());
      return { name, relation: relation || '', phone: phone || '', email: email || '' };
    });
  // "+1 844 531 0151 (Viber)": the note is printed on the card only
  const backups = list(get('INSURER_PHONES_BACKUP')).map(s => {
    const m = s.match(/^(.*?)\s*(\(([^)]*)\))?$/);
    return { phone: m[1], note: m[3] || '' };
  });
  const dob = get('PATIENT_DOB');
  const d = dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const insurer = get('INSURER_NAME');
  return {
    name: get('PATIENT_NAME'),
    dob,
    dobText: d ? +d[3] + ' ' + MONTHS[d[2] - 1] + ' ' + d[1] : dob,
    dobShort: d ? +d[3] + ' ' + MONTHS[d[2] - 1].slice(0, 3) + ' ' + d[1] : dob,
    blood: get('BLOOD_TYPE'),
    allergy: get('ALLERGY'),
    insurer,
    product: get('INSURANCE_PRODUCT') || insurer,
    plan: get('PLAN_ID'),
    hours: get('NOTIFY_HOURS') || '72',
    phone: get('INSURER_PHONE'),
    backups,
    emails: list(get('INSURER_EMAILS')),
    contacts,
    url: get('PAGE_URL'),
    local: { numbers: (local && local.numbers) || {}, tollFree: !(local && local.tollFree === false) }
  };
}

// What the browser needs (app.js reads it from the page)
function client(cfg) {
  return {
    name: cfg.name, dob: cfg.dob, dobText: cfg.dobText, blood: cfg.blood, plan: cfg.plan, hours: cfg.hours, phone: cfg.phone,
    insurer: cfg.insurer, emails: cfg.emails, allergy: cfg.allergy, local: cfg.local
  };
}

// Why PAGE_URL can't be used for the QR code, or '' if it looks right
function pageUrlProblem(url) {
  if (!url) return 'PAGE_URL is empty.';
  let u;
  try { u = new URL(url); } catch { return `PAGE_URL is not a web address: ${url}`; }
  if (u.protocol !== 'https:') return `PAGE_URL must start with https:// but it is ${url}`;
  if (/(^|\.)example\.(com|org|net)$|your-?name|jane-?doe|^emergency\.maria-silva\.|<|>/i.test(u.hostname)) return `PAGE_URL is still the example address: ${url}`;
  if (!u.hostname.includes('.')) return `PAGE_URL is not a full web address: ${url}`;
  return '';
}

module.exports = { KEY, fromEnv, client, pageUrlProblem };
