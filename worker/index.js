// Cloudflare Worker: same API as server.js. Static files (public/) are served by Cloudflare directly.
// The code is the same for everyone: the person's details and texts come from Worker secrets, uploaded by
// scripts/deploy-cloudflare.js.
import geo from '../src/geo.js';
import config from '../src/config.js';
import render from '../src/page.js';
import SAY from '../strings/say.json';
import PAGE from '../templates/page.html';

const EVENTS = new Set(['call_tap', 'email_tap', 'copy_email', 'copy_addresses', 'country_change', 'typed_search', 'english']);
const json = o => new Response(JSON.stringify(o), {
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' }
});

// geo.detect expects a Node-style request; Cloudflare gives the country directly.
function nodeReq(request) {
  return {
    headers: {
      'cf-ipcountry': (request.cf && request.cf.country) || request.headers.get('cf-ipcountry') || '',
      'accept-language': request.headers.get('accept-language') || ''
    },
    socket: {}
  };
}

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

// Append-only log in D1, chained by hash like logs/events.jsonl in the Node version.
async function record(env, request, type, extra) {
  try {
    const last = await env.DB.prepare('SELECT hash FROM events ORDER BY id DESC LIMIT 1').first();
    const e = {
      t: new Date().toISOString(), type,
      page: new URL(request.url).hostname,   // all pages share the log
      ip: request.headers.get('cf-connecting-ip') || '',
      ua: (request.headers.get('user-agent') || '').slice(0, 200),
      ...extra,
      prev: (last && last.hash) || '0'.repeat(64)
    };
    e.hash = await sha256(JSON.stringify(e));
    await env.DB.prepare('INSERT INTO events (t, type, data, hash) VALUES (?, ?, ?, ?)')
      .bind(e.t, type, JSON.stringify(e), e.hash).run();
  } catch (err) { console.error('log failed', err && err.message); }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === '/' || p === '/index.html') {
      const cfg = config.fromEnv(JSON.parse(env.DETAILS), JSON.parse(env.LOCAL_NUMBERS), env.EMAIL_TEXT);
      return new Response(render.page(PAGE, cfg, SAY), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }
      });
    }
    if (p === '/strings/say.json') return json(SAY);
    if (p === '/api/countries') return json(geo.COUNTRY_LANG);
    if (p === '/api/geo') {
      const g = await geo.detect(nodeReq(request), url);
      ctx.waitUntil(record(env, request, 'page_view', { country: g.country, lang: g.code, source: g.source }));
      return new Response(JSON.stringify(g), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (p === '/api/event' && request.method === 'POST') {
      try {
        const e = JSON.parse((await request.text()).slice(0, 2000));
        if (EVENTS.has(e.type)) ctx.waitUntil(record(env, request, e.type, { detail: String(e.detail || '').slice(0, 120), clientTime: String(e.t || '').slice(0, 40) }));
      } catch {}
      return new Response(null, { status: 204 });
    }
    if (p === '/healthz') return new Response('ok');
    return new Response('Not found', { status: 404 });
  }
};
