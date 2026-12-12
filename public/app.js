(function () {
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RTL = ['ar', 'he', 'fa', 'ur'];
  var SAY = {};

  // ---- local SafetyWing numbers (from SafetyWing's list; not toll-free) ----
  var LOCAL = {
    BR: ['+55 11 3197 6670', '+55 21 2018 1218'], CL: ['+56 229 381 950'], CR: ['+506 4 001 5364'],
    SV: ['+503 2 113 0454'], ES: ['+34 91 761 0904'], GT: ['+502 2 278 7023'], MX: ['+52 (55) 41 70 3647'],
    PA: ['+507 833 9569'], PE: ['+511 700 8749', '+511 700 8751'], UY: ['+0004054015'],
    VE: ['+58 212 720 1734', '+58 212 720 5172']
  };
  var LOCAL_LABEL = {
    en: 'Local SafetyWing number in {c} (not toll-free):',
    pt: 'Número local da SafetyWing ({c}, não é gratuito):',
    es: 'Número local de SafetyWing en {c} (no es gratuito):'
  };
  var COUNTRY = '', CL = {}, COUNTRIES = [];
  var NUM = '+1 855 276 8864', PLAN = '8000025448', PATIENT = 'Rafael Gama';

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
      return new Date(Date.UTC(1984, 6, 6)).toLocaleDateString(code + '-u-ca-gregory-nu-latn',
        { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    } catch (e) { return '6 July 1984'; }
  }
  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // local SafetyWing number for the country, under the main number (part 2, step 1)
  function locals(code) {
    var box = $('#local'), nums = LOCAL[COUNTRY];
    box.textContent = '';
    box.hidden = !nums;
    if (!nums) return;
    var lab = LOCAL_LABEL[code] ? code : 'en', cn = COUNTRY;
    try { cn = new Intl.DisplayNames([lab], { type: 'region' }).of(COUNTRY); } catch (e) {}
    box.appendChild(mk('b', null, LOCAL_LABEL[lab].replace('{c}', cn)));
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
      '- ' + t.name + ': ' + PATIENT, '- ' + t.dob + ': ' + dob('en'), '- ' + t.blood + ': A+', '- ' + t.allergy + ': ' + t.allergyv, '',
      t.p2h + ': ' + t.p2s, t.why, '',
      '1. ' + t.s1 + ': ' + NUM, t.tell, '- ' + t.name + ': ' + PATIENT, '- ' + t.dob + ': ' + dob('en'), '- Plan ID: ' + PLAN, '- ' + t.hosp, t.ask, '',
      '2. ' + t.s2, t.s2note, '',
      '3. ' + t.s3, t.s3note].join('\n');
  }

  // every element with data-t gets the text of that key in the chosen language
  function show(code) {
    var c = SAY[code] ? code : 'en', t = SAY[c] || {}, en = SAY.en || {};
    $$('[data-t]').forEach(function (el) {
      var k = el.getAttribute('data-t'), v = t[k] || en[k];
      if (v) el.textContent = v;
    });
    $$('.dob').forEach(function (el) { el.textContent = dob(c); });
    $$('.tr').forEach(function (el) { el.lang = c; el.dir = RTL.indexOf(c) !== -1 ? 'rtl' : 'ltr'; });
    locals(c);
    var sel = $('#country');
    sel.value = COUNTRY && sel.querySelector('option[value="' + COUNTRY + '"]') ? COUNTRY : '';
    $('#btn-en').hidden = c === 'en';
    $('#langnote').hidden = c === 'en';
  }

  // typed language name -> code, using the browser's own language names (English and native)
  var NAMES = null;
  function names() {
    if (NAMES) return NAMES;
    NAMES = {};
    var L = 'abcdefghijklmnopqrstuvwxyz';
    var en;
    try { en = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) { return NAMES; }
    for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) {
      var c = L[i] + L[j], n;
      try { n = en.of(c); } catch (e) { continue; }
      if (!n || n === c) continue;
      NAMES[norm(n)] = c;
      try { NAMES[norm(new Intl.DisplayNames([c], { type: 'language' }).of(c))] = c; } catch (e) {}
    }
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

  // all countries, from the browser's own region names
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
    COUNTRIES.sort(function (a, b) { return a.n.localeCompare(b.n); });
    var sel = $('#country');
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Choose your country'; o0.hidden = true; sel.appendChild(o0);
    var oe = document.createElement('option'); oe.value = '__en'; oe.textContent = 'English'; sel.appendChild(oe);
    COUNTRIES.forEach(function (k) {
      var lg = CL[k.c] && SAY[CL[k.c]] ? CL[k.c] : 'en';
      var o = document.createElement('option');
      o.value = k.c; o.textContent = k.n + ' \u00b7 ' + cap(name(lg), lg);
      sel.appendChild(o);
    });
  }
  var CN = null;
  function cnames() {
    if (CN) return CN;
    CN = { usa: 'US', uk: 'GB', england: 'GB', 'united states of america': 'US' };
    var langs = {};
    COUNTRIES.forEach(function (k) {
      CN[norm(k.n)] = k.c;
      ['es', 'pt', CL[k.c]].forEach(function (l) {
        if (!l) return;
        try {
          langs[l] = langs[l] || new Intl.DisplayNames([l], { type: 'region' });
          var x = langs[l].of(k.c);
          if (x && x !== k.c) CN[norm(x)] = k.c;
        } catch (e) {}
      });
    });
    return CN;
  }
  function note(t) { var g = $('#geonote'); g.textContent = t; g.hidden = !t; }

  function other(text) {
    var res = $('#otherres');
    var cc = cnames()[norm(text)] || '';
    var code = cc ? (CL[cc] || 'en') : resolve(text);
    if (cc) COUNTRY = cc;
    if (code && SAY[code]) { res.hidden = true; note(''); show(code); return; }
    show('en');
    var url = 'https://translate.google.com/?sl=en' + (code ? '&tl=' + encodeURIComponent(code) : '') +
      '&op=translate&text=' + encodeURIComponent(plain());
    res.textContent = 'No built-in translation for "' + text.trim() + '". Showing English. ';
    var a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Translate the instructions with Google Translate';
    res.appendChild(a);
    res.hidden = false;
  }

  Promise.all([
    fetch('/strings/say.json').then(function (r) { return r.json(); }),
    fetch('/api/countries').then(function (r) { return r.json(); })
  ]).then(function (r) {
    SAY = r[0]; CL = r[1];
    buildCountries();
    var sel = $('#country');
    sel.addEventListener('change', function () {
      $('#otherres').hidden = true;
      if (!sel.value) return;
      if (sel.value === '__en') { note(''); show('en'); sel.value = '__en'; return; }
      COUNTRY = sel.value;
      var c = CL[COUNTRY] || 'en';
      note(SAY[c] ? '' : 'There is no translation for ' + cap(name(c), c) + ' yet, so the instructions are in English.');
      show(SAY[c] ? c : 'en');
    });
    $('#btn-en').addEventListener('click', function () { $('#otherres').hidden = true; show('en'); });
    $('#otherform').addEventListener('submit', function (e) { e.preventDefault(); other($('#otherin').value); });
    return fetch('/api/geo' + location.search).then(function (r) { return r.json(); });
  }).then(function (g) {
    COUNTRY = g.country || '';
    var n = '';
    if (g.source === 'ip' || g.source === 'host') n = 'Country and language chosen from your IP address location: ' + g.countryName + '.';
    else if (g.source === 'query') n = 'Test mode: country set to ' + g.countryName + '.';
    else n = 'Your location could not be detected. Language chosen from your browser settings. Choose your country above.';
    if (!SAY[g.code]) n += ' There is no translation for ' + cap(name(g.code), g.code) + ' yet, so the instructions are in English.';
    note(n);
    show(SAY[g.code] ? g.code : 'en');   // IP language, or English if we have no translation for it
  }).catch(function () { show('en'); });

  // ---- activity log (see src/log.js) ----
  function ev(type, detail) {
    var b = JSON.stringify({ type: type, detail: detail || '', t: new Date().toISOString() });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/event', new Blob([b], { type: 'application/json' }))) return; } catch (e) {}
    try { fetch('/api/event', { method: 'POST', body: b, keepalive: true }); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="tel:"],a[href^="mailto:"]') : null;
    if (a) ev(a.href.indexOf('tel:') === 0 ? 'call_tap' : 'email_tap', a.getAttribute('href'));
  });
  $('#country').addEventListener('change', function () { ev('country_change', this.value); });
  $('#btn-en').addEventListener('click', function () { ev('english'); });
  $('#otherform').addEventListener('submit', function () { ev('typed_search', $('#otherin').value); });
  $('#copy').addEventListener('click', function () { ev('copy_email'); });
  $('#copyto').addEventListener('click', function () { ev('copy_addresses'); });

  // ---- copy buttons ----
  var m = $('#msg');
  function copy(btn, text, ok) {
    var c = btn.parentNode.querySelector('.copied');
    function done(r) { c.textContent = r ? ok : 'Copy failed. Select the text and copy it by hand.'; }
    function fb() {
      try { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); var r = document.execCommand('copy'); document.body.removeChild(ta); done(r); }
      catch (e) { done(false); }
    }
    try { navigator.clipboard.writeText(text).then(function () { done(true); }, fb); } catch (e) { fb(); }
  }
  $('#copy').addEventListener('click', function () { copy(this, m.value, 'Message copied.'); });
  $('#copyto').addEventListener('click', function () {
    copy(this, 'rhnotify@safetywing.com, rhpreapproval@safetywing.com, remotehealthclaims@safetywing.com, rhclaims@safetywing.com', 'Addresses copied.');
  });
})();
