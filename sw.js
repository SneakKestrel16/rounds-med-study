'use strict';
// Online: always the newest files. Offline or slow: the saved copy. Study data is not here; it lives in the browser's database.
// When you add or rename a file, add it to FILES. Changing CACHE forces a clean copy.
const RN=!!self.NURSING,CACHE=RN?'rounds-nursing-1':'rounds-2'; // nursing/sw.js runs this same file for the nursing app
const FILES=['./','index.html','app.css','manifest.webmanifest','fonts/fonts.css',
'fonts/atkinson-hyperlegible-latin-400-normal.woff2','fonts/atkinson-hyperlegible-latin-700-normal.woff2','fonts/atkinson-hyperlegible-latin-400-italic.woff2','fonts/familjen-grotesk-latin-600-normal.woff2','fonts/familjen-grotesk-latin-700-normal.woff2',
'js/core.js','js/local.js','js/bank.js','js/explain.js','js/ecg.js','js/import.js','js/make.js','js/exam.js','js/kinds.js','js/study.js','js/wants.js','js/batch.js','js/folders.js','js/daily.js','js/undo.js','js/quiz.js','js/tags.js','js/tree.js','js/match.js','js/objectives.js','js/clinic.js','js/career.js','js/assist.js','js/look.js','js/findings.js','js/asks.js','js/understand.js','js/patients.js','js/cases.js','js/packs.js','js/saves.js','js/owner.js','js/guide.js','changes.json','js/boot.js','js/offline.js',
'lib/pdf.min.js','lib/pdf.worker.min.js','lib/sql.js','lib/fzstd.js','lib/fflate.js','icons/icon-192.png','icons/icon-512.png'];
// Only in the nursing app. Everything it shares with the other one is a folder up, except these.
const OWN=['./','index.html','manifest.webmanifest','changes.json'],NFILES=['js/nursing.js','js/dosage.js','js/simkit.js','js/nurse.js','js/sync.js'];
const ALL=RN?[...FILES,...NFILES].map(f=>OWN.includes(f)?f:'../'+f):FILES;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ALL)).then(()=>self.skipWaiting())));
// Only this app's own old copies are removed: other sites on the same github.io address share this storage.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>(RN?/^rounds-nursing-\d+$/:/^rounds-\d+$/).test(n)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.url.includes('/packs/')||!RN&&new URL(r.url).pathname.startsWith(new URL('nursing/',self.location).pathname)||r.url.endsWith('/settings.json'))return; // question sets and the owner's settings are always fetched fresh
 e.respondWith((async()=>{const c=await caches.open(CACHE),saved=()=>c.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?c.match('index.html'):undefined));
  const net=fetch(r).then(x=>{if(x.ok&&x.type==='basic')c.put(r,x.clone());return x});net.catch(()=>{});
  const first=await Promise.race([net.catch(()=>null),new Promise(ok=>setTimeout(ok,3000))]);
  return first||await saved()||net})())});
