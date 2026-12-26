// How often ready-made patients understand what is typed. Run: node tests/understand.mjs. It fails below 88% right or above 7% misheard.
import fs from 'node:fs';
const L = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^'use strict';/, '');
const {understand} = Function(L('findings.js') + L('asks.js') + L('understand.js') + ';return {understand}')();
const T = JSON.parse(fs.readFileSync(new URL('typed.json', import.meta.url))); let right = 0, choice = 0, wrong = 0;
for (const x of T) { const r = understand(x.t), g = r.found.map(f => f.id), w = x.id.split(' '), hit = w.filter(i => g.includes(i)).length / w.length; if (hit) { right += hit; choice += 1 - hit; } else if (!g.length && w.some(i => r.near.some(f => f.id === i))) choice++; else { wrong++; console.log(`  "${x.t}" heard as ${g.join(', ') || 'nothing'}, meant ${x.id}`); } }
const p = n => Math.round(100 * n / T.length); console.log(`${p(right)}% right, ${p(choice)}% offered as a choice, ${p(wrong)}% misheard, of ${T.length}`); if (p(right) < 88 || p(wrong) > 7) { console.log('ERR below the limit'); process.exitCode = 1; }
