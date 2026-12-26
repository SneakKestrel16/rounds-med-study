'use strict';
// Works out what a student meant, with no Claude. What was typed is compared with every example in js/asks.js, rare words counting most.
// Tested on 150 lines it had never seen: 91% answered right, 4% offered as a choice, 5% misheard. tests/understand.mjs repeats the test.
const ORDER=/\b(order|get|send|run|obtain|check|draw|repeat|test|labs?|scan|culture|level)\b/i,EXAM=/\b(listen|examine|exam|palpate|feel (?:for|the|your|her|his)|press|look|inspect|auscultate|percuss|tap|check|test (?:the|your|her|his))\b/i;
const BUNDLE=[[/\bneuro(logic\w*)?\b.*\bexam|\bexam.*\bneuro|^neuro\w*$/i,['e.mental','e.cn','e.motor','e.sensory','e.reflex','e.coord']],[/\bheent\b/i,['e.head','e.eyes','e.ears','e.mouth']]]; // one request that means several examinations
const Ear={docs:null,df:{},idf(w){return Math.log(1+FINDINGS.length/(this.df[w]||.7))*(FSTOP.has(w)?.18:1)},
 vec(w){const v={};for(const x of w)v[x]=this.idf(x);for(let i=1;i<w.length;i++)v[w[i-1]+' '+w[i]]=.25*(this.idf(w[i-1])+this.idf(w[i]));return v},len:v=>Math.sqrt(Object.values(v).reduce((a,x)=>a+x*x,0))||1,
 doc(f,w){const v=this.vec(w);return{f,v,n:this.len(v)}},
 load(){if(this.docs)return;const ex=Object.fromEntries(ASKS.split('\n').map(l=>{const i=l.indexOf('|');return[l.slice(0,i),l.slice(i+1).split(';')]})),l=FINDINGS.map(f=>({f,w:[...(ex[f.id]||[]),f.label,...f.ph].map(ftok)}));for(const x of l)for(const w of new Set(x.w.flat()))this.df[w]=(this.df[w]||0)+1;this.words=Object.keys(this.df);this.docs=l.flatMap(x=>x.w.map(w=>this.doc(x.f,w)))},
 rank(text,extra){this.load();const w=ftok(text).map(x=>this.df[x]||x.length<5||extra.some(f=>f.ph.some(p=>p.includes(x)))?x:this.words.find(y=>ftypo(x,y))||x),v=this.vec(w),n=this.len(v),best=new Map(),own=extra.flatMap(f=>[f.label,...f.ph].map(p=>this.doc(f,ftok(p))));
  for(const d of[...own,...this.docs]){let s=0;for(const k in d.v)if(v[k])s+=d.v[k]*v[k];if(s)best.set(d.f,[...(best.get(d.f)||[]),s/(n*d.n)])}
  const ord=ORDER.test(text),ex=EXAM.test(text),ask=/\?|^(do|does|did|have|has|are|is|any|when|where|what|how|who|can|could|which|why)\b/i.test(text.trim());
  return[...best].map(([f,l])=>{l.sort((a,b)=>b-a);return{f,s:l[0]+.12*(l[1]||0)+.06*(l[2]||0)+(f.id[0]=='x'?.06:0)+(f.k=='t'&&ord||f.k=='e'&&ex?.06:f.k=='h'&&ask&&!ord?.05:f.k!='h'&&ask&&!ord&&!ex?-.08:0)}}).sort((a,b)=>b.s-a.s)}};
// found = what to answer. near = the likeliest items when it is not sure enough to answer. extra = items only this patient has.
function understand(text,extra=[]){const b=BUNDLE.find(b=>b[0].test(text));if(b)return{found:b[1].map(i=>FINDINGS.find(f=>f.id==i)),near:[]};const r=Ear.rank(text,extra),found=[],clear=(q,s)=>q[0]&&q[0].s>=s&&q[0].s-(q[1]?.s||0)>=(q[0].s<.7?.08:.05);if(clear(r,.42))found.push(r[0].f);
 const parts=text.split(/,|;|\?|\/(?=\s)|&|\+|\b(?:and|or|plus|also)\b/i).filter(x=>x.trim());if(parts.length>1)for(const p of parts){const q=Ear.rank(p,extra);if(clear(q,.62)&&!found.includes(q[0].f)&&found.length<4)found.push(q[0].f)}
 return{found,near:r.filter(x=>!found.includes(x.f)&&x.s>.12).slice(0,4).map(x=>x.f)}}
