const http = require('http');
const fs = require('fs');
const path = require('path');
require('./src/env').load(path.join(__dirname, '.env'));
const { COUNTRY_LANG, detect, clientIp } = require('./src/geo');
const log = require('./src/log');

const PORT = +process.env.PORT || 3000;
const FILES = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/index.html': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
  '/strings/say.json': ['strings/say.json', 'application/json; charset=utf-8'],
};

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const f = FILES[url.pathname];
    if (f) {
      res.writeHead(200, { 'content-type': f[1], 'cache-control': 'no-cache' });
      return res.end(fs.readFileSync(path.join(__dirname, f[0])));
    }
    if (url.pathname === '/api/geo') {
      const g = await detect(req, url);
      console.log(new Date().toISOString(), g.country || '?', g.code, g.source || '-');
      log.record('page_view', req, { country: g.country, lang: g.code, source: g.source });
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify(g));
    }
    if (url.pathname === '/api/countries') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
      return res.end(JSON.stringify(COUNTRY_LANG));
    }
    if (url.pathname === '/api/event' && req.method === 'POST') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 2000) break; }
      try {
        const e = JSON.parse(body.slice(0, 2000));
        if (log.EVENTS.has(e.type)) log.record(e.type, req, { detail: String(e.detail || '').slice(0, 120), clientTime: String(e.t || '').slice(0, 40) });
      } catch {}
      res.writeHead(204); return res.end();
    }
    if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
    res.writeHead(404); res.end('Not found');
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end('Server error');
  }
}).listen(PORT, () => console.log('Open http://localhost:' + PORT));
