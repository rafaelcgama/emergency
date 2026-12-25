# Emergency page and card

**Goal:** if you can't contact your health insurer yourself, whoever finds you can do it, within the deadline your policy sets.

Two pieces:

1. **A wallet card** (`card/`) with the essentials printed on it and a QR code.
2. **A web page** the QR code opens, in the reader's language, with everything needed to call and email the insurer and to reach your family.

Nothing personal is in the code. Your details, your insurer and your host come from `.env`; the email to your insurer comes from `data/insurer-email.txt` and its local numbers by country from `data/local-numbers.json`. Anyone can reuse it with their own data and insurer; SafetyWing is the default.

## Set up for yourself

You need [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org) (the LTS version), Chrome, and a free [Cloudflare account](https://dash.cloudflare.com/sign-up) if you host the page there. Run the commands one at a time in a terminal. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install).

1. **Get the code and your settings file:**

   ```sh
   git clone https://github.com/rafaelcgama/emergency.git
   cd emergency
   cp .env.example .env
   ```

2. **Fill in your details.** Open `.env` and replace the examples with yours: name, date of birth, blood type, allergy, insurer name, plan ID, phone numbers, emails, contact deadline in hours, family contacts. Leave `PAGE_URL` and `CLOUDFLARE_D1_ID` for step 4.

   **Not with SafetyWing? Change these two files too:**

   - `data/insurer-email.txt`: the email the page offers to send to your insurer. It was written for SafetyWing, and another insurer may ask for something else. You can change every word; the file explains how.
   - `data/local-numbers.json`: the local numbers your insurer gives per country (ISO country code -> list of numbers), `tollFree` (false if calling them isn't free) and `insurer` (whose numbers they are). Use `"numbers": {}` if your insurer has none.
3. **Check it on your computer.** Run `npm start`. It tells you what is still an example or still SafetyWing's. Open http://localhost:3100 and read every detail. Press `Ctrl` + `C` to stop.
4. **Put it online** (see [Hosting](#hosting)). You get your own page address. Put it in `.env`, after `PAGE_URL=`.

   > **Use your own address, not an example.** On Cloudflare it ends in `.workers.dev`, and the middle part is the name *you* picked there. Someone who picked `maria-silva` gets `https://emergency.maria-silva.workers.dev`. Yours will be different.
5. **Make the card.** Run `npm run card` and print `card/emergency-card-a4.pdf` (see [The card](#the-card)). Scan the QR code with your phone: your own page must open.
6. **Optional:** `npm run setup` so every `git pull` rebuilds the card, and the automatic deploy below.

### Automatic deploy: connect GitHub to Cloudflare

**Your page and card are done, so you can stop here.** This last part is optional and makes your page update by itself when you change the code.

`.github/workflows/ci.yml` runs the tests and a Cloudflare build check on every pull request. On every push to `main` (a merged pull request too), it runs them again, deploys, and checks the live page. Without the secrets below it only tests.

Finish steps 1 to 5 first. You also need a [GitHub account](https://github.com/signup) and the [GitHub command line tool](https://cli.github.com) (`gh`).

**1. Put the code in your own GitHub repository.** Skip this if it's already there.

```sh
gh auth login --web --git-protocol https --scopes workflow
git remote remove origin
gh repo create emergency --private --source=. --remote=origin
```

**2. Copy your Cloudflare account ID.** Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages). Under **Account Details**, click the copy button next to **Account ID**. Then run this and paste it when asked:

```sh
gh secret set CLOUDFLARE_ACCOUNT_ID
```

**3. Create a Cloudflare API token.** This is the password that lets GitHub update your page.

1. Open [API tokens](https://dash.cloudflare.com/?to=/:account/settings/profile/api-tokens) and click **Create token**.
2. Name it `emergency` and choose **Start from scratch**.
3. Add an **Account policy** for your account: Workers Scripts **Edit** and D1 **Edit**.
4. Add a **User policy**: Memberships **Read** and User Details **Read**.
5. Click **Continue to summary**, then **Create token**, and copy it. Cloudflare shows it only once.

No zone permission is needed for a `workers.dev` address. (The "Edit Cloudflare Workers" template asks for a zone.) Then run this and paste the token when asked:

```sh
gh secret set CLOUDFLARE_API_TOKEN
```

**4. Send your details.** This stores your whole `.env` as an encrypted secret:

```sh
gh secret set ENV_FILE < .env
```

**5. Check the names.** `gh secret list` must show all three: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `ENV_FILE`. You can also see them on GitHub under Settings > Secrets and variables > Actions.

**6. Push to `main`:**

```sh
git add -A
git commit -m "My emergency page"
git push -u origin main
```

**7. Check that it worked.** Run `gh repo view --web` and open the **Actions** tab. After a few minutes there is a green check mark. If there is a red cross, click it to see which step failed; most often a secret was pasted wrong, so set it again and click **Re-run all jobs**.

When you change `.env`, update `ENV_FILE` too (step 4), then deploy with the "Run workflow" button in the Actions tab, or `gh workflow run ci.yml`.

## The page

Two parts, by who reads it and when:

1. **Emergency, for first responders.** What to show: name, date of birth, blood type, allergy, and "show this page or the QR code at the hospital".
2. **At the hospital, for hospital staff.** The contact deadline (`NOTIFY_HOURS`) in bold, then three steps:
   1. Call the insurer: the main number, the local number for the visitor's country (if there is one), backup numbers, what to tell them, ask for a reference number.
   2. Email the insurer: the email from `data/insurer-email.txt`, in English, with a box for each blank. A button opens it in the reader's email app, addressed to everyone in `INSURER_EMAILS`. If that doesn't work, two buttons copy the addresses and the message.
   3. Tell family or friends: the `CONTACT_<n>` entries, with phone and email.

Language:

- A **country** dropdown at the top defaults to the country of the visitor's IP address. The language follows the country (33 languages, `strings/say.json`). It is short on purpose: "English", the main country of each translated language, the countries in `data/local-numbers.json`, and the visitor's own country. Names are shown in the language on screen.
- A box below it takes a **country or a language name**, in English, in the language itself or in any of the 33 languages (names come from the browser).
- No translation for the country or language: the page stays in English and offers a Google Translate link with the instructions filled in.
- Every text on the page is translated, the country picker and its messages included. The email to the insurer stays in English on purpose; what to type in each box is also shown in the reader's language.
- Translations are static files written by AI, not checked by native speakers. No translation service or API is used. When the page is not in English, a note in the reader's language says so and that the official version is English.

### Activity log (evidence)

In case the contact deadline is ever disputed, the page records that it was used. Every page open and every tap on a phone number, email link, copy button or language change is logged with time, IP, country, language and device. What is typed in the email is not logged. Each entry holds the hash of the entry before it, so editing or deleting an old entry breaks the chain.

- Locally: `logs/events.jsonl` (git-ignored).
- On Cloudflare: the D1 database named in `CLOUDFLARE_D1_NAME`.
- Check a log: `npm run verify-log` (local file), or for the online one (change `emergency-logs` if you use another `CLOUDFLARE_D1_NAME`):

```sh
mkdir -p logs
npx wrangler@4 d1 execute emergency-logs --remote --json --command "select data from events order by id" > logs/online.json
node src/log.js verify logs/online.json
```

`logs/online.json` has visitors' IP addresses. Delete it when you're done.

Limits: it records that the page was opened and what was tapped, not whether a call connected. It is your own record, so it may carry less weight than a third party's.

## The card

```
card/card.template.html      The card (A4 sheet, two copies); {{...}} are filled from .env
card/card.html               npm run card writes it (git-ignored: it has your details)
card/qr.svg                  QR code for PAGE_URL (error correction Q): npm run card makes it
card/qr.png                  Old image copy of the QR code: not used by the card and not updated
```

- Size: 85.6 × 54 mm (credit card), front and back side by side on one strip.
- **Print at 100% ("Actual size", no scaling)**, cut along the outline, fold on the dashed line with the printed sides out.
- Front: "Medical emergency" (EN/PT/ES), QR code, name, date of birth, blood type, allergy, insurer and Plan ID, main number and the deadline.
- Back: what to say to the insurer, all insurer numbers and emails, the local numbers from `data/local-numbers.json`, family phone numbers, the page address.
- Make the QR code, the card and its PDF, `card/card.html` and `card/emergency-card-a4.pdf` (the last two are git-ignored, they have your details):

```sh
npm run card     # the PDF needs Chrome, Edge or Chromium (or CHROME_PATH)
npm run setup    # once: from then on, every git pull rebuilds both by itself
```

The card has room for about 14 local numbers and 4 contacts. `npm run card` makes a new QR code when `PAGE_URL` changes (this needs internet), and stops if `PAGE_URL` is empty or still an example. If the page address changes, run it again and print the new card.

## Run locally

Node 18 or newer (deploying to Cloudflare needs Node 22.19 or newer). No packages to install.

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

First time, one command at a time:

1. Log in. A browser window opens; allow access.

   ```sh
   npx wrangler@4 login
   ```
2. Create the database for the activity log. If it offers to change a config file, answer no.

   ```sh
   npx wrangler@4 d1 create emergency-logs
   ```

   It prints a `database_id`. Paste it in `.env` after `CLOUDFLARE_D1_ID=`, without quotes.
3. Put the page online. If it asks you to choose a `workers.dev` name, pick any you like: it becomes part of your address.

   ```sh
   npm run deploy:cloudflare
   ```

   It prints your page address, the one ending in `.workers.dev`. Put it in `.env` after `PAGE_URL=`.
4. Create the log table. If it asks to confirm, type `y`.

   ```sh
   npx wrangler@4 d1 execute emergency-logs --remote --file=worker/schema.sql
   ```

Open your address: you should see your own details. A new address can take a few minutes to work.

Every update by hand (not needed once the [automatic deploy](#automatic-deploy-connect-github-to-cloudflare) is set up):

```sh
npm test
npm run deploy:cloudflare
npm run test:live
```

Secrets stay on Cloudflare after you remove a key from `.env`; delete them with `npx wrangler@4 secret delete PATIENT_NAME` (use the name of the key you removed).

## Tests

```sh
npm test          # everything offline
npm run test:live # the page at PAGE_URL (adds a page_view to the online log)
```

What they check:

- **Content** (rendered with the sample data in `.env.example`): plan ID, main number, blood type, allergy and deadline are on the page; every phone link dials the number it shows; family contacts and insurer emails are there; `data/insurer-email.txt` has a subject, the patient's name and the plan ID, every blank in it becomes a box, and the button opens the whole email; no personal data in `app.js`; every language has every text the page uses, with the insurer and deadline as placeholders.
- **Card:** has the plan ID, main number, deadline, medical info, family numbers, emails, page address, every local number, and the QR code.
- **Country detection:** Cloudflare's country header, test overrides, fallback to English, browser language when there is no country, main countries map to a language we have.
- **Server:** pages and APIs answer; page opens and taps are logged; unknown event types are ignored; the hash chain is intact and an edited or deleted line is detected.
- **Setup:** the reminders of `npm start` name what is still an example or another insurer's, and never show a value; `npm run card` refuses an empty or example `PAGE_URL`; GitHub Actions tests every pull request and deploys only from `main` after the tests pass; every secret it uses is explained here; every Cloudflare config key is in `.env.example`; `npm run card` makes the PDF and the git hook rebuilds it; `.env`, `wrangler.jsonc`, the card and its PDF, and the logs are git-ignored.
- **Live:** the page at `PAGE_URL` is up, has the plan ID, and detects country and language. Runs by itself after every deploy.

## Layout

```
.env.example        Every personal, insurer and hosting setting (copy to .env)
data/insurer-email.txt   The email to the insurer, written for SafetyWing: change it for yours
data/local-numbers.json  Local insurer numbers by country, and whether they are free to call
templates/page.html The page; {{...}} are filled from .env by src/page.js
public/             app.js (country, language, local numbers, email), style.css
strings/say.json    Every text on the page in 33 languages ({insurer}, {hours}, {country} ... are filled in)
src/config.js       .env and the email -> page details
src/setup.js        What is still an example or another insurer's (shown by npm start and the deploy)
src/page.js         Fills the page and card templates
src/geo.js          IP -> country -> language
src/log.js          Activity log + verify
src/env.js          .env loader
server.js           Local server
worker/             Cloudflare version (index.js) and log table (schema.sql)
wrangler.template.jsonc  Cloudflare config template
scripts/            build-card.js (QR code + card + PDF), deploy-cloudflare.js
card/               Wallet card: template, QR code, fonts
.github/workflows/  ci.yml: tests every pull request, deploys main to Cloudflare
.githooks/          post-merge: rebuilds the card and PDF after git pull (turn on with npm run setup)
test/               Tests
```

## Editing

- Your details: `.env`. After a change: restart the server, `npm run card`, and update the `ENV_FILE` secret on GitHub (`gh secret set ENV_FILE < .env`) so the next deploy uses them.
- Page text: `templates/page.html`. Translated texts have `data-t="key"` (`data-tph` for a placeholder); their translations are in `strings/say.json`. Messages that `public/app.js` shows (notes, copy confirmations, the local-number label) are there too, read with `tr('key')`. Every language must have the same keys and placeholders; `npm test` checks it.
- Email to the insurer: `data/insurer-email.txt`. Keep it in English. If you add a blank, put the text before it in `strings/say.json` too (in every language), and the page shows it in the reader's language.
- Local insurer numbers by country: `data/local-numbers.json`. The page and the card both read it.
- New country-to-language mapping: `src/geo.js`.
