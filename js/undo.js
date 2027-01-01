'use strict';
// ---------- Undo: a button that is always on the page, for any of the last 10 actions ----------
// Everything the person does starts with a click, a key or a choice. What gets saved until the next one is one action. Before each write the old copy is read back, so nothing else in the app has to know about this.
// An action is {id, at, label, ch:[{c, i, old, now}], pics:[ids of pictures to remove for good once it can no longer be undone]}. The list is kept over a reload.
const UNDOMAX=10,QUIETKEYS={items:['open','oo','u'],sources:['sent'],questions:['log','u'],cards:['due','ivl','ease','reps','u'],sets:['u'],meta:[]},UNDOPREFS=['tags','plan','secs','matches','packs','packInfo','refIn','daily','menu','gls'];
const NOUN={questions:['question'],cards:['flashcard'],sources:['file'],items:['block, week or entry','blocks, weeks or entries'],sets:['question block']};
const sameAs=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const Undo={l:[],cur:null,locked:false,el:null,
 begin(label=''){return{id:uid(),at:Date.now(),label,ch:[],pics:[]}},
 // Work that carries on by itself, such as adding a file, is its own action and not part of whatever was clicked last.
 as(label,f){const was=this.cur;this.cur=this.begin(label);try{return f()}finally{this.cur=was}},
 async during(label,f){const g=this.cur=this.begin(label);this.locked=true;try{return await f()}finally{this.locked=false;if(this.cur==g)this.cur=null}},
 quiet(f){const was=this.cur;this.cur=null;try{return f()}finally{this.cur=was}},
 async off(f){const was=this.locked;this.cur=null;this.locked=true;try{return await f()}finally{this.locked=was}},
 // Called by Store for each write that belongs to an action.
 note(g,c,i,old,now){if(c=='texts'&&now)return;if(c=='sets'&&now)return;if(c=='meta'&&i!='prefs')return;
  const skip=QUIETKEYS[c]||[],keys=o=>Object.keys(o||{}).filter(k=>c=='meta'?UNDOPREFS.includes(k):!skip.includes(k));
  if(old&&now&&![...new Set([...keys(old),...keys(now)])].some(k=>!sameAs(old[k],now[k])))return;if(!old&&(!now||c=='meta'))return;
  if(c=='meta'){const cut=o=>Object.fromEntries(UNDOPREFS.filter(k=>!sameAs(old[k],now[k])).map(k=>[k,o[k]]));old=cut(old);now=cut(now)}
  const was=g.ch.find(x=>x.c==c&&x.i==i);if(was)was.now=now;else g.ch.push({c,i,old,now});if(!this.l.includes(g)){this.l.unshift(g);for(const x of this.l.splice(UNDOMAX))this.forget(x)}this.save()},
 forget(g){if(g.pics.length)Pics.wipe(g.pics)},
 save(){clearTimeout(this.t);this.t=setTimeout(()=>this.flush(),150)},
 async flush(){clearTimeout(this.t);this.draw();if(Store.kind=='local')await Store.be.set('meta',{id:'undo',l:clone(this.l)}).catch(()=>{})},
 async load(){if(Store.kind!='local')return;const o=await Store.be.get('meta','undo').catch(()=>null);this.l=arr(o?.l).filter(g=>Array.isArray(g?.ch)&&Array.isArray(g.pics)).slice(0,UNDOMAX)},
 name(g){if(g.label)return g.label;const n={};for(const x of g.ch){if(x.c=='meta'||x.c=='texts')continue;const k=(x.old?x.now?'Changed':'Deleted':'Added')+'|'+x.c;n[k]=(n[k]||0)+1}const l=Object.entries(n).map(([k,v])=>{const[a,c]=k.split('|');return`${a} ${plural(v,...(NOUN[c]||['item']))}`});return l.join(', ')||(g.ch.some(x=>x.now?.tags||x.old?.tags)?'Changed tags':g.ch.some(x=>x.now?.plan||x.old?.plan)?'Changed the study plan':g.ch.some(x=>x.now?.daily||x.old?.daily)?'Changed the daily questions':'Changed a setting')},
 at(x){return x.c=='meta'?P:x.c=='texts'?null:S[x.c]?.[x.i]},
 // What a later action changed in the same place. Taking back only half of a move could lose something, so then nothing is changed.
 clash(g){return g.ch.filter(x=>{if(x.c=='texts'||!x.old)return false;const now=this.at(x);if(!x.now)return!!now;if(!now)return true;const skip=QUIETKEYS[x.c]||[];return[...new Set([...Object.keys(x.old),...Object.keys(x.now)])].some(k=>!skip.includes(k)&&!sameAs(x.old[k],x.now[k])&&!sameAs(now[k],x.now[k]))})},
 async run(id){const g=this.l.find(x=>x.id==id);if(!g)return;await Store.settle();const hit=this.clash(g);
  if(hit.length){const later=this.l.slice(0,this.l.indexOf(g)).filter(y=>y.ch.some(a=>hit.some(b=>a.c==b.c&&a.i==b.i))).map(y=>`“${this.name(y)}”`);return say(later.length?`Undo ${later.slice(0,2).join(' and ')} first. It changed the same thing later.`:'This cannot be undone any more, because the same thing changed since.')}
  let kept=0;this.quiet(()=>{for(const x of g.ch){const skip=QUIETKEYS[x.c]||[];
   if(x.c=='meta'){for(const k of Object.keys({...x.old,...x.now})){if(x.old[k]===undefined)delete P[k];else P[k]=clone(x.old[k])}Store.prefs();continue}
   if(!x.old){const now=S[x.c]?.[x.i];if(!now)continue;if(x.c=='sources'){dropSrc(now);continue}const used=x.c=='questions'?now.log?.length:x.c=='cards'?now.reps:0;if(used||[...new Set([...Object.keys(now),...Object.keys(x.now)])].some(k=>!skip.includes(k)&&!sameAs(now[k],x.now[k]))){kept++;continue}Store.del(x.c,x.i);continue}
   const o=clone(x.old),now=x.c=='texts'?null:S[x.c][x.i];if(now){for(const k of Object.keys(now))if(skip.includes(k)||!(k in x.old)&&!(k in(x.now||{}))||sameAs(x.old[k],x.now?.[k]))o[k]=now[k]}Store.put(x.c,o)}});
  this.l=this.l.filter(x=>x!=g);if(g.ch.some(x=>x.c=='texts'))Text.mem={};this.save();T.undo=false;closeModal();if($('#exam')?.hidden!==false)render();say(`Undone: ${this.name(g)}${kept?`. ${plural(kept,'item')} kept, because you have used ${kept==1?'it':'them'} since`:''}`)},
 draw(){let d=$('#undo');if(!d){d=document.createElement('div');d.id='undo';document.body.append(d)}const n=this.l.length;
  d.innerHTML=html`${T.undo?html`<div class="undol" role="dialog" aria-label="Undo"><div class="row sp"><b>Your last ${n==1?'action':n?plural(n,'action'):'actions'}</b><button class="plain" data-a="undoShow">Close</button></div>${n?html`<div class="list">${this.l.map(g=>html`<div class="row sp" style="flex-wrap:nowrap"><div>${this.name(g)}<div class="mute small">${ago(g.at)}</div></div><button data-a="undoOne" data-id="${g.id}">Undo</button></div>`)}</div>`:html`<p class="mute">Nothing to undo yet. Moves, edits, deletes and added files or questions show up here.</p>`}</div>`:''}<button class="undob" data-a="undoShow" aria-expanded="${T.undo?'true':'false'}" title="Undo one of your last 10 actions"><span aria-hidden="true">↶</span> Undo${n?html` <i>${n}</i>`:''}</button>`}};
A.undoShow=()=>{T.undo=!T.undo;Undo.draw()};A.undoOne=(e,b)=>Undo.run(b.dataset.id);
for(const ev of['click','change','submit','drop','keydown'])document.addEventListener(ev,e=>{if(!Undo.locked&&!(ev=='keydown'&&!['Enter',' ','Delete','Backspace'].includes(e.key)&&e.target.matches?.('input,textarea,select')))Undo.cur=Undo.begin();Undo.el=null},true);
// Typing in one box is one action.
document.addEventListener('input',e=>{if(!Undo.locked&&Undo.el!=e.target){Undo.el=e.target;Undo.cur=Undo.begin()}},true);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()=='z'&&!e.target.matches?.('input,textarea,[contenteditable]')&&Undo.l.length&&$('#exam')?.hidden!==false){e.preventDefault();Undo.run(Undo.l[0].id)}});
document.addEventListener('click',e=>{if(T.undo&&e.target.isConnected&&!e.target.closest('#undo')){T.undo=false;Undo.draw()}});
