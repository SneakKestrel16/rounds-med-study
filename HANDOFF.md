# Handoff

What was decided while Rounds was first built, for whoever works on it next.

## Two versions, one set of code
- **Website and installed app:** this folder. Data stays in the browser's database on that computer.
- **Claude version:** a private page inside Claude with the same `app.css`, `js/` and `lib/`, and `claude-version/index.html` in place of `index.html`. It leaves out `js/offline.js`, `sw.js`, `fonts/`, `icons/` and the manifest. `SITE` in `core.js` is false there, and Claude, storage, images and downloads come from `window.claude`.
- A change to shared code should go to both.

## A second person, a second app (December 31, 2026)
- A second person is preparing for the NCLEX-RN and uses a Windows laptop, a tablet and a phone. The owner asked for one place to run both apps, with everything else separate, and to choose for each change who gets it.
- The second app is `nursing/`. It shares the code, and `RN` in `js/core.js` is the switch. Nothing of one is stored where the other's is: another database, other sets, settings, What's new, codes, keys and private repositories.
- In Rounds Control a switch at the top changes which of the two people every page is about. Requests are made for both, whoever is shown.
- Starter questions, lab values, medicines and nursing patients were written for this app. Sources: NCSBN test plan (April 2026) and scoring of select-all questions, CDC isolation Appendix A and PPE sequence, ACOG Practice Bulletins 183 and 222, ADA Standards of Care 2026, Surviving Sepsis Campaign 2026, AAP safe sleep 2022, NCSBN and ANA delegation 2019, AHA/ACC/HFSA heart failure 2022, ASAM alcohol withdrawal 2020. No nurse has reviewed them.
- Not built: bow-tie, matrix, highlight and drop-down questions, and a test that adapts to the answers.
- Progress in the nursing app is matched between devices through `.sync/` in its files repository. The medical app does not do this.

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
- Users can ask Claude to change their own copy. Question and app requests go to the private repository, and the owner starts and approves each one.
- No costs beyond the owner's Claude plan. The plan may not be used to serve someone else's requests automatically, so there is no auto-accept, shared login or shared API key. An auto-accept workflow and a GitHub username link existed briefly and were removed; see the history.

## Running with no Claude on the student's side
- The owner asked for no paid account, no API key, and everything inside the app. `"claude": false` in `settings.json` does this. `solo()` in `js/core.js` is true then, and every page has something that works without Claude in place of what needed it.
- Ready-made patients: `js/findings.js` holds the 174 things a student can ask, examine or order and the usual answers, `js/asks.js` example phrasings, `js/understand.js` the matching, `js/patients.js` the six that come with the app, and `js/cases.js` the visit and the grading. Sets can carry more, under `cases`.
- Matching was tested on lines it had never seen: 150 clinical ones, 92% right and 4% misheard; 70 everyday ones, 87% right and 9% misheard (61% right before December 27, 2026). Claude wrote those lines, so real use may differ. Every reply shows which question it answers, and “Not what I meant” takes it back. `node tests/understand.mjs` repeats the test. Never tune on `tests/typed.json` or `tests/fresh.json`; write new lines instead. `tests/everyday.json` was used for tuning.
- `smallTalk()` in `js/understand.js` catches greetings, thanks, “what brings you in” and treatment orders before the matcher runs. None are scored. Treatments go to `run.rx`, which fills the plan box at the end.
- An Anki deck becomes flashcards as it was. `readAnki` keeps `fl` (length of the front) and `cl` (front with fill-in marks) on each unit; decks added earlier lack them, so their first line is the front and fill-in cards need the file added again. New cards are spread over days by `due`. Pictures are not carried onto cards.
- Grading by words can miss a right answer said another way, so the student can tick a step or count a diagnosis.
- The six patients were diagnosed blind by a separate Claude, 6 of 6. It then checked the teaching against the 2025 ACC/AHA acute coronary syndromes guideline, the 2024 ADA/EASD consensus on hyperglycemic crises, the 2023 AHA/ASA subarachnoid hemorrhage guideline, the 2026 AHA/ACC pulmonary embolism guideline summary and AAFP and JSCAI reviews of right ventricular infarction. Ten corrections were made. Not looked up, from general knowledge only: levothyroxine dosing, TSH timing and calcium spacing, stopping estrogen, the 3-month course for a clot, the oxygen threshold, and surgical backup for the enema. No clinician has reviewed them.

## Appearance
- The student changes their own look under **Appearance**: colors, light or dark, size, font, spacing, menu side, menu order, hidden pages, opening page and the question screen. It is kept in `P.look` on their computer. The owner's hidden pages in `settings.json` still come first.
- Picked colors are lightened or darkened until the words on them can be read.

## New sets
- Rounds looks for new sets every minute while it is open and shows a note at the top right. Clicking it adds them and reloads. It stays under an open question block.
- The owner chose no sending step and no replies: Rounds Control posts a set as soon as it passes its second check, and closes the request without a comment.

## Requests sent from inside the app
- The student got a 404 on GitHub's page, because the private folder hides itself from anyone not invited. The owner chose sending from inside Rounds instead, and allowed `https://api.github.com` in the security policy for it.
- The owner makes a fine-grained GitHub key limited to **Issues** on `rounds-private` and gives it to the student privately. Pasted into **Question sets**, it is kept in `meta/sender` on that computer and never in a backup or in this repository. It cannot open lectures or `CODE.txt`. Only keys that begin `github_pat_` are accepted, because the older kind opens everything.
- Without a key there is **Send by text**, which uses the computer's share menu, and Rounds Control can read the pasted text.
- Not tested against the real GitHub from a browser: the key has to be made by the owner first.
- Library folders came from the student's request. A folder is an item of kind `dir`; a file has `dir`. Deleting a folder never deletes files.

## Copy and paste with a free Claude account
- `toClaude` in `js/local.js` copies a request and opens claude.ai in one click. The reply comes back from the clipboard in one click, and an incomplete reply is refused before it is used. Links that fill in the message at claude.ai were not used because they do not work reliably.
- `byHand()` in `js/core.js` is true in this mode. Questions are then written 10 at a time and checked together, so 10 questions take 2 trips. The check opens a fresh chat, so it never sees the key.
- A patient case runs in one Claude chat from start to finish. Only the graded result comes back, through `phTake` in `js/clinic.js`.

## Rounds Control
- The owner manages Rounds from a private Claude desktop app, Rounds Control. It runs git, Node and the GitHub CLI in this folder on the owner's computer, and every send or publish is a button the owner presses.
- It writes `settings.json` (read by `js/owner.js`), runs `tools/rounds.mjs`, and reads the rules in `.claude/commands/make-questions.md`. Keep their names and output wording, or update that app too.

## Choices worth keeping
- Questions are written, then answered in a second pass that never sees the key. Mismatches go to "Held back".
- Choices are shuffled in code, so explanations must never mention letters.
- Ask Claude can run only the actions listed in `ACT` in `js/assist.js`. None of them delete, and each batch can be undone.
- API keys are stored apart from everything else and never enter a backup.
- Generated questions are original. They must not copy commercial question banks or mnemonic artwork.

## Not done yet
- [ ] Set up `rounds-private` (steps in `README.md`), then make one small real set with `/make-questions` and open it on the other person's computer.
- [ ] The owner wants to hear about new requests from Claude rather than by GitHub email: a scheduled check of `rounds-private` that only notifies.
- [x] GitHub repository and Pages site.
- [ ] Set up `@claude` on issues (steps in `README.md`). The workflow has not been run yet.
- [ ] Try question writing with real Claude replies and judge the quality. Tests so far used stand-in replies.
- [ ] Try it in Safari and as an installed app on a real Mac. Tests so far used Chromium.
- [ ] Have a clinician review the 20 starter questions and `js/explain.js`.
- [ ] Optional: match the exam software's 2026 layout from a new screenshot.

## Fit, review and deleting
- The menu shares out the window's height, short windows get shorter page tops, and Start stays in view. `tests/look.py` checks five screen sizes. Scrollbars always show.
- Answered questions come back after 1, 3, 7, 16, 35, 70 and 140 days, a step further each time they are right; a miss comes back the next day (`backOn` in `js/study.js`). **New + review** is the first choice in the Question bank and mixes up to 60% review with new ones.
- Files are typed by `guessKind`, and can be sorted by block, type, date or name (`P.fileBy`). Adding is at the side, and a file can be dropped anywhere on the page.
- `packs/index.json` may hold `gone`, the ids of sets the owner deleted everywhere. Rounds removes their questions and patients the next time it is online, but never during a block or a visit.

## How changes go live
- On December 26, 2026 the owner asked that changes made with their own Claude apply when done, without being accepted one by one. This covers changes the owner asks for. It does not cover pull requests, issues or requests from anyone else.
- Before that, run every test. An earlier version can be brought back under Versions in Rounds Control.

## Reports
- **Report this question** on every explanation sends the student's words, the kind of problem, the whole question and the pick as a request titled `Report:`. In Rounds Control the owner can have Claude explain it in plain words. **Fix and send** has Claude judge the report and, only if there is a real fault, correct the question. A second Claude answers it without the key, and it is posted as a set whose question carries `replaces` with the old id. `correct()` in `js/packs.js` puts it in place: history, notes, marks and week stay, and an old pick that is right after the correction counts as right.
- The index entry of such a set has `x`, the number of corrections, and they are not counted in `n`.

## Answers and saved progress
- Choices sit in a new order each time a question comes up (`a.ord` in the block). After answering, the picked choice moves to the top, the right one goes below it with the full reasoning, then the rest. Letters stay with their choice.
- Progress saves to `.backup` in `rounds-files` with the files key, about once an hour and after a block, only when something changed. Each browser has its own copies, so an empty one cannot replace a full one. Install and export brings a save back. The student is told that the owner could open it and can turn it off.
- Without the key, Today shows a reminder once a week after 20 answers.

## Blocks, weeks and files
Asked for by the student and the owner in a phone call.
- Files has its own blocks, weeks and folders (`f:1`), and Objectives, the Question bank and the plan share the others, all in `js/folders.js`. They were one structure until December 27, 2026, when the student lost objectives by deleting folders in Files. `splitPlaces()` separates older data at every start; ids in Objectives never change. `obPlace()` finds the block or week a file belongs to by name or week number. A block is a `dir` with `t:'block'`. A week that holds objectives is of kind `week`; a week in Files is a `dir` with `t:'week'`. A folder is a `dir` without `t`. The page is called Files, but its id is still `library`.
- A question belongs to a place through `q.pl` (put there by hand or by its set), its objectives, the place of its source file, or a bookmark with the name of a block or week. `placesOf()` works this out. Ticking a block includes its weeks.
- The Question bank filters by block, week and organ system only, as the owner asked, and several can be ticked. Single questions can be chosen, moved, marked and deleted.
- A set can carry `place`, such as `Block 2 / Week 3`. It lands there when a block and week with those names exist.
- Uploaded files go to the owner's second private repository, `rounds-files`, with a key that opens only that. It is kept in `meta/files` on the student's computer and never in a backup. The Files page shows a tick box to turn it off. Saving the key sends every file already there, and a list cut short by closing the page carries on at the next visit; files added while the box was off wait for the button (`sent.off`). The original goes if the file was added in the same visit; otherwise, and over 30 MB, its text goes. Moving a file later does not move the sent copy.
- Not tested against the real GitHub from a browser, or in Safari.

Offered to the owner but not yet answered: a clearer first visit.

## Tags, objectives and quizzes
Asked for by the student, December 26, 2026.
- Tags live in `P.tags` as `{n,r}`; files keep tag names. `r` is the job: `src` (questions are made from it), `obj` (it lists objectives), `quiz` (example questions). Without `P.tags`, `DEFTAGS` applies. Renaming keeps the job and changes every file.
- Objectives are `{id,t,n}` in a week, `n` being LO1, LO2. Older ones without `n` are counted, and `fixLo` writes the numbers before any change so they never shift. Week dates are optional. A file lists the objectives it covers in `s.objs`.
- `js/tree.js` holds the tree with plus and minus. A choice is a list of ids where a block or week stands for all inside, and an objective is `lo:` plus its id. It is used by the Question bank, requests, files, questions and the study plan. `readOutline` reads a typed list, `fileOutline` a file.
- Objectives has tick boxes to move several at once: weeks to a block, objectives to a week. `T.objectives.sel` is a choice as in `js/tree.js`, so ticking a week or block takes everything inside, and ticking every objective in a week counts as the week. Moved objectives keep their ids, so questions and files follow. A number already taken becomes the next free one.
- A request sends the ticked objectives, the lecture files that cover them (or sit in the same place) as `**Files:**`, and up to two quiz files as `**Example questions:**`. Rounds Control uses the examples for style only and throws out a question that shares 12 words in a row with them.
- **Copy its questions** (`readQuiz`) copies questions with lettered choices into the student's own bank, marked `own`. They never leave through a report, because a corrected question would be posted in this public repository. They may have 3 to 8 choices and only the explanation the file gives.
- Starter questions are saved with the exam `Step 2`, so filters compare the first six letters.
- The study plan can go by block and week (`P.plan.by == 'week'`, date in `wexam`, choice in `wsel`, hours in `wh`), in the order of the weeks.

## Matching older questions, and sources
Asked for by the owner, December 26, 2026.
- `js/match.js` compares words, treating medical words that mean the same as one. Only clear matches are ticked, and nothing is linked until the student presses Link. On 28 short questions written after tuning, the best guess was right for 21 of 24, all 5 ticked ones were right, and nothing was suggested for the 4 that fit no objective. The first version was right for only 39 of 53 it ticked on the posted sets, so keep it cautious. `node tests/match.mjs file.json` measures on other questions; never put posted questions in this repository.
- Better suggestions come from Claude in Rounds Control (**Match questions to objectives**, or a `Matches:` request). It reads `.backup` in `rounds-files` and posts a locked bundle made by `tools/rounds.mjs links`, holding only ids. Its entry in `packs/index.json` has `m`. In Rounds they land in `P.matches` (question id to objective id, or '' when none fits) and wait for approval. How often Claude is right has not been measured.
- A question can carry `source` and `sourceUrl` in a set, kept as `q.ref`. Starter sources were looked up and are in `SRCS` in `js/explain.js`. Without a checked address, the link searches PubMed and says that Claude named it. Rounds Control has a second Claude confirm, improve or remove each source, from memory, so a wrong one can still get through.
- The 80 questions posted before this got their sources in a separate locked bundle, made with `tools/rounds.mjs links` from `{"refs":{question id:{t,u}}}`. Its entry in `packs/index.json` has `r`. Rounds keeps them in `P.refs`, so they work even if a set is added later. 73 came from a web search made for them; 7 (thiazides and calcium, VHL, clotting in nephrotic syndrome) are named with no address, and Rounds says so. The pages were found by search and matched by topic, not read in full.
- `freshStarters()` carries a corrected starter explanation into the copy already saved. The potassium cut-off in s12 became 3.5 (ADA and others, consensus report on hyperglycemic crises, 2024).

## Real school files, Undo and daily questions
Asked for by the owner and the student, December 27, 2026. Built against the student's real files, which stay in the private repositories; `tests/school.py` uses made-up text in the same layouts.
- `tableText()` in `js/tree.js` reads objectives printed as a table (date, session, number, objective). LO5.7 is objective 7 of the fifth session that week. On the real list it found 632 rows where a separate count found 630; after repeats are left out, 608 remain. Building again completes objectives that were cut short and keeps their ids. A renamed week is still found by its number.
- `js/quiz.js` reads three layouts: choices that end in ✓ or ×, a question on one page with its answer on the next, and running text. Questions and choices are paired only when a page has equal numbers of both; otherwise they are counted as left out. On the real files: 207 of the quiz questions, 67 flashcards from short answers, and 228 practice questions. Answers were compared with their explanations by reading; nobody with medical training has checked them.
- Copied questions keep the order of their choices, because the explanations say (A) or (B). `q.gone` names the page of a picture that was not saved. Files tagged as questions keep up to 400 pictures, others 120.
- `js/undo.js` keeps the last 10 actions in `meta/undo`. The old copy is read before each write. An action whose data changed later cannot be undone until the later one is. Answers and card grades are not on the list. Pictures of a deleted file are removed only when its action leaves the list.
- `js/daily.js` holds the questions on Today. As a mix, it says so when nothing matches and never fills up with others. By block (his request of December 27), each question is for one objective: right once, and it waits until the others have been right as often; missed, and it comes back the next day with another question if there is one. `P.dqo` counts this, and only daily questions change it. More than 40 come in parts. A missed objective with no other question is asked for through a request, once a day at most. Questions not linked to an objective only fill up.
- `"app": {v, t}` in `packs/index.json` tells Rounds that a change the student asked for is live. Rounds shows it at the top right until it is loaded (`P.appSeen`).
- Rounds Control takes requests from the private folder by itself while it is open (`js/auto.js` there), as the owner asked. Public issues are never taken.

## Steps for older files, and What's new
Asked for by the owner, December 27, 2026.
- `js/guide.js` opens a pop-up for someone whose files were read by the version before December 27: rebuild objectives, add the question files again (only ones that stopped at 120 pictures), copy their questions, link questions, choose daily questions. Each button opens the ordinary dialog and comes back when it is saved or closed. A file read by the new version has `rd`, one built into objectives `ob`, one whose questions were copied `cp`. Someone with no older files never gets `P.guide`. **Do this later** hides it until the next day, and Today keeps a note.
- **What's new** shows `changes.json`, newest first. Rounds Control adds one line for each change it puts live; changes made here need a line written by hand.

## Up to 200 questions
Asked for by the owner, December 29, 2026. A request can ask for 200 questions and name 200 objectives. Rounds Control makes more than 50 as sets of up to 50, with the objectives shared out between them, and posts each before starting the next. The request closes with the last set. If a run stops, making it again carries on after the last posted set; if it only hit the Claude limit, it tries again after an hour. A set itself still holds at most 60 (`tools/rounds.mjs`).

## Guidelines on a request
Asked for by the owner, December 29, 2026.
- `js/wants.js` adds **Guidelines** to a request for questions: difficulty, what is asked, style, what it is made from, what it covers, and lines of their own. Each choice becomes one line under **Guidelines** in the request. A mix can be saved under a name (`P.gls`). A choice that cannot work yet says why and is left out of the request.
- Rounds Control turns the known lines into exact directions (`js/guide.js` there) and passes others on as written. Some are enforced by its code: the same number for each objective, difficulty, nothing without a lecture page when only lecture files are allowed, no topic used before, and one more try when a stem is too long or too short. The rest depends on Claude. The second check does not look at guidelines, only at the medicine.
- With a named medical guideline, Claude works from memory. The form says so and suggests adding the PDF.

## Questions from many files
Asked for by the owner, December 30, 2026.
- Select files in Files and press **Ask for questions**, or press **Ask for several files at once** on Question sets (`js/batch.js`). Each file has its own number (200 at most), its own note, and the shared guidelines, none, or a saved mix. Each becomes a request of its own; objectives a file covers and its block go along.
- It needs the sending key, and the files key when a file has not been sent. Files go first. A request leaves the list once GitHub has it, so sending again only sends the rest. 40 files at most in one go.
- Rounds Control looks for newly sent files before it makes a request that names one. If a file is still missing it says so and tries again after ten minutes, instead of writing from general knowledge.
