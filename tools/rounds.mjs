// Makes question sets for the website. Runs on the owner's computer with Node 18 or later. No other packages needed.
// For the nursing app, add --nursing. It then uses ../rounds-nursing-private and nursing/packs, with four choices, other kinds of question, case studies and nursing patients.
//   node tools/rounds.mjs setup                    makes the private folder next to this one, with a new code
//   node tools/rounds.mjs read <file> [more]       turns lectures into text and pictures in ../rounds-private/work
//   node tools/rounds.mjs quiz <set.json>          checks and shuffles a set, and writes it out without answers
//   node tools/rounds.mjs check <set.json> <answers.json>   compares the blind answers with the key
//   node tools/rounds.mjs pack <set.json>          locks a checked set and puts it in packs/
//   node tools/rounds.mjs links <matches.json>     locks {links:{question id: objective id}}, suggested matches for the student to approve,
//                                                  or {refs:{question id:{t:source, u:address}}}, sources for posted questions
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {webcrypto as wc, randomInt} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RN = process.env.ROUNDS_APP === 'nursing' || process.argv.includes('--nursing'), EXAMS = RN ? ['NCLEX-RN'] : ['Step 1', 'Step 2 CK'], NCH = RN ? 4 : 5, AZ = 'ABCDEFGHIJ';
const PRIV = process.env.ROUNDS_PRIVATE ? path.resolve(process.env.ROUNDS_PRIVATE) : path.resolve(ROOT, '..', RN ? 'rounds-nursing-private' : 'rounds-private');
const WORK = path.join(PRIV, 'work'), CODE = path.join(PRIV, 'CODE.txt');
const require = createRequire(import.meta.url);
const stop = m => { console.error('STOP: ' + m); process.exit(1); };
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, '')); } catch (e) { stop(`${f} could not be read as JSON: ${e.message}`); } };
const save = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 1));
const cleanCode = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
const newCode = () => Array.from({length: 5}, () => Array.from({length: 4}, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('')).join('-');
// The lists come from the app itself, so they cannot drift apart.
const core = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8');
const list = n => Function('return ' + new RegExp(`const ${n}=(\\[.*?\\]);`, 's').exec(core)[1])();
const SYSTEMS = list(RN ? 'RNSYS' : 'SYSTEMS'), DISCS = list(RN ? 'RNNEED' : 'DISCS');
// Patients use the same list of questions, exams and tests, and the same checks, as the app.
const part = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^'use strict';/, '');
const {FINDINGS, sameDx} = Function(part('js/findings.js') + ';return {FINDINGS, sameDx}')();
const {simProblems, simAll, SIMG, vText} = Function(part('js/simkit.js') + ';return {simProblems, simAll, SIMG, vText}')();
const caseAsks = c => [...FINDINGS, ...(Array.isArray(c.extra) ? c.extra : [])];

// ---------- setup ----------
function setup() {
  if (fs.existsSync(CODE)) { console.log(`Already set up: ${PRIV}\nCode: ${fs.readFileSync(CODE, 'utf8').trim()}`); return; }
  for (const d of ['lectures', 'work']) fs.mkdirSync(path.join(PRIV, d), {recursive: true});
  fs.writeFileSync(CODE, newCode() + '\n');
  fs.writeFileSync(path.join(PRIV, '.gitignore'), 'work/\n.DS_Store\nThumbs.db\n');
  fs.writeFileSync(path.join(PRIV, 'lectures', 'README.md'), 'Put lecture files here: PowerPoint, PDF, Word or Anki (.apkg), up to 25 MB each. Only material you have the right to use, and never patient information.\n');
  fs.writeFileSync(path.join(PRIV, 'README.md'), (RN ? '# Rounds RN, private' : '# Rounds, private') + '\n\nRequests and lecture files for Rounds. Only the two of us can see this.\n\n- **Your code** is in `CODE.txt`. Enter it once in Rounds under **Question sets**.\n- **Ask for questions** or changes from inside Rounds. Requests show under **Issues** here.\n- **Lecture files** go in the `lectures` folder: open it and choose **Add file, Upload files**.\n\nKeep this repository private, and never add patient information.\n');
  console.log(`Made ${PRIV}\nCode: ${fs.readFileSync(CODE, 'utf8').trim()}`);
}

// ---------- reading lectures ----------
function zip(buf) {
  let i = buf.length - 22; while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) throw Error('not a valid Office or Anki file');
  const files = new Map(); let n = buf.readUInt16LE(i + 10), p = buf.readUInt32LE(i + 16);
  while (n--) { const nl = buf.readUInt16LE(p + 28); files.set(buf.toString('utf8', p + 46, p + 46 + nl), {m: buf.readUInt16LE(p + 10), cs: buf.readUInt32LE(p + 20), at: buf.readUInt32LE(p + 42)}); p += 46 + nl + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32); }
  const get = name => { const f = files.get(name); if (!f) return null; const s = f.at + 30 + buf.readUInt16LE(f.at + 26) + buf.readUInt16LE(f.at + 28), d = buf.subarray(s, s + f.cs); return f.m ? zlib.inflateRawSync(d) : d; };
  return {files, get, text: n => get(n)?.toString('utf8') ?? ''};
}
const unx = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const paras = (x, p, t) => [...x.matchAll(new RegExp(`<${p}[ >].*?</${p}>`, 'gs'))].map(m => [...m[0].matchAll(new RegExp(`<${t}(?: [^>]*)?>(.*?)</${t}>`, 'gs'))].map(k => unx(k[1])).join('')).filter(s => s.trim()).join('\n');
const PICS = {'.png': 'png', '.jpg': 'jpg', '.jpeg': 'jpg', '.gif': 'gif', '.webp': 'webp'};
const crcT = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), d.length + 8); return o; };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
// PDF pictures come as raw pixels. Large ones are averaged down to about 1200 px.
function pixels(im) {
  const {width: W, height: H, data: s} = im, n = W * H; if (!s) return null; const ch = s.length >= n * 4 ? 4 : s.length >= n * 3 ? 3 : 0, rb = (W + 7) >> 3, k = Math.max(1, Math.ceil(Math.max(W, H) / 1200)), w = Math.floor(W / k), h = Math.floor(H / k), o = Buffer.alloc(w * h * 3);
  const at = (x, y, c) => ch ? s[(y * W + x) * ch + c] : ((s[y * rb + (x >> 3)] >> (7 - (x & 7))) & 1) * 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let v = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) v += at(x * k + i, y * k + j, c); o[(y * w + x) * 3 + c] = v / (k * k); }
  return png(w, h, o);
}
async function read(file) {
  const ext = path.extname(file).toLowerCase(), name = path.basename(file, path.extname(file)).replace(/[^\w -]/g, '_'), out = path.join(WORK, name), buf = fs.readFileSync(file), parts = [], pics = [];
  if (ext === '.pptx') {
    const z = zip(buf), rels = p => Object.fromEntries([...z.text(p.replace(/([^/]+)$/, '_rels/$1.rels')).matchAll(/<Relationship\b[^>]*>/g)].map(m => { const a = k => new RegExp(`\\b${k}="([^"]*)"`).exec(m[0])?.[1] ?? ''; return [a('Id'), {type: a('Type').split('/').pop(), to: a('TargetMode') === 'External' ? '' : new URL(a('Target'), 'http://x/' + p).pathname.slice(1)}]; }));
    const pr = rels('ppt/presentation.xml'), order = [...z.text('ppt/presentation.xml').matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map(m => pr[m[1]]?.to).filter(Boolean), uses = {};
    const slides = order.map((p, i) => { const r = Object.values(rels(p)), note = r.find(x => x.type === 'notesSlide'); let t = paras(z.text(p), 'a:p', 'a:t'); if (note) { const body = [...z.text(note.to).matchAll(/<p:sp>.*?<\/p:sp>/gs)].filter(m => /type="body"/.test(m[0])).map(m => paras(m[0], 'a:p', 'a:t')).join('\n'); if (body.trim()) t += '\nSpeaker notes: ' + body; } const im = r.filter(x => x.type === 'image' && PICS[path.extname(x.to).toLowerCase()]).map(x => x.to); im.forEach(x => uses[x] = (uses[x] || 0) + 1); return {n: i + 1, t, im}; });
    for (const s of slides) { parts.push([`Slide ${s.n}`, s.t]); s.im.filter(x => uses[x] < 3).forEach((x, k) => { const d = z.get(x); if (d && d.length > 6000) pics.push([`slide-${String(s.n).padStart(3, '0')}-${k + 1}.${PICS[path.extname(x).toLowerCase()]}`, d]); }); }
  } else if (ext === '.docx') {
    const z = zip(buf); parts.push(['Document', paras(z.text('word/document.xml'), 'w:p', 'w:t')]); let k = 0; for (const f of z.files.keys()) if (f.startsWith('word/media/') && PICS[path.extname(f).toLowerCase()]) pics.push([`image-${++k}.${PICS[path.extname(f).toLowerCase()]}`, z.get(f)]);
  } else if (ext === '.pdf') {
    const {log, warn} = console; console.log = console.warn = () => {}; const lib = require('../lib/pdf.min.js'); Object.assign(console, {log, warn}); // it warns about drawing, which is not used here
    lib.GlobalWorkerOptions.workerSrc = path.join(ROOT, 'lib/pdf.worker.min.js');
    const doc = await lib.getDocument({data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true, disableFontFace: true, verbosity: 0}).promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), tc = await pg.getTextContent(); let t = '', y = null; for (const it of tc.items) { if (!('str' in it)) continue; if (y !== null && Math.abs(it.transform[5] - y) > 2) t += '\n'; t += it.str; y = it.transform[5]; } parts.push([`Page ${i}`, t.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim()]);
      const ops = await pg.getOperatorList(), seen = new Set(); let k = 0;
      for (let j = 0; j < ops.fnArray.length; j++) { if (ops.fnArray[j] !== lib.OPS.paintImageXObject) continue; const [id, w, h] = ops.argsArray[j]; if (seen.has(id) || w < 170 || h < 100) continue; seen.add(id); try { const im = await new Promise((ok, no) => { const tm = setTimeout(() => no(Error('slow')), 5000); (id.startsWith('g_') ? pg.commonObjs : pg.objs).get(id, o => { clearTimeout(tm); ok(o); }); }), d = pixels(im); if (d) pics.push([`page-${String(i).padStart(3, '0')}-${++k}.png`, d]); } catch {} }
      pg.cleanup();
    }
    await doc.destroy();
  } else if (ext === '.apkg' || ext === '.colpkg') {
    const z = zip(buf), n = ['collection.anki21b', 'collection.anki21', 'collection.anki2'].find(x => z.files.has(x)); let b = z.get(n); if (b[0] === 0x28 && b[1] === 0xb5) b = require('../lib/fzstd.js').decompress(b);
    const SQL = await require('../lib/sql.js')(), db = new SQL.Database(b), rows = db.exec('select flds,tags from notes')[0]?.values ?? []; rows.slice(0, 3000).forEach(([f, t], i) => parts.push([`Card ${i + 1}`, unx(String(f).replace(/<br[^>]*>|<\/div>/gi, '\n')).replace(/\{\{c\d+::(.*?)(::.*?)?\}\}/gs, '$1').split('\x1f').filter(x => x.trim()).join('\n') + (String(t).trim() ? '\nTags: ' + String(t).trim() : '')])); if (rows.length > 3000) console.log(`Only the first 3000 of ${rows.length} cards were read.`); db.close();
  } else if (['.txt', '.md', '.csv'].includes(ext)) parts.push(['Text', buf.toString('utf8')]);
  else throw Error('use PowerPoint (.pptx), PDF, Word (.docx), Anki (.apkg) or text');
  fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(path.join(out, 'images'), {recursive: true});
  fs.writeFileSync(path.join(out, 'text.md'), `# ${name}\n\n` + parts.map(([a, t]) => `## ${a}\n${t || '(no text here; look at the original or its picture)'}`).join('\n\n') + '\n'); pics.forEach(([f, d]) => fs.writeFileSync(path.join(out, 'images', f), d));
  console.log(`${path.basename(file)}: ${parts.length} parts, ${pics.length} pictures, in ${out}`);
}

// ---------- checking a set ----------
const str = x => typeof x === 'string' && x.trim().length > 0;
function problems(set, base) {
  const bad = []; if (!str(set.title)) bad.push('The set needs a title.'); set.questions ??= []; set.cases ??= []; if (RN) set.sims ??= []; const sims = set.sims ?? []; if (!Array.isArray(set.questions) || !Array.isArray(set.cases) || !Array.isArray(sims) || !set.questions.length && !set.cases.length && !sims.length) return [...bad, 'The set has no questions or patients.']; if (set.questions.length > 60) bad.push('Use at most 60 questions in a set.'); if (set.cases.length + sims.length > 20) bad.push('Use at most 20 patients in a set.'); if (RN && set.cases.length) bad.push('The nursing app uses "sims", not "cases".'); if (!RN && (sims.length || set.studies?.length)) bad.push('"sims" and "studies" are for the nursing app.');
  sims.forEach((c, i) => simProblems(c).forEach(m => bad.push(`Patient ${i + 1}: ${m}`)));
  const studies = Array.isArray(set.studies) ? set.studies : []; studies.forEach((s, i) => { const l = set.questions.filter(q => q.study === s?.id); if (!/^[\w-]{1,20}$/.test(s?.id) || !str(s.title) || !Array.isArray(s.chart) || !s.chart.length || !s.chart.every(c => Array.isArray(c) && str(c[0]) && str(c[1]) && (c[2] === undefined || Number.isInteger(c[2]) && c[2] > 1 && c[2] <= l.length))) bad.push(`Case study ${i + 1}: needs id, title and a chart of [tab, text] or [tab, text, number of the question it appears from].`); if (l.length < 2 && !l[0]?.replaces) bad.push(`Case study ${i + 1}: needs at least 2 questions with "study": "${s?.id}".`); });
  set.cases.forEach((c, i) => caseProblems(c).forEach(m => bad.push(`Patient ${i + 1}: ${m}`)));
  set.questions.forEach((q, i) => { const p = m => bad.push(`Question ${i + 1}: ${m}`);
    for (const k of ['stem', 'lead', 'topic', 'best', 'point']) if (!str(q[k])) p(`"${k}" is missing.`); if (!EXAMS.includes(q.exam)) p(`"exam" must be ${EXAMS.join(' or ')}.`); if (!SYSTEMS.includes(q.system)) p(`"system" must be one of: ${SYSTEMS.join(', ')}.`); if (!DISCS.includes(q.discipline)) p(`"discipline" must be one of: ${DISCS.join(', ')}.`); if (![1, 2, 3].includes(q.difficulty)) p('"difficulty" must be 1, 2 or 3.');
    if (q.kind !== undefined && !(RN && ['multi', 'order', 'num'].includes(q.kind))) return p(RN ? '"kind" must be multi, order or num, or left out for one best answer.' : '"kind" is for the nursing app.'); if (q.study && !studies.some(s => s?.id === q.study)) p(`the case study "${q.study}" is not in "studies".`);
    if (q.kind === 'num') { if (!Number.isFinite(q.answer)) return p('"answer" must be the number.'); if (!str(q.unit)) p('"unit" is missing.'); if (!/round|whole number|tenth|hundredth/i.test(q.lead)) p('the question must say how to round.'); q.choices = []; q.why = []; q.versus = []; }
    else {
      const n = Array.isArray(q.choices) ? q.choices.length : 0, want = q.kind === 'multi' ? [5, 8] : q.kind === 'order' ? [4, 6] : [NCH, NCH]; if (n < want[0] || n > want[1] || !q.choices.every(str) || new Set(q.choices.map(c => String(c).trim().toLowerCase())).size !== n) return p(`needs ${want[0] === want[1] ? want[0] : want.join(' to ')} different choices.`);
      if (q.kind === 'multi') { if (!Array.isArray(q.answer) || !q.answer.length || q.answer.length >= n || new Set(q.answer).size !== q.answer.length || !q.answer.every(i => Number.isInteger(i) && i >= 0 && i < n)) return p('"answer" must list the places of the right choices, and at least one choice must be wrong.'); } else if (q.kind === 'order') { q.answer = null; } else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= n) return p(`"answer" must be 0 to ${n - 1}.`);
      if (!Array.isArray(q.why) || q.why.length !== n || !q.why.every(str)) p(`"why" needs ${n} explanations.`); if (q.kind) q.versus = []; else if (!Array.isArray(q.versus) || q.versus.length !== n || q.versus.some((v, k) => k !== q.answer && !str(v))) p('"versus" needs a comparison for each wrong choice.');
    }
    if (q.source !== undefined && (typeof q.source !== 'string' || q.source.length > 240)) p('"source" must be text of up to 240 letters.'); if (q.sourceUrl && !/^https:\/\/\S{4,290}$/.test(q.sourceUrl)) p('"sourceUrl" must be a full https address.');
    if (q.replaces !== undefined && !/^[\w-]{2,60}$/.test(q.replaces)) p('"replaces" must be the id of a question.');
    if (q.labs && !(Array.isArray(q.labs) && q.labs.every(l => Array.isArray(l) && l.length === 2))) p('"labs" must be pairs of name and value.');
    if (Array.isArray(q.why) && [...q.why, q.best, ...(q.versus || [])].some(t => /\b(?:[Cc]hoices?|[Oo]ptions?|[Aa]nswers?)\s+\(?[A-J]\b/.test(String(t)))) p('an explanation mentions a choice by letter, but choices are shuffled.');
    if (q.image) { const f = path.resolve(base, q.image); if (!f.startsWith(WORK + path.sep) || !PICS[path.extname(f).toLowerCase()] || !fs.existsSync(f)) p(`the image ${q.image} was not found in the work folder.`); else if (fs.statSync(f).size > 4e6) p(`the image ${q.image} is over 4 MB.`); } });
  return bad;
}
function caseProblems(c) {
  const bad = [], p = m => bad.push(m), ids = new Set(caseAsks(c).map(f => f.id)), list = k => Array.isArray(c[k]) ? c[k] : [];
  for (const k of ['title', 'name', 'age', 'setting', 'vitals', 'opening', 'point', 'spec']) if (!str(c[k])) p(`"${k}" is missing.`); if (!EXAMS.includes(c.exam)) p(`"exam" must be ${EXAMS.join(' or ')}.`); if (!['M', 'F'].includes(c.sex)) p('"sex" must be M or F.'); if (![1, 2, 3].includes(c.diff)) p('"diff" must be 1, 2 or 3.');
  if (!c.a || typeof c.a !== 'object' || Array.isArray(c.a)) return [...bad, '"a" must hold the answers.'];
  for (const [k, v] of Object.entries(c.a)) { if (!ids.has(k)) p(`"a" uses ${k}, which is not in the list.`); if (!str(v)) p(`the answer for ${k} is empty.`); } if (Object.keys(c.a).length < 12) p('needs at least 12 answers of its own.');
  list('extra').forEach(x => { if (!/^x\d+$/.test(x?.id) || !['h', 'e', 't'].includes(x.k) || !str(x.label) || !str(x.ph) || !str(x.say)) p('each "extra" needs an id like x1, k, label, ph and say.'); });
  if (list('key').length < 8 || list('key').length > 18) p('"key" needs 8 to 18 points.'); for (const k of [...list('key'), ...list('waste')]) { if (!str(k?.id) || !str(k.why)) p('each "key" and "waste" needs an id and why.'); else for (const i of k.id.split(' ')) if (!ids.has(i)) p(`"${i}" is not in the list.`); }
  if (list('waste').some(w => str(w?.id) && w.id.includes(' '))) p('each "waste" takes one id.'); if (!str(c.dx?.name) || !Array.isArray(c.dx.also)) return [...bad, '"dx" needs a name and "also".'];
  if (list('ddx').length < 2) p('"ddx" needs at least 2 others.'); for (const d of list('ddx')) if (!str(d?.name) || !str(d.why)) p('each "ddx" needs a name and why.'); else if (sameDx(d.name, [c.dx.name, ...c.dx.also])) p(`"${d.name}" would be graded as the right diagnosis.`);
  if (list('plan').length < 2) p('"plan" needs at least 2 steps.'); for (const x of [...list('plan'), ...list('avoid')]) if (!str(x?.t) || !str(x.w) || !str(x.why)) p('each "plan" and "avoid" needs t, w and why.');
  const names = [c.dx.name, ...c.dx.also].filter(n => str(n) && n.length > 3).map(n => n.toLowerCase()), open = [c.title, c.opening, c.setting].join(' ').toLowerCase(); if (names.some(n => open.includes(n))) p('the title or opening gives the diagnosis away.');
  return bad;
}
const caseKey = ({checked, ...c}) => JSON.stringify(c);
// Everything a student could find out, without the diagnosis, the key or the plan.
const caseText = c => `${c.name}, ${c.age}. ${c.setting}\nVital signs: ${c.vitals}\nOpening words: "${c.opening}"\n` + [['Asked', 'h'], ['Examined', 'e'], ['Tested', 't']].map(([h, k]) => `\n${h}:\n` + [...Object.entries(c.a).map(([id, say]) => ({...FINDINGS.find(f => f.id === id), say})), ...(c.extra || [])].filter(f => (f.k || f.id?.[0]) === k).map(f => `- ${f.label} ${f.say}`).join('\n')).join('\n') + '\n\nAnything not listed is normal or "no".';
// Kinds and charts are added only when there are some, so sets checked before they existed stay checked.
const chartOf = (set, q) => { const s = set.studies?.find(s => s.id === q.study); if (!s) return null; const l = set.questions.filter(x => x.study === q.study), n = l.indexOf(q) + 1; return {t: s.title, n, of: l.length, rows: s.chart.filter(c => !(c[2] > n))}; };
const keyOf = (q, set) => JSON.stringify([q.stem, q.labs, q.lead, q.choices, q.answer, q.why, q.versus, q.best, q.point, q.image, ...(q.kind || q.study ? [q.kind, q.unit, q.within, q.show, chartOf(set, q)] : [])]);
const rightOf = q => q.kind === 'num' ? `${q.answer} ${q.unit}` : q.kind === 'order' ? q.choices.join(' > ') : [q.answer].flat().map(i => q.choices[i]).join('; ');
// What the checker said, in the same form as the key. Steps to put in order are shown mixed up; q.show says which step each letter stands for.
function said(q, a) { if (q.kind === 'num') return Number(String(a ?? '').replace(/[^\d.+-]/g, '') || NaN); const at = s => AZ.indexOf(s.toUpperCase()); if (!q.kind) return at(String(a ?? '').trim()[0] ?? '?'); const l = (Array.isArray(a) ? a : String(a ?? '').match(/\b[A-J]\b/gi) ?? []).map(x => at(String(x).trim()[0] ?? '?')); return q.kind === 'order' ? l.map(i => q.show?.[i]) : l.sort((x, y) => x - y); }
const agrees = (q, a) => { const s = said(q, a); return q.kind === 'num' ? Math.abs(s - q.answer) <= (q.within || 0) + 1e-9 : q.kind === 'order' ? s.length === q.choices.length && s.every((v, i) => v === i) : q.kind === 'multi' ? JSON.stringify(s) === JSON.stringify([...q.answer].sort((x, y) => x - y)) : s === q.answer; };
const simBlind = c => `${c.name}, ${c.age}. ${c.setting}\nHandoff: ${c.handoff}\nOrders:\n${(c.orders || []).map(o => '- ' + o).join('\n')}\n\nYou walk in: ${c.states.start.look}\nIf you take vital signs: ${vText(c.states.start.v)}\n\nActions:\n` + simAll(c).map(x => `- ${x.id}: [${SIMG[x.g]}] ${x.l}`).join('\n');
const digest = async s => Buffer.from(await wc.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex').slice(0, 24);
async function quiz(f) {
  const set = json(f), bad = problems(set, path.dirname(f)); if (bad.length) stop('Fix these first:\n- ' + bad.join('\n- '));
  for (const q of set.questions) { if (q.checked && q.checked === await digest(keyOf(q, set))) continue; delete q.checked; const o = q.choices.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = randomInt(i + 1); [o[i], o[j]] = [o[j], o[i]]; } const m = a => o.map(i => a[i]); if (q.kind === 'num') continue; if (q.kind === 'order') { if (o.every((v, i) => v === i)) o.reverse(); q.show = o; continue; } q.choices = m(q.choices); q.why = m(q.why); if (q.kind === 'multi') { q.answer = q.answer.map(i => o.indexOf(i)).sort((a, b) => a - b); continue; } q.versus = m(q.versus); q.answer = o.indexOf(q.answer); }
  for (const c of [...set.cases, ...(set.sims || [])]) if (c.checked && c.checked !== await digest(caseKey(c))) delete c.checked;
  save(f, set); const todo = set.questions.map((q, i) => [q, i]).filter(([q]) => !q.checked), sick = set.cases.map((c, i) => [c, i]).filter(([c]) => !c.checked), ill = (set.sims || []).map((c, i) => [c, i]).filter(([c]) => !c.checked), out = f.replace(/\.json$/, '') + '.quiz.md';
  fs.writeFileSync(out, `# Blind check\n\nAnswer each question from the question alone.\n\n` + todo.map(([q, i]) => `## Question ${i + 1}\n${q.objective ? `Objective it must test: ${q.objective}\n\n` : ''}${(c => c ? `Case study “${c.t}”, question ${c.n} of ${c.of}. The chart so far:\n${c.rows.map(r => `[${r[0]}] ${r[1]}`).join('\n')}\n\n` : '')(chartOf(set, q))}${q.stem}\n${(q.labs || []).map(l => `- ${l[0]}: ${l[1]}`).join('\n')}\n${q.image ? `Image: ${path.resolve(path.dirname(f), q.image)}\n` : ''}\n${q.lead}${q.kind === 'multi' ? ' Select all that apply.' : ''}\n\n${q.kind === 'num' ? `Answer with a number, in ${q.unit}.` : (q.kind === 'order' ? q.show.map(i => q.choices[i]) : q.choices).map((c, k) => `${AZ[k]}. ${c}`).join('\n')}${q.kind === 'order' ? '\n\nAnswer with the letters in the right order.' : ''}`).join('\n\n') + '\n' + sick.map(([c, i]) => `\n## Patient ${i + 1}\n${caseText(c)}\n\nWhat is the single most likely diagnosis?\n`).join('') + ill.map(([c, i]) => `\n## Patient ${i + 1}\n${simBlind(c)}\n\nWhich one action should the nurse do first? Which actions are unsafe for this patient right now?\n`).join(''));
  console.log(`${todo.length + sick.length + ill.length} to check. ${sick.length || ill.length ? 'Questions and patients' : 'Questions'} without answers: ${out}`);
}
async function check(f, a) {
  const set = json(f), ans = json(a); if (!Array.isArray(ans)) stop('The answers file must be a list.'); let ok = 0; const held = [];
  for (const [i, q] of set.questions.entries()) { if (q.checked === await digest(keyOf(q, set))) { ok++; continue; } const r = ans.find(x => Number(x?.n) === i + 1), s = r && said(q, r.answer), chose = s === undefined ? '' : q.kind === 'num' ? s : [s].flat().map(i => q.choices[i] ?? '?').join(q.kind === 'order' ? ' > ' : '; ');
    const why = !r ? 'was not answered' : !agrees(q, r.answer) ? `the checker chose "${chose || 'nothing'}", the key says "${rightOf(q)}"` : r.fits === false ? 'does not really test its objective' : str(r.problem) ? r.problem : ''; if (why) { delete q.checked; held.push(`- Question ${i + 1} (${q.topic}): ${why}`); } else { q.checked = await digest(keyOf(q, set)); ok++; } }
  for (const [i, c] of set.cases.entries()) { if (c.checked === await digest(caseKey(c))) { ok++; continue; } const r = ans.find(x => Number(x?.patient) === i + 1);
    // "same": true may be added only after a second look finds that both names mean one condition.
    const why = !r ? 'was not answered' : r.same !== true && !sameDx(String(r.dx ?? ''), [c.dx.name, ...c.dx.also]) ? `the checker said "${r.dx}", the key says "${c.dx.name}"` : str(r.problem) ? r.problem : ''; if (why) { delete c.checked; held.push(`- Patient ${i + 1} (${c.title}): ${why}`); } else { c.checked = await digest(caseKey(c)); ok++; } }
  // A nursing patient passes when the checker's first step is one of the right ones, and nothing the checker would do first or calls safe is marked unsafe.
  for (const [i, c] of (set.sims || []).entries()) { if (c.checked === await digest(caseKey(c))) { ok++; continue; } const r = ans.find(x => Number(x?.patient) === i + 1), un = Array.isArray(r?.unsafe) ? r.unsafe.map(String) : [], lb = i => simAll(c).find(x => x.id === i)?.l ?? i, soft = (c.bad || []).filter(b => !b.in || b.in === 'start').filter(b => !un.includes(b.id)), over = un.filter(i => c.key.some(k => k.id.split(' ').includes(i)) && !(c.bad || []).some(b => b.id === i));
    const why = !r ? 'was not answered' : !c.first.includes(String(r.first)) ? `the checker would first do "${lb(String(r.first))}", the key says ${c.first.map(x => `"${lb(x)}"`).join(' or ')}` : soft.length ? `the checker does not find these unsafe: ${soft.map(b => `"${lb(b.id)}"`).join(', ')}` : over.length ? `the checker finds these key steps unsafe: ${over.map(x => `"${lb(x)}"`).join(', ')}` : str(r.problem) ? r.problem : ''; if (why) { delete c.checked; held.push(`- Patient ${i + 1} (${c.title}): ${why}`); } else { c.checked = await digest(caseKey(c)); ok++; } }
  save(f, set); console.log(`${ok} of ${set.questions.length + set.cases.length + (set.sims?.length ?? 0)} passed.` + (held.length ? `\nFix or remove these, then run quiz and check again:\n${held.join('\n')}` : ' Ready to pack.'));
}
// Locks one bundle with the code and lists it in packs/index.json.
async function lock(bundle, entry) {
  if (!fs.existsSync(CODE)) stop('There is no code yet. Run: node tools/rounds.mjs setup');
  const d = new Date(), id = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${randomInt(36 ** 4).toString(36).padStart(4, '0')}`;
  const te = new TextEncoder(), salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12)), k = await wc.subtle.importKey('raw', te.encode(cleanCode(fs.readFileSync(CODE, 'utf8'))), 'PBKDF2', false, ['deriveKey']), key = await wc.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 300000}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt']);
  const data = new Uint8Array(await wc.subtle.encrypt({name: 'AES-GCM', iv, additionalData: te.encode(id)}, key, te.encode(JSON.stringify(bundle)))); if (data.length > 45e6) stop('This set is over 45 MB. Use fewer or smaller pictures.');
  const dir = path.join(ROOT, RN ? 'nursing/packs' : 'packs'), ix = path.join(dir, 'index.json'), all = json(ix); fs.writeFileSync(path.join(dir, id + '.pack'), Buffer.concat([Buffer.from('RNDS1'), salt, iv, data])); all.sets.push({id, ...entry}); fs.writeFileSync(ix, JSON.stringify(all) + '\n');
  return {id, mb: (data.length / 1e6).toFixed(1)};
}
// Only ids are sent, never the wording of a question or an objective.
async function links(f) {
  const x = json(f), key = i => /^[\w-]{1,60}$/.test(i);
  if (x.refs) {
    const e = x.refs && typeof x.refs === 'object' ? Object.entries(x.refs) : []; if (!e.length || e.length > 5000 || !e.every(([q, r]) => key(q) && str(r?.t) && r.t.length <= 240 && (r.u === undefined || /^https:\/\/\S{4,290}$/.test(r.u)))) stop('"refs" must pair question ids with {t, u}: a source of up to 240 letters and, if there is one, its https address.');
    const {id} = await lock({title: 'Sources', refs: x.refs}, {n: 0, r: e.length}); return console.log(`Locked ${e.length} sources.\nAdd exactly these two files: ${RN ? 'nursing/' : ''}packs/${id}.pack ${RN ? 'nursing/' : ''}packs/index.json`);
  }
  const l = x.links, e = l && typeof l === 'object' && !Array.isArray(l) ? Object.entries(l) : [], ok = x => typeof x === 'string' && /^[\w-]{1,60}$/.test(x); if (!e.length || e.length > 5000 || !e.every(([q, o]) => ok(q) && (o === '' || ok(o)))) stop('"links" must pair question ids with objective ids.');
  const m = e.filter(x => x[1]).length; if (!m) stop('No question was matched, so there is nothing to send.'); const {id} = await lock({title: 'Suggested matches', links: l}, {n: 0, m});
  console.log(`Locked ${m} suggested matches.\nAdd exactly these two files: ${RN ? 'nursing/' : ''}packs/${id}.pack ${RN ? 'nursing/' : ''}packs/index.json`);
}
async function pack(f) {
  const set = json(f), bad = problems(set, path.dirname(f)); if (bad.length) stop('Fix these first:\n- ' + bad.join('\n- ')); if (!fs.existsSync(CODE)) stop('There is no code yet. Run: node tools/rounds.mjs setup');
  for (const [i, q] of set.questions.entries()) if (q.checked !== await digest(keyOf(q, set))) stop(`Question ${i + 1} has not passed the blind check, or changed since. Run quiz and check first.`);
  for (const [i, c] of [...set.cases, ...(set.sims || [])].entries()) if (c.checked !== await digest(caseKey(c))) stop(`Patient ${i + 1} has not passed the blind check, or changed since. Run quiz and check first.`);
  const images = [], names = new Map();
  const np = set.cases.length + (set.sims?.length ?? 0), questions = set.questions.map(({checked, show, ...q}) => { if (!q.image) return q; const p = path.resolve(path.dirname(f), q.image); if (!names.has(p)) { names.set(p, 'i' + (names.size + 1)); const e = PICS[path.extname(p).toLowerCase()]; images.push({name: names.get(p), data: `data:image/${e === 'jpg' ? 'jpeg' : e};base64,${fs.readFileSync(p).toString('base64')}`}); } return {...q, image: names.get(p)}; });
  const fixes = questions.filter(q => q.replaces).length;
  const {id, mb} = await lock({title: set.title, from: set.from || '', note: set.note || '', section: set.section || '', place: typeof set.place === 'string' ? set.place.slice(0, 160) : '', questions, cases: set.cases.map(({checked, ...c}) => c), ...(RN ? {sims: set.sims.map(({checked, ...c}) => c), studies: set.studies || []} : {}), images}, {n: questions.length - fixes, ...(np ? {c: np} : {}), ...(fixes ? {x: fixes} : {})});
  set.sent = id; save(f, set);
  console.log(`Locked ${questions.length} questions, ${np} patients and ${images.length} pictures (${mb} MB).\nAdd exactly these two files: ${RN ? 'nursing/' : ''}packs/${id}.pack ${RN ? 'nursing/' : ''}packs/index.json`);
}
const [cmd, ...a] = process.argv.slice(2).filter(x => x !== '--nursing');
if (cmd === 'setup') setup();
else if (cmd === 'read' && a.length) { for (const f of a) try { await read(path.resolve(f)); } catch (e) { console.error(`${path.basename(f)}: ${e.message}`); process.exitCode = 1; } process.exit(); }
else if (cmd === 'quiz' && a[0]) await quiz(path.resolve(a[0]));
else if (cmd === 'check' && a[1]) await check(path.resolve(a[0]), path.resolve(a[1]));
else if (cmd === 'pack' && a[0]) await pack(path.resolve(a[0]));
else if (cmd === 'links' && a[0]) await links(path.resolve(a[0]));
else console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 9).join('\n'));
