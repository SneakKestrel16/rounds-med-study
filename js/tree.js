'use strict';
// Block, week, objective: one tree with plus and minus buttons, used wherever objectives are chosen. An objective is {id,t,n}, n being its number, such as LO3.
// A choice is a list of ids. A block or week in it stands for everything inside. An objective is written 'lo:' and its id.
const loN=(w,o)=>o.n||'LO'+(w.objs.indexOf(o)+1),loWeek=id=>weeks().find(w=>w.objs.some(o=>o.id==id)),isLo=v=>String(v).startsWith('lo:');
const nextLo=w=>'LO'+(Math.max(0,...w.objs.map(o=>+(/^LO(\d+)$/.exec(loN(w,o))?.[1]||0)))+1);
// Numbers that were only counted become fixed before anything is added, moved or deleted, so they never shift.
const fixLo=w=>({...w,objs:w.objs.map(o=>({...o,n:loN(w,o)})).sort((a,b)=>natural(a.n,b.n))});
const kidsOf=v=>isLo(v)||!isDir(v)?[]:S.items[v].kind=='week'?S.items[v].objs.map(o=>'lo:'+o.id):weeksIn(v).map(w=>w.id);
const parentOf=v=>isLo(v)?loWeek(v.slice(3))?.id||'':dirAt(S.items[v]?.up);
const realPick=l=>arr(l).filter(v=>isLo(v)?!!loWeek(v.slice(3)):isDir(v));
function pickTog(sel,v,on){const s=new Set(sel),drop=x=>kidsOf(x).forEach(k=>{s.delete(k);drop(k)});drop(v);if(on)s.add(v);else if(!s.delete(v)){const path=[];let u=v;while(u&&!s.has(u)&&path.length<5){path.push(u);u=parentOf(u)}
  if(u&&s.delete(u))for(const next of path.reverse()){kidsOf(u).forEach(k=>k!=next&&s.add(k));u=next}}return[...s]}
// Every objective a choice covers, in the order of the tree.
const losOf=sel=>{const s=new Set(sel);return[...blocks().flatMap(b=>weeksIn(b.id).map(w=>[w,s.has(b.id)])),...weeksIn('').map(w=>[w,false])].flatMap(([w,all])=>w.objs.filter(o=>all||s.has(w.id)||s.has('lo:'+o.id)).map(o=>o.id))};
const nameOf=v=>{if(!isLo(v))return pname(S.items[v]);const w=loWeek(v.slice(3)),o=w?.objs.find(o=>o.id==v.slice(3));return o?`${loN(w,o)}, ${w.title}`:''};
// "01 - Hematology LO1, LO3; 02 - Oncology LO2"
const loLabel=ids=>weeks().slice().sort(byPlace).map(w=>[w,w.objs.filter(o=>ids.includes(o.id))]).filter(x=>x[1].length).map(([w,l])=>`${w.title} ${l.map(o=>loN(w,o)).join(', ')}`).join('; ');
// A short name for a choice.
const pickLabel=l=>[...l.filter(v=>!isLo(v)).map(nameOf),loLabel(l.filter(isLo).map(v=>v.slice(3)))].filter(Boolean).join('; ').slice(0,160);
// ---------- drawing it ----------
const pm=(on,attrs,what)=>html`<button type="button" class="pm" ${attrs} aria-expanded="${on?'true':'false'}" aria-label="${on?'Hide':'Show'} what is in ${what}">${on?'−':'+'}</button>`;
T.trees={};T.treeOpen={};
// o: {id, sel, act, n (counts by id, or nothing), weeks (true stops at weeks)}. Blocks start open and weeks closed.
function treeBody(o){T.trees[o.id]=o;const sel=new Set(o.sel);
 const node=(v,label,up,kind)=>{const kids=o.weeks&&kind=='week'?[]:kidsOf(v),open=T.treeOpen[o.id+v]??kind=='block',in_=up||sel.has(v),sub=kids.map(k=>isLo(k)?node(k,'',in_,'lo'):node(k,pname(S.items[k]),in_,'week')),on=in_||sub.length>0&&sub.every(x=>x.on),some=!on&&sub.some(x=>x.on||x.some),n=o.n?o.n[v]||0:null;
  if(kind=='lo'){const w=loWeek(v.slice(3)),x=w.objs.find(y=>y.id==v.slice(3));label=html`<b>${loN(w,x)}</b> ${x.t}`}else if(kind=='block')label=html`<b>${label}</b>`;
  return{on,some,h:html`<div class="tn t-${kind}">${kids.length?pm(open,html`data-a="trOpen" data-k="${o.id}" data-v="${v}" id="${o.id}-pm${v}"`,isLo(v)?'':pname(S.items[v])):html`<span class="pm0"></span>`}<label class="c pk ${n===0?'zero':''}"><input type="checkbox" data-c="${o.act}" id="${o.id}${v}" value="${v}" ${raw(on?'checked':'')} ${raw(some?'data-some':'')}><span>${label}${n==null?'':html` <span class="mute small">${n}</span>`}</span></label></div>${open?html`${sub.map(x=>x.h)}`:''}`}};
 return html`${blocks().map(b=>node(b.id,pname(b),false,'block').h)}${weeksIn('').map(w=>node(w.id,pname(w),false,'week').h)}`}
const treeOf=o=>html`<div class="tree" data-tree="${o.id}">${treeBody(o)}</div>`;
const someBoxes=r=>$$('[data-some]',r).forEach(i=>{i.indeterminate=true});
function redrawTree(id){const d=$(`[data-tree="${id}"]`),at=document.activeElement?.id;if(!d)return;d.innerHTML=val(treeBody(T.trees[id]));someBoxes(d);if(at)document.getElementById(at)?.focus({preventScroll:true})}
A.trOpen=(e,b)=>{const{k,v}=b.dataset;T.treeOpen[k+v]=b.getAttribute('aria-expanded')!='true';redrawTree(k)};
// Choosing objectives in a box, for files and questions.
A.opTog=(e,el)=>{T.op.sel=pickTog(T.op.sel,el.value,el.checked);T.trees.op.sel=T.op.sel;redrawTree('op');const n=$('#opn');if(n)n.textContent=opNote()};
const opNote=()=>{const n=losOf(T.op.sel).length;return n?plural(n,'objective')+' chosen':'No objectives chosen'};
const opStart=ids=>{for(const k in T.treeOpen)if(k.startsWith('op'))delete T.treeOpen[k];T.op={sel:arr(ids).filter(loWeek).map(i=>'lo:'+i)};weeks().forEach(w=>{if(w.objs.some(o=>arr(ids).includes(o.id)))T.treeOpen['op'+w.id]=true})};
const opTree=()=>html`${treeOf({id:'op',sel:T.op.sel,act:'opTog'})}<p class="mute small" id="opn" aria-live="polite">${opNote()}</p>`;
function objBox(title,text,ids,save){if(!weeks().some(w=>w.objs.length))return say('Add objectives first, under Objectives.');opStart(ids);T.op.save=save;modal(html`<h2>${title}</h2>${text?html`<p class="mute">${text}</p>`:''}<form data-s="opSave" class="stackv"><div style="max-height:52vh;overflow:auto">${opTree()}</div><div class="row"><button class="go">Save</button><button type="button" data-a="close">Cancel</button></div></form>`,true)}
A.opSave=()=>{const f=T.op.save,l=losOf(T.op.sel);closeModal();f(l)};

// ---------- reading a list of blocks, weeks and objectives ----------
const LOLINE=/^(?:[-*•▪◦‣–]\s*)?(?:LO|L\.O\.|learning objective|objective|obj\.?)\s*#?\s*(\d{1,3}(?:\.\d{1,3})*[a-z]?)\b\s*[:.)\-–—]*\s*(.*)$/i,WEEKLINE=/^(?:(?:week|wk)\.?\s*\d{1,2}\b.*|\d{1,2}\s*[-–—]\s*[A-Za-z].*)$/i,BULLET=/^(?:[-*•▪◦‣–]|\d{1,3}\s+[-–—]|\(?\d{1,3}[.):]|\(?[a-zA-Z][.)])\s+/;
const isWeekLine=l=>WEEKLINE.test(l)&&l.length<70&&!OBJVERB.test(l.replace(/^\d{1,2}\s*[-–—]\s*/,''));
// One objective per line, with or without its number.
const objLines=t=>{const seen=new Set();return String(t).split(/\r?\n/).map(l=>{l=l.trim();const m=LOLINE.exec(l);return m?{n:'LO'+m[1],t:m[2].trim()}:{n:'',t:l.replace(BULLET,'').trim()}}).filter(o=>o.t.length>3&&!seen.has(o.t.toLowerCase())&&seen.add(o.t.toLowerCase()))};
// New ones get the next free number. One whose text is already there is skipped.
function addObjs(w,l){w=fixLo(w);let n=0;for(const o of l){if(w.objs.some(x=>x.t.trim().toLowerCase()==o.t.toLowerCase()))continue;const no=o.n&&!w.objs.some(x=>x.n==o.n)?o.n:nextLo(w);w.objs.push({id:uid(),t:o.t.slice(0,600),n:no});n++}return{w:fixLo(w),n}}
// A numbered line such as "01 - Hematology" is a week, a line with LO, a bullet or a number is an objective, and any other line is a block. An indented line is a week.
function readOutline(text){const out=[];let b=null,w=null;const block=n=>{out.push(b={name:n,weeks:[]});w=null},week=n=>{if(!b)block('');b.weeks.push(w={name:n,l:[]})};
 for(const r of String(text).split(/\r?\n/)){const l=r.trim();if(!l)continue;if(isWeekLine(l))week(l.slice(0,60));else if(LOLINE.test(l)||BULLET.test(l)||OBJVERB.test(l)&&l.length>14){if(!w)week('');w.l.push(l)}else if(/^(\s{2,}|\t)/.test(r))week(l.slice(0,60));else block(l.replace(/^block\s*:\s*/i,'').slice(0,60))}
 for(const x of out)for(const y of x.weeks)y.l=objLines(y.l.join('\n'));return out}
const outCount=o=>({b:o.filter(b=>b.name).length,w:o.reduce((a,b)=>a+b.weeks.length,0),o:o.reduce((a,b)=>a+b.weeks.reduce((c,w)=>c+w.l.length,0),0)});
const outSays=c=>[c.b&&plural(c.b,'block'),c.w&&plural(c.w,'week'),c.o&&plural(c.o,'objective')].filter(Boolean).join(', ');
// Adds to what is there. A block or week with the same name is used again, so running it twice changes nothing.
function saveOutline(out,up,lone){const undo=[],keep=i=>undo.push([i,S.items[i]?clone(S.items[i]):null]),same=(a,b)=>a.trim().toLowerCase()==b.trim().toLowerCase(),made={b:0,w:0,o:0};let first='';
 for(const x of out){let b=x.name?blocks().find(y=>same(pname(y),x.name)):S.items[dirAt(up)];if(!b&&x.name){b={id:'d'+uid(),kind:'dir',t:'block',name:x.name,up:'',open:true,at:Date.now()};keep(b.id);Store.put('items',b);made.b++}
  for(const y of x.weeks){const n=y.name||lone||'Objectives';let w=(b?weeksIn(b.id):weeks()).find(z=>same(z.title,n));if(!w){w={id:uid(),kind:'week',title:n,start:'',objs:[],src:null,up:b?.id||'',open:true,at:Date.now()};made.w++}keep(w.id);const r=addObjs(w,y.l);made.o+=r.n;Store.put('items',{...r.w,oo:true});first||=w.id}}
 return{made,first,undo:()=>{undo.reverse().forEach(([i,o])=>o?Store.put('items',o):Store.del('items',i));render()}}}
// What a file says: its weeks and numbered objectives, or the lines under a heading such as "Learning objectives". Lines broken by a PDF are joined.
function fileOutline(units,place){const known=blocks().map(pname),blockIn=l=>l.length>60||OBJVERB.test(l)?'':known.find(n=>l.toLowerCase().startsWith(n.toLowerCase())&&!/^[\w.]/.test(l.slice(n.length)))||/^(?:block\s*\d+[a-z]?|essentials\s*\d+(?:\.\d+)?|scope$)/i.exec(l)?.[0]||'',L=units.flatMap(u=>u.text.split('\n').map(l=>l.trim()).filter(l=>l&&!/^tags:/i.test(l))),out=[];let on=false,open=null,any=false,numbered=false;const head=l=>{out.push(l);open=null},
 // In a week that numbers its objectives, only the numbered lines count.
  ahead=i=>{let n=0;for(let k=i;k<L.length&&!(k>i&&isWeekLine(L[k]));k++)if(LOLINE.test(L[k]))n++;return n>1};numbered=ahead(0);
 for(const[i,l]of L.entries()){const m=LOLINE.exec(l);if(m){open={n:'LO'+m[1],t:m[2]};out.push(open);any=true;continue}
  if(isWeekLine(l)){head(l);on=false;numbered=ahead(i);continue}const bn=blockIn(l);if(bn){head(bn);on=false;continue}
  if(open&&(!open.t||/^[a-z(,]/.test(l)||/[,:;(]$|\b(and|or|of|the|in|to|with|for|a|an)$/i.test(open.t))&&open.t.length<400){open.t=(open.t+' '+l).trim();continue}open=null;if(numbered)continue;
  if(/\b(objectives?|learning goals?|outcomes)\b/i.test(l)&&l.length<90||/(be able to|students? (?:will|should))[^.]*:?$/i.test(l)){on=true;continue}
  const t=l.replace(BULLET,'').trim();if(t.length>14&&t.length<320&&(OBJVERB.test(t)||on&&BULLET.test(l))){open={n:'',t:t.replace(/[;,]$/,'')};out.push(open);any=true}else on=false}
 if(!any)return'';
 // Headings with nothing under them are page titles, not weeks.
 const rows=out.filter((x,i)=>{if(typeof x!='string')return x.t.length>3;for(let k=i+1;k<out.length;k++){if(typeof out[k]!='string')return true;if(isWeekLine(x)||!isWeekLine(out[k]))return false}return false}),txt=[];let w='',b='';const seen=new Set();
 for(const x of rows){if(typeof x=='string'){if(isWeekLine(x)){if(x!=w)txt.push('',w=x)}else if(x!=b){txt.push('',b=x);w=''}continue}if(!w&&place){txt.push('',w=place)}const k=(b+w+x.t).toLowerCase();if(seen.has(k))continue;seen.add(k);txt.push((x.n?x.n+': ':'- ')+x.t.replace(/\s+/g,' '))}
 return txt.join('\n').trim()}
function outBox(title,text,up,lone){T.out={lone};modal(html`<h2>${title}</h2><form data-s="outSave" class="stackv"><div class="small"><p>Write one thing on each line:</p><ul class="how"><li>a <b>block</b>: Essentials 1.1</li><li>a <b>week</b>, with its number first: 01 - Hematology</li><li>an <b>objective</b>, with LO first: LO1: Explain how iron is absorbed</li></ul></div><label class="f">Your list<textarea id="oux" data-i="outNote" style="min-height:min(320px,38vh)" autofocus spellcheck="false" placeholder="Essentials 1.1&#10;01 - Hematology&#10;LO1: Explain how iron is absorbed&#10;LO2: Compare the microcytic anemias">${text}</textarea></label>${blocks().length?html`<label class="f">Block for weeks listed without one${dirSel('oub',dirAt(up),'',blocks().map(b=>[b.id,pname(b)]),'No block yet')}</label>`:''}<p class="mute" id="oun" aria-live="polite">${outNote()||outSays(outCount(readOutline(text)))||'Nothing yet.'}</p><div class="row"><button class="go">Save</button><button type="button" data-a="close">Cancel</button></div></form>`,true)}
const outNote=()=>{const e=$('#oux');return e?outSays(outCount(readOutline(e.value)))||'Nothing yet.':''};
A.outNote=()=>{$('#oun').textContent=outNote()};
A.outSave=()=>{const o=readOutline($('#oux').value),c=outCount(o);if(!c.b&&!c.w&&!c.o)return say('Write at least one line first.');const r=saveOutline(o,$('#oub')?.value||'',T.out.lone);closeModal();if(r.first)T.objectives.wk=r.first;go('objectives');say(outSays(r.made)?outSays(r.made)+' added':'Everything in it was already there',outSays(r.made)?r.undo:null)};
A.outNew=()=>outBox('Set up blocks, weeks and objectives',blocks().length?'':'SCoPE\nEssentials 1.1\nEssentials 1.2\nEssentials 1.3','','');
// From a file: its place decides the block and week when the file names none.
async function outFile(s){let u;try{u=await Text.get(s.id)}catch(e){return say('That file could not be opened. Try again.')}const up=upOf(s.dir),wk=up.find(i=>S.items[i].kind=='week'),lone=wk?pname(S.items[wk]):s.name.slice(0,60),t=fileOutline(u,lone);outBox('Objectives from '+s.name,t,up.find(i=>placeType(S.items[i])=='block')||'',lone);if(!t)say('No objectives were found in that file. You can write or paste them here.')}
A.srcObj=(e,b)=>outFile(S.sources[b.dataset.id]);
