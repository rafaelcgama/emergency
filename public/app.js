(function () {
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RTL = ['ar', 'he', 'fa', 'ur'];
  var SAY = {};

  // personal and insurer details, filled in by the server (see src/config.js)
  var CFG = {};
  try { CFG = JSON.parse($('#cfg').textContent); } catch (e) {}
  var LOCAL = (CFG.local && CFG.local.numbers) || {}, TOLL_FREE = !(CFG.local && CFG.local.tollFree === false);
  var COUNTRY = '', CL = {}, COUNTRIES = [];
  var NUM = CFG.phone || '', PLAN = CFG.plan || '', PATIENT = CFG.name || '', INSURER = CFG.insurer || '';
  var CUR = 'en';   // language on screen

  function name(code) {
    try { return new Intl.DisplayNames([code], { type: 'language' }).of(code); } catch (e) { return code; }
  }
  function cap(s, code) {
    try { return s.charAt(0).toLocaleUpperCase(code) + s.slice(1); } catch (e) { return s.charAt(0).toUpperCase() + s.slice(1); }
  }
  function norm(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }
  function dob(code) {
    try {
      var d = CFG.dob.split('-');
      var s = new Date(Date.UTC(+d[0], d[1] - 1, +d[2])).toLocaleDateString(code + '-u-ca-gregory-nu-latn',
        { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
      return s === 'Invalid Date' ? CFG.dobText || '' : s;
    } catch (e) { return CFG.dobText || ''; }
  }
  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // every text on the page comes from strings/say.json: key -> text in the language on screen, {name} filled in
  function tr(k, v) {
    var t = (SAY[CUR] && SAY[CUR][k]) || (SAY.en && SAY.en[k]) || '';
    return t.replace(/\{(\w+)\}/g, function (m, x) { return v && v[x] != null ? v[x] : m; });
  }
  // country name in a language, from the browser
  var RN = {};
  function region(cc, lang) {
    try { RN[lang] = RN[lang] || new Intl.DisplayNames([lang], { type: 'region' }); return RN[lang].of(cc) || cc; } catch (e) { return cc; }
  }

  // local insurer number for the country, under the main number (part 2, step 1)
  function locals() {
    var box = $('#local'), nums = LOCAL[COUNTRY];
    box.textContent = '';
    box.hidden = !nums;
    if (!nums) return;
    box.appendChild(mk('b', null, tr(TOLL_FREE ? 'localnum' : 'localnumpaid', { country: region(COUNTRY, CUR) })));
    nums.forEach(function (n) {
      var x = mk(/^\+0/.test(n) ? 'span' : 'a', null, n);
      if (x.tagName === 'A') x.href = 'tel:' + n.replace(/[^+\d]/g, '');
      x.dir = 'ltr';
      box.appendChild(x);
    });
  }

  // plain English text of parts 1 and 2 (for the Google Translate link)
  function plain() {
    var t = SAY.en;
    return [t.p1h + ': ' + t.p1s, t.intro, t.p1do,
      '- ' + t.name + ': ' + PATIENT, '- ' + t.dob + ': ' + dob('en'), '- ' + t.blood + ': ' + (CFG.blood || ''), '- ' + t.allergy + ': ' + (CFG.allergy || ''), '',
      t.p2h + ': ' + t.p2s, t.why, '',
      '1. ' + t.s1 + ': ' + NUM, t.tell, '- ' + t.name + ': ' + PATIENT, '- ' + t.dob + ': ' + dob('en'), '- ' + t.planid + ': ' + PLAN, '- ' + t.hosp, t.ask, '',
      '2. ' + t.s2, t.s2note, '',
      '3. ' + t.s3, t.s3note].join('\n');
  }

  // every element with data-t gets the text of that key in the chosen language
  function show(code) {
    var c = SAY[code] ? code : 'en', t = SAY[c] || {}, en = SAY.en || {};
    CUR = c;
    $$('[data-t]').forEach(function (el) {
      var k = el.getAttribute('data-t'), v = t[k] || en[k];
      if (v) el.textContent = v;
    });
    $$('[data-tph]').forEach(function (el) {
      var k = el.getAttribute('data-tph'), v = t[k] || en[k];
      if (v) el.placeholder = v;
    });
    if (t.title || en.title) document.title = t.title || en.title;
    $$('.dob').forEach(function (el) { el.textContent = dob(c); });
    $$('.tr').forEach(function (el) { el.lang = c; el.dir = RTL.indexOf(c) !== -1 ? 'rtl' : 'ltr'; });
    locals();
    renderNote();
    fillCountries();   // names in the language on screen
    pick(COUNTRY && $('#country').querySelector('option[value="' + COUNTRY + '"]') ? COUNTRY : '');
    $('#btn-en').hidden = c === 'en';
    $('#langnote').hidden = c === 'en';
  }

  // typed language name -> code, using the browser's own language names: in English, in the language itself,
  // and in every language of strings/say.json (first match wins, in that order)
  var NAMES = null;
  function names() {
    if (NAMES) return NAMES;
    NAMES = {};
    var L = 'abcdefghijklmnopqrstuvwxyz', en, codes = [];
    function add(n, c) { if (n && n !== c && !(norm(n) in NAMES)) NAMES[norm(n)] = c; }
    try { en = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) { return NAMES; }
    for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) {
      var c = L[i] + L[j], n;
      try { n = en.of(c); } catch (e) { continue; }
      if (!n || n === c) continue;
      codes.push(c);
      add(n, c);
    }
    codes.forEach(function (c) { try { add(new Intl.DisplayNames([c], { type: 'language' }).of(c), c); } catch (e) {} });
    Object.keys(SAY).forEach(function (l) {
      if (l === 'en') return;
      var d;
      try { d = new Intl.DisplayNames([l], { type: 'language' }); } catch (e) { return; }
      codes.forEach(function (c) { try { add(d.of(c), c); } catch (e) {} });
    });
    return NAMES;
  }
  function resolve(text) {
    var t = text.trim().toLowerCase();
    if (!t) return '';
    if (SAY[t]) return t;
    if (/^zh[-_ ]?(tw|hk|hant)|traditional/.test(t)) return 'zh-TW';
    var c = names()[norm(t)];
    if (c) return c;
    var vals = Object.keys(names()).map(function (k) { return names()[k]; });
    return vals.indexOf(t) !== -1 ? t : '';
  }

  // every country (for typed names), from the browser's own region names
  function buildCountries() {
    var en;
    try { en = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return; }
    var L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', skip = ' AC CP DG EA EU EZ IC TA UN QO XA XB ZZ AN BU CS DD FX SU TP UK VD YD YU ZR ';
    COUNTRIES = [];
    for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) {
      var c = L[i] + L[j], n;
      if (skip.indexOf(' ' + c + ' ') !== -1) continue;
      try { n = en.of(c); } catch (e) { continue; }
      if (n && n !== c) COUNTRIES.push({ c: c, n: n });
    }
  }
  // the dropdown is short: the main country of each translated language (from the browser),
  // the countries with a local number, and the visitor's own country if it is none of those
  function shortList() {
    var set = {};
    Object.keys(SAY).forEach(function (l) {
      if (l === 'en') return;   // "English" is already the first option
      try { var r = new Intl.Locale(l).maximize().region; if (r) set[r] = 1; } catch (e) {}
    });
    Object.keys(LOCAL).forEach(function (c) { set[c] = 1; });
    if (COUNTRY) set[COUNTRY] = 1;
    return Object.keys(set);
  }
  // options in the language on screen: "Brasil · Português" (language in its own name)
  function fillCountries() {
    var sel = $('#country');
    sel.textContent = '';
    var o0 = mk('option', null, tr('choose')); o0.value = ''; o0.hidden = true; sel.appendChild(o0);
    var oe = mk('option', null, 'English'); oe.value = '__en'; sel.appendChild(oe);
    shortList().map(function (c) { return { c: c, n: region(c, CUR) }; })
      .sort(function (a, b) { return a.n.localeCompare(b.n, CUR); })
      .forEach(function (k) {
        var lg = CL[k.c] && SAY[CL[k.c]] ? CL[k.c] : 'en';
        var o = mk('option', null, k.n + ' \u00b7 ' + cap(name(lg), lg));
        o.value = k.c;
        sel.appendChild(o);
      });
  }
  // chooses in the list, and shows the choice in the small line (the list itself is invisible, see style.css)
  function pick(value) {
    var sel = $('#country');
    sel.value = value;
    var o = sel.options[sel.selectedIndex];
    $('#picked').textContent = o ? o.textContent : '';
  }
  // typed country name -> code: English names first, then the names in every language of strings/say.json
  // and in the country's own language
  var CN = null;
  function cnames() {
    if (CN) return CN;
    CN = { usa: 'US', uk: 'GB', england: 'GB', 'united states of america': 'US' };
    function add(n, c) { if (n && n !== c && !(norm(n) in CN)) CN[norm(n)] = c; }
    COUNTRIES.forEach(function (k) { add(k.n, k.c); });
    var langs = Object.keys(SAY);
    COUNTRIES.forEach(function (k) {
      langs.concat(CL[k.c] ? [CL[k.c]] : []).forEach(function (l) { add(region(k.c, l), k.c); });
    });
    return CN;
  }

  // link to Google Translate with parts 1 and 2 in English, for a language we have no translation for
  function gtLink(code) {
    var a = mk('a', null, tr('gtlink'));
    a.href = 'https://translate.google.com/?sl=en' + (code ? '&tl=' + encodeURIComponent(code) : '') +
      '&op=translate&text=' + encodeURIComponent(plain());
    a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  // the note under the country list, kept as keys so it follows the language on screen
  // parts: [{ key, country, language }]; gt: language code for a Google Translate link, or null
  var NOTE = [], NOTE_GT = null;
  function note(parts, gt) { NOTE = parts || []; NOTE_GT = gt == null ? null : gt; renderNote(); }
  function renderNote() {
    var g = $('#geonote');
    g.textContent = NOTE.map(function (p) {
      return tr(p.key, { country: p.country ? region(p.country, CUR) : '', language: p.language ? cap(name(p.language), p.language) : '' });
    }).join(' ');
    if (NOTE.length && NOTE_GT != null) { g.appendChild(document.createTextNode(' ')); g.appendChild(gtLink(NOTE_GT)); }
    g.hidden = !NOTE.length;
  }

  function other(text) {
    var res = $('#otherres');
    var cc = cnames()[norm(text)] || '';
    var code = cc ? (CL[cc] || 'en') : resolve(text);
    if (cc) COUNTRY = cc;
    if (code && SAY[code]) { res.hidden = true; note([]); show(code); return; }
    show('en');
    res.textContent = tr('nobuiltin', { text: text.trim() }) + ' ';
    res.appendChild(gtLink(code));
    res.hidden = false;
  }

  Promise.all([
    fetch('/strings/say.json').then(function (r) { return r.json(); }),
    fetch('/api/countries').then(function (r) { return r.json(); })
  ]).then(function (r) {
    SAY = r[0]; CL = r[1];
    // insurer name and contact deadline into the texts
    Object.keys(SAY).forEach(function (l) {
      var t = SAY[l];
      Object.keys(t).forEach(function (k) { t[k] = t[k].replace(/{insurer}/g, INSURER).replace(/{hours}/g, CFG.hours || ''); });
    });
    buildCountries();
    fillCountries();
    pick('');
    var sel = $('#country');
    sel.addEventListener('change', function () {
      $('#otherres').hidden = true;
      if (!sel.value) return;
      if (sel.value === '__en') { note([]); show('en'); pick('__en'); return; }
      COUNTRY = sel.value;
      var c = CL[COUNTRY] || 'en';
      note(SAY[c] ? [] : [{ key: 'notrans', language: c }], SAY[c] ? null : c);   // no translation: English and a Google Translate link
      show(SAY[c] ? c : 'en');
    });
    $('#btn-en').addEventListener('click', function () { $('#otherres').hidden = true; show('en'); });
    $('#otherform').addEventListener('submit', function (e) { e.preventDefault(); other($('#otherin').value); });
    return fetch('/api/geo' + location.search).then(function (r) { return r.json(); });
  }).then(function (g) {
    COUNTRY = g.country || '';
    var code = g.code || 'en', has = !!SAY[code], parts = [];
    if ((g.source === 'ip' || g.source === 'host') && g.country) parts.push({ key: 'geoip', country: g.country });
    else if (g.source === 'query' && g.country) parts.push({ key: 'geotest', country: g.country });
    else parts.push({ key: 'geonone' });
    if (!has) parts.push({ key: 'notrans', language: code });
    note(parts, has ? null : code);   // no translation: English and a Google Translate link
    show(has ? code : 'en');   // IP language, or English if we have no translation for it
  }).catch(function () { show('en'); });

  // ---- activity log (see src/log.js) ----
  function ev(type, detail) {
    var b = JSON.stringify({ type: type, detail: detail || '', t: new Date().toISOString() });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/event', new Blob([b], { type: 'application/json' }))) return; } catch (e) {}
    try { fetch('/api/event', { method: 'POST', body: b, keepalive: true }); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="tel:"],a[href^="mailto:"]') : null;
    // for an email, only the addresses: what is typed in it is not sent to the server
    if (a) ev(a.href.indexOf('tel:') === 0 ? 'call_tap' : 'email_tap', a.getAttribute('href').split('?')[0]);
  });
  $('#country').addEventListener('change', function () { ev('country_change', this.value); });
  $('#btn-en').addEventListener('click', function () { ev('english'); });
  $('#otherform').addEventListener('submit', function () { ev('typed_search', $('#otherin').value); });
  $('#copy').addEventListener('click', function () { ev('copy_email'); });
  $('#copyto').addEventListener('click', function () { ev('copy_addresses'); });

  // ---- email to the insurer (data/insurer-email.txt): the text typed in each box goes where its ______ is ----
  function message() {
    var boxes = $$('#email textarea'), i = 0;
    return CFG.email.body.replace(/_{3,}/g, function (blank) { return boxes[i++].value.trim() || blank; });
  }
  $('#email').addEventListener('input', function (e) {   // a box grows with its text
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 2 + 'px';
  });
  $('#send').addEventListener('click', function () {
    this.href = this.href.split('&body=')[0] + '&body=' + encodeURIComponent(message().replace(/\n/g, '\r\n'));
  });

  // ---- copy buttons ----
  function copy(btn, text, okKey) {
    var c = btn.parentNode.querySelector('.copied');
    function done(r) { c.textContent = tr(r ? okKey : 'copyfail'); }
    function fb() {
      try { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); var r = document.execCommand('copy'); document.body.removeChild(ta); done(r); }
      catch (e) { done(false); }
    }
    try { navigator.clipboard.writeText(text).then(function () { done(true); }, fb); } catch (e) { fb(); }
  }
  $('#copy').addEventListener('click', function () {
    copy(this, 'Subject: ' + CFG.email.subject + '\n\n' + message(), 'copiedmsg');
  });
  $('#copyto').addEventListener('click', function () {
    copy(this, (CFG.emails || []).join(', '), 'copiedto');
  });
})();
