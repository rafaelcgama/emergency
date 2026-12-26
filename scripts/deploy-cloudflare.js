// Puts one person's page online on Cloudflare Workers, or updates it, and makes their card:
//   npm run deploy:cloudflare maria                (no name: PROFILE in .env)
//   npm run deploy:cloudflare maria new-address    (the card is lost, or the address got out)
//  1. the first time, gives the page a name nobody can guess, kept in profiles/maria/details.env
//  2. writes wrangler.jsonc from wrangler.template.jsonc, with the CLOUDFLARE_* settings in .env
//  3. uploads the details and texts as Worker secrets and deploys: the code is the same for everyone
// Add -- --dry-run to only build. Runs by itself on every push to main: .github/workflows/ci.yml
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, stop, open, save, pageName, newPageName, owner } = require('../src/profile');
const { KEY } = require('../src/config');
const { remind } = require('../src/setup');

const args = process.argv.slice(2), flags = args.filter(a => a.startsWith('-')), words = args.filter(a => !a.startsWith('-'));
const dry = flags.includes('--dry-run'), move = words.includes('new-address');
const p = open(words.find(w => w !== 'new-address'));
if (p.name === 'example') stop('profiles/example is only the model for new people. To add someone: copy the folder profiles/example, name it after them and fill in details.env');

// Which page
let page = pageName(p.env);
const old = move ? page : '', first = !page && !p.env.PAGE_URL;
if (p.name && (move || first)) {
  page = newPageName();
  Object.assign(p.env, { CLOUDFLARE_WORKER_NAME: page, PAGE_URL: '' });
}
if (!p.name && (move || !page)) stop('Whose page? For example: npm run deploy:cloudflare maria');
if (!page) stop(`The address in ${p.dir}/details.env does not end in .workers.dev, so add the name of its Worker there: CLOUDFLARE_WORKER_NAME=...`);
const other = owner(page, p.name);
if (other) {
  stop(`Nothing was changed: ${p.name || '.env'} and ${other} have the same page, so one would replace the other.\n` +
    'In the one that should get a new page, open details.env and empty CLOUDFLARE_WORKER_NAME and PAGE_URL.');
}

const settings = { ...p.base, CLOUDFLARE_WORKER_NAME: page }, missing = [];
const conf = fs.readFileSync(path.join(ROOT, 'wrangler.template.jsonc'), 'utf8')
  .replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => settings[k] || (missing.push(k), m));
if (missing.length) stop(`Missing in .env: ${missing.join(', ')} (README, "Set up on a new computer", step 2)`);
if (p.name && first && !dry) save(p, 'CLOUDFLARE_WORKER_NAME');   // if something fails below, the next try uses the same page
fs.writeFileSync(path.join(ROOT, 'wrangler.jsonc'), conf);

const details = Object.fromEntries(Object.entries(p.env).filter(([k, v]) => KEY.test(k) && v));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emergency-'));
const secrets = path.join(tmp, 'secrets.json'), report = path.join(tmp, 'report.json');
fs.writeFileSync(secrets, JSON.stringify({
  DETAILS: JSON.stringify(details), LOCAL_NUMBERS: JSON.stringify(p.local), EMAIL_TEXT: p.email
}), { mode: 0o600 });
// On GitHub, the address stays out of the log: in a public repository anyone can read it
if (process.env.GITHUB_ACTIONS) console.log('::add-mask::' + page);
let deployed = false, address = '';
try {
  execFileSync('npx', ['--yes', 'wrangler@4', 'deploy', '--secrets-file', secrets, ...flags],
    { cwd: ROOT, stdio: 'inherit', env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: report } });
  deployed = true;
  // wrangler writes the address in this report
  address = (fs.readFileSync(report, 'utf8').match(new RegExp(`https://${page}\\.[a-z0-9-]+\\.workers\\.dev`)) || [''])[0];
} catch (e) {
  if (!deployed && e.status == null) console.error(e.message);   // npx itself did not run
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
if (!deployed) stop('It did not work: the reason is in the lines above.');
remind(p);

if (p.name && !dry) {
  if (!p.env.PAGE_URL) {
    p.env.PAGE_URL = address;
    save(p, 'CLOUDFLARE_WORKER_NAME', 'PAGE_URL');
    if (!address) {
      stop(`The page is online. Its address is in the lines above and ends in .workers.dev: put it in ${p.dir}/details.env, after PAGE_URL=.\n` +
        `Then make the card: npm run card ${p.name}` + (old ? `\nThe old page is still online too. Its name is ${old}` : ''));
    }
  }
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'build-card.js'), p.name], { stdio: 'inherit' });
  } catch { process.exit(1); }   // it said why
  if (old) {
    console.log(`\nThe old address still works. Print the new card and scan it. Then delete the old page:\n\n  npx wrangler@4 delete --name ${old}\n\n` +
      'Does GitHub deploy this page? Send your details again first (README, Automatic deploy, step 4), or the old page comes back.\n');
  }
}
