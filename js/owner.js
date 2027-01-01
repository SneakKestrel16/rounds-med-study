'use strict';
// Website and installed app only: what the owner sets for everyone in settings.json. It is public, so it holds nothing private.
// message: shown on Today until dismissed. hide: pages left out of the menu; their data stays. requests: whether the GitHub request forms show.
// claude: false removes everything that would need a Claude account or key here. Questions and patients then come ready-made.
const Owner={message:'',at:0,hide:[],requests:true,claude:true,
 take(j){this.message=typeof j?.message=='string'?j.message.trim().slice(0,400):'';this.at=Number(j?.at)||0;this.requests=j?.requests!==false;this.claude=j?.claude!==false;this.hide=(Array.isArray(j?.hide)?j.hide:[]).filter(v=>typeof v=='string'&&V[v]&&!['today','backup'].includes(v))},
 async load(){if(!SITE)return;try{this.take(JSON.parse(localStorage.getItem(W('rounds-owner','rounds-nursing-owner'))))}catch(e){}},
 // The saved copy is used first, so a slow or missing connection never delays the app.
 async check(){if(!SITE||!location.protocol.startsWith('http'))return;try{const r=await fetch('settings.json',{cache:'no-store'});if(!r.ok)return;const j=await r.json(),old=JSON.stringify([this.message,this.at,this.hide,this.requests,this.claude]);this.take(j);try{localStorage.setItem(W('rounds-owner','rounds-nursing-owner'),JSON.stringify(j))}catch(e){}
  if(JSON.stringify([this.message,this.at,this.hide,this.requests,this.claude])==old)return;if(view=='assist'&&solo())return go('today');if(!Exam.s&&!T.cs.run&&!document.activeElement?.matches('input,textarea'))render();else nav()}catch(e){}},
 menu(){const l=NAV.filter(x=>!Array.isArray(x)||!(this.hide.includes(x[0])||x[0]=='assist'&&solo()));return l.filter((x,i)=>Array.isArray(x)||x===0?x!==0||l[i+2]:Array.isArray(l[i+1]))},
 note(){return this.message&&P.ownerSeen!==this.at?html`<div class="note row sp"><p style="white-space:pre-wrap">${this.message}</p><button data-a="ownerOk">Got it</button></div>`:''}};
A.ownerOk=()=>{P.ownerSeen=Owner.at;Store.prefs();render()};
