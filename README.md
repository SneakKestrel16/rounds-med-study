# Rounds

A study app for medical students. It runs in the browser, installs as an app, and keeps everything on the computer it is installed on.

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

## Connect Claude

Most of the app works without this. Writing questions, feedback, the patient simulator and Ask Claude need one of these, chosen under **Install and export**:

- **Copy and paste, using your Claude plan.** The app prepares each request. You paste it into claude.ai and paste the reply back.
- **An API key from the Claude Console.** Automatic, and images from your files can be used. It is billed separately from a Claude plan, so set a spending limit.

Each person uses their own. The key is kept in their browser and sent only to Anthropic. Other sites you publish at the same `YOUR-NAME.github.io` address share that browser storage, so only publish code you trust there. Never put a key in this repository.

## Changes from the people who use it

**Their own copy:** on the **Ask Claude** page, anyone can ask for changes to their objectives, sections, questions, plan or colors. These affect only their copy.

**The app itself:** the form at the bottom of that page opens a GitHub issue here. People can link their GitHub username there to see their requests and whether each is waiting, answered or done. No password or token is used. Nothing changes until you decide:

1. Read the issue. If you want it, reply with `@claude` and what to do.
2. Claude makes the change on a separate branch and links it in the issue.
3. Open a pull request, check it, and merge. The website updates itself.

To turn this on once, open a terminal in this folder:

1. Create a token for your Claude plan. This needs [Claude Code](https://code.claude.com/docs) installed:

   ```
   claude setup-token
   ```

2. Save the token in this repository. Paste it when asked, not into the command itself:

   ```
   gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo YOUR-NAME/REPOSITORY-NAME
   ```

Only people with write access can start Claude this way, so visitors cannot use your plan or change the site.

### Auto-accept for someone you trust

Requests from a GitHub account you name can go live without you. They need no access to this repository. After the steps above:

```
gh variable set AUTO_ACCEPT_USERS --repo YOUR-NAME/REPOSITORY-NAME --body "their-github-username"
```

For more than one person, separate names with a comma and no spaces. To turn it off:

```
gh variable delete AUTO_ACCEPT_USERS --repo YOUR-NAME/REPOSITORY-NAME
```

GitHub confirms who sent each request. Claude then makes the change, the app's tests run, and it goes live if they pass. A change waits for you, on its own branch, if it:

- fails a test, or is one of more than 5 requests in a day
- touches API keys, page security, saved-data storage, tests or this automation
- adds a link or connection to another site, adds or removes a file, or is very large

Tests catch things that break. They do not catch a poor idea or a wrong medical fact, so look over the changes now and then. To undo one, open its commit on GitHub and choose **Revert**.

## Good to know

Rounds is a study aid, not a source for patient care. Claude can be wrong, and the starter questions have not been reviewed by a clinician. Rounds is not affiliated with the USMLE, NBME, Bootcamp, Sketchy, Anki or Anthropic.

Third-party code and fonts keep their own licenses, in `licenses/`: PDF.js, sql.js, fzstd, fflate, Atkinson Hyperlegible and Familjen Grotesk.
