'use strict';
// ---------- copying the questions in a file ----------
// Reads questions with lettered choices, laid out in one of three ways: marks (each choice ends in ✓ or ×), pages (a question on one page and its answer on the next), or running text.
// Each result is {n, stem, lead, ch, ans, why, whys, loc (its page), fig (the file shows a picture with it), wk (the number of the week it is under)}. short holds questions whose answer is a word, {n, f, b, why, loc, fig, wk}.
const CHOICE=/^\s*(\*|✓|✔)?\s*[([]?([A-Ha-h])[).\]:]\s+(\S.*)$/,ANSWER=/^\s*(?:the\s+)?(?:correct\s+)?(?:answer|ans|key|correct choice|correct option)\s*(?:is)?\s*[:.\-–—]?\s*[([]?([A-Ha-h])(?![A-Za-z])[).\]:]?\s*(.*)$/i,WHYLINE=/^\s*(?:explanation|rationale|feedback|discussion|reasoning)\s*[:.\-–—]?\s*(.*)$/i,QSTART=/^\s*(?:(?:question|q)\s*#?\s*(\d{1,3})\b\s*[.):\-–—]*|(\d{1,3})\s*[.)])\s*(.*)$/i;
// Lines printed on many pages are headers and footers.
const pageLines=units=>{const n=new Map();for(const u of units)for(const l of new Set(quizLines(u)))n.set(l,(n.get(l)||0)+1);const often=new Set([...n].filter(([l,k])=>k>7&&k>units.length*.08&&l.length>5&&!/^(?:question|answer|rationale|explanation|week|wk)\b|^[A-L](?:[.)\s]|$)|[×✓?]$/i.test(l)).map(x=>x[0]));return often.size?units.map(u=>({...u,text:u.text.split('\n').filter(l=>!often.has(l.trim())).join('\n')})):units};
const TICK=/\s*([×✗✘✕✓✔])\s*$/,isTick=c=>c=='✓'||c=='✔',WEEKPAGE=/^(?:week|wk)\.?\s*(\d{1,2})\b.{0,40}$/i,quizLines=u=>u.text.split('\n').map(l=>l.trim()).filter(l=>l&&!/^tags:/i.test(l));
// The last question in the words before the choices is the lead. Lab lines and other short lines stay in the stem.
const splitStem=l=>{const at=l.findLastIndex(x=>/^(?:Which|What|Where|When|Why|How|Who|In which|For which|Of the following|Based on)\b/.test(x));if(at>0&&/\?\s*$/.test(l.at(-1))&&!/\?/.test(l.slice(at).join(' ').slice(0,-1)))return{stem:tidy(l.slice(0,at)),lead:tidy(l.slice(at))};const t=l.join(' ').replace(/\s+/g,' ').trim(),s=t.match(/[^.?!]+(?:[.?!]+(?=\s|$)|$)|\S+/g)||[t];let i=s.findLastIndex(x=>/\?\s*$/.test(x));if(i<0)i=s.length-1;let lead=s.slice(i).join('').trim(),stem=s.slice(0,i).join('').trim();
 const m=/^(.+?\S)\s+((?:Which|What|Where|When|Why|How|Who|The most likely|Based on|In which|For which|Of the following|If|Is|Are|Does|Do|Identify|Name|Select)\b.*)$/.exec(lead);if(m&&(m[1].length>12&&!/,$/.test(m[1]))&&/[\d:)%]$|(?:normal|negative|positive|elevated|low|high)$/i.test(m[1])){stem=(stem+' '+m[1]).trim();lead=m[2]}return{stem,lead}};
// Said when a file has the question but not its answer.
const NOKEY=/\b(?:does not|doesn't|did not|is not|are not|not)\s+(?:display|show|give|include|provided?|shown|visible|available)\b[^.]{0,30}\b(?:correct|answer|response|key)\b/i;
const tidy=l=>l.join(' ').replace(/\s+/g,' ').trim();
function readMarks(units){const out=[],short=[],unsure=[];let wk=0,all=[];
 for(const u of units){const L=quizLines(u),slots=[];let q=all.at(-1),mode=q&&!q.slot?'stem':'';
  for(let i=0;i<L.length;i++){const x=L[i];let m;
   if(m=WEEKPAGE.exec(x)){wk=+m[1];mode='';continue}
   if(m=/^question\s+(\d{1,3})\s*$/i.exec(x)){q={n:+m[1],stem:[],why:[],loc:u.loc,wk,fig:false};all.push(q);mode='stem';continue}
   if(m=/^question\s+(\d{1,3})\s+attachment\b/i.exec(x)){const a=all.findLast(y=>y.n==+m[1]);if(a){a.fig=true;a.figLoc=u.loc}mode='skip';continue}
   if((m=WHYLINE.exec(x))&&q){q.why.push(m[1]);mode='why';continue}
   if((m=/^answer(?:\s+(\S.*))?$/i.exec(x))&&!TICK.test(x)&&!(mode=='why'&&/^[A-L]\b/.test(m[1]||''))){let t=m[1]||'';if(/^choices?\b/i.test(t||L[i+1]||'')){slots.push({});mode='table';continue}while(L[i+1]&&!/^(?:answer|question)\b|^[A-L](?:\s|$).*[×✗✘✕✓✔]$/i.test(L[i+1])&&(!t||/^[a-z(|\d]/.test(L[i+1])||t.includes('|')))t+=' '+L[++i];const l=t.split('|').map(y=>y.trim()).filter((y,k,all)=>y&&all.findIndex(z=>plainText(z)==plainText(y))==k);slots.push({short:l[0]+(l[1]?` (also accepted: ${l.slice(1,4).join(', ')})`:'')});mode='slot';continue}
   if(m=/^([A-L])(?:\s+(.*))?$/.exec(x)){const at=slots.at(-1),next=at?.ch&&!at.shut?String.fromCharCode(65+at.ch.length):'A';let t=m[2]||'',k=i;
    if(m[1]==next||m[1]=='A'){while(!TICK.test(k==i?x:L[k])&&k<i+7&&k+1<L.length&&!/^question\s+\d/i.test(L[k+1])&&!(/^[A-L](?:\s|$)/.test(L[k+1])&&TICK.test(L[k+1])))k++;
     if(TICK.test(L[k])){t=[t,...L.slice(i+1,k+1)].join(' ');const tk=TICK.exec(t||L[k]),ok=isTick((tk||TICK.exec(L[k]))[1]);t=t.replace(TICK,'').replace(/\s+/g,' ').trim();if(t=='×'||t=='✓')t='';
      const s=m[1]==next&&next!='A'?at:(slots.push({ch:[],ans:[]}),slots.at(-1));if(ok)s.ans.push(s.ch.length);s.ch.push(t);i=k;mode='slot';continue}}}
   if(!q)continue;if(NOKEY.test(x+' '+(L[i+1]||'')))q.none=true;if(/^source note\b/i.test(x)){mode='skip';continue}if(mode=='stem')q.stem.push(x);else if(mode=='why')q.why.push(x);}
  // Choices and answers come at the foot of the page, in the order of its questions. If the numbers differ, nothing is guessed.
  all.filter(y=>y.none&&!y.slot).forEach(y=>{y.slot={}});const wait=all.filter(y=>!y.slot);if(slots.length&&wait.length==slots.length)wait.forEach((y,i)=>{y.slot=slots[i]});else if(slots.length){wait.forEach(y=>{y.slot={}});unsure.push(...wait)}}
 for(const y of all){const s=y.slot||{},o={n:y.n,loc:y.figLoc||y.loc,fig:y.fig,wk:y.wk,why:tidy(y.why)},f=tidy(y.stem);if(!s.ch&&!s.short&&!unsure.includes(y)){unsure.push(y);continue}
  if(s.short&&f)short.push({...o,f,b:s.short});
  else if(s.ch){while(s.ch.length>3&&/^\[.*\]$/.test(s.ch.at(-1))&&!s.ans.includes(s.ch.length-1))s.ch.pop();const pic=s.ch.every((c,i)=>!c||c.replace(/^answer\s+/i,'').slice(0,1)==String.fromCharCode(65+i)&&c.length<40&&/^(?:answer\s+)?[A-L]\b(?:\s*\(|$)/i.test(c));if(s.ans.length!=1||s.ch.length<2||!f){unsure.push(y);continue}
   out.push({...o,...splitStem(y.stem),ch:s.ch.map((c,i)=>pic?String.fromCharCode(65+i):c||String.fromCharCode(65+i)),ans:s.ans[0],picks:pic||s.ch.some(c=>!c)})}}
 return{list:out,short,noAns:unsure.length}}
// The choices on a page: the last run that starts at A.
function pageChoices(L){let run=null;for(let i=0;i<L.length;i++){const m=CHOICE.exec(L[i]),k=m?m[2].toUpperCase().charCodeAt(0)-65:-1;if(m&&k==0)run={at:i,ch:[m[3].trim()],star:m[1]?0:null};else if(m&&run&&k==run.ch.length){run.ch.push(m[3].trim());if(m[1])run.star=k}else if(run&&!m&&run.ch.length&&!run.end){if(WHYLINE.test(L[i])||ANSWER.test(L[i]))run.end=i;else run.ch[run.ch.length-1]+=' '+L[i]}}return run&&run.ch.length>2?run:null}
const pageAnswer=(L,q)=>{for(const[i,x]of L.slice(0,4).entries()){let m;if(/^\W*(?:the\s+)?(?:correct\s+)?answers?\b.*\b[A-H]\b\W*(?:,|and|&)\s*\b[A-H]\b/i.test(x)&&!/[a-z]{4,}/.test(x.replace(/correct|answers?/gi,'')))return{many:true};if(m=ANSWER.exec(x.replace(/^[^A-Za-z]+/,'')))return{k:m[1].toUpperCase().charCodeAt(0)-65,t:m[2].trim(),i};
  if(q&&i<2&&(m=CHOICE.exec(x))){const k=m[2].toUpperCase().charCodeAt(0)-65;if(q.ch[k]&&plainText(q.ch[k])==plainText(m[3]))return{k,t:m[3].trim(),i}}
  if(m=/^\W*(?:the\s+)?correct answer\s*(?:is)?\s*[:.\-–—]?\s*(\S.*)$/i.exec(x)){const k=q?q.ch.findIndex(c=>plainText(c)==plainText(m[1])):-1;if(k>=0)return{k,t:m[1],i};return{many:true}}}return null};
function readPages(units){const P=units.map(u=>({loc:u.loc,L:quizLines(u)})),out=[];let wk=0,n=0,noAns=0;
 for(let i=0;i<P.length;i++){const{loc,L}=P[i],w=L.length&&L.length<4&&WEEKPAGE.exec(L[0]);if(w){wk=+w[1];continue}const c=pageChoices(L);if(!c||pageAnswer(L))continue;let stem=L.slice(0,c.at),at=loc;if(tidy(stem).length<12&&i&&!pageChoices(P[i-1].L)&&!pageAnswer(P[i-1].L)){stem=[...P[i-1].L,...stem];at=P[i-1].loc}if(tidy(stem).length<9)continue;
  stem[0]=stem[0].replace(/^(?:question\s*)?#?\d{1,3}\s*[.):]\s*/i,'');const q={ch:c.ch.map(x=>x.replace(/\s+/g,' ').trim())},nx=P[i+1],a=nx&&!(pageChoices(nx.L)&&!pageAnswer(nx.L,q))?pageAnswer(nx.L,q):null;let k=a?.k??c.star;
  if(a?.many||k==null||k>=q.ch.length){noAns++;continue}
  // The words after the letter must not belong to another choice.
  if(a?.t){const t=plainText(a.t),hit=q.ch.findIndex(x=>plainText(x)==t);if(hit>=0&&hit!=k){noAns++;continue}}
  const whys=q.ch.map(()=>''),why=[];if(a){let on=-1;const first=a.t.slice(q.ch[k].length&&plainText(a.t).startsWith(plainText(q.ch[k]))?a.t.length:0);if(first)why.push(first);let skip=plainText(q.ch[k]).slice(plainText(a.t).length);
   for(const x of nx.L.slice(a.i+1)){if(skip&&skip.startsWith(plainText(x))&&plainText(x)){skip=skip.slice(plainText(x).length);continue}skip='';if(/^(?:incorrect|wrong|other)\b.{0,40}\b(?:answers?|choices|options|explanations?)\b.{0,20}:?$/i.test(x))continue;
    const m=/^[●•▪◦\-*]?\s*(?:(?:choice|option|answer)\s+)?\(?([A-H])[).:]\s*(.*)$/.exec(x),j=m?m[1].charCodeAt(0)-65:-1,own=j>=0&&j<q.ch.length&&j!=k&&plainText(m[2]).startsWith(plainText(q.ch[j]).slice(0,14));
    if(own){on=j;const r=m[2].slice(0,q.ch[j].length+1).length;whys[j]=m[2].slice(r).replace(/^[\s:.\-–—)]+/,'')}else if(on>=0&&!/^(?:[●•▪]|\d{1,2}[.)]\s)/.test(x))whys[on]+=' '+x;else{on=-1;why.push(x)}}}
  out.push({n:++n,loc:at,fig:false,wk,...splitStem(stem),ch:q.ch,ans:k,why:tidy(why),whys:whys.map(x=>x.replace(/\s+/g,' ').trim())})}
 return{list:out,short:[],noAns}}
function readQuiz(units){units=pageLines(units);const T_=units.flatMap(quizLines);if(T_.filter(l=>/^[A-L]\s.*[×✗✘✕✓✔]$/.test(l)).length>5)return readMarks(units);
 let pair=0,both=0;for(let i=0;i+1<units.length;i++){const a=quizLines(units[i]),b=quizLines(units[i+1]);if(pageChoices(a)){if(pageAnswer(a.slice(-4)))both++;else if(!pageAnswer(a)&&pageAnswer(b))pair++}}if(pair>3&&pair>both)return readPages(units);return readRun(units)}
// Running text: numbered questions. The answer may be under the question, marked with *, or in a list at the end.
function readRun(units){const out=[],key={};let q=null,mode='',inKey=false;const start=(n,t)=>{q={n,stem:t?[t]:[],ch:[],ans:null,why:[]};out.push(q);mode='stem'};
 for(const u of units)for(let line of u.text.split('\n')){if(/^\s*tags:/i.test(line)||!line.trim())continue;
  if(/^\s*(answer key|answers|key)\s*:?\s*$/i.test(line)){inKey=true;q=null;continue}
  if(inKey){const l=[...line.matchAll(/(\d{1,3})\s*[.):\-–—]?\s*([A-Ha-h])(?![A-Za-z])/g)];if(l.length){l.forEach(m=>key[+m[1]]=m[2].toUpperCase());continue}inKey=false}
  const parts=/(?:^|\s)[([]?A[).\]]\s+\S.*\s[([]?B[).\]]\s+\S/.test(line)?line.split(/\s+(?=\*?[([]?[A-H][).\]]\s+\S)/):[line];
  for(const x of parts){const c=CHOICE.exec(x),k=c?c[2].toUpperCase().charCodeAt(0)-65:-1;let m;
   if(c&&q&&k==q.ch.length&&(mode!='why'||k==0)){q.ch.push(c[3].trim());if(c[1])q.ans=k;mode='ch';continue}
   // A new "A." after a finished question belongs to the next one, whose words were taken for the explanation.
   if(c&&k==0&&q?.ch.length>1){const t=mode=='why'?q.why.splice(-3):[];start(0,'');q.stem=t;q.ch.push(c[3].trim());mode='ch';continue}
   if(q?.ch.length>1&&(m=ANSWER.exec(x))){q.ans=m[1].toUpperCase().charCodeAt(0)-65;const same=q.ch[q.ans]&&m[2].trim().toLowerCase().startsWith(q.ch[q.ans].toLowerCase());const r=same?m[2].trim().slice(q.ch[q.ans].length).replace(/^[\s.:;,-]+/,''):m[2].trim();if(r)q.why.push(r);mode='why';continue}
   if(q?.ch.length>1&&(m=WHYLINE.exec(x))){if(m[1])q.why.push(m[1]);mode='why';continue}
   if((!q||q.ch.length>1)&&(m=QSTART.exec(x))){start(+(m[1]||m[2]),m[3].trim());continue}
   if(!q)continue;if(mode=='stem')q.stem.push(x.trim());else if(mode=='ch')q.ch[q.ch.length-1]+=' '+x.trim();else q.why.push(x.trim())}}
 const full=out.filter(q=>q.ch.length>=3&&q.stem.join('').length>8);for(const q of full)if(q.ans==null&&key[q.n])q.ans=key[q.n].charCodeAt(0)-65;
 const ok=full.filter(q=>q.ans!=null&&q.ans<q.ch.length);return{list:ok.map(q=>{const t=q.stem.join(' ').replace(/\s+/g,' ').trim(),s=t.match(/[^.?!]+(?:[.?!]+(?=\s|$)|$)|\S+/g)||[t];let i=s.findLastIndex(x=>/\?\s*$/.test(x));if(i<0)i=s.length-1;const lead=s.slice(i).join('').trim();return{n:q.n,stem:s.slice(0,i).join('').trim(),lead,ch:q.ch,ans:q.ans,why:q.why.join(' ').replace(/\s+/g,' ').trim()}}),noAns:full.length-ok.length}}
