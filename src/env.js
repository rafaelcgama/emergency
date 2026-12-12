// Minimal .env loader (no dependency). Existing environment variables win.
const fs = require('fs');

function parse(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if (/^(".*"|'.*')$/.test(v)) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

function read(file) {
  try { return parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

function load(file) {
  const vars = read(file);
  for (const k of Object.keys(vars)) if (process.env[k] === undefined) process.env[k] = vars[k];
}

module.exports = { parse, read, load };
