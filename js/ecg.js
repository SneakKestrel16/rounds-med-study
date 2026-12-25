'use strict';
// Rhythm strips are computed, not copied: 25 mm/s, 10 mm/mV, one small square = 4 px.
const g=(t,c,w,a)=>a*Math.exp(-((t-c)**2)/(2*w*w));
const pw=(t,c,a=.13)=>g(t,c,.022,a);
const qrs=t=>g(t,-.026,.008,-.1)+g(t,0,.011,1.05)+g(t,.028,.009,-.26);
const tw=(t,c=.27,a=.26)=>g(t,c,t<c?.055:.035,a);
const wide=t=>g(t,-.02,.035,1.15)+g(t,.05,.03,-.12)+g(t,.24,.06,-.42);
const delta=t=>t<-.08||t>.05?0:t<-.015?.42*(t+.08)/.065:t<.01?.42+.63*(t+.015)/.025:1.05*(.05-t)/.04; // slurred start, then a normal upstroke
const R=(a,b)=>a+Math.random()*(b-a);
const every=(rr,n=30,s=.4)=>Array.from({length:n},(_,i)=>s+i*rr);
// Each entry returns v(t) in mV for an 8 second strip.
const sum=(ts,f)=>t=>{let v=0;for(const c of ts)if(Math.abs(t-c)<.75)v+=f(t-c);return v};
const sinus=(rate,pr=.16)=>sum(every(60/rate),t=>pw(t,-pr+.03)+qrs(t)+tw(t));
const ECG={
nsr:{n:'Normal sinus rhythm',k:'Regular, rate 60 to 100, one upright P wave before every QRS, constant PR of 0.12 to 0.20 s.',next:'No treatment needed.',f:()=>sinus(R(66,88))},
brady:{n:'Sinus bradycardia',k:'Normal P-QRS-T order at a rate below 60.',next:'None if well. Atropine if symptomatic, then pacing.',f:()=>sinus(R(40,50))},
stach:{n:'Sinus tachycardia',k:'Upright P wave before every narrow QRS at a rate above 100.',next:'Find and treat the cause: pain, fever, low volume, embolism.',f:()=>sinus(R(112,128),.14)},
afib:{n:'Atrial fibrillation',k:'Irregularly irregular narrow QRS complexes, wavy baseline, no P waves.',next:'Unstable: synchronized cardioversion. Stable: rate control and stroke-risk assessment for anticoagulation.',f:()=>{const ts=[.3];while(ts[ts.length-1]<8.6)ts.push(ts[ts.length-1]+R(.34,.82));const a=[R(0,6),R(0,6),R(0,6)],s=sum(ts,t=>qrs(t)+tw(t,.23,.16));return t=>s(t)+.035*Math.sin(39*t+a[0])+.03*Math.sin(53*t+a[1])+.02*Math.sin(29*t+a[2])}},
flutter:{n:'Atrial flutter',k:'Sawtooth flutter waves near 300 per minute with regular conduction, here 4:1 (ventricular rate near 75).',next:'Rate control or cardioversion, anticoagulation as for atrial fibrillation. Ablation is often definitive.',f:()=>{const s=sum(every(.8),qrs);return t=>{const p=((t+.12)%.2)/.2;return s(t)+.24*(p<.75?.5-p/.75:-.5+(p-.75)/.25)}}},
svt:{n:'Supraventricular tachycardia',k:'Fast, regular, narrow QRS complexes, usually 150 to 220, with P waves hidden.',next:'Stable: vagal maneuvers, then adenosine. Unstable: synchronized cardioversion.',f:()=>sum(every(60/R(178,200),40),t=>qrs(t)+tw(t,.17,.17))},
av1:{n:'First-degree AV block',k:'Constant PR interval longer than 0.20 s, and every P wave conducts.',next:'Usually none. Review AV-node-blocking drugs.',f:()=>sinus(R(62,74),.33)},
mob1:{n:'Second-degree AV block, Mobitz I (Wenckebach)',k:'PR interval lengthens beat by beat until a P wave is not followed by a QRS.',next:'Usually none if symptom-free.',f:()=>{const pp=.8,ps=every(pp,12,.2),q=[];ps.forEach((p,i)=>{const k=i%4;if(k<3)q.push(p+[.18,.28,.36][k])});const a=sum(ps,t=>pw(t,0,.15)),b=sum(q,t=>qrs(t)+tw(t));return t=>a(t)+b(t)}},
mob2:{n:'Second-degree AV block, Mobitz II',k:'PR interval stays constant, with P waves that suddenly fail to conduct.',next:'Pacemaker, because it can progress to complete block.',f:()=>{const ps=every(.78,12,.2),q=ps.filter((_,i)=>i%3!=2).map(p=>p+.17);const a=sum(ps,t=>pw(t,0,.15)),b=sum(q,t=>qrs(t)+tw(t));return t=>a(t)+b(t)}},
av3:{n:'Third-degree (complete) AV block',k:'P waves and QRS complexes each march at their own regular rate with no relationship.',next:'Transcutaneous pacing if unstable, then a permanent pacemaker.',f:()=>{const a=sum(every(.7,14,.15),t=>pw(t,0,.15)),b=sum(every(1.62,7,.5),t=>qrs(t)+tw(t));return t=>a(t)+b(t)}},
pvc:{n:'Premature ventricular complex',k:'An early, wide, unusual QRS with no P wave before it, followed by a compensatory pause.',next:'Usually none. Correct potassium and magnesium.',f:()=>{const rr=.82,ts=[],v=[];for(let i=0;i<11;i++)i==3||i==8?v.push(.4+i*rr-.28):ts.push(.4+i*rr);const a=sum(ts,t=>pw(t,-.13)+qrs(t)+tw(t)),b=sum(v,wide);return t=>a(t)+b(t)}},
vt:{n:'Monomorphic ventricular tachycardia',k:'Regular, fast, wide QRS complexes that all look alike.',next:'No pulse: defibrillate. Pulse but unstable: synchronized cardioversion. Stable: amiodarone or procainamide.',f:()=>{const r=60/R(160,185);return t=>{const p=((t%r)/r);return .95*Math.sin(2*Math.PI*p)+.22*Math.sin(4*Math.PI*p+.7)}}},
torsades:{n:'Torsades de pointes',k:'Wide complexes that twist around the baseline as they grow and shrink. Linked to a long QT.',next:'Magnesium sulfate. Defibrillate if there is no pulse.',f:()=>t=>1.25*Math.sin(2*Math.PI*3.9*t)*(.18+.82*Math.abs(Math.sin(Math.PI*t/2.1)))},
vf:{n:'Ventricular fibrillation',k:'Chaotic waves with no recognizable P waves, QRS complexes or T waves.',next:'Defibrillate at once and start CPR.',f:()=>{const c=Array.from({length:6},()=>[R(17,42),R(0,6),R(.09,.2)]);return t=>c.reduce((a,[w,p,m])=>a+m*Math.sin(w*t+p+.7*Math.sin(1.3*t+p)),0)*(.75+.4*Math.sin(.9*t))}},
hyperk:{n:'Hyperkalemia',k:'Tall, narrow, peaked T waves with flattened P waves. The QRS widens as potassium climbs.',next:'Calcium first, then insulin with glucose, then remove potassium.',f:()=>sum(every(60/R(58,66)),t=>pw(t,-.17,.04)+qrs(t*.75)+g(t,.27,.033,.98))},
wpw:{n:'Wolff-Parkinson-White pattern',k:'Short PR interval with a slurred upstroke (delta wave) that widens the QRS.',next:'Avoid AV-node blockers if atrial fibrillation develops; use procainamide or cardioversion.',f:()=>sum(every(60/R(70,82)),t=>pw(t,-.14)+delta(t)+tw(t,.27,-.16))}};
function strip(key,o={}){const v=(typeof key=='function'?key:ECG[key].f()),W=800,H=o.h||190,base=H*.62;let d='';for(let x=0;x<=W;x+=1){const y=base-40*v(x/100);d+=(x?'L':'M')+x+' '+Math.max(4,Math.min(H-4,y)).toFixed(1)}
 return raw(`<svg class="strip paper" style="background-size:20px 20px,20px 20px,4px 4px,4px 4px" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.alt||'Rhythm strip, lead II'}"><path d="${gridPath(W,H,4)}" stroke="var(--grid)" stroke-width=".5" fill="none"/><path d="${gridPath(W,H,20)}" stroke="var(--grid2)" stroke-width=".9" fill="none"/><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.9" stroke-linejoin="round"/></svg>`.replace('strip paper" style="background-size:20px 20px,20px 20px,4px 4px,4px 4px','strip" style="background:var(--paper);border-radius:4px'))}
function gridPath(W,H,s){let d='';for(let x=0;x<=W;x+=s)d+=`M${x} 0V${H}`;for(let y=0;y<=H;y+=s)d+=`M0 ${y}H${W}`;return d}
const FIG={};const figure=k=>FIG[k]??=strip(k); // the same strip each time a question is shown
