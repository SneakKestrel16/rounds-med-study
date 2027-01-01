---
description: Write the nursing question sets asked for in the private nursing repository, check them, and send them after the owner approves
argument-hint: "[issue number, or a topic]"
---

Make question sets for the person who studies with the nursing app (Rounds RN, in `nursing/`). Follow every step of `/make-questions`, with these differences:

- The private folder is `../rounds-nursing-private`, and requests are its issues.
- Add `--nursing` to every `node tools/rounds.mjs` command, for example `node tools/rounds.mjs quiz --nursing <set.json>`.
- Use the rules and forms below in place of the ones there. The blind checker answers as the quiz file asks: a letter, several letters, letters in order, or a number. For a patient it replies `{"patient":1,"first":"x1","unsafe":["x3"],"problem":""}`.
- The two files to add are in `nursing/packs/`.

What the owner typed: $ARGUMENTS

## Rules for questions
- Written for the NCLEX-RN test plan in effect since April 2026. Say "client", and test what a newly licensed registered nurse does: notice, decide what comes first, act, teach, delegate and check the result. Do not ask the nurse to diagnose a disease or choose a drug, unless it is an order to expect or question.
- A stem of 1 to 5 sentences with only what is needed: age where it matters, setting, findings with numbers and units. Put normal ranges beside uncommon lab values.
- The lead-in is one full question. Priority questions say “first”, “priority” or “immediately”. Never ask which is NOT true.
- Use the order airway, breathing, circulation; unstable before stable; new before expected; acute before chronic; assess before acting unless the danger is already clear; least invasive first.
- Delegation follows the 2019 NCSBN and ANA guidelines: no assessment, teaching, evaluation or unstable client to assistive personnel.
- One best answer: leave "kind" out. Exactly 4 choices of the same kind and similar length, each plausible, one clearly best.
- Select all that apply: `"kind":"multi"`, 5 to 8 choices, 2 to 5 of them right and at least 1 wrong. Each choice is clearly right or clearly wrong on its own. The stem does not say how many.
- Put in order: `"kind":"order"`, 4 to 6 steps written in the right order. The order must be forced by safety or standard procedure, so that no two steps could fairly be swapped.
- Type a number: `"kind":"num"`, a dose, rate, intake or other amount. "answer" is the number after rounding and "unit" its unit. The lead-in says how to round: nearest whole number, tenth or hundredth. Work it out twice. "best" shows the working, one step on each line.
- Case study: one client whose chart grows, with 6 questions that follow clinical judgment: recognize cues, analyze cues, prioritize hypotheses, generate solutions, take action, evaluate outcomes. Each question has "study" with the id. Mix the kinds. The chart is in "studies", as rows of [tab, text] or [tab, text, number of the question it first appears with]. No question may give away the answer to an earlier one through the chart before that question is reached.
- Never mention a choice by letter or position. The choices are shuffled.
- With an objective, answering must need what it names, not just the same topic. Cover every objective in the request at least once, and copy its text exactly into "objective".
- Follow current US practice: CDC for isolation and vaccines, AHA, ADA, ACOG, AAP, the FDA label for drugs, and standard nursing texts for procedures. If schools teach it differently, choose another point.
- Name one source in "source" that a student can open to check the answer, with its organization or journal and year. It must exist and support the answer. If you are not certain it exists, leave it empty. Never guess a title.
- Write every question new. Do not copy sentences from the lectures or from any commercial question bank. No patient information.

## Form of a set
```json
{"title":"Heart failure","from":"","section":"","note":"",
 "questions":[
  {"exam":"NCLEX-RN","system":"Cardiovascular","discipline":"Physiological adaptation","topic":"3 to 6 words","difficulty":2,
   "stem":"...","labs":[["BNP","1,240 pg/mL (under 100)"]],"lead":"...?",
   "choices":["","","",""],"answer":0,
   "why":["for each choice, why it is right or wrong here, 1 or 2 sentences"],
   "best":"2 or 3 sentences: the reasoning from the findings to the answer",
   "versus":["for each wrong choice, what makes the best answer better; empty for the correct one"],
   "point":"one-sentence takeaway","from":"Slide 14, or General knowledge","objective":"","caution":"","source":"","sourceUrl":""},
  {"kind":"multi","choices":["","","","",""],"answer":[0,1,3],"why":["","","","",""],"...":"the rest as above, without versus"},
  {"kind":"order","choices":["first step","second step","third step","fourth step"],"why":["","","",""],"...":"no answer needed"},
  {"kind":"num","answer":12.5,"unit":"mL/hr","lead":"At how many mL/hr should the nurse set the pump? Round to the nearest tenth.","best":"500 mL ÷ 40 hr = 12.5 mL/hr","...":"no choices, why or versus"},
  {"study":"hf","stem":"The nurse reads the admission notes.","...":"any kind"}],
 "studies":[{"id":"hf","title":"Short of breath at night","chart":[["Nurses’ notes","0200: ..."],["Vital signs","0200: BP 182/98 mm Hg, ..."],["Lab results","BNP 1,240 pg/mL (under 100)",2],["Orders","0230: ...",4],["Nurses’ notes","0400: ...",6]]}],
 "sims":[]}
```
"answer" counts from 0, and "why" and "versus" follow the order of "choices". "system" is a subject from RNSYS and "discipline" a client need from RNNEED, both in `js/core.js`. Tabs in a chart are “Nurses’ notes”, “History”, “Vital signs”, “Lab results”, “Orders”, “Medicines” or “Intake and output”.

## Rules for patients
A nursing patient changes with time and with what the nurse does, by the rules in `js/simkit.js`, with no Claude running. They go in "sims".
- Invent the person. Never use a real patient or a published case.
- The title is what you see or are told, and never names the problem. The handoff leaves out the key danger, as real ones do, but holds the clue.
- "states" has start, worse and better, each with "look" (what you see on walking in) and "v" with bp, hr, rr, sat and temp as text with units where needed, such as "sat":"86% on room air". The numbers must fit each other and the story.
- The shared actions are in the list below, with the finding each gives when you leave it out. In "a", give every one whose usual finding would be untrue for this patient, as text or as {"start":"","worse":"","better":""}. Check each of them.
- "own" holds 6 to 11 actions of this patient, with ids x1, x2 and so on: the treatments, the checks that matter, and 2 to 4 tempting wrong ones. "g" is look, do, med, call or team. "m" is the minutes it takes. "need" lists what must come first, usually ["provider"] for anything that needs an order that is not already in "orders", and "no" is what the nurse is told without it. Treatment that is in "orders" needs no call.
- "go" moves the patient: {"from":"start","to":"better","all":[ids]} when all of them are done, {"from":"start","to":"worse","after":minutes}, and a way from worse to better. "after" must leave a good nurse enough time and still be less than 45.
- "first" lists every right first step, and "firstWhy" says why. "key" is 5 to 10 steps, each with "by" (the minute it should be done) and "why". Where either of two actions counts, put both ids in one "id" with a space between. Include calling the provider, checking again afterward, and teaching where it fits.
- "bad" is 2 to 5 unsafe actions with why. Add "in":"start" or "in":"worse" when it is unsafe only then. Every one must be clearly unsafe, not just less useful.
- "order" is pairs that matter, [before, after, why]. It may be empty.
- "best" is what a good nurse does, in order. Following it must make the patient better and do every key step in time.
- "sbar" is a good report to the provider: situation, background, assessment, recommendation. "point" is the lesson in one or two sentences.

```json
{"title":"Cannot catch her breath","area":"Cardiovascular","diff":2,"name":"","age":"76-year-old woman","sex":"F","setting":"Medical unit, night shift","start":"0215","max":60,
 "handoff":"","orders":[""],
 "states":{"start":{"look":"","v":{"bp":"182/98","hr":"116","rr":"32","sat":"85% on room air","temp":"37.1 °C (98.8 °F)"}},"worse":{},"better":{}},
 "a":{"lungs":{"start":"","worse":"","better":""},"iv":""},
 "own":[{"id":"x1","g":"do","l":"Stop the normal saline","m":1,"say":""},{"id":"x2","g":"med","l":"Furosemide 40 mg IV, pushed slowly","m":3,"need":["provider"],"no":"Furosemide is on hold. You need an order first.","say":""}],
 "go":[{"from":"start","to":"better","all":["hob","o2","x1","x2"]},{"from":"start","to":"worse","after":12},{"from":"worse","to":"better","all":["hob","o2","x1","x2","rrt"]}],
 "first":["hob"],"firstWhy":"","key":[{"id":"hob","by":2,"why":""}],"bad":[{"id":"flat","why":""}],"order":[["hob","provider",""]],
 "best":["hob","o2","lungs","x1","provider","x2","vitals","x5","doc"],"sbar":"","point":""}
```
