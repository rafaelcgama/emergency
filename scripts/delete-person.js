// Deletes one person for good: npm run delete maria
//  1. asks once, because it can't be undone
//  2. deletes their page from Cloudflare, with the details it has there, and waits until its address opens nothing
//  3. deletes their folder in profiles/: the details, the QR code and the card
// The folder goes last. If the page can't be deleted, its name is still there for the next try.
// It always needs the name: it never uses the PROFILE in .env.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawnSync } = require('child_process');
const { ROOT, stop, names, pageName, owner } = require('../src/profile');
const { read } = require('../src/env');

const wanted = process.argv[2] || '', people = names().filter(n => n !== 'example');
const name = people.find(n => n.toLowerCase() === wanted.toLowerCase());
if (!name) {
  const why = !wanted ? 'Delete who? For example: npm run delete maria'
    : wanted.toLowerCase() === 'example' ? 'profiles/example is the model for new people, so it is never deleted.'
    : `There is no profile "${wanted}".`;
  stop(`${why}\nYou have: ${people.join(', ') || 'none yet'}`);
}

const dir = `profiles/${name}`, env = read(path.join(ROOT, dir, 'details.env'));
const page = pageName(env), url = (env.PAGE_URL || '').trim(), other = page && owner(page, name);
if (other) {
  stop(`Nothing was deleted: ${name} and ${other} have the same page, so deleting it would take both offline.\n` +
    'In the one that should not have it, open details.env and empty CLOUDFLARE_WORKER_NAME and PAGE_URL. Then try again.');
}
if (url && !page) {
  stop(`Nothing was deleted: ${url} is not on Cloudflare Workers.\nDelete it where it is hosted, empty PAGE_URL in ${dir}/details.env and try again.`);
}

const ask = question => new Promise(answer => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.on('close', () => answer(''));   // Ctrl+C is the same as no
  rl.question(question, text => { answer(text); rl.close(); });
});

// The address of a deleted page answers with an error (404). Cloudflare can take a moment to stop showing the page.
async function gone() {
  for (let i = 0; i < 30; i++) {
    const status = await fetch(url, { signal: AbortSignal.timeout(10000) }).then(r => r.status, () => 0);
    if (status >= 400) return true;
    if (!i) console.log('Waiting until its address stops opening...');
    await new Promise(next => setTimeout(next, 3000));
  }
  return false;
}

(async () => {
  console.log(`\nThis deletes ${name} for good:`);
  if (page) console.log(`- the page ${url || page}. The QR code on the card will open nothing.`);
  console.log(`- the folder ${dir}, with the details, the QR code and the card.\n`);
  if (!/^y(es)?$/i.test((await ask('Type yes to delete: ')).trim())) return console.log('\nNothing was deleted.\n');

  if (page) {
    console.log('\nDeleting the page...');
    const kept = `The folder ${dir} is still there, because the name of the page is in it.`;
    // --force: the question was already answered here
    const r = spawnSync('npx', ['--yes', 'wrangler@4', 'delete', '--name', page, '--force'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const said = `${r.stdout || ''}${r.stderr || r.error || ''}`.trim();
    const missing = r.status !== 0 && /does not exist on your account|(worker|script|service)[ _]not[ _]found|code: 100(07|90)\b/i.test(said);
    if (r.status !== 0 && !missing) {
      stop(`${said}\n\nThe page was not deleted: the reason is in the lines above. ${kept}\nIf you are not signed in to Cloudflare, run: npx wrangler@4 login`);
    }
    if (url && !await gone()) {
      stop(missing
        ? `Cloudflare has no page called ${page} in the account you are signed in to, but ${url} still opens.\nIs it in another account? Sign in to that one (npx wrangler@4 login) and try again. ${kept}`
        : `Cloudflare deleted the page, but ${url} still opens.\nWait a few minutes and run the same command again. ${kept}`);
    }
    // the settings of the last deploy, if it was for this page
    const conf = path.join(ROOT, 'wrangler.jsonc');
    if (fs.existsSync(conf) && fs.readFileSync(conf, 'utf8').includes(`"${page}"`)) fs.rmSync(conf);
  }

  fs.rmSync(path.join(ROOT, dir), { recursive: true });
  console.log('\nDeleted for good:');
  if (page) console.log(`- the page ${url || page}. Its address and the QR code open nothing now.`);
  console.log(`- the folder ${dir}.\n`);
  if (page) console.log('Only the activity log still has the visits to that page (README, "Activity log").\n');
})();
