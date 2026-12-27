// How often the suggested objective is right. Run: node tests/match.mjs [questions.json]. The file, kept out of this repository, holds {questions, truth} to measure on others.
import fs from 'node:fs';
const L = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^'use strict';/, '');
const pick = (f, re) => re.exec(L(f))[0];
const {matchObjs, STARTER, lim} = Function('clone', 'ECG', pick('core.js', /const SYSTEMS=\[.*?\];/s) + L('bank.js') + ';const S={questions:{},sources:{},items:{}},P={},bank=()=>[],Store={};' + L('explain.js').split('// ---------- section bookmarks')[0] + pick('tags.js', /const sysFor=.*/) + L('match.js').split('// ---------- approving suggestions')[0] + ';return {matchObjs, STARTER, lim: [MSURE, MGAP, MSHOW]}')(x => x, {});
const T = JSON.parse(fs.readFileSync(new URL('match.json', import.meta.url))), other = process.argv[2] && JSON.parse(fs.readFileSync(process.argv[2])), qs = other?.questions || STARTER, truth = other?.truth || T.truth, [SURE, GAP, SHOW] = lim;
let first = 0, listed = 0, sure = 0, sureRight = 0, shown = 0; const has = qs.filter(q => truth[q.id]).length;
for (const {q, l} of matchObjs(qs, T.objectives)) { const w = (truth[q.id] || '').split(' '), top = l[0]?.s >= SHOW ? l[0] : null, ok = top && w.includes(top.o.id), s = top && top.s >= SURE && top.s - (l[1]?.s || 0) >= GAP; if (top) shown++; if (ok) first++; if (l.some(x => w.includes(x.o.id))) listed++; if (s) { sure++; if (ok) sureRight++; } if (!ok) console.log(`  ${q.id} ${q.topic}: ${l.map(x => x.o.id + ' ' + x.s.toFixed(2)).join(', ') || 'nothing'} | should be ${truth[q.id] || 'nothing'}`); }
console.log(`${qs.length} questions: best guess right for ${first} of ${has}, right one among the choices for ${listed}; ticked for him: ${sure}, right: ${sureRight}`);
if (!other && (first < 16 || sureRight < sure - 1)) { console.log('ERR below the limit'); process.exitCode = 1; }
