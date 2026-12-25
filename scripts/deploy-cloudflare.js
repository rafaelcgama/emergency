// Deploys to Cloudflare Workers using .env:
//  1. writes wrangler.jsonc from wrangler.template.jsonc (CLOUDFLARE_* keys)
//  2. uploads the page details (the keys in src/config.js KEY) as Worker secrets, then deploys
// Usage: npm run deploy:cloudflare            (add -- --dry-run to only build)
// Runs by itself on every push to main: .github/workflows/ci.yml
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const env = { ...require('../src/env').read(path.join(ROOT, '.env')), ...process.env };
const { KEY } = require('../src/config');
const { remind } = require('../src/setup');

const tpl = fs.readFileSync(path.join(ROOT, 'wrangler.template.jsonc'), 'utf8');
const missing = [];
const conf = tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => env[k] || (missing.push(k), m));
if (missing.length) { console.error('Missing in .env: ' + missing.join(', ')); process.exit(1); }
fs.writeFileSync(path.join(ROOT, 'wrangler.jsonc'), conf);

const secrets = {};
for (const k of Object.keys(env)) if (KEY.test(k) && env[k]) secrets[k] = env[k];
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-')), 'secrets.json');
fs.writeFileSync(tmp, JSON.stringify(secrets), { mode: 0o600 });
try {
  execFileSync('npx', ['--yes', 'wrangler@4', 'deploy', '--secrets-file', tmp, ...process.argv.slice(2)], { cwd: ROOT, stdio: 'inherit' });
} finally {
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
}
remind(env);
