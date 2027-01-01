'use strict';
// ---------- helpers ----------
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
class Raw{constructor(s){this.s=s}toString(){return this.s}}
const raw=s=>new Raw(s);
// Every ${value} is escaped unless it is itself html`` (or an array of html``).
const val=v=>v instanceof Raw?v.s:Array.isArray(v)?v.map(val).join(''):v===false||v==null?'':esc(v);
const html=(p,...v)=>raw(p.reduce((a,s,i)=>a+val(v[i-1])+s));
const SITE=!window.claude?.use; // true on GitHub Pages or in the installed app, false inside Claude
// One code base, two apps: the medical one, and the nursing one in nursing/, whose index.html says data-app="nursing". Each has its own saved data, sets, settings and private repositories.
const RN=document.documentElement.dataset.app=='nursing',BASE=RN?'../':'',W=(med,rn)=>RN?rn:med;
// The owner can run Rounds with no Claude on this side: everything is made ahead and arrives in sets. See js/owner.js. The nursing app always runs that way.
const solo=()=>RN||SITE&&!Owner.claude;
const byHand=()=>SITE&&Local.cfg.mode=='paste'; // requests are carried to claude.ai and back, so each one should do as much as it can
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fromDay=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=fromDay(s);d.setDate(d.getDate()+n);return day(d)};
const nice=s=>s?fromDay(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:s.slice(0,4)==day().slice(0,4)?undefined:'numeric'}):'';
const pct=(a,b)=>b?Math.round(100*a/b):0;
const clock=s=>{s=Math.max(0,Math.round(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const plural=(n,w,p)=>`${n} ${n==1?w:p||w+'s'}`;
const tick=()=>new Promise(r=>setTimeout(r));

const SYSTEMS=['Cardiovascular','Respiratory','Renal','Gastrointestinal','Endocrine','Reproductive and breast','Hematology and oncology','Musculoskeletal and skin','Neurology','Psychiatry','Infectious disease','Immunology','Biostatistics and ethics','Multisystem'];
const DISCS=['Pathology','Physiology','Pharmacology','Microbiology','Anatomy and embryology','Biochemistry and genetics','Immunology','Behavioral science and biostatistics','Internal medicine','Surgery','Pediatrics','Obstetrics and gynecology','Psychiatry','Emergency medicine'];
// The nursing app sorts by subject and by the eight client needs of the NCLEX-RN test plan in effect since April 2026. tools/rounds.mjs reads these lists too.
const RNSYS=['Fundamentals','Cardiovascular','Respiratory','Kidney and urinary','Digestive','Endocrine','Neurological','Muscles and bones','Skin and wounds','Blood, immune and infection','Cancer care','Maternity and newborn','Children','Mental health','Pharmacology','Leadership and ethics'];
const RNNEED=['Management of care','Safety and infection prevention and control','Health promotion and maintenance','Psychosocial integrity','Basic care and comfort','Pharmacological and parenteral therapies','Reduction of risk potential','Physiological adaptation'];
if(RN){SYSTEMS.splice(0,99,...RNSYS);DISCS.splice(0,99,...RNNEED)}
const EXAMS=W(['Step 1','Step 2 CK'],['NCLEX-RN']),PACE=W(90,120); // seconds for each question: five hours for up to 150 on the NCLEX
const REASONS=["Didn't know it",'Forgot it','Misread the question','Narrowed to two, chose wrong','Second-guessed myself','Ran out of time'];

// ---------- storage: the person's private list in the artifact database, or this browser if that is not available ----------
const S={sources:{},questions:{},cards:{},items:{},sets:{}};
let P={exam:EXAMS[0],plan:null,drill:{},qsize:17,crit:null};
const Store={kind:'none',be:null,q:new Map(),busy:0,
 async open(){
  let db=null,id=null;
  try{const wait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
   if(window.claude?.use){const u=await wait(claude.use('user'),12000);id=u&&await u.id().catch(()=>null);if(id)db=await wait(claude.use('db'),12000)}}catch(e){}
  if(db&&id){const col=c=>db.collection(`data/users/${id}/lists/${c}`);
   this.be={all:async c=>{const out=[];let last='';for(;;){const s=await col(c).where('id','>',last).orderBy('id').limit(500).get();s.docs.forEach(d=>out.push(clone(d.data())));if(s.docs.length<500)return out;last=out[out.length-1].id}},
    get:async(c,i)=>{const s=await col(c).doc(i).get();return s.exists?clone(s.data()):null},set:(c,o)=>col(c).doc(o.id).set(o),del:(c,i)=>col(c).doc(i).delete()};
   try{await this.load();this.kind='db';return}catch(e){this.err=e;this.kind='down';return}}
  try{const idb=await new Promise((ok,no)=>{const r=indexedDB.open(W('rounds','rounds-nursing'),1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
   const run=(m,f)=>new Promise((ok,no)=>{const r=f(idb.transaction('kv',m).objectStore('kv'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
   this.be={all:c=>run('readonly',s=>s.getAll(IDBKeyRange.bound(c+'/',c+'/\uffff'))),get:(c,i)=>run('readonly',s=>s.get(c+'/'+i)),set:(c,o)=>run('readwrite',s=>s.put(o,c+'/'+o.id)),del:(c,i)=>run('readwrite',s=>s.delete(c+'/'+i))};
   await this.load();this.kind='local'}
  catch(e){const m={};this.be={all:async c=>Object.values(m[c]||{}),get:async(c,i)=>m[c]?.[i]||null,set:async(c,o)=>{(m[c]??={})[o.id]=o},del:async(c,i)=>{delete m[c]?.[i]}};this.kind='memory'}},
 async load(){const names=Object.keys(S),all=await Promise.all([...names.map(c=>this.be.all(c)),this.be.get('meta','prefs')]);
  names.forEach((c,i)=>{S[c]=Object.fromEntries(all[i].map(o=>[o.id,o]))});if(all[names.length])P={...P,...all[names.length]}},
 // One write at a time per document: a newer copy replaces a waiting one.
 put(c,o){o.id??=uid();if(S[c])S[c][o.id]=o;this.line(c+'/'+o.id,['set',c,o]);return o},
 // Each write remembers the action it came from, for js/undo.js.
 line(k,j){this.q.set(k,[...j,Undo.cur||this.q.get(k)?.[3]]);this.pump()},
 del(c,id){if(S[c])delete S[c][id];this.line(c+'/'+id,['del',c,id])},
 prefs(){P.id='prefs';this.line('meta/prefs',['set','meta',P])},
 live:new Set(),
 pump(){if(!this.be)return;for(const[k,j]of this.q){if(this.live.size>=4)return;if(this.live.has(k))continue;this.q.delete(k);this.live.add(k);this.run(k,j)}},
 async run(k,[op,c,x,g]){const now=op=='set'?clone(x):null,go=()=>this.be[op](c,now||x);
  if(g)try{const i=now?now.id:x;Undo.note(g,c,i,await this.be.get(c,i),now&&this.kind!='local'?clone(now):now)}catch(e){}
  try{await go()}catch(e){try{if(['unavailable','resource_exhausted'].includes(e?.code)){await new Promise(r=>setTimeout(r,1500+Math.random()*2500));await go()}else throw e}catch(e2){
   say(e2?.code=='quota_exceeded'?'Storage is full. Delete an old source or question set, then try again.':'A change could not be saved. Check your connection; keep this page open and try again.')}}
  this.live.delete(k);this.pump()},
 async settle(){while(this.q.size||this.live.size)await new Promise(r=>setTimeout(r,60))}};

// ---------- images: uploaded once, shown by id ----------
const Pics={api:undefined,mem:{},
 async get(){if(this.api===undefined)this.api=window.claude?.use?await claude.use('assets').catch(()=>null):null;return this.api},
 async save(blob){const a=await this.get();if(a){const r=await a.upload(blob,{type:blob.type});this.mem[r.id]=blob;return r.id}
  const id='m'+uid();this.mem[id]=blob;if(Store.kind=='local')await Store.be.set('pics',{id,blob});return id},
 url(id){if(!id)return'';if(this.mem[id])return this.mem['u'+id]??=URL.createObjectURL(this.mem[id]);return id[0]=='m'&&id.length<20?'':'/_blob/'+encodeURIComponent(id)},
 async blob(id){if(this.mem[id])return this.mem[id];if(id[0]=='m'&&id.length<20){const o=await Store.be.get('pics',id).catch(()=>null);return o?this.mem[id]=o.blob:null}
  const r=await fetch('/_blob/'+encodeURIComponent(id));return r.ok?this.mem[id]=await r.blob():null},
 async del(ids){if(Undo.cur){Undo.cur.pics.push(...ids);return}return this.wipe(ids)}, // kept until the action can no longer be undone
 async wipe(ids){const a=await this.get();for(const id of ids){try{if(a)await a.delete(id);else if(Store.kind=='local')await Store.be.del('pics',id)}catch(e){}delete this.mem[id]}},
 async warm(root=document){for(const im of $$('img[data-pic]',root)){if(im.getAttribute('src'))continue;const b=await this.blob(im.dataset.pic).catch(()=>null);if(b)im.src=this.url(im.dataset.pic)}}};
const picTag=(id,alt)=>html`<img data-pic="${id}" src="${Pics.url(id)}" alt="${alt||'Image from your file'}" loading="lazy">`;

// ---------- Claude ----------
const AI={fn:null,lim:null,ready:null,
 open(){return this.ready??=(async()=>{if(SITE){this.fn=LocalAI;this.lim=Local.limits();return}this.fn=await claude.use('sample').catch(()=>null);if(this.fn)this.lim=await this.fn.limits().catch(()=>null)})()},
 async ask(input,o={}){await this.open();if(!this.fn)throw{code:'missing'};
  const opt={cache:false,...o};if(!o.images?.length||!this.lim?.images)delete opt.images;delete opt.json;
  return o.json?this.fn.json(input,opt):this.fn(input,opt)}};
const why=e=>({setup:'Choose how to connect Claude, then try again.',badkey:'That API key was not accepted. Check it under Install and export.',credit:'Your API account is out of credit. Add credit in the Claude Console.',badmodel:'Your API key cannot use that model. Choose another under Install and export.',offline:'Claude could not be reached. Check your internet connection.',missing:'Claude is not available here. Open this page from your own Claude account to use this.',not_granted:'You chose not to let this page use Claude. Reload the page to be asked again.',sampling_disabled:'Claude is not available for this account.',rate_limited:e?.reason=='usage_limit'?'You have reached your Claude usage limit. Try again when it resets.':'Claude is busy with your other requests. Wait a minute, then try again.',session_expired:'Sign in to Claude again, then retry.',refused:'Claude declined that request. Try different material or wording.',invalid_json:'The answer came back garbled. Try again.',cancelled:'Stopped.',image_rejected:'Claude could not read one of the images.'}[e?.code]||'Claude could not finish that. Try again in a moment.');
// Pulls each complete {...} object out of text that is still arriving.
function objects(text,from=0){const out=[];let depth=0,start=-1,str=false,i=from,end=from;for(;i<text.length;i++){const c=text[i];if(str){if(c=='\\')i++;else if(c=='"')str=false}else if(c=='"'){if(depth)str=true}else if(c=='{'){if(!depth++)start=i}else if(c=='}'&&depth&&!--depth){try{out.push(JSON.parse(text.slice(start,i+1)))}catch(e){}end=i+1}}return{out,end}}

// ---------- saving files ----------
async function saveFile(filename,data){let d=window.claude?.use?await claude.use('downloads').catch(()=>null):null;
 if(!d){if(window.claude?.use)return say('Downloads are not available in this window. Open the page in your browser or the Claude desktop app.');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();return}
 try{await d.save({filename,data});say('Saved '+filename)}catch(e){if(e.code!='declined')say('That file could not be saved here.')}}
const csv=rows=>'\ufeff'+rows.map(r=>r.map(c=>{c=String(c??'');if(/^[=+\-@]/.test(c)&&isNaN(c))c="'"+c;return/[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\r\n');

// ---------- small UI ----------
function say(msg,undo){const g=Undo.cur;if(g&&!g.label){g.label=String(msg).replace(/\.$/,'').slice(0,110);Undo.save()}const d=document.createElement('div');d.append(msg);if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{Undo.quiet(undo);Undo.l=Undo.l.filter(x=>x!=g);Undo.save();d.remove()};d.append(b)}const box=$('#toast');box.append(d);while(box.children.length>2)box.firstChild.remove();setTimeout(()=>d.remove(),undo?8000:4500)}
let modalBack=null,onClose=null;
const closing=()=>{const f=onClose;onClose=null;f?.()};
function modal(content,wide){closing();if($('#modal').hidden)modalBack=document.activeElement;$('#modal').innerHTML=html`<div role="dialog" aria-modal="true" class="${wide?'wide':''}">${content}</div>`;$('#modal').hidden=false;someBoxes($('#modal'));Pics.warm($('#modal'));($('#modal [autofocus]')||$('#modal button,#modal input'))?.focus()}
function closeModal(){closing();$('#modal').hidden=true;$('#modal').innerHTML='';modalBack?.focus?.()}
let confirmFn=null;
function sure(title,text,label,fn){confirmFn=fn;modal(html`<h2>${title}</h2><p>${text}</p><div class="row"><button class="go" data-a="yes">${label}</button><button data-a="close">Cancel</button></div>`)}

// ---------- views and actions ----------
const V={},A={},After={},T={}; // views, actions, after-render hooks, per-view temporary state
const NAV=[['today','Today'],['practice','Question bank'],['objectives','Objectives'],['library','Files'],['cards','Flashcards'],['misses','Missed questions'],['plan','Study plan'],['assist','Ask Claude'],0,'Practice',['drills','Drugs and bugs'],['ecg','ECG'],['acidbase','Acid-base'],['patient','Patient simulator'],['present','Case presentation'],0,'Career',['papers','Literature'],['rotations','Rotation log'],['programs','Residency programs'],0,'App',['look','Appearance'],['changes','What’s new'],['backup','Install and export']];
if(RN){const out=['present','papers','rotations','programs'];NAV.splice(0,99,...NAV.filter(x=>!out.includes(x[0])&&x!='Career').filter((x,i,l)=>x!==0||l[i+1]!==0));NAV.splice(NAV.findIndex(x=>x[0]=='drills'),0,['dosage','Dosage practice']);NAV.find(x=>x[0]=='drills')[1]='Medicines and isolation'}
let view='today';
const go=v=>{if(location.hash.slice(1)==v)render();else location.hash=v};
function nav(){const due=Object.values(S.cards).filter(c=>c.due<=day()).length,n={cards:due,library:Object.keys(S.sources).length,sets:SITE?Packs.fresh().length:0};
 $('#nav').innerHTML=html`<b>${W('Rounds','Rounds RN')}</b>${myMenu().map(x=>!x?'':typeof x=='string'?html`<small>${x}</small>`:html`<a href="#${x[0]}" ${raw(view==x[0]?'aria-current="page"':'')}>${x[1]}${n[x[0]]?html`<i>${n[x[0]]}</i>`:''}</a>`)}`;const c=$('#nav [aria-current]');if(c&&innerWidth<=900)$('#nav').scrollLeft=c.offsetLeft-80}
function render(){const m=$('#main'),keep=document.activeElement?.id,pos=keep&&document.activeElement.selectionStart;m.innerHTML=val(V[view]());someBoxes(m);nav();After[view]?.();Pics.warm(m);
 if(keep){const e=document.getElementById(keep);if(e&&m.contains(e)){e.focus({preventScroll:true});try{e.setSelectionRange(pos,pos)}catch(x){}}}}
function route(){const v=location.hash.slice(1);view=V[v]?v:v?'today':startPage();render();scrollTo(0,0)}
const hero=(t,p,x)=>html`<section class="paper hero"><h1>${t}</h1>${p?html`<p>${p}</p>`:''}${x}</section>`;
A.close=()=>{closeModal();Guide.back()};A.yes=()=>{const f=confirmFn;closeModal();f?.()};A.go=(e,b)=>go(b.dataset.v);
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=A[b.dataset.a];if(f){if(b.tagName!='INPUT'&&b.tagName!='LABEL')e.preventDefault();f(e,b)}});
document.addEventListener('change',e=>{const f=e.target.dataset.c;if(f)A[f]?.(e,e.target)});
document.addEventListener('input',e=>{const f=e.target.dataset.i;if(f)A[f]?.(e,e.target)});
document.addEventListener('submit',e=>{e.preventDefault();A[e.target.dataset.s]?.(e,e.target)});
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!$('#modal').hidden){A.close();return}
 if(e.key=='Tab'&&!$('#modal').hidden){const f=$$('button,input,select,textarea,a[href]',$('#modal'));if(!f.length)return;if(e.shiftKey&&document.activeElement==f[0]){f[f.length-1].focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement==f[f.length-1]){f[0].focus();e.preventDefault()}}});
async function boot(){Pics.get();await Store.open();if(SITE){await Local.load();await Packs.load();await Owner.load();navigator.storage?.persist?.().catch(()=>{})}AI.open();addEventListener('hashchange',route);
 if(Store.kind=='down'){$('#main').innerHTML=val(hero('Your saved work could not be reached','Nothing has been lost. Check your connection, then reload this page.'));return}
 await Undo.load();splitPlaces();freshStarters();Undo.draw();applyLook();if(RN)Sync.stamp();route();Guide.start();if(SITE){if(RN)Sync.run(true);Packs.check();Owner.check()}
 if(Store.kind=='local'&&!SITE)say('Not signed in to saved storage: your work stays in this browser only.');
 const hot=window.claude?.hot;hot?.snapshot?.(()=>({f:$$('#main input[id],#main textarea[id]').filter(e=>e.type!='file').map(e=>[e.id,e.type=='checkbox'?e.checked:e.value])}));
 hot?.ready?.(d=>d?.f?.forEach(([i,v])=>{const e=document.getElementById(i);if(e&&e.type!='file'){if(typeof v=='boolean')e.checked=v;else e.value=v}}));
 if(Store.kind=='memory')say('This browser is not saving data. Turn off private browsing, or download a backup before you close.');
 const dk=window.claude?.use?await claude.use('desktop').catch(()=>null):null;App.desktop=dk;App.install=await dk?.install?.state().catch(()=>null);if(dk?.app)dk.app.dock.setIcon(icon()).catch(()=>{});if(view=='backup')render()}
const App={};
function icon(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#fde6e9';x.fillRect(0,0,256,256);x.strokeStyle='#ee9da8';x.lineWidth=2;for(let i=0;i<=256;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.moveTo(0,i);x.lineTo(256,i);x.stroke()}x.strokeStyle='#1c1114';x.lineWidth=13;x.lineJoin='round';x.beginPath();[[10,150],[70,150],[88,128],[106,150],[118,166],[138,40],[158,206],[170,150],[190,150],[208,120],[228,150],[246,150]].forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();return c.toDataURL('image/png')}
