# Emergency page and card

**Goal:** if you can't contact your health insurer yourself, whoever finds you can do it, within the deadline your policy sets.

Each person gets two things:

1. **A wallet card** with the essentials printed on it and a QR code.
2. **A web page** that the QR code opens, in the reader's language, with everything needed to call and email the insurer and to reach the family.

This README has two parts:

- **[Part 1: Everyday tasks](#part-1-everyday-tasks)**, in plain words: add a person, change something, replace a lost card, delete a person.
- **[Part 2: Technical](#part-2-technical)**: set up the project on a new computer, host it, change the code.

# Part 1: Everyday tasks

First time on this computer? [Set it up](#set-up-on-a-new-computer) first. You do that only once.

Open a terminal and go to the project folder (change the path if yours is somewhere else):

```sh
cd ~/Projects/emergency
```

In the commands below, `maria` is only an example. Use the person's first name, in small letters.

## Add a person

**1. Copy the folder `profiles/example`, name the copy `maria`, and put the person's details in its file `details.env`.** Change only what comes after each `=`. The notes in the file explain each line. Leave the last two lines empty: step 2 fills them in.

![The folder example, and its copy named maria](docs/step-1.svg)

![Maria's file, with the parts to change in blue](docs/step-2.svg)

Is the person with another insurer? See [Another insurer](#another-insurer).

To see the page before it goes online, run this and open http://localhost:3100. It is only a preview on your computer: QR codes never open it. The terminal tells you what is still an example. Press `Ctrl` + `C` to stop.

```sh
npm start maria
```

![Maria's page in the browser](docs/step-3.svg)

**2. Put the page online and make the card:**

```sh
npm run deploy:cloudflare maria
```

This gives the page its own address, which nobody can guess, and makes the QR code that opens it and the card. Everyone else's page and card stay as they are.

![The card, whose QR code opens Maria's page](docs/step-4.svg)

Print `profiles/maria/emergency-card-a4.pdf` at 100% ("Actual size"). Cut along the outline and fold on the dashed line. Then scan the QR code with your phone: Maria's page must open. A new address can take a few minutes to work.

## Change someone's details

1. Open the person's `details.env`, change it and save. On a Mac, this opens it:

   ```sh
   open -e profiles/maria/details.env
   ```

2. Update the page and the card:

   ```sh
   npm run deploy:cloudflare maria
   ```

The address and the QR code stay the same, so the printed card still works. Print it again only if something written on it changed.

**Does GitHub update this person's page by itself?** Then also [send the details again](#automatic-deploy-connect-github-to-cloudflare) (step 4), or the next deploy brings the old ones back.

## Replace a lost card

Do this too if the wrong person has the address. The page moves to a new address and gets a new card:

```sh
npm run deploy:cloudflare maria new-address
```

Print the new card and scan it. Then delete the old page with the command it shows you.

## Delete a person

```sh
npm run delete maria
```

It shows what will be deleted and asks you to type `yes`, because it can't be undone. Then it deletes Maria's page from Cloudflare, so her address and her QR code open nothing, and her folder in `profiles/`. If the page can't be deleted, the folder stays and it tells you why. Only the [record of visits](#activity-log-evidence) is kept.

**Does GitHub update this person's page by itself?** Then also run `gh secret delete ENV_FILE`, or the next deploy brings the page back.

## Another insurer

Change the insurer's lines in the person's `details.env`: name, phones, emails and local numbers. `npm start maria` tells you what is still SafetyWing's.

**Local numbers are optional.** They are the insurer's phone numbers in each country. Write one country per line, with its normal name: `LOCAL_NUMBER_1=Costa Rica | +506 4 001 5364`. Does the insurer have none? Leave what comes after each `=` empty.

**The email to the insurer** is in `data/insurer-email.txt`. It was written for SafetyWing, and another insurer may ask for something else. To change it for this person only, copy it to their folder and change the copy:

```sh
cp data/insurer-email.txt profiles/maria/
```

To change it for everyone, change the file in `data/`. Pages change only when you put them online again (`npm run deploy:cloudflare maria`).

## Where everything is

One copy of the project is enough, for one person or for several.

| What | Where | Goes to GitHub? |
| --- | --- | --- |
| **One person's details, QR code and card** | `profiles/maria/` | No |
| **That person's page** | online, in your Cloudflare account | No |
| **The email to the insurer**, the same for everyone | `data/insurer-email.txt` | Yes, it has nothing personal |
| **Hosting settings** (Cloudflare), nobody's details | `.env`, in the main folder | No |

- **Keep a copy of `.env` and `profiles/` somewhere safe.** They are only on your computer.
- **The address is the key.** The page has no password, because a stranger must be able to open it. Whoever has the card, the QR code or the address sees everything, so each page gets an address nobody can guess. Never post it anywhere.
- `profiles/example/` is the model for new people. It has made-up details, and it's the only profile that goes to GitHub. Don't fill it in. `npm start example` shows its page.
- Each command only touches the page and card of the person you name. To leave the name out, put it in `.env`, after `PROFILE=`. Only `npm run delete` always needs it.

# Part 2: Technical

Nothing personal is in the code or anywhere else in the repository. Each person's details are in their own folder in `profiles/`, and your hosting settings are in `.env`. Both stay on your computer. Anyone can reuse the project with their own data and insurer; SafetyWing is the default.

## Set up on a new computer

You need [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org) (the LTS version), Chrome, and a free [Cloudflare account](https://dash.cloudflare.com/sign-up) if you host the pages there ([other hosts](#hosting) work too). Run the commands one at a time in a terminal. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install).

1. **Get the code and your settings file:**

   ```sh
   mkdir -p ~/Projects && cd ~/Projects
   git clone https://github.com/rafaelcgama/emergency.git
   cd emergency
   cp .env.example .env
   ```

2. **Connect it to Cloudflare.** Log in. A browser window opens; allow access.

   ```sh
   npx wrangler@4 login
   ```

   Create the database for the activity log. If it offers to change a config file, answer no.

   ```sh
   npx wrangler@4 d1 create emergency-logs
   ```

   It prints a `database_id`. Paste it in `.env` after `CLOUDFLARE_D1_ID=`, without quotes.
3. **Add yourself:** follow [Add a person](#add-a-person) with your own first name. If Cloudflare asks you to choose a `workers.dev` name, pick any you like: it becomes part of all your addresses.

   > An address looks like `https://emergency-k7m2x-9qwat.maria-silva.workers.dev`. The first part is random. The middle part is the name *you* picked on Cloudflare. This one is only an example: yours will be different.
4. **Create the log table.** If it asks to confirm, type `y`.

   ```sh
   npx wrangler@4 d1 execute emergency-logs --remote --file=worker/schema.sql
   ```

5. **Optional:** put your name in `.env`, after `PROFILE=`, to leave it out of the commands. And the automatic deploy below.

For the next person, only [Add a person](#add-a-person) is needed.

### Automatic deploy: connect GitHub to Cloudflare

**Your page and card are done, so you can stop here.** This last part is optional and makes your page update by itself when you change the code.

`.github/workflows/ci.yml` runs the tests and a Cloudflare build check on every pull request. On every push to `main` (a merged pull request too), it runs them again, deploys, and checks the live page. Without the secrets below it only tests.

Finish the setup above first. You also need a [GitHub account](https://github.com/signup) and the [GitHub command line tool](https://cli.github.com) (`gh`).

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

**4. Send your details.** GitHub has neither your `.env` nor your profile, so this stores both together, as one encrypted secret. Use your own name instead of `maria`:

```sh
(cat .env; echo; cat profiles/maria/details.env) | gh secret set ENV_FILE
```

GitHub only updates this one page, and it uses the email in `data/`. If your profile has its own copy of the email, put that text in `data/` too.

**5. Check the names.** `gh secret list` must show all three: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `ENV_FILE`. You can also see them on GitHub under Settings > Secrets and variables > Actions.

**6. Push to `main`:**

```sh
git add -A
git commit -m "My emergency page"
git push -u origin main
```

**7. Check that it worked.** Run `gh repo view --web` and open the **Actions** tab. After a few minutes there is a green check mark. If there is a red cross, click it to see which step failed; most often a secret was pasted wrong, so set it again and click **Re-run all jobs**.

When you change `.env` or your details, do step 4 again, then deploy with the "Run workflow" button in the Actions tab, or `gh workflow run ci.yml`. For the pages of other people, run `npm run deploy:cloudflare joao` yourself after a change in the code.

## The page

Two parts, by who reads it and when:

1. **Emergency, for first responders.** What to show: name, date of birth, blood type, allergy, and "show this page or the QR code at the hospital".
2. **At the hospital, for hospital staff.** The contact deadline (`NOTIFY_HOURS`) in bold, then three steps:
   1. Call the insurer: the main number, the local number for the visitor's country (if there is one), backup numbers, what to tell them, ask for a reference number.
   2. Email the insurer: the email from `data/insurer-email.txt`, in English, with a box for each blank. A button opens it in the reader's email app, addressed to everyone in `INSURER_EMAILS`. If that doesn't work, two buttons copy the addresses and the message.
   3. Tell family or friends: the `CONTACT_<n>` entries.

Language:

- One small line at the top, so that the two parts stand out. It shows the **country** of the visitor's IP address, and a tap opens the list to choose another. The language follows the country (33 languages, `strings/say.json`). The list is short on purpose: "English", the main country of each translated language, the countries with a local number, and the visitor's own country. Names are shown in the language on screen.
- A small box below it takes a **country or a language name**, in English, in the language itself or in any of the 33 languages (names come from the browser).
- No translation for the country or language: the page stays in English and offers a Google Translate link with the instructions filled in.
- Every text on the page is translated, the country picker and its messages included. The email to the insurer stays in English on purpose; what to type in each box is also shown in the reader's language.
- Translations are static files written by AI, not checked by native speakers. No translation service or API is used. When the page is not in English, a note in the reader's language says so and that the official version is English.

### Activity log (evidence)

In case the contact deadline is ever disputed, the page records that it was used. Every page open and every tap on a phone number, email link, copy button or language change is logged with time, IP, country, language and device. What is typed in the email is not logged. Each entry holds the hash of the entry before it, so editing or deleting an old entry breaks the chain.

- Locally: `logs/events.jsonl` (git-ignored).
- On Cloudflare: the D1 database named in `CLOUDFLARE_D1_NAME`. All your pages write in it, and `page` in each entry says which one.
- Deleting a person leaves the visits to their page in the log. All the entries are in one chain, so taking some out would break the check for everyone. An entry never has the person's name, date of birth or plan ID, but a tap on a phone number or an email is saved with that number or email.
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
card/card.template.html                 The card (A4 sheet, two copies); {{...}} are filled from the profile
profiles/maria/emergency-card-a4.pdf    Maria's card: the file to print
profiles/maria/card.html                The same card as a web page
profiles/maria/qr.svg                   QR code for her PAGE_URL (error correction Q)
```

- Size: 85.6 × 54 mm (credit card), front and back side by side on one strip.
- **Print at 100% ("Actual size", no scaling)**, cut along the outline, fold on the dashed line with the printed sides out.
- Front: "Medical emergency" (EN/PT/ES), QR code, name, date of birth, blood type, allergy, insurer and Plan ID, main number and the deadline.
- Back: what to say to the insurer, all insurer numbers and emails, the local numbers, family phone numbers, the page address.
- `npm run deploy:cloudflare maria` makes the QR code, the card and its PDF. To make them again without deploying:

```sh
npm run card maria    # the PDF needs Chrome, Edge or Chromium (or CHROME_PATH)
```

The card has room for about 14 local numbers, and shows the first 4 contacts. The page shows them all. `npm run card` makes a new QR code when `PAGE_URL` changes (this needs internet), and stops if `PAGE_URL` is empty or still an example. If the page address changes, print the new card.

## Run locally

Node 18 or newer (deploying to Cloudflare needs Node 22.19 or newer). No packages to install.

```sh
npm start maria    # http://localhost:3100 (or PORT in .env)
```

```
http://localhost:3100/?country=ES     # pretend the visitor is in Spain
http://localhost:3100/?lang=fr        # force a language
```

On your own computer the IP is private, so the server looks up the public IP of the machine itself (ipwho.is, fallback ipapi.co). Change a detail or a text and reload the page to see it.

## Hosting

Any host that runs Node 18 works: `npm start` serves one person's page. Set `PORT` and everything in that person's `details.env` as environment variables, or in a `.env` file on the server. The visitor's country comes from a `cf-ipcountry` header if the host sets one, otherwise from an IP lookup. Put the public address in `PAGE_URL`, and pick one nobody can guess.

### Cloudflare Workers (one option, free)

Free plan: 100,000 requests a day, no sleeping, country detection built in. `worker/index.js` is the Cloudflare version of `server.js`; static files in `public/` are served by Cloudflare. `npm run deploy:cloudflare maria` writes `wrangler.jsonc` from `wrangler.template.jsonc` with the `CLOUDFLARE_*` settings in `.env`, uploads Maria's details and texts as Worker secrets, and deploys. The code is the same for everyone. It stops if two people have the same page.

The first time, follow [Set up on a new computer](#set-up-on-a-new-computer). Every update by hand (not needed for your own page once the [automatic deploy](#automatic-deploy-connect-github-to-cloudflare) is set up):

```sh
npm test
npm run deploy:cloudflare maria
PROFILE=maria npm run test:live
```

What you remove from `details.env` is gone from the page after the next deploy.

## Tests

```sh
npm test          # everything offline
npm run test:live # the online page of the PROFILE in .env (adds a page_view to the online log)
```

What they check:

- **Content** (rendered with the sample data in `profiles/example/`): plan ID, main number, blood type, allergy and deadline are on the page; every phone link dials the number it shows; family contacts and insurer emails are there; `data/insurer-email.txt` has a subject, the patient's name and the plan ID, every blank in it becomes a box, and the button opens the whole email; no personal data in `app.js`; every language has every text the page uses, with the insurer and deadline as placeholders.
- **Card:** has the plan ID, main number, deadline, medical info, family numbers, emails, page address, every local number, and the QR code.
- **Country detection:** Cloudflare's country header, test overrides, fallback to English, browser language when there is no country, main countries map to a language we have.
- **Server:** pages and APIs answer; page opens and taps are logged; unknown event types are ignored; the hash chain is intact and an edited or deleted line is detected.
- **Profiles:** each person gets their own page, card and address nobody can guess; updating one changes nothing of the others; a missing detail is never filled in from someone else's; a page that is already someone's is refused; `new-address` moves a page; `npm run delete` takes one person's page and folder and nobody else's, and keeps the folder if the page can't be deleted. These run the real commands in a copy of the project, without going online.
- **Setup:** the reminders of `npm start` name what is still an example or another insurer's, and never show a value; `npm run card` makes the PDF and refuses an empty or example `PAGE_URL`; GitHub Actions tests every pull request and deploys only from `main` after the tests pass, without showing the address; every secret it uses is explained here; every Cloudflare setting is in `.env.example`.
- **Privacy:** `.env`, every profile except the example, `wrangler.jsonc` and the logs are git-ignored; no file in git has the address of a real page or, when you run the tests on your computer, a name, date of birth, plan ID, phone or email from your profiles.
- **Live:** the page at `PAGE_URL` is up, has the plan ID, and detects country and language. Runs by itself after every deploy.

## Layout

```
.env.example        Hosting settings (copy to .env)
profiles/           One folder per person: details, card and QR code. Only example/ goes to GitHub
data/insurer-email.txt   The email to the insurer, written for SafetyWing: change it for yours
                         (a profile can have its own copy)
templates/page.html The page; {{...}} are filled from the profile by src/page.js
public/             app.js (country, language, local numbers, messages), style.css
strings/say.json    Every text on the page in 33 languages ({insurer}, {hours}, {country} ... are filled in)
src/profile.js      Whose page it is: finds the person's folder, picks and keeps the page's name
src/config.js       The person's details and texts -> what the page and card show
src/setup.js        What is still an example or another insurer's (shown by npm start and the deploy)
src/page.js         Fills the page and card templates
src/geo.js          IP -> country -> language
src/log.js          Activity log + verify
src/env.js          .env loader
server.js           Local server
worker/             Cloudflare version (index.js) and log table (schema.sql)
wrangler.template.jsonc  Cloudflare config template
scripts/            build-card.js (QR code + card + PDF), deploy-cloudflare.js, delete-person.js
card/               Wallet card: template and fonts
docs/               Pictures for this README
.github/workflows/  ci.yml: tests every pull request, deploys main to Cloudflare
test/               Tests
```

## Editing

- Page text: `templates/page.html`. Translated texts have `data-t="key"` (`data-tph` for a placeholder); their translations are in `strings/say.json`. Messages that `public/app.js` shows (notes, copy confirmations, the local-number label) are there too, read with `tr('key')`. Every language must have the same keys and placeholders; `npm test` checks it.
- Email to the insurer: `data/insurer-email.txt`. Keep it in English. If you add a blank, put the text before it in `strings/say.json` too (in every language), and the page shows it in the reader's language.
- Local insurer numbers: `LOCAL_NUMBER_<n>=country | number, number` in the person's `details.env`. The country's name can be in any of the 33 languages; `src/profile.js` finds its code, and the command stops if it doesn't know the name. `LOCAL_NUMBERS_FREE` is `yes` if calling them is free. The page and the card both read them.
- New country-to-language mapping: `src/geo.js`.
