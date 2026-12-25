// Makes question sets for the website. Runs on the owner's computer with Node 18 or later. No other packages needed.
//   node tools/rounds.mjs setup                    makes the private folder next to this one, with a new code
//   node tools/rounds.mjs read <file> [more]       turns lectures into text and pictures in ../rounds-private/work
//   node tools/rounds.mjs quiz <set.json>          checks and shuffles a set, and writes it out without answers
//   node tools/rounds.mjs check <set.json> <answers.json>   compares the blind answers with the key
//   node tools/rounds.mjs pack <set.json>          locks a checked set and puts it in packs/
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {webcrypto as wc, randomInt} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRIV = process.env.ROUNDS_PRIVATE ? path.resolve(process.env.ROUNDS_PRIVATE) : path.resolve(ROOT, '..', 'rounds-private');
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
const SYSTEMS = list('SYSTEMS'), DISCS = list('DISCS');

// ---------- setup ----------
function setup() {
  if (fs.existsSync(CODE)) { console.log(`Already set up: ${PRIV}\nCode: ${fs.readFileSync(CODE, 'utf8').trim()}`); return; }
  for (const d of ['lectures', 'work']) fs.mkdirSync(path.join(PRIV, d), {recursive: true});
  fs.writeFileSync(CODE, newCode() + '\n');
  fs.writeFileSync(path.join(PRIV, '.gitignore'), 'work/\n.DS_Store\nThumbs.db\n');
  fs.writeFileSync(path.join(PRIV, 'lectures', 'README.md'), 'Put lecture files here: PowerPoint, PDF, Word or Anki (.apkg), up to 25 MB each. Only material you have the right to use, and never patient information.\n');
  fs.writeFileSync(path.join(PRIV, 'README.md'), '# Rounds, private\n\nRequests and lecture files for Rounds. Only the two of us can see this.\n\n- **Your code** is in `CODE.txt`. Enter it once in Rounds under **Question sets**.\n- **Ask for questions** or changes from inside Rounds. Requests show under **Issues** here.\n- **Lecture files** go in the `lectures` folder: open it and choose **Add file, Upload files**.\n\nKeep this repository private, and never add patient information.\n');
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
  const bad = []; if (!str(set.title)) bad.push('The set needs a title.'); if (!Array.isArray(set.questions) || !set.questions.length) return [...bad, 'The set has no questions.']; if (set.questions.length > 60) bad.push('Use at most 60 questions in a set.');
  set.questions.forEach((q, i) => { const p = m => bad.push(`Question ${i + 1}: ${m}`);
    for (const k of ['stem', 'lead', 'topic', 'best', 'point']) if (!str(q[k])) p(`"${k}" is missing.`); if (!['Step 1', 'Step 2 CK'].includes(q.exam)) p('"exam" must be Step 1 or Step 2 CK.'); if (!SYSTEMS.includes(q.system)) p(`"system" must be one of: ${SYSTEMS.join(', ')}.`); if (!DISCS.includes(q.discipline)) p(`"discipline" must be one of: ${DISCS.join(', ')}.`); if (![1, 2, 3].includes(q.difficulty)) p('"difficulty" must be 1, 2 or 3.');
    if (!Array.isArray(q.choices) || q.choices.length !== 5 || !q.choices.every(str) || new Set(q.choices.map(c => String(c).trim().toLowerCase())).size !== 5) return p('needs 5 different choices.'); if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 4) return p('"answer" must be 0 to 4.');
    if (!Array.isArray(q.why) || q.why.length !== 5 || !q.why.every(str)) p('"why" needs 5 explanations.'); if (!Array.isArray(q.versus) || q.versus.length !== 5 || q.versus.some((v, k) => k !== q.answer && !str(v))) p('"versus" needs a comparison for each wrong choice.');
    if (q.labs && !(Array.isArray(q.labs) && q.labs.every(l => Array.isArray(l) && l.length === 2))) p('"labs" must be pairs of name and value.');
    if (Array.isArray(q.why) && [...q.why, q.best, ...(q.versus || [])].some(t => /\b(?:[Cc]hoices?|[Oo]ptions?|[Aa]nswers?)\s+\(?[A-E]\b/.test(String(t)))) p('an explanation mentions a choice by letter, but choices are shuffled.');
    if (q.image) { const f = path.resolve(base, q.image); if (!f.startsWith(WORK + path.sep) || !PICS[path.extname(f).toLowerCase()] || !fs.existsSync(f)) p(`the image ${q.image} was not found in the work folder.`); else if (fs.statSync(f).size > 4e6) p(`the image ${q.image} is over 4 MB.`); } });
  return bad;
}
const keyOf = q => JSON.stringify([q.stem, q.labs, q.lead, q.choices, q.answer, q.why, q.versus, q.best, q.point, q.image]);
const digest = async s => Buffer.from(await wc.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex').slice(0, 24);
async function quiz(f) {
  const set = json(f), bad = problems(set, path.dirname(f)); if (bad.length) stop('Fix these first:\n- ' + bad.join('\n- '));
  for (const q of set.questions) { if (q.checked && q.checked === await digest(keyOf(q))) continue; delete q.checked; const o = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = randomInt(i + 1); [o[i], o[j]] = [o[j], o[i]]; } const m = a => o.map(i => a[i]); q.choices = m(q.choices); q.why = m(q.why); q.versus = m(q.versus); q.answer = o.indexOf(q.answer); }
  save(f, set); const todo = set.questions.map((q, i) => [q, i]).filter(([q]) => !q.checked), out = f.replace(/\.json$/, '') + '.quiz.md';
  fs.writeFileSync(out, `# Blind check\n\nAnswer each question from the question alone.\n\n` + todo.map(([q, i]) => `## Question ${i + 1}\n${q.objective ? `Objective it must test: ${q.objective}\n\n` : ''}${q.stem}\n${(q.labs || []).map(l => `- ${l[0]}: ${l[1]}`).join('\n')}\n${q.image ? `Image: ${path.resolve(path.dirname(f), q.image)}\n` : ''}\n${q.lead}\n\n${q.choices.map((c, k) => `${'ABCDE'[k]}. ${c}`).join('\n')}`).join('\n\n') + '\n');
  console.log(`${todo.length} to check. Questions without answers: ${out}`);
}
async function check(f, a) {
  const set = json(f), ans = json(a); if (!Array.isArray(ans)) stop('The answers file must be a list.'); let ok = 0; const held = [];
  for (const [i, q] of set.questions.entries()) { if (q.checked === await digest(keyOf(q))) { ok++; continue; } const r = ans.find(x => Number(x?.n) === i + 1), k = 'ABCDE'.indexOf(String(r?.answer ?? '').trim()[0]?.toUpperCase());
    const why = !r ? 'was not answered' : k !== q.answer ? `the checker chose "${q.choices[k] ?? 'nothing'}", the key says "${q.choices[q.answer]}"` : r.fits === false ? 'does not really test its objective' : str(r.problem) ? r.problem : ''; if (why) { delete q.checked; held.push(`- Question ${i + 1} (${q.topic}): ${why}`); } else { q.checked = await digest(keyOf(q)); ok++; } }
  save(f, set); console.log(`${ok} of ${set.questions.length} passed.` + (held.length ? `\nFix or remove these, then run quiz and check again:\n${held.join('\n')}` : ' Ready to pack.'));
}
async function pack(f) {
  const set = json(f), bad = problems(set, path.dirname(f)); if (bad.length) stop('Fix these first:\n- ' + bad.join('\n- ')); if (!fs.existsSync(CODE)) stop('There is no code yet. Run: node tools/rounds.mjs setup');
  for (const [i, q] of set.questions.entries()) if (q.checked !== await digest(keyOf(q))) stop(`Question ${i + 1} has not passed the blind check, or changed since. Run quiz and check first.`);
  const d = new Date(), id = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${randomInt(36 ** 4).toString(36).padStart(4, '0')}`, images = [], names = new Map();
  const questions = set.questions.map(({checked, ...q}) => { if (!q.image) return q; const p = path.resolve(path.dirname(f), q.image); if (!names.has(p)) { names.set(p, 'i' + (names.size + 1)); const e = PICS[path.extname(p).toLowerCase()]; images.push({name: names.get(p), data: `data:image/${e === 'jpg' ? 'jpeg' : e};base64,${fs.readFileSync(p).toString('base64')}`}); } return {...q, image: names.get(p)}; });
  const te = new TextEncoder(), salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12)), k = await wc.subtle.importKey('raw', te.encode(cleanCode(fs.readFileSync(CODE, 'utf8'))), 'PBKDF2', false, ['deriveKey']), key = await wc.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 300000}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt']);
  const body = te.encode(JSON.stringify({title: set.title, from: set.from || '', note: set.note || '', section: set.section || '', questions, images})), data = new Uint8Array(await wc.subtle.encrypt({name: 'AES-GCM', iv, additionalData: te.encode(id)}, key, body)); if (data.length > 45e6) stop('This set is over 45 MB. Use fewer or smaller pictures.');
  const dir = path.join(ROOT, 'packs'), ix = path.join(dir, 'index.json'), all = json(ix); fs.writeFileSync(path.join(dir, id + '.pack'), Buffer.concat([Buffer.from('RNDS1'), salt, iv, data])); all.sets.push({id, n: questions.length}); fs.writeFileSync(ix, JSON.stringify(all) + '\n'); set.sent = id; save(f, set);
  console.log(`Locked ${questions.length} questions and ${images.length} pictures (${(data.length / 1e6).toFixed(1)} MB).\nAdd exactly these two files: packs/${id}.pack packs/index.json`);
}
const [cmd, ...a] = process.argv.slice(2);
if (cmd === 'setup') setup();
else if (cmd === 'read' && a.length) { for (const f of a) try { await read(path.resolve(f)); } catch (e) { console.error(`${path.basename(f)}: ${e.message}`); process.exitCode = 1; } process.exit(); }
else if (cmd === 'quiz' && a[0]) await quiz(path.resolve(a[0]));
else if (cmd === 'check' && a[1]) await check(path.resolve(a[0]), path.resolve(a[1]));
else if (cmd === 'pack' && a[0]) await pack(path.resolve(a[0]));
else console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 6).join('\n'));
