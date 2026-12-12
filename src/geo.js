// Visitor location: country from IP, then the language to show.
const COUNTRY_LANG = {};
const add = (code, list) => list.split(' ').forEach(c => (COUNTRY_LANG[c] = code));

add('pt', 'BR PT AO MZ CV GW ST TL');
add('es', 'ES MX AR CL CO PE VE UY PY BO EC CR PA GT SV HN NI DO CU PR GQ');
add('fr', 'FR MC SN CI CM CD MG ML BF NE TG BJ GA CG HT LU DJ GN BI');
add('de', 'DE AT LI CH');
add('it', 'IT SM VA');
add('nl', 'NL BE SR');
add('ru', 'RU BY KZ');
add('uk', 'UA');
add('pl', 'PL');
add('cs', 'CZ');
add('sk', 'SK');
add('hu', 'HU');
add('ro', 'RO MD');
add('bg', 'BG');
add('el', 'GR CY');
add('tr', 'TR');
add('sv', 'SE');
add('no', 'NO');
add('da', 'DK');
add('fi', 'FI');
add('is', 'IS');
add('et', 'EE');
add('lv', 'LV');
add('lt', 'LT');
add('hr', 'HR');
add('sr', 'RS ME');
add('sl', 'SI');
add('bs', 'BA');
add('sq', 'AL XK');
add('mk', 'MK');
add('hy', 'AM');
add('ka', 'GE');
add('az', 'AZ');
add('he', 'IL');
add('ar', 'SA AE EG JO LB QA KW BH OM IQ SY YE LY TN DZ MA SD PS MR');
add('fa', 'IR AF');
add('ur', 'PK');
add('hi', 'IN');
add('bn', 'BD');
add('si', 'LK');
add('ne', 'NP');
add('th', 'TH');
add('vi', 'VN');
add('id', 'ID');
add('ms', 'MY BN');
add('km', 'KH');
add('lo', 'LA');
add('my', 'MM');
add('zh', 'CN');
add('zh-TW', 'TW HK MO');
add('ja', 'JP');
add('ko', 'KR KP');
add('mn', 'MN');
add('uz', 'UZ');
add('ky', 'KG');
add('tg', 'TJ');
add('tk', 'TM');
add('am', 'ET');
add('sw', 'KE TZ');
// everything else falls back to English

const RTL = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'yi']);
const enNames = new Intl.DisplayNames(['en'], { type: 'language' });
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

const cache = new Map(); // ip -> {country, t}
const isPrivate = ip => !ip || ip === '::1' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fc|fd|fe80)/i.test(ip);

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(2500) });
  if (!r.ok) throw new Error(String(r.status));
  return r;
}

// Country from IP. On a private/local address (running on your own computer) this looks up
// the public IP of the machine itself, which is what you want for testing.
async function lookupCountry(ip) {
  const self = isPrivate(ip);
  const key = self ? 'self' : ip;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 6 * 3600e3) return hit.country;
  let cc = null;
  try {
    const j = await (await getJSON(`https://ipwho.is/${self ? '' : encodeURIComponent(ip)}`)).json();
    if (j.success !== false && /^[A-Z]{2}$/.test(j.country_code || '')) cc = j.country_code;
  } catch {}
  if (!cc) {
    try {
      const t = (await (await getJSON(`https://ipapi.co/${self ? '' : encodeURIComponent(ip) + '/'}country/`)).text()).trim();
      if (/^[A-Z]{2}$/.test(t)) cc = t;
    } catch {}
  }
  if (cc) cache.set(key, { country: cc, t: Date.now() });
  return cc;
}

function clientIp(req) {
  const h = req.headers;
  return String(h['cf-connecting-ip'] || h['x-forwarded-for'] || h['x-real-ip'] || req.socket.remoteAddress || '')
    .split(',')[0].trim().replace(/^::ffff:/, '');
}

function fromAcceptLanguage(req) {
  const first = String(req.headers['accept-language'] || '').split(',')[0].trim().split(';')[0];
  const code = first.split('-')[0].toLowerCase();
  return /^[a-z]{2,3}$/.test(code) ? code : '';
}

function describe(code) {
  let name = code, nativeName = code;
  try { name = enNames.of(code); } catch {}
  try { nativeName = new Intl.DisplayNames([code], { type: 'language' }).of(code); } catch {}
  return { code, name, nativeName, dir: RTL.has(code) ? 'rtl' : 'ltr' };
}

// Returns {country, countryName, source, code, name, nativeName, dir}
async function detect(req, url) {
  const h = req.headers;
  let country = (url.searchParams.get('country') || '').toUpperCase();   // manual test: ?country=ES
  let source = country ? 'query' : '';
  if (!/^[A-Z]{2}$/.test(country)) {
    country = String(h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['cloudfront-viewer-country'] || '').toUpperCase();
    source = country ? 'host' : '';
  }
  if (!/^[A-Z]{2}$/.test(country) || country === 'XX' || country === 'T1') {
    country = (await lookupCountry(clientIp(req))) || '';
    source = country ? 'ip' : '';
  }
  let code = (url.searchParams.get('lang') || '').toLowerCase();         // manual test: ?lang=fr
  if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code)) code = '';
  if (!code && country) code = COUNTRY_LANG[country] || 'en';
  if (!code) { code = fromAcceptLanguage(req) || 'en'; source = source || 'browser'; }
  let countryName = '';
  try { countryName = country ? regionNames.of(country) : ''; } catch {}
  return { country, countryName, source, ...describe(code) };
}

module.exports = { detect, describe, clientIp, COUNTRY_LANG };
