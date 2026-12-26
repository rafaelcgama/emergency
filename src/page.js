// Fills templates/page.html and card/card.template.html with the config (see src/config.js).
const { client } = require('./config');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tel = n => 'tel:' + String(n).replace(/[^+\d]/g, '');
const fill = (tpl, vars) => tpl.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));

// relation key (father, mother, ...) is translated when strings/say.json has it
function relation(r, en) {
  return en[r] ? `<span data-t="${esc(r)}">${esc(en[r])}</span>` : esc(r);
}

// The email's text, with a box for each ______ (app.js puts what is typed there back in the email).
// If strings/say.json has the text before a box, it is shown in the reader's language too.
function message(body, en) {
  const box = label => {
    const k = Object.keys(en).find(x => en[x] === label.replace(/:?\s*$/, '').trim());
    return `<label>${esc(label)}${k ? `<small class="tr" data-t="${k}">${esc(en[k])}</small>` : ''}<textarea rows="1" dir="auto"></textarea></label>`;
  };
  return body.split('\n').map(line => {
    const labels = line.split(/_{3,}/), rest = labels.pop();
    return labels.map(box).join('') + (rest.trim() || !labels.length ? `<p>${esc(rest) || '<br>'}</p>` : '');
  }).join('\n');
}

// Opens the reader's email app with the whole email. It works without app.js too, with the blanks still empty.
function mailto(cfg) {
  const enc = encodeURIComponent;
  return 'mailto:' + cfg.emails.map(e => enc(e).replace(/%40/g, '@')).join(',') +
    '?subject=' + enc(cfg.email.subject) + '&body=' + enc(cfg.email.body.replace(/\n/g, '\r\n'));
}

function page(tpl, cfg, SAY) {
  const en = (SAY && SAY.en) || {};
  const json = JSON.stringify(client(cfg)).replace(/</g, '\\u003c');
  const fillText = t => (t || '').replace(/{insurer}/g, cfg.insurer).replace(/{hours}/g, cfg.hours);
  return fill(tpl, {
    CONFIG: json,
    INTRO: esc(fillText(en.intro)),
    WHY: esc(fillText(en.why)),
    NAME: esc(cfg.name),
    DOB: esc(cfg.dobText),
    BLOOD: esc(cfg.blood),
    ALLERGY: esc(cfg.allergy),
    PLAN: esc(cfg.plan),
    INSURER: esc(cfg.insurer),
    PHONE: esc(cfg.phone),
    PHONE_TEL: esc(tel(cfg.phone)),
    BACKUPS: cfg.backups.map(b => `<a href="${esc(tel(b.phone))}" dir="ltr">${esc(b.phone)}</a>`).join(' '),
    EMAILS: cfg.emails.map(e => `          <li><code>${esc(e)}</code></li>`).join('\n'),
    EMAIL_SUBJECT: esc(cfg.email.subject),
    EMAIL_BODY: message(cfg.email.body, en),
    EMAIL_LINK: esc(mailto(cfg)),
    CONTACTS: cfg.contacts.map(c => '      <li><b><bdi>' + esc(c.name) + '</bdi>' + (c.relation ? ' (' + relation(c.relation, en) + ')' : '') + '</b>' +
      (c.phone ? `<a href="${esc(tel(c.phone))}" dir="ltr">${esc(c.phone)}</a>` : '') +
      (c.email ? `<a href="mailto:${esc(c.email)}" dir="ltr">${esc(c.email)}</a>` : '') + '</li>').join('\n')
  });
}

// The card is printed: numbers without brackets, upper-case headings
function card(tpl, cfg, SAY) {
  const en = (SAY && SAY.en) || {};
  const flat = n => String(n).replace(/[()]/g, '').replace(/\s+/g, ' ');
  const span = (s, style) => `      <span${style ? ` style="${style}"` : ''}>${s}</span>`;
  const local = [];
  for (const [cc, nums] of Object.entries(cfg.local.numbers || {})) for (const n of nums) local.push(span(`<b>${esc(cc)}</b> ${esc(flat(n))}`));
  const rel = r => (en[r] || r);
  return fill(tpl, {
    NAME_UPPER: esc(cfg.name.toUpperCase()),
    NAME: esc(cfg.name),
    DOB_UPPER: esc(cfg.dobShort.toUpperCase()),
    DOB: esc(cfg.dobShort),
    BLOOD: esc(cfg.blood),
    ALLERGY_UPPER: esc(cfg.allergy.toUpperCase()),
    PRODUCT: esc(cfg.product),
    PLAN: esc(cfg.plan),
    PHONE: esc(cfg.phone),
    INSURER_UPPER: esc(cfg.insurer.toUpperCase()),
    HOURS: esc(cfg.hours),
    URL: esc(cfg.url.replace(/^https?:\/\//, '').replace(/\/$/, '')),
    BACKUPS: cfg.backups.map(b => span(esc(b.phone + (b.note ? ' (' + b.note + ')' : '')), 'font-weight: 600')).join('\n'),
    EMAILS: cfg.emails.map(e => span(esc(e), 'font-size: 6px')).join('\n'),
    LOCAL: local.join('\n'),
    LOCAL_HEAD: !local.length ? '' : cfg.local.tollFree ? 'LOCAL' : 'LOCAL (NOT TOLL-FREE)',
    CONTACTS: cfg.contacts.slice(0, 4).map(c => `      <div style="display: flex; flex-direction: column"><b style="font-weight: 800">${esc(c.name)}${c.relation ? ' (' + esc(rel(c.relation)) + ')' : ''}</b><span>${esc(flat(c.phone))}</span></div>`).join('\n')
  });
}

module.exports = { page, card, esc };
