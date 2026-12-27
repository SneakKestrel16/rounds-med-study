// How often ready-made patients understand what is typed. Run: node tests/understand.mjs. It ends with ERR when a list falls below its limit.
// typed.json and fresh.json were never used to tune anything: do not add their wordings to asks.js. everyday.json was, so it only shows that nothing got worse.
import fs from 'node:fs';
const L = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^'use strict';/, '');
const {understand, smallTalk} = Function(L('findings.js') + L('asks.js') + L('understand.js') + ';return {understand,smallTalk}')();
for (const [file, least, most] of [['typed.json', 88, 7], ['fresh.json', 84, 10], ['everyday.json', 93, 5]]) {
  const T = JSON.parse(fs.readFileSync(new URL(file, import.meta.url))); let right = 0, choice = 0, wrong = 0;
  for (const x of T) {
    const talk = smallTalk(x.t), r = talk ? {found: [], near: []} : understand(x.t), g = talk ? ['say.' + talk.kind, ...(talk.ids || [])] : r.found.map(f => f.id), w = x.id.split(' ');
    const hit = file === 'typed.json' ? w.filter(i => g.includes(i)).length / w.length : +w.some(i => g.includes(i)); // the other two list every answer that would do
    if (hit) { right += hit; choice += 1 - hit; } else if (!g.length && w.some(i => r.near.some(f => f.id === i))) choice++; else { wrong++; console.log(`  "${x.t}" heard as ${g.join(', ') || 'nothing'}, meant ${x.id}`); }
  }
  const p = n => Math.round(100 * n / T.length); console.log(`${file}: ${p(right)}% right, ${p(choice)}% offered as a choice, ${p(wrong)}% misheard, of ${T.length}`);
  if (p(right) < least || p(wrong) > most) { console.log('ERR below the limit'); process.exitCode = 1; }
}
