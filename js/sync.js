'use strict';
// Only in the nursing app, which is used on a laptop, a tablet and a phone. Keeps the same progress on each of them.
// Each device writes one small file, .sync/<device>.json.gz, to the private files repository with the files key, and reads the files of the others.
// Answers from every device are put together. For anything else, the newest change wins: each record gets "u", the time it changed, and P.dead remembers what was deleted.
// Questions that came in a set are not copied, only what was done with them. Uploaded files stay on the device they were added on.
const SYNCDIR='.sync',SYNCPREFS=['plan','drill','dose','daily','dqo','dq','gls','secs','tags','hideSec','qsize'],SYNCQ=['flag','mynote','obj','pl','sec','rep'];
const Sync={seen:{},at:0,tried:0,sent:'',sentAt:0,busy:false,quiet:false,snap:{},err:'',
 on(){return RN&&SITE&&!!Share.key&&!!Saves.me&&P.autosave!==false&&typeof CompressionStream!='undefined'},
 pack(){const q={};for(const x of bank()){const own=!['starter','pack'].includes(x.src);q[x.id]=own?{...x,full:1}:{log:x.log,u:x.u,...Object.fromEntries(SYNCQ.filter(k=>x[k]!==undefined).map(k=>[k,x[k]]))};if(!own&&!x.log.length&&!SYNCQ.some(k=>arr(x[k]).length||x[k]&&!Array.isArray(x[k])))delete q[x.id]}
  return{v:1,q,cards:S.cards,items:S.items,sets:Object.fromEntries(Object.entries(S.sets).filter(([,s])=>!s.over||s.at>Date.now()-60*864e5)),dead:P.dead||{},p:Object.fromEntries(SYNCPREFS.filter(k=>P.pu?.[k]).map(k=>[k,[P[k],P.pu[k]]]))}},
 // Sends this device's file when something changed, and reads the others when they changed.
 async run(now){if(!this.on()||this.busy)return;this.busy=true;this.tried=Date.now();try{
   const l=arr(await Mail.call('contents/'+SYNCDIR,{key:Share.key,repo:FILESREPO,raw:true}).catch(e=>{if(e==404)return[];throw e})).filter(x=>/^[\w-]+\.json\.gz$/.test(x?.name));let n=0;
   if(!Exam.s)for(const x of l){const dev=x.name.slice(0,-8);if(dev==Saves.me.dev||this.seen[dev]==x.sha)continue;const d=JSON.parse(await ungz(await Saves.get(x.path)));if(d?.v==1&&!Exam.s){n+=await Undo.off(()=>this.merge(d));this.seen[dev]=x.sha}}
   const t=JSON.stringify(this.pack()),h=await hashOf(t);if(h!=this.sent&&(now||Date.now()-this.sentAt>100000)){await Saves.put(`${SYNCDIR}/${Saves.me.dev}.json.gz`,await gz(t),'Match progress');this.sent=h;this.sentAt=Date.now()}
   this.at=Date.now();this.err='';if(n&&!Exam.s&&!T.ns?.run&&$('#modal').hidden&&!document.activeElement?.matches('#main input,#main textarea'))render()}
  catch(e){this.err=[401,403].includes(e)?'The files key no longer works. Ask for a new one.':'Your devices could not be matched just now. It tries again by itself.'}this.busy=false;const e=$('#syl');if(e)e.outerHTML=val(syncLine())},
 merge(d){let n=0;const ob=x=>x&&typeof x=='object'&&!Array.isArray(x)?x:{},dead=P.dead={...P.dead},put=(c,o)=>{this.quiet=true;try{Store.put(c,o)}finally{this.quiet=false}n++},gone=(k,u)=>dead[k]>(u||0);
  for(const[k,t]of Object.entries(ob(d.dead))){if(!(t>(dead[k]||0)))continue;dead[k]=t;const[c,...r]=k.split('/'),i=r.join('/'),o=S[c]?.[i];if(o&&t>(o.u||0)&&!(c=='questions'&&o.log.some(l=>l.t>t))){this.quiet=true;try{Store.del(c,i)}finally{this.quiet=false}n++}}
  for(const[id,r]of Object.entries(ob(d.q))){if(!okId(id)||!Array.isArray(r?.log)||gone('questions/'+id,r.u))continue;let o=S.questions[id];if(!o){const b=STARTER.find(q=>q.id==id);if(b)o={...clone(b),u:0};else if(r.full){const{full,...q}=r;if(okObj.questions(q))put('questions',q);continue}else continue}
   const m=new Map(o.log.map(l=>[l.t,l]));for(const l of r.log)if(l&&l.t>0&&(!m.has(l.t)||Object.keys(l).length>Object.keys(m.get(l.t)).length))m.set(l.t,l);const log=[...m.values()].sort((a,b)=>a.t-b.t),newer=(r.u||0)>(o.u||0),q={...o,log};
   if(newer){for(const k of SYNCQ)if(r[k]!==undefined)q[k]=r[k];q.u=r.u}if(!S.questions[id]||JSON.stringify(q)!=JSON.stringify(o))put('questions',q)}
  for(const c of['cards','items','sets'])for(const[id,r]of Object.entries(ob(d[c]))){if(!okId(id)||r?.id!=id||!okObj[c](r)||gone(c+'/'+id,r.u))continue;const o=S[c][id];if(o&&((o.u||0)>=(r.u||0)||o.over&&!r.over))continue;put(c,r)}
  let pn=0;for(const[k,v]of Object.entries(ob(d.p)))if(SYNCPREFS.includes(k)&&Array.isArray(v)&&v[1]>(P.pu?.[k]||0)){P[k]=v[0];P.pu={...P.pu,[k]:v[1]};this.snap[k]=JSON.stringify(v[0]);pn++}
  if(n||pn){this.quiet=true;try{Store.prefs()}finally{this.quiet=false}}return n+pn},
 // Called when a set is added: what was done with its questions on another device can be used now.
 again(){this.seen={};this.at=0;setTimeout(()=>this.run(true),800)},
 stamp(){for(const k of SYNCPREFS){const t=JSON.stringify(P[k]);if(t!==undefined&&t!==this.snap[k]){if(k in this.snap||!P.pu?.[k])P.pu={...P.pu,[k]:Date.now()};this.snap[k]=t}}}};
{const put=Store.put,del=Store.del,prefs=Store.prefs;
 Store.put=function(c,o){if(!Sync.quiet&&S[c]&&c!='sources')o.u=Date.now();return put.call(this,c,o)};
 Store.del=function(c,i){if(!Sync.quiet&&S[c]&&c!='sources'){const old=Date.now()-120*864e5;P.dead={...Object.fromEntries(Object.entries(P.dead||{}).filter(x=>x[1]>old)),[c+'/'+i]:Date.now()};Undo.quiet(()=>Store.prefs())}return del.call(this,c,i)};
 Store.prefs=function(){if(!Sync.quiet)Sync.stamp();return prefs.call(this)};
 const fin=Exam.finish,cl=Exam.close,add=addSet;Exam.finish=function(){const r=fin.call(this);setTimeout(()=>Sync.run(true),1200);return r};Exam.close=function(){const r=cl.call(this);setTimeout(()=>Sync.run(true),1200);return r};
 addSet=async id=>{const r=await add(id);Sync.again();return r}}
const syncLine=()=>html`<div id="syl">${!Share.key?'':Sync.err?html`<p class="bad small">${Sync.err}</p>`:html`<p class="small">${Sync.at?`Matched with your other devices ${ago(Sync.at)}.`:'Answers, flashcards and plans also follow you to your other devices, once each of them has your line from the setup message.'} Uploaded files stay on the device where you added them.</p>`}</div>`;
if(SITE){setInterval(()=>{if(Store.be&&!document.hidden&&Date.now()-Sync.tried>120000)Sync.run()},15000);document.addEventListener('visibilitychange',()=>{if(Store.be&&(document.hidden||Date.now()-Sync.tried>20000))Sync.run(document.hidden)})}
