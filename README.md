# Emergency page and card

**Goal:** if you can't contact your health insurer yourself, whoever finds you can do it, within the deadline your policy sets.

Two pieces:

1. **A wallet card** (`card/`) with the essentials printed on it and a QR code.
2. **A web page** the QR code opens, in the reader's language, with everything needed to call and email the insurer and to reach your family.

Nothing personal is in the code. Your details, your insurer and your host come from `.env`; local insurer numbers by country come from `data/local-numbers.json`. Anyone can reuse it with their own data.

## Set up for yourself

1. `cp .env.example .env` and fill it in: name, date of birth, blood type, allergy, insurer name, plan ID, phone numbers, emails, contact deadline in hours, family contacts, page address.
2. Edit `data/local-numbers.json`: the local numbers your insurer gives per country (ISO country code -> list of numbers), and `tollFree` (false if calling them isn't free). Empty `"numbers": {}` if there are none.
3. `npm start` and open http://localhost:3100 to check.
4. Host it (below), put the address in `PAGE_URL`, regenerate the QR code for that address (`card/qr.svg`), then `npm run card` and print `card/emergency-card-a4.pdf`.
5. Optional: `npm run setup` so every `git pull` rebuilds the card, and the GitHub secrets under "Automatic deploy" so every merge to `main` goes live by itself.

## The page

Two parts, by who reads it and when:

1. **Emergency, for first responders.** What to show: name, date of birth, blood type, allergy, and "show this page or the QR code at the hospital".
2. **At the hospital, for hospital staff.** The contact deadline (`NOTIFY_HOURS`) in bold, then three steps:
   1. Call the insurer: the main number, the local number for the visitor's country (if there is one), backup numbers, what to tell them, ask for a reference number.
   2. Email the insurer: every address in `INSURER_EMAILS`, a ready-made message in English, copy buttons.
   3. Tell family or friends: the `CONTACT_<n>` entries, with phone and email.

Language:

- A **country** dropdown at the top defaults to the country of the visitor's IP address. The language follows the country (33 languages, `strings/say.json`). It is short on purpose: "English", the main country of each translated language, the countries in `data/local-numbers.json`, and the visitor's own country. Names are shown in the language on screen.
- A box below it takes a **country or a language name**, in English, in the language itself or in any of the 33 languages (names come from the browser).
- No translation for the country or language: the page stays in English and offers a Google Translate link with the instructions filled in.
- Every text on the page is translated, the country picker and its messages included. The email to the insurer stays in English on purpose.
- Translations are static files written by AI, not checked by native speakers. No translation service or API is used. When the page is not in English, a note in the reader's language says so and that the official version is English.
- No translation service and no API keys.

### Activity log (evidence)

In case the contact deadline is ever disputed, the page records that it was used. Every page open and every tap on a phone number, email link, copy button or language change is logged with time, IP, country, language and device. Each entry holds the hash of the entry before it, so editing or deleting an old entry breaks the chain.

- Locally: `logs/events.jsonl` (git-ignored).
- On Cloudflare: the D1 database named in `CLOUDFLARE_D1_NAME`.
- Check a log: `npm run verify-log` (local file), or for the online one:

```sh
npx wrangler d1 execute <CLOUDFLARE_D1_NAME> --remote --json --command "select data from events order by id" > d1.json
node src/log.js verify d1.json
```

Limits: it records that the page was opened and what was tapped, not whether a call connected. It is your own record, so it may carry less weight than a third party's.

## The card

```
card/card.template.html      The card (A4 sheet, two copies); {{...}} are filled from .env
card/card.html               npm run card writes it (git-ignored: it has your details)
card/qr.svg, card/qr.png     QR code for PAGE_URL (error correction Q): regenerate it for your address
card/design/                 Source of the original design canvas
```

- Size: 85.6 × 54 mm (credit card), front and back side by side on one strip.
- **Print at 100% ("Actual size", no scaling)**, cut along the outline, fold on the dashed line with the printed sides out.
- Front: "Medical emergency" (EN/PT/ES), QR code, name, date of birth, blood type, allergy, insurer and Plan ID, main number and the deadline.
- Back: what to say to the insurer, all insurer numbers and emails, the local numbers from `data/local-numbers.json`, family phone numbers, the page address.
- Make the card and its PDF, `card/card.html` and `card/emergency-card-a4.pdf` (both git-ignored, they have your details):

```sh
npm run card     # the PDF needs Chrome, Edge or Chromium (or CHROME_PATH)
npm run setup    # once: from then on, every git pull rebuilds both by itself
```

The card has room for about 14 local numbers and 4 contacts. If the page address changes, the QR code and the card must be regenerated.

## Run locally

Node 18 or newer. Nothing to install.

```sh
npm start        # http://localhost:3100 (or PORT in .env)
```

```
http://localhost:3100/?country=ES     # pretend the visitor is in Spain
http://localhost:3100/?lang=fr        # force a language
```

On your own computer the IP is private, so the server looks up the public IP of the machine itself (ipwho.is, fallback ipapi.co). Without a `.env` the page has empty fields.

## Hosting

Any host that runs Node 18 works: `npm start` serves everything (set `PORT`, and the `.env` keys as environment variables or a `.env` file). The visitor's country comes from a `cf-ipcountry` header if the host sets one, otherwise from an IP lookup. Put the public address in `PAGE_URL`.

### Cloudflare Workers (one option, free)

Free plan: 100,000 requests a day, no sleeping, country detection built in. `worker/index.js` is the Cloudflare version of `server.js`; static files in `public/` are served by Cloudflare. `npm run deploy:cloudflare` writes `wrangler.jsonc` from `wrangler.template.jsonc` with the `CLOUDFLARE_*` keys in `.env`, uploads the page details from `.env` as Worker secrets, and deploys.

First time:

```sh
npx wrangler login
npx wrangler d1 create emergency-logs                 # put its name and id in .env (CLOUDFLARE_D1_NAME, CLOUDFLARE_D1_ID)
npm run deploy:cloudflare
npx wrangler d1 execute emergency-logs --remote --file=worker/schema.sql
```

Every update by hand (not needed once the automatic deploy below is set up):

```sh
npm test
npm run deploy:cloudflare
npm run test:live
```

#### Automatic deploy (GitHub Actions)

`.github/workflows/ci.yml` runs the tests and a Cloudflare build check on every pull request. On every push to `main` (a merged pull request too), it runs them again, deploys, and checks the live page. Without the secrets below it only tests.

Set it up once, in the GitHub repository under Settings > Secrets and variables > Actions > New repository secret:

- `CLOUDFLARE_API_TOKEN`: in the Cloudflare dashboard, My Profile > API Tokens > Create Token > Create Custom Token, with these permissions:
  - Account > Workers Scripts > Edit
  - Account > D1 > Edit
  - User > Memberships > Read
  - User > User Details > Read

  Under Account Resources choose Include > your account. No zone permission is needed for a `workers.dev` address. (The "Edit Cloudflare Workers" template asks for a zone and won't save without one.) Create it and paste it here.
- `CLOUDFLARE_ACCOUNT_ID`: shown on the Workers & Pages overview page in the Cloudflare dashboard.
- `ENV_FILE`: the whole content of your `.env`. Or from this folder: `gh secret set ENV_FILE < .env`.

When you change `.env`, update `ENV_FILE` too. The Actions tab also has a "Run workflow" button to deploy `main` by hand.

Secrets stay on Cloudflare after you remove a key from `.env`; delete them with `npx wrangler secret delete <KEY>`.

## Tests

```sh
npm test          # everything offline
npm run test:live # the page at PAGE_URL (adds a page_view to the online log)
```

What they check:

- **Content** (rendered with the sample data in `.env.example`): plan ID, main number, blood type, allergy and deadline are on the page; every phone link dials the number it shows; family contacts and insurer emails are there; no personal data in `app.js`; every language has every text the page uses, with the insurer and deadline as placeholders.
- **Card:** has the plan ID, main number, deadline, medical info, family numbers, emails, page address, every local number, and the QR code.
- **Country detection:** Cloudflare's country header, test overrides, fallback to English, browser language when there is no country, main countries map to a language we have.
- **Server:** pages and APIs answer; page opens and taps are logged; unknown event types are ignored; the hash chain is intact and an edited or deleted line is detected.
- **Setup:** GitHub Actions tests every pull request and deploys only from `main` after the tests pass; every secret it uses is explained here; every Cloudflare config key is in `.env.example`; `npm run card` makes the PDF and the git hook rebuilds it; `.env`, `wrangler.jsonc`, the card and its PDF, and the logs are git-ignored.
- **Live:** the page at `PAGE_URL` is up, has the plan ID, and detects country and language. Runs by itself after every deploy.

## Layout

```
.env.example        Every personal, insurer and hosting setting (copy to .env)
data/local-numbers.json  Local insurer numbers by country, and whether they are free to call
templates/page.html The page; {{...}} are filled from .env by src/page.js
public/             app.js (country, language, local numbers), style.css
strings/say.json    Every text on the page in 33 languages ({insurer}, {hours}, {country} ... are filled in)
src/config.js       .env -> page details
src/page.js         Fills the page and card templates
src/geo.js          IP -> country -> language
src/log.js          Activity log + verify
src/env.js          .env loader
server.js           Local server
worker/             Cloudflare version (index.js) and log table (schema.sql)
wrangler.template.jsonc  Cloudflare config template
scripts/            build-card.js (card + PDF), deploy-cloudflare.js
card/               Wallet card: template, QR code, design
.github/workflows/  ci.yml: tests every pull request, deploys main to Cloudflare
.githooks/          post-merge: rebuilds the card and PDF after git pull (turn on with npm run setup)
test/               Tests
```

## Editing

- Your details: `.env`. After a change: restart the server, `npm run card`, and update the `ENV_FILE` secret on GitHub (`gh secret set ENV_FILE < .env`) so the next deploy uses them.
- Page text: `templates/page.html`. Translated texts have `data-t="key"` (`data-tph` for a placeholder); their translations are in `strings/say.json`. Messages that `public/app.js` shows (notes, copy confirmations, the local-number label) are there too, read with `tr('key')`. Every language must have the same keys and placeholders; `npm test` checks it.
- Local insurer numbers by country: `data/local-numbers.json`. The page and the card both read it.
- New country-to-language mapping: `src/geo.js`.
