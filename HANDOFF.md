# Handoff

What was decided while Rounds was first built, for whoever works on it next.

## Two versions, one set of code
- **Website and installed app:** this folder. Data stays in the browser's database on that computer.
- **Claude version:** a private page inside Claude with the same `app.css`, `js/` and `lib/`, and `claude-version/index.html` in place of `index.html`. It leaves out `js/offline.js`, `sw.js`, `fonts/`, `icons/` and the manifest. `SITE` in `core.js` is false there, and Claude, storage, images and downloads come from `window.claude`.
- A change to shared code should go to both.

## Who it is for
- The owner builds on Windows. The person who studies with it uses a Mac, through the website or the installed app, and starts with their own empty data.
- On Windows, `tests/site.py` needs permission to make a folder link. If that fails, turn on Developer Mode or copy the project to `tests/srv/rounds-med-study`.

## What the owner asked for
- Built for a laptop first. Phones work too.
- The question screen follows the older USMLE layout from a screenshot: blue bars, item list on the left, boxed choices, Mark, Lock, End Block. The real exam software changed in May 2026. The current pace is 20 questions in 30 minutes.
- Cross-out, highlighter, calculator, lab values, flags, and a timer on every question.
- Images from uploaded files appear in questions.
- Weekly objectives, with every new question checked against the objective it is meant to test. A question that misses is held back and replaced.
- Every choice explains why it is right or wrong, and why the best answer beats it.
- Section bookmarks on every question, with custom sections.
- Users can ask Claude to change their own copy. Changes to the app go through GitHub issues that the owner approves.

## Choices worth keeping
- Questions are written, then answered in a second pass that never sees the key. Mismatches go to "Held back".
- Choices are shuffled in code, so explanations must never mention letters.
- Ask Claude can run only the actions listed in `ACT` in `js/assist.js`. None of them delete, and each batch can be undone.
- API keys are stored apart from everything else and never enter a backup.
- Generated questions are original. They must not copy commercial question banks or mnemonic artwork.

## Not done yet
- [x] GitHub repository and Pages site.
- [ ] Turn on auto-accept: save the Claude token and set `AUTO_ACCEPT_USERS` (steps in `README.md`), then send one small test request. The workflow has not run for real yet; the guard and the tests were checked separately.
- [ ] Set up `@claude` on issues (steps in `README.md`). The workflow has not been run yet.
- [ ] Try question writing with real Claude replies and judge the quality. Tests so far used stand-in replies.
- [ ] Try it in Safari and as an installed app on a real Mac. Tests so far used Chromium.
- [ ] Have a clinician review the 20 starter questions and `js/explain.js`.
- [ ] Optional: match the exam software's 2026 layout from a new screenshot.
