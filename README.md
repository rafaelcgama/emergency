# Emergency page and card

**Goal:** if I can't contact my health insurer myself, whoever finds me can do it, within the 72 hours the policy requires.

Two pieces:

1. **A wallet card** (`card/`) with the essentials printed on it and a QR code.
2. **A web page** the QR code opens: **https://emergency.rafaelcgama.workers.dev**, in the reader's language, with everything needed to call and email the insurer and to reach my family.

Insurance: SafetyWing Nomad Insurance, plan "Complete" (Nomad Health VIP 6.0 Standard), Plan ID 8000025448, started 15 May 2026.

## The page

Two parts, by who reads it and when:

1. **Emergency, for first responders.** What to show: name, date of birth, blood type (A+), allergy (aspirin / ASA), and "show this page or the QR code at the hospital".
2. **At the hospital, for hospital staff.** The 72-hour rule in bold, then three steps:
   1. Call the insurer: +1 855 276 8864, the local SafetyWing number for the visitor's country (if there is one), backup numbers, what to tell them, ask for a reference number.
   2. Email the insurer: all four addresses (the policy and the card list different ones, so use all), a ready-made message in English, copy buttons.
   3. Tell family or friends: Jose Gama (Father), Angela Gama (Mother), Mariana Gama (Sister), Arthur Ribeiro (Friend), with phone and email.

Language:

- A **country** dropdown at the top defaults to the country of the visitor's IP address. The language follows the country (33 languages, `strings/say.json`). "English" is the first option.
- A box below it takes a **country or a language name**, in English or the local language. No translation for it: the page stays in English and offers a Google Translate link.
- Translations are static files written by AI, not checked by native speakers. When the page is not in English, a note in the reader's language says so and that the official version is English.
- No translation service and no API keys.

### Activity log (evidence)

In case the 72-hour rule is ever disputed, the page records that it was used. Every page open and every tap on a phone number, email link, copy button or language change is logged with time, IP, country, language and device. Each entry holds the hash of the entry before it, so editing or deleting an old entry breaks the chain.

- Locally: `logs/events.jsonl` (git-ignored).
- Online: the Cloudflare D1 database `emergency-logs`.
- Check a log: `npm run verify-log` (local file), or for the online one:

```sh
npx wrangler d1 execute emergency-logs --remote --json --command "select data from events order by id" > d1.json
node src/log.js verify d1.json
```

Limits: it records that the page was opened and what was tapped, not whether a call connected. It is my own record, so it may carry less weight than a third party's.

## The card

`card/` keeps everything needed to reprint it:

```
card/emergency-card-a4.pdf   Ready to print: A4, two copies
card/card.html               Same sheet as a standalone page (fonts in card/fonts/)
card/qr.svg, card/qr.png     QR code for https://emergency.rafaelcgama.workers.dev (error correction Q)
card/design/                 Source of the design canvas (Front, Back, Print sheet)
```

- Size: 85.6 × 54 mm (credit card), front and back side by side on one strip.
- **Print at 100% ("Actual size", no scaling)**, cut along the outline, fold on the dashed line with the printed sides out.
- Front: "Medical emergency" (EN/PT/ES), QR code, name, date of birth, blood type, allergy, insurer and Plan ID, main number and the 72-hour rule.
- Back: what to say to the insurer, all SafetyWing numbers and emails, the 14 local numbers, family phone numbers, the page address.
- Design canvas (editable): https://claude.ai/artifact/T2q1q9Rb8uysFuFiUKeU9N
- After changing `card/card.html`, regenerate the PDF:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --no-pdf-header-footer --print-to-pdf=card/emergency-card-a4.pdf card/card.html
```

If the page address ever changes, the QR code and the card must be regenerated.

## Run locally

Node 18 or newer. Nothing to install.

```sh
npm start        # http://localhost:3100 (or PORT in .env)
```

```
http://localhost:3100/?country=ES     # pretend the visitor is in Spain
http://localhost:3100/?lang=fr        # force a language
```

On your own computer the IP is private, so the server looks up the public IP of the machine itself (ipwho.is, fallback ipapi.co). `.env` is optional; `PORT` is the only setting.

## Deploy (Cloudflare Workers, free)

Hosted on Cloudflare Workers (free plan: 100,000 requests a day, no sleeping, country detection built in). `worker/index.js` is the Cloudflare version of `server.js`; static files in `public/` are served by Cloudflare.

First time (done):

```sh
npx wrangler login
npx wrangler d1 create emergency-logs                 # id goes in wrangler.jsonc
npx wrangler d1 execute emergency-logs --remote --file=worker/schema.sql
```

Every update:

```sh
npm test
npm run deploy
npm run test:live
```

## Tests

```sh
npm test          # everything offline
npm run test:live # the deployed page (adds a page_view to the online log)
```

What they check:

- **Content:** plan ID, main number, blood type and allergy are on the page; every phone link dials the number it shows; family contacts and the four insurer emails are there; every language has every text the page uses and states the 72 hours.
- **Card:** has the plan ID, main number, 72 hours, medical info, family numbers, emails, page address, all 14 local numbers, and the QR code.
- **Country detection:** Cloudflare's country header, test overrides, fallback to English, browser language when there is no country, main countries map to a language we have.
- **Server:** pages and APIs answer; page opens and taps are logged; unknown event types are ignored; the hash chain is intact and an edited or deleted line is detected.
- **Live:** the deployed page is up, has the plan ID, and detects country and language.

## Layout

```
public/             index.html, app.js (country, language, local numbers), style.css
strings/say.json    Parts 1 and 2 in 33 languages
src/geo.js          IP -> country -> language
src/log.js          Activity log + verify
src/env.js          .env loader
server.js           Local server
worker/             Cloudflare version (index.js) and log table (schema.sql)
wrangler.jsonc      Cloudflare config
card/               Wallet card: PDF, QR code, design
test/               Tests
```

## Editing

- Page text: `public/index.html`. Translated texts have `data-t="key"`; their translations are in `strings/say.json` (same keys for every language).
- Local SafetyWing numbers by country: `public/app.js` (`LOCAL`). Keep the card in step.
- New country-to-language mapping: `src/geo.js`.

## Source of the content

SafetyWing Nomad Health VIP 6.0 Standard policy, the current insurance card, and a list of local numbers supplied by SafetyWing as a courtesy (not an official SafetyWing document; numbers can change). Contact details differ between the policy and the card, so the page lists all of them.
