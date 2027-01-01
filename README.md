# Rounds

A study app for medical students. It runs in the browser, installs as an app, and keeps everything on the computer it is installed on.

The same code also makes **Rounds RN**, in `nursing/`, for the NCLEX-RN: select all that apply with partial credit, put in order, calculations, case studies with a growing chart, dosage practice, and nursing patients who get better or worse with what you do. Its data, question sets and settings are separate.

- Step 1 and Step 2 CK style questions with cross-out, highlighter, calculator, lab values, marks and a timer for each question
- An explanation for every choice, plus why the best answer beats each of the others
- A section bookmark on every question
- Questions written from your own slides, PDFs, notes and Anki decks, aimed at your weekly objectives
- Flashcards, missed-question tracker, study plan, drug and bug drills, ECG and acid-base practice, patient simulator, rotation log

## Put it online with GitHub Pages

1. In this repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set Source to **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**, then **Save**.

After a minute or two the site is at `https://YOUR-NAME.github.io/REPOSITORY-NAME/`. On a free GitHub account the repository must be public.

## Install it as an app

- **Chrome or Edge:** open the site, then use the install icon in the address bar.
- **Safari on a Mac:** open the site, then choose File, Add to Dock.

The app opens without internet. Your data is stored in that browser on that computer and is not uploaded. Clearing the browser's site data erases it, so use **Install and export, Download backup** now and then. The backup also moves your work to another computer.

## No Claude needed

The live site is set to run without Claude on the student's side: `"claude": false` in `settings.json`. There is nothing to sign in to and no key. Questions and patients are written and checked ahead on the owner's plan and arrive as locked sets. Six patients come with the app.

Patients answer by themselves. The app compares what the student types with a long list of example phrasings, then replies from the case. It grades the history, exam, tests, diagnosis and plan on the spot. Everything stays on the student's computer.

## Connect Claude

This part applies only when `"claude"` is `true`.

Most of the app works without this. Writing questions, feedback, the patient simulator and Ask Claude need one of these, chosen under **Install and export**:

- **Copy and paste, using your Claude plan.** The app prepares each request. You paste it into claude.ai and paste the reply back.
- **An API key from the Claude Console.** Automatic, and images from your files can be used. It is billed separately from a Claude plan, so set a spending limit.

Each person uses their own. The key is kept in their browser and sent only to Anthropic. Other sites you publish at the same `YOUR-NAME.github.io` address share that browser storage, so only publish code you trust there. Never put a key in this repository.

## Question sets for someone else

You can write question sets on your computer with your own Claude plan and send them to the person who studies with Rounds. This repository is public, so each set is locked with a code. Requests and lecture files live in a second, private repository called `rounds-private`.

**Set up once**, in a terminal in this folder. It needs [Node.js](https://nodejs.org) 18 or later, the [GitHub CLI](https://cli.github.com) and [Claude Code](https://code.claude.com/docs).

```
node tools/rounds.mjs setup
cd ../rounds-private
git init -b main
git add -A
git commit -m "Private folder for Rounds"
gh repo create rounds-private --private --source . --remote origin --push
gh api -X PUT repos/YOUR-NAME/rounds-private/collaborators/THEIR-GITHUB-NAME
```

They accept the emailed invitation, open `CODE.txt` there, and enter the code in Rounds under **Question sets**.

**Each time**

1. They fill in **Question sets, Request questions**. It opens a private request on GitHub.
2. In this folder, run `claude`, then type `/make-questions`. Claude reads the request and any lectures, writes the set, and has a second Claude answer it without the key.
3. You see a summary and say whether to send it.
4. Their app shows the new questions the next time it is open online. Their answers and scores are not touched.

To change the code, edit `CODE.txt` and tell them the new one. Sets already sent keep the old code, and anyone who had it can still open those.

## Changes to the app

**Their own copy:** on the **Ask Claude** page, anyone can ask for changes to their objectives, sections, questions, plan or colors. These affect only their copy.

**The app itself:** the form at the bottom of that page opens a private request in `rounds-private`. In this folder, run `claude`, then type `/make-changes`. Nothing is published until you approve it.

You can also work from your phone: open an issue in this repository and comment `@claude` with what to do. To turn that on, run `claude setup-token`, then save the token with `gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo YOUR-NAME/REPOSITORY-NAME`. Only people with write access can start it.

## Good to know

Rounds is a study aid, not a source for patient care. Claude can be wrong, and the starter questions have not been reviewed by a clinician. Rounds is not affiliated with the USMLE, NBME, Bootcamp, Sketchy, Anki or Anthropic.

Third-party code and fonts keep their own licenses, in `licenses/`: PDF.js, sql.js, fzstd, fflate, Atkinson Hyperlegible and Familjen Grotesk.
