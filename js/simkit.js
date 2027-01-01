'use strict';
// ---------- how a nursing patient behaves ----------
// Nothing here touches the page, so tools/rounds.mjs runs the same rules when it checks a patient that is about to be sent.
// A patient: {id, title, area, diff, name, age, sex, setting, handoff, orders:[], start:'0700',
//   states:{start:{look, v:{bp,hr,rr,sat,temp}}, worse:{...}, better:{...}},
//   a:{action id: what is found, as text or {state: text}}  for the actions in SIMACT below,
//   own:[{id:'x1', g, l (label), m (minutes), say (text or {state:text}), need:[ids that must come first], no (what is said without them)}],
//   go:[{from, to, all:[ids]} or {from, to, after: minutes in that state}],
//   first:[ids that are a right first step], firstWhy, key:[{id:'one or other', by: minutes, why}], bad:[{id, why, in: only in this state}],
//   order:[[before, after, why]], sbar, point, best:[ids, in the order a good nurse would do them]}
const SIMG={look:'Assess',do:'Do',med:'Give',call:'Call',team:'Ask the team'};
const SIMACT=[
['vitals','look','Take vital signs',2,''],['feel','look','Ask how the patient feels',1,'“I’m all right, I think.”'],['pain','look','Ask about pain',1,'The patient rates pain as 2 out of 10.'],['loc','look','Check alertness and orientation',1,'Awake, and knows the name, place and date.'],
['airway','look','Check the airway and breathing',1,'The airway is clear and the breathing is easy.'],['lungs','look','Listen to the lungs',1,'Clear on both sides.'],['heart','look','Listen to the heart and check pulses',1,'Regular. Pulses are strong on both sides.'],['skin','look','Check skin color and temperature',1,'Warm, dry and pink.'],
['belly','look','Check the abdomen',1,'Soft and not tender.'],['site','look','Look at the dressing or wound',1,'Clean and dry.'],['iv','look','Check the IV site and pump',1,'The site looks healthy and the pump is running as ordered.'],['urine','look','Check urine output',1,'Clear and yellow, about 50 mL in the last hour.'],['glucose','look','Check the blood glucose',1,'118 mg/dL.'],['labs','look','Look at the latest lab results',1,'Nothing new since yesterday.'],['chart','look','Read the medicines and orders again',2,'The orders are as listed.'],
['hob','do','Sit the patient upright',1,'The patient is sitting up.'],['flat','do','Lay the patient flat',1,'The patient is lying flat.'],['o2','do','Give oxygen',1,'Oxygen is on.'],['rails','do','Lower the bed and put the call light in reach',1,'Done.'],['calm','do','Stay, explain and reassure',1,'The patient holds your hand.'],['water','do','Offer something to drink',1,'The patient takes a few sips.'],['doc','do','Write it in the chart',3,'Charted.'],
['provider','call','Call the provider',2,'The provider listens to your report and gives orders.'],['rrt','call','Call the rapid response team',1,'The team is on the way.'],['family','call','Call the family',3,'They thank you for the call.'],
['ap','team','Ask the AP to take vital signs',3,''],['charge','team','Ask the charge nurse for help',1,'The charge nurse comes to help.'],['wait','team','See another patient and come back in 15 minutes',15,'You come back 15 minutes later.']]
.map(([id,g,l,m,say])=>({id,g,l,m,say}));
const simOwn=c=>Array.isArray(c.own)?c.own:[],simAll=c=>[...simOwn(c),...SIMACT.map(x=>{const o=simOwn(c).find(y=>y.id==x.id);return o?null:x}).filter(Boolean)],simAct=(c,id)=>simAll(c).find(x=>x.id==id);
const vText=v=>['bp','hr','rr','sat','temp'].filter(k=>v[k]).map(k=>({bp:'BP ',hr:'pulse ',rr:'respirations ',sat:'SpO₂ ',temp:'temperature '}[k]+v[k]+{bp:' mm Hg',hr:'/min',rr:'/min',sat:'',temp:''}[k])).join(', ');
const simText=(c,st,id)=>{const x=simAct(c,id);if(id=='vitals'||id=='ap')return vText(c.states[st].v)+'.';const o=c.a?.[id]??x.say;return typeof o=='object'&&o?o[st]??o.start??x.say??'':String(o??'')};
const simNew=c=>({c,t:0,st:'start',since:0,did:[],log:[],over:false});
const has=(r,id)=>id.split(' ').some(i=>r.did.some(d=>d.id==i));
// One action: what is found, how the time moves on, and whether the patient changes.
function simDo(r,id){const c=r.c,x=simAct(c,id);if(!x||r.over)return null;const miss=(x.need||[]).filter(n=>!has(r,n));
 if(miss.length){r.log.push({t:r.t,id,l:x.l,say:x.no||'You need an order for that. Call the provider first.',no:true});return r}
 const st=r.st,bad=(c.bad||[]).find(b=>b.id==id&&(!b.in||b.in==st));r.did.push({id,t:r.t,st,bad:!!bad});r.t+=x.m||1;r.log.push({t:r.t,id,l:x.l,g:x.g,say:simText(c,id=='wait'?r.st:st,id),...(bad?{bad:bad.why}:{})});
 const moved=new Set();for(let n=0;n<4;n++){const g=(c.go||[]).find(g=>g.from==r.st&&!moved.has(r.st)&&(g.all?g.all.every(i=>has(r,i)):r.t-r.since>=g.after));if(!g)break;moved.add(r.st);r.st=g.to;r.since=r.t;r.log.push({t:r.t,change:g.to,say:c.states[g.to].look})}
 if(r.t>=(c.max||60))r.over=true;return r}
// Out of 100: 20 for the first step, 60 for the key steps (half when late), 20 for how the patient ends up, less 10 for each unsafe step and 5 for each pair in the wrong order.
function simScore(r){const c=r.c,at=id=>Math.min(...id.split(' ').map(i=>r.did.find(d=>d.id==i&&!d.bad)?.t??1e9)),one=r.did.find(d=>d.id!='feel')||r.did[0],key=c.key.map(k=>({...k,t:at(k.id),ok:at(k.id)<1e9,late:at(k.id)<1e9&&at(k.id)>k.by})),bad=[...new Map(r.did.filter(d=>d.bad).map(d=>[d.id,c.bad.find(b=>b.id==d.id)])).values()],wrong=(c.order||[]).filter(([a,b])=>at(b)<1e9&&at(a)>at(b)),first=!!one&&c.first.includes(one.id);
 const pts=key.reduce((a,k)=>a+(k.ok?k.late?.5:1:0),0);return{first,one:one?simAct(c,one.id).l:'',key,bad,wrong,end:r.st,score:Math.max(0,Math.round((first?20:0)+60*pts/c.key.length+(r.st=='better'?20:r.st=='start'?8:0)-10*bad.length-5*wrong.length))}}
// Everything wrong with a patient that came in a set. An empty list means it can be used.
function simProblems(c){const bad=[],p=m=>bad.push(m),s=x=>typeof x=='string'&&x.trim().length>0,l=x=>Array.isArray(x)?x:[];
 try{for(const k of['title','name','age','setting','handoff','point','sbar','firstWhy'])if(!s(c[k]))p(`"${k}" is missing.`);if(![1,2,3].includes(c.diff))p('"diff" must be 1, 2 or 3.');if(!l(c.orders).every(s))p('"orders" must be a list of text.');
  const st=c.states||{};for(const k of['start','worse','better'])if(!s(st[k]?.look)||!['bp','hr','rr','sat','temp'].every(v=>s(String(st[k]?.v?.[v]??''))))p(`the state "${k}" needs "look" and all of bp, hr, rr, sat and temp.`);if(bad.length)return bad;
  const ids=new Set(simAll(c).map(x=>x.id)),know=i=>{for(const x of String(i).split(' '))if(!ids.has(x))p(`"${x}" is not an action.`)};
  for(const x of l(c.own)){if(!/^x\d+$/.test(x?.id)||!SIMG[x.g]||!s(x.l)||!(x.m>=1&&x.m<=30)||!(s(x.say)||x.say&&typeof x.say=='object'&&Object.values(x.say).every(s)))p('each "own" action needs an id like x1, g, l, m from 1 to 30, and say.');l(x.need).forEach(know)}
  if(l(c.own).length<6)p('needs at least 6 actions of its own.');for(const[k,v]of Object.entries(c.a||{})){know(k);if(!s(v)&&!(v&&typeof v=='object'&&Object.values(v).every(s)))p(`the finding for ${k} is empty.`)}
  l(c.go).forEach(g=>{if(!st[g.from]||!st[g.to])p('"go" names a state that is not there.');if(!g.all&&!(g.after>0))p('each "go" needs "all" or "after".');l(g.all).forEach(know)});l(c.first).forEach(know);l(c.best).forEach(know);l(c.key).forEach(k=>{know(k.id);if(!s(k.why)||!(k.by>0))p('each "key" needs id, by and why.')});l(c.bad).forEach(k=>{know(k.id);if(!s(k.why))p('each "bad" needs a why.')});l(c.order).forEach(o=>{know(o[0]);know(o[1]);if(!s(o[2]))p('each "order" needs a reason.')});
  if(!l(c.first).length)p('"first" needs at least one action.');if(l(c.key).length<5||l(c.key).length>12)p('"key" needs 5 to 12 steps.');if(l(c.bad).length<2)p('"bad" needs at least 2 unsafe steps.');if(l(c.best).length<5)p('"best" needs the steps of a good nurse, in order.');if(bad.length)return bad;
  // A good nurse has to succeed, and a patient nobody helps has to get worse.
  const r=simNew(c);for(const i of c.best){simDo(r,i);if(r.log.at(-1)?.no)p(`in "best", ${i} is done before what it needs.`)}const g=simScore(r);if(r.st!='better')p('following "best" does not make the patient better.');if(g.bad.length)p('"best" includes an unsafe step.');if(g.score<95)p(`following "best" scores only ${g.score}.`);
  const w=simNew(c);for(let n=0;n<4&&w.st=='start';n++)simDo(w,'wait');if(w.st!='worse')p('the patient does not get worse when nobody helps.')}catch(e){p('could not be read: '+e.message)}return bad}
