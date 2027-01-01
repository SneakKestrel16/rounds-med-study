'use strict';
// ---------- kinds of question ----------
// A question with no kind has one best answer, and q.ans is its place in q.ch. The others, used by the nursing app:
//   multi: select all that apply. q.ans is the list of right places.
//   order: put in order. q.ch is already in the right order, so q.ans is not used.
//   num: type a number. q.ans is the number, q.unit its unit, q.tol how far off still counts (0 when not given).
// A case study is several questions that share q.cs {id, t (title), n (1 to of), of} and q.chart [[tab, text, question it appears from]].
// An answer (a.pick, and c in the log) is a place, a list of places in the order they were tapped, or the text that was typed.
const QKIND={multi:'Select all that apply',order:'Put in order',num:'Type a number'},QTYPE={one:'One best answer',multi:'Select all',order:'Put in order',num:'Calculation',case:'Case study'};
const qKind=q=>Object.hasOwn(QKIND,q?.kind||'')?q.kind:'one',qType=q=>q.cs?'case':qKind(q);
const typed=v=>{const s=String(v??'').replace(/[,\s]/g,'');return/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)?+s:null};
const answered=(q,p)=>{const k=qKind(q);return k=='multi'?Array.isArray(p)&&p.length>0:k=='order'?Array.isArray(p)&&p.length==q.ch.length:k=='num'?typed(p)!=null:p!=null};
// 1 for a full answer. Select all that apply is scored the way the NCLEX does it: a point for each right choice, less one for each wrong one, and never below zero.
const points=(q,p)=>Math.max(0,p.reduce((a,i)=>a+(q.ans.includes(i)?1:-1),0));
const credit=(q,p)=>{if(!q||!answered(q,p))return 0;const k=qKind(q);return k=='multi'?points(q,p)/q.ans.length:k=='order'?+p.every((v,i)=>v==i):k=='num'?+(Math.abs(typed(p)-q.ans)<=(q.tol||0)+1e-9):+(p==q.ans)};
const isRight=(q,p)=>credit(q,p)==1,part=(q,p)=>{const c=credit(q,p);return c>0&&c<1?+c.toFixed(2):0},creditSays=(q,p)=>`${points(q,p)} of ${q.ans.length} points`;
// The right answer in words, or the one that was given.
const ansText=(q,...p)=>{const k=qKind(q),v=p.length?p[0]:k=='order'?q.ch.map((_,i)=>i):q.ans;return v==null?'':k=='num'?`${v}${q.unit?' '+q.unit:''}`:k=='order'?[v].flat().map((i,n)=>`${n+1}. ${q.ch[i]}`).join('\n'):[v].flat().map(i=>q.ch[i]).join('; ')};
const mixUp=q=>{const o=q.ch.map((_,i)=>i);let s=shuffle(o);if(qKind(q)=='order')while(o.length>1&&s.every((v,i)=>v==i))s=shuffle(o);return s};
// Checks a question that comes from a set or a backup.
const okKind=o=>{const c=o.ch,k=qKind(o),at=i=>Number.isInteger(i)&&c[i]!=null;if(!Array.isArray(c)||!c.every(x=>typeof x=='string')||o.kind&&k=='one')return false;
 if(o.chart&&!(Array.isArray(o.chart)&&o.chart.every(x=>Array.isArray(x)&&typeof x[0]=='string'&&typeof x[1]=='string'))||o.cs&&!(typeof o.cs.id=='string'&&o.cs.n>0))return false;
 return k=='num'?Number.isFinite(o.ans):k=='order'?c.length>2&&c.length<9:k=='multi'?c.length>3&&c.length<11&&Array.isArray(o.ans)&&o.ans.length>0&&new Set(o.ans).size==o.ans.length&&o.ans.every(at):c.length>2&&c.length<9&&at(o.ans)};
// ---------- case studies stay whole and in order ----------
function casesTogether(ids){const out=[],seen=new Set();for(const i of ids){if(seen.has(i))continue;const c=S.questions[i]?.cs?.id,l=c?ids.filter(x=>S.questions[x]?.cs?.id==c).sort((a,b)=>S.questions[a].cs.n-S.questions[b].cs.n):[i];l.forEach(x=>{if(!seen.has(x)){seen.add(x);out.push(x)}})}return out}
// Brings in the rest of each case study that was picked.
const wholeCases=ids=>{const c=new Set(ids.map(i=>S.questions[i]?.cs?.id).filter(Boolean));return c.size?[...new Set(ids.flatMap(i=>{const k=S.questions[i].cs?.id;return k?bank().filter(q=>q.cs?.id==k&&q.chk!='flag').map(q=>q.id):[i]}))]:ids};
// ---------- on the question screen ----------
const chartBox=q=>{const l=q.chart.filter(c=>!(c[2]>q.cs?.n)),tabs=[...new Set(l.map(c=>c[0]))],fresh=t=>q.cs?.n>1&&l.some(c=>c[0]==t&&c[2]==q.cs.n),on=tabs.includes(T.chartTab)?T.chartTab:tabs[0];
 return html`<div class="chart"><div class="row sp"><b>${q.cs?.t||'Chart'}</b>${q.cs?html`<span class="mute small">Question ${q.cs.n} of ${q.cs.of}</span>`:''}</div><div class="seg wrap small" role="tablist" aria-label="Chart">${tabs.map(t=>html`<button role="tab" data-a="xtab" data-v="${t}" aria-pressed="${t==on}" aria-selected="${t==on}">${t}${fresh(t)?' (new)':''}</button>`)}</div><div class="ctext">${l.filter(c=>c[0]==on).map(c=>html`<p class="${q.cs?.n>1&&c[2]==q.cs.n?'new':''}">${c[1]}</p>`)}</div></div>`};
A.xtab=(e,b)=>{T.chartTab=b.dataset.v;Exam.draw(true)};
function kindBox(q,a,sh){const k=qKind(q),why=i=>html`<em>${q.why[i]}</em>`,best=sh&&bestOf(q)?html`<div class="note work"><b>${k=='num'?'How to work it out':'Why'}</b><p>${bestOf(q)}</p></div>`:'';
 if(k=='num')return html`<p class="mute small" style="margin-top:14px">Type a number.</p><form data-s="xnumGo" class="num ${sh?isRight(q,a.pick)?'good':'bad':''}"><input id="xnum" data-i="xnum" inputmode="decimal" autocomplete="off" maxlength="14" value="${a.pick??''}" aria-label="Your answer${q.unit?' in '+q.unit:''}" ${raw(sh?'disabled':'')}><span>${q.unit||''}</span></form>${sh?html`<p><b>Right answer: ${ansText(q)}</b></p>`:''}${best}`;
 const o=Exam.ord(a,q),p=Array.isArray(a.pick)?a.pick:[];
 if(k=='order'){if(sh)return html`<p class="mute small" style="margin-top:14px">The right order:</p><div class="ch order done">${q.ch.map((c,i)=>{const at=p.indexOf(i);return html`<div class="${at==i?'right':'wrong'}"><div class="pick"><span class="lt">${i+1}</span><span><span class="ct">${c}</span><em><b>${at==i?'You had it here. ':at<0?'':`You put it ${at+1}${['st','nd','rd'][at]||'th'}. `}</b>${q.why[i]}</em></span></div></div>`})}</div>${best}`;
  const row=(i,n)=>html`<div class="${n?'sel':''}"><button class="pick" data-a="xpick" data-v="${i}" aria-label="${n?`Number ${n}: ${q.ch[i]}. Tap to take it out.`:q.ch[i]}"><span class="lt">${n||''}</span><span class="ct">${q.ch[i]}</span></button></div>`,rest=o.filter(i=>!p.includes(i));
  return html`<p class="mute small" style="margin-top:14px">Tap the steps in order, first one first. Tap a numbered one to take it out.</p><div class="ch order">${p.map((i,n)=>row(i,n+1))}${p.length&&rest.length?html`<h3 class="rest">What comes next?</h3>`:''}${rest.map(i=>row(i,0))}</div>`}
 return html`<p class="mute small" style="margin-top:14px"><b>Select all that apply.</b></p><div class="ch multi ${sh?'done':''}" role="group" aria-label="Answer choices">${o.map((i,n)=>{const on=p.includes(i),ok=q.ans.includes(i);return html`<div class="${[on&&'sel',a.out.includes(i)&&'out',sh&&ok&&'right',sh&&on&&!ok&&'wrong',sh&&ok&&!on&&'left'].filter(Boolean).join(' ')}"><button class="pick" role="checkbox" aria-checked="${on?'true':'false'}" data-a="xpick" data-v="${i}"><span class="lt">${LET[n]||n+1}.</span><span><span class="ct">${q.ch[i]}</span>${sh?html`<em><b>${ok?on?'Right. ':'Right, and you left it out. ':on?'This one is wrong. ':''}</b>${q.why[i]}</em>`:''}</span></button>${sh?'':html`<button class="x" data-a="xout" data-v="${i}" aria-pressed="${a.out.includes(i)?'true':'false'}" aria-label="Cross out choice ${LET[n]||n+1}" title="Cross out">✕</button>`}</div>`})}</div>${best}`}
function kindPick(k){const a=Exam.a(),q=Exam.q(),p=Array.isArray(a.pick)?a.pick:[];if(!q.ch[k])return;a.pick=p.includes(k)?p.filter(x=>x!=k):[...p,k];if(!a.pick.length)a.pick=null;a.out=a.out.filter(x=>x!=k);Exam.save();Exam.draw(true);$(`.ch [data-a=xpick][data-v="${k}"]`)?.focus({preventScroll:true})}
A.xnum=(e,el)=>{const a=Exam.a();a.pick=el.value.trim()||null;const b=$('#exam [data-a=xsubmit]');if(b)b.disabled=!answered(Exam.q(),a.pick);clearTimeout(Exam.nt2);Exam.nt2=setTimeout(()=>Exam.save(),400)};
A.xnumGo=()=>{if(Exam.s.mode=='tutor'&&!Exam.shown()){if(answered(Exam.q(),Exam.a().pick))A.xsubmit();else say('Type a number first.')}else A.xmove(null,{dataset:{v:1}})};
