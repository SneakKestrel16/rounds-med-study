'use strict';
// ---------- steps for someone whose files were added before the readers got better ----------
// A pop-up that explains each thing left to do, takes them to it, and comes back when it is done. It is only for files read by the older version: a file read by this one has "rd".
// P.guide holds {on, skip:[steps], later:day, m:1 matches looked at, d:1 daily questions chosen}. A file built into objectives gets "ob", and one whose questions were copied gets "cp".
const oldFile=s=>!s.rd,fileKey=n=>plainText(String(n||'').replace(/\.(pdf|pptx|docx|txt|md)$/i,'').replace(/\s*\(\d+\)$/,''));
// The older version stopped at 120 pictures. A newer copy of the same file takes over from the old one.
const guNewer=s=>tagged('quiz').some(x=>x.rd&&fileKey(x.name)==fileKey(s.name)),guCut=()=>tagged('quiz').filter(s=>oldFile(s)&&s.pics.length==120&&!guNewer(s));
const guCopy=()=>tagged('quiz').filter(s=>!s.cp&&!(oldFile(s)&&guNewer(s)));
const Guide={busy:false,at:'',walk:'',
 steps:[
  {id:'obj',t:'Rebuild your objectives',done:()=>!tagged('obj').length||tagged('obj').some(s=>s.ob),
   say:()=>html`<p>Rounds used to cut some objectives short and leave off their numbers. It reads the file properly now.</p><p>A list opens for you to look over. Press <b>Save</b> under it. The objectives you have stay, along with anything linked to them.</p>`,
   act:()=>tagged('obj').filter(s=>!s.ob).slice(0,4).map(s=>[s.id,'Rebuild from '+s.name])},
  {id:'again',t:'Add your question files again',done:()=>!guCut().length,
   say:()=>html`<p>Rounds only saved the first 120 pictures from each file, so some questions are missing theirs. It saves up to 400 now.</p><p>Choose the same ${guCut().length==1?'file':'files'} on your computer${guCut().length>1?'. You can pick them all at once':''}. Each new copy takes the place of the old one.</p><ul class="how">${guCut().map(s=>html`<li><b>${s.name}</b></li>`)}</ul>`,
   act:()=>[['','Choose '+(guCut().length==1?'the file':'the files')]]},
  {id:'copy',t:'Copy their questions into your bank',done:()=>!guCopy().length,
   say:()=>html`<p>Rounds finds the questions and right answers in ${guCopy().length==1?'this file':'each of these files'}. A list opens with everything ticked. Untick any you don’t want, then press <b>Add to my bank</b>.</p><p class="mute small">Rounds reads the right answers from the file by itself, and nobody has checked them. If one looks wrong, look in the file.</p>`,
   act:()=>guCopy().slice(0,6).map(s=>[s.id,'Copy from '+s.name])},
  {id:'match',t:'Link questions to objectives',done:()=>!!P.guide?.m||!guCopy().length&&!unlinked().length,
   say:()=>{const n=unlinked().length;return html`<p>${n?`${plural(n,'question')} ${n==1?'has':'have'} no objective yet. `:''}Rounds suggests one for each, ${MBATCH} at a time, and ticks the clear ones. Check them and press <b>Link</b>.</p><p>You can stop after any page. The rest wait under Objectives. Daily questions by block need these links.</p>${SITE&&PRIVATE&&Mail.key&&Share.key?html`<p>Don’t want to do them all by hand? Press <b>Ask for Claude’s suggestions</b> under the list. They come back as a pop-up to approve.</p>`:''}`},
   act:()=>[['','Suggest matches']]},
  {id:'daily',t:'Choose your daily questions',done:()=>!!P.guide?.d||P.daily?.by=='block',
   say:()=>html`<p>Pick <b>A number from each block</b>, type how many you want from each, and press <b>Save</b>.</p><p>Each question is for one objective. Get it right, and that objective waits until the others have had a turn. Miss it, and it comes back the next day.</p>`,
   act:()=>[['','Choose daily questions']]}],
 skipped(s){return arr(P.guide?.skip).includes(s.id)},
 left(){return this.steps.filter(s=>!s.done()&&!this.skipped(s))},
 set(o){P.guide={...P.guide,...o};Undo.quiet(()=>Store.prefs())},
 active(){return!!P.guide?.on&&this.left().length>0},
 // Runs once when the app opens. Someone with no older files never sees any of this.
 start(){if(!P.guide){if(!tagged('obj').some(oldFile)&&!guCut().length&&!tagged('quiz').some(s=>oldFile(s)&&!s.cp))return;this.set({on:true,skip:[]})}
  if(this.active()&&P.guide.later!=day()&&$('#modal').hidden&&!Exam.s)this.open()},
 open(id){const l=this.left();this.walk='';if(!P.guide?.on)return;const done=this.steps.filter(s=>s.done()).length,cur=this.at=id||l[0]?.id||'';
  if(!l.length)return modal(html`<div id="gu" class="stackv"><h2>You’re all set</h2><p>${done==this.steps.length?'Every step is done.':'The steps you skipped can still be done from Files, Objectives and Today.'} Your daily questions start from Today, and everything that changed is listed under What’s new.</p><div class="row"><button class="go" data-a="guEnd">Done</button></div></div>`);
  modal(html`<div id="gu" class="stackv"><h2>${done?'Next step':'A few things to do once'}</h2><p class="mute">${done?`${done} of ${this.steps.length} done.`:'Rounds reads your school files better now. These steps bring in what it missed before. Each button takes you there and brings you back.'}</p>
<ol class="gus">${this.steps.map((s,i)=>{const ok=s.done(),sk=!ok&&this.skipped(s),on=s.id==cur;return html`<li class="${ok?'ok':on?'on':''}"><button class="plain" data-a="guAt" data-v="${s.id}" ${raw(ok?'disabled':'')} aria-expanded="${on?'true':'false'}"><span class="gun" aria-hidden="true">${ok?'✓':i+1}</span><b>${s.t}</b>${ok?html`<span class="mute small">Done</span>`:sk?html`<span class="mute small">Skipped</span>`:''}</button>
${on&&!ok?html`<div class="stackv" style="gap:10px">${s.say()}${this.busy?html`<p id="gujob" class="note" role="status">${T.library.job?.text||'Starting'}</p>`:html`<div class="row">${s.act().map(([v,l],k)=>html`<button class="${k?'':'go'}" data-a="guGo" data-v="${v}" ${raw(k?'':'autofocus')}>${l}</button>`)}${sk?'':html`<button class="plain small" data-a="guSkip" data-v="${s.id}">Skip this step</button>`}</div>`}</div>`:''}</li>`})}</ol>
<input type="file" id="guf" multiple hidden accept=".pdf,.pptx,.docx,.txt,.md" data-c="guFiles"><div class="row"><button data-a="guLater">Do this later</button></div></div>`)},
 // Called when a dialog that a step opened is finished or cancelled.
 back(){if(!this.walk||this.busy)return;this.open()},
 mark(k){if(P.guide?.on&&!P.guide[k])this.set({[k]:1})},
 note(){return this.active()?html`<div class="note row sp"><div><b>${plural(this.left().length,'step')} left to set up your files</b><p>Next: ${this.left()[0].t.toLowerCase()}.</p></div><button data-a="guOpen">Show the steps</button></div>`:html``},
 // The new copy keeps the old one's name, place, tags and objectives, and questions copied from the old one point to it.
 async swap(files){const lib=T.library,was={dir:lib.dir,tags:lib.newTags,kind:lib.kind,pics:lib.pics},no=[];let n=0;this.busy=true;this.open(this.at);
  try{for(const f of files){const o=guCut().find(s=>fileKey(s.name)==fileKey(f.name)||fileKey(s.file)==fileKey(f.name));if(!o){no.push(f.name);continue}
    Object.assign(lib,{dir:o.dir||'',newTags:[...tagsOf(o)],kind:o.kind,pics:true});await addFiles([f]);const s=S.sources[lib.last?.[0]];if(!s)continue;
    Undo.as('Replaced '+o.name+' with a newer copy',()=>{Store.put('sources',{...s,name:o.name,objs:arr(o.objs),...(o.sec?{sec:o.sec}:{}),...(o.from?{from:o.from}:{})});for(const c of['questions','cards'])Object.values(S[c]).filter(q=>q.src==o.id).forEach(q=>Store.put(c,{...q,src:s.id}));dropSrc(o)});n++}}
  finally{Object.assign(lib,{dir:was.dir,newTags:was.tags,kind:was.kind,pics:was.pics});this.busy=false}
  render();if(n)say(`${plural(n,'file')} replaced`);if(no.length)say(`${no.slice(0,2).join(' and ')} ${no.length==1?'is':'are'} not one of the files on the list`);if($('#modal').hidden||$('#gu'))this.open()}};
A.guOpen=()=>Guide.open();A.guAt=(e,b)=>{if(!Guide.busy)Guide.open(b.dataset.v)};A.guLater=()=>{Guide.walk='';Guide.set({later:day()});closeModal();render()};
A.guSkip=(e,b)=>{Guide.set({skip:[...arr(P.guide.skip),b.dataset.v]});Guide.open()};A.guEnd=()=>{Guide.set({on:false});closeModal();go('today')};
A.guFiles=(e,el)=>{const l=[...el.files];el.value='';if(l.length&&!Guide.busy)Guide.swap(l)};
A.guGo=(e,b)=>{const id=Guide.at,v=b.dataset.v;if(id=='again')return $('#guf').click();Guide.walk=id;if(id=='obj')return outFile(S.sources[v]);if(id=='copy')return quizFile(S.sources[v]);if(id=='match')return A.mtGo();if(id=='daily')return A.dqSet()};

// ---------- What's new ----------
// changes.json is the list everyone sees: {v:1, log:[{d:'2026-12-27', n:['what changed', ...]}]}, newest first. Rounds Control adds a line when it puts a change live.
const Changes={l:null,bad:false,
 async load(){if(this.busy)return;this.busy=true;try{const r=await fetch('changes.json',{cache:'no-store'});if(!r.ok)throw 0;const j=await r.json();this.l=arr(j.log).filter(x=>isDay(x?.d)&&Array.isArray(x.n)).map(x=>({d:x.d,n:x.n.filter(t=>typeof t=='string'&&t.trim()).map(t=>t.trim().slice(0,400))})).filter(x=>x.n.length).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);this.bad=false}catch(e){this.bad=true}this.busy=false;if(view=='changes')render()}};
V.changes=()=>html`${hero('What’s new','Everything that changed in Rounds, newest first.')}<section class="band stackv" style="gap:26px">${Guide.note()}${Changes.l?Changes.l.length?Changes.l.map(x=>html`<div class="chg"><h2>${longDay(x.d)}</h2><ul class="how">${x.n.map(t=>html`<li>${t}</li>`)}</ul></div>`):html`<p>Nothing is listed yet.</p>`:Changes.bad?html`<p>The list could not be loaded. Check your internet connection, then open this page again.</p>`:html`<p class="mute">Loading…</p>`}</section>`;
const longDay=d=>fromDay(d).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
// The list is asked for each time the page is opened, not each time it is drawn.
addEventListener('hashchange',()=>{if(location.hash=='#changes')Changes.load()});if(location.hash=='#changes')Changes.load();
