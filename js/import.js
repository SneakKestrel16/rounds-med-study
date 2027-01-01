'use strict';
// ---------- libraries load only when a file needs them ----------
const Lib={p:{},js(src){return this.p[src]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete this.p[src];no(Error('A file reader did not load. Check your connection and try again.'))};document.head.append(s)})}};
// ---------- zip, read in slices so a very large Anki file never has to fit in memory ----------
async function openZip(blob){const u8=async(a,b)=>new Uint8Array(await blob.slice(a,b).arrayBuffer());
 const tail=await u8(Math.max(0,blob.size-66000),blob.size);let i=tail.length-22;while(i>=0&&!(tail[i]==0x50&&tail[i+1]==0x4b&&tail[i+2]==5&&tail[i+3]==6))i--;
 if(i<0)throw Error('This file is damaged or is not the type its name says.');
 const tv=new DataView(tail.buffer);let n=tv.getUint16(i+10,true),size=tv.getUint32(i+12,true),off=tv.getUint32(i+16,true);
 if((n==0xffff||off==0xffffffff)&&i>=20){const lo=Number(tv.getBigUint64(i-20+8,true)),z=new DataView((await u8(lo,lo+56)).buffer);n=Number(z.getBigUint64(32,true));size=Number(z.getBigUint64(40,true));off=Number(z.getBigUint64(48,true))}
 const cd=await u8(off,off+size),v=new DataView(cd.buffer),files=new Map(),dec=new TextDecoder();
 for(let p=0,k=0;k<n&&p+46<=cd.length;k++){const nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),name=dec.decode(cd.subarray(p+46,p+46+nl));
  let cs=v.getUint32(p+20,true),us=v.getUint32(p+24,true),lo=v.getUint32(p+42,true);
  for(let x=p+46+nl,e=x+xl;x+4<=e;){const id=v.getUint16(x,true),l=v.getUint16(x+2,true);if(id==1){let y=x+4;if(us==0xffffffff){us=Number(v.getBigUint64(y,true));y+=8}if(cs==0xffffffff){cs=Number(v.getBigUint64(y,true));y+=8}if(lo==0xffffffff)lo=Number(v.getBigUint64(y,true))}x+=4+l}
  files.set(name,{m:v.getUint16(p+10,true),cs,us,lo});p+=46+nl+xl+cl}
 const bytes=async name=>{const f=files.get(name);if(!f)return null;const h=new DataView((await u8(f.lo,f.lo+30)).buffer),s=f.lo+30+h.getUint16(26,true)+h.getUint16(28,true),part=blob.slice(s,s+f.cs);
  if(f.m==0)return new Uint8Array(await part.arrayBuffer());if(f.m!=8)throw Error('This file uses a compression type that cannot be read here.');
  if(!hasInflate){await Lib.js(BASE+'lib/fflate.js');return fflate.inflateSync(new Uint8Array(await part.arrayBuffer()),{out:new Uint8Array(f.us)})} // before iOS 16.4
  return new Uint8Array(await new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())};
 return{files,bytes,text:async n=>{const b=await bytes(n);return b&&dec.decode(b)}}}
let hasInflate=false;try{new DecompressionStream('deflate-raw');hasInflate=true}catch(e){}
const bitmap=async b=>{if(self.createImageBitmap)try{return await createImageBitmap(b)}catch(e){}
 const im=new Image(),u=URL.createObjectURL(b);try{im.src=u;await im.decode();return im}finally{setTimeout(()=>URL.revokeObjectURL(u),20000)}};
const xml=t=>new DOMParser().parseFromString(t,'application/xml');
const tags=(n,name)=>[...n.getElementsByTagNameNS('*',name)];
const plain=h=>{const d=new DOMParser().parseFromString(String(h).replace(/<(br|\/div|\/p|\/li)\b[^>]*>/gi,'$&\n').replace(/<style[\s\S]*?<\/style>/gi,''),'text/html');return d.body.textContent.replace(/\{\{c\d+::([\s\S]*?)(::[^}]*)?\}\}/g,'$1').replace(/\[sound:[^\]]*\]/g,'').replace(/[ \t\u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim()};
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp'};
const ext=n=>(/\.([a-z0-9]+)$/i.exec(n)||[])[1]?.toLowerCase()||'';

// Shrinks a picture and drops icons, rules and near-blank images.
async function picture(src,min=170){let bm;try{bm=src instanceof Blob?await bitmap(src):src}catch(e){return null}
 const w=bm.width,h=bm.height;if(w<min||h<min*.6||w/h>7||h/w>7)return null;const k=Math.min(1,1200/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
 const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);
 const t=document.createElement('canvas');t.width=t.height=24;const y=t.getContext('2d',{willReadFrequently:true});y.drawImage(c,0,0,24,24);const d=y.getImageData(0,0,24,24).data;let mn=255,mx=0,hash='';for(let i=0;i<d.length;i+=4){const l=(d[i]+d[i+1]+d[i+2])/3;mn=Math.min(mn,l);mx=Math.max(mx,l);if(i%12==0)hash+=(l>>4).toString(16)}
 if(mx-mn<14)return null;const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));return blob&&{blob,w:c.width,h:c.height,hash}}

// ---------- readers: each returns {units:[{loc,text}], pics:[{loc,blob,...}], bare:[{loc,blob}]} ----------
const MAXPIC=120;
// A file of practice questions can have a picture for each one.
const picMax=()=>tagDefs().some(t=>t.r=='quiz'&&T.library.newTags.some(n=>eqTag(n,t.n)))?400:MAXPIC;
async function readPptx(file,prog,want){const z=await openZip(file),rels=async p=>{const t=await z.text(p.replace(/([^/]+)$/,'_rels/$1.rels'));return t?Object.fromEntries(tags(xml(t),'Relationship').map(r=>[r.getAttribute('Id'),{type:r.getAttribute('Type').split('/').pop(),to:new URL(r.getAttribute('Target'),'http://x/'+p).pathname.slice(1)}])):{}};
 const pres=await z.text('ppt/presentation.xml');if(!pres)throw Error('This PowerPoint file could not be opened. Save it again as .pptx or export it as a PDF.');
 const pr=await rels('ppt/presentation.xml'),order=tags(xml(pres),'sldId').map(s=>pr[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')]?.to).filter(Boolean);
 const units=[],pics=[],bare=[];const para=d=>tags(d,'p').map(p=>tags(p,'t').map(t=>t.textContent).join('')).filter(s=>s.trim()).join('\n');
 for(let i=0;i<order.length;i++){prog(`Reading slide ${i+1} of ${order.length}`,i/order.length);const loc='Slide '+(i+1),d=xml(await z.text(order[i])||'<a/>'),r=await rels(order[i]);let text=para(d);
  const note=Object.values(r).find(x=>x.type=='notesSlide');if(note){const nd=xml(await z.text(note.to)||'<a/>');const body=tags(nd,'sp').filter(s=>tags(s,'ph').some(p=>p.getAttribute('type')=='body')).map(para).join('\n');if(body.trim())text+='\nSpeaker notes: '+body}
  units.push({loc,text});if(want){const here=[];for(const x of Object.values(r)){const mt=MIME[ext(x.to)];if(x.type!='image'||!mt||pics.length+here.length>=MAXPIC*2)continue;const p=await picture(new Blob([await z.bytes(x.to)],{type:mt}));if(p)here.push({loc,...p})}
   pics.push(...here);if(text.replace(/\s/g,'').length<40)here.slice(0,2).forEach(p=>bare.push({u:units.length-1,loc,blob:p.blob}))}
  if(i%8==7)await tick()}
 return{units,pics,bare}}
async function pdfjs(){await Lib.js(BASE+'lib/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=new URL(BASE+'lib/pdf.worker.min.js',document.baseURI).href;return pdfjsLib}
async function readPdf(file,prog,want){const lib=await pdfjs();let doc;try{doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise}catch(e){throw Error(e?.name=='PasswordException'?'This PDF is locked with a password. Save an unlocked copy first.':'This PDF could not be opened.')}
 const units=[],pics=[],bare=[],OPS=lib.OPS;
 for(let i=1;i<=doc.numPages;i++){prog(`Reading page ${i} of ${doc.numPages}`,i/doc.numPages);const page=await doc.getPage(i),loc='Page '+i,tc=await page.getTextContent();let text='',y=null,end=null;for(const it of tc.items){if(!('str'in it))continue;const x=it.transform[4],up=y!=null&&Math.abs(it.transform[5]-y)>2;if(up)text+='\n';
   // Some PDFs leave out the spaces and only move the next word along.
   else if(y!=null&&end!=null&&it.str.trim()&&!/\s$/.test(text)&&!/^\s/.test(it.str)&&x-end>Math.max(1,Math.abs(it.height||it.transform[0]||10)*.14))text+=' ';end=x+(it.width||0);text+=it.str+(it.hasEOL?'\n':'');y=it.transform[5];if(it.hasEOL){y=null;end=null}}text=text.replace(/[ \t]+/g,' ').replace(/\n{2,}/g,'\n').trim();units.push({loc,text});
  if(want&&pics.length<picMax()*2){try{const ops=await page.getOperatorList(),seen=new Set();for(let k=0;k<ops.fnArray.length;k++){if(ops.fnArray[k]!=OPS.paintImageXObject&&ops.fnArray[k]!=OPS.paintJpegXObject)continue;const[id,w,h]=ops.argsArray[k];if(seen.has(id)||w<170||h<100)continue;seen.add(id);
     const im=await new Promise((ok,no)=>{const t=setTimeout(()=>no(),4000);(id.startsWith('g_')?page.commonObjs:page.objs).get(id,o=>{clearTimeout(t);ok(o)})});const c=toCanvas(im);const p=c&&await picture(c);if(p)pics.push({loc,...p})}}catch(e){}}
  if(text.replace(/\s/g,'').length<40&&bare.length<60){const v0=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(2.5,1300/Math.max(v0.width,v0.height))}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await page.render({canvasContext:c.getContext('2d'),viewport:v}).promise;const p=await picture(c);if(p)bare.push({u:units.length-1,loc,blob:p.blob})}
  page.cleanup()}
 doc.destroy();return{units,pics,bare}}
function toCanvas(im){if(!im)return null;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');if(im.bitmap){x.drawImage(im.bitmap,0,0);return c}if(!im.data)return null;const n=im.width*im.height,o=x.createImageData(im.width,im.height),s=im.data,d=o.data;
 if(s.length>=n*4)d.set(s.subarray(0,n*4));else if(s.length>=n*3)for(let i=0;i<n;i++){d[i*4]=s[i*3];d[i*4+1]=s[i*3+1];d[i*4+2]=s[i*3+2];d[i*4+3]=255}
 else{const rb=(im.width+7)>>3;for(let yy=0;yy<im.height;yy++)for(let xx=0;xx<im.width;xx++){const b=(s[yy*rb+(xx>>3)]>>(7-(xx&7)))&1,j=(yy*im.width+xx)*4;d[j]=d[j+1]=d[j+2]=b*255;d[j+3]=255}}x.putImageData(o,0,0);return c}
async function readDocx(file,prog,want){const z=await openZip(file),t=await z.text('word/document.xml');if(!t)throw Error('This Word file could not be opened.');const ps=tags(xml(t),'p').map(p=>{const x=tags(p,'t').map(x=>x.textContent).join('');return x.trim()&&(tags(p,'numPr').length||tags(p,'pStyle').some(s=>/^List/i.test(s.getAttribute('w:val')||'')))?'• '+x:x}).filter(s=>s.trim());const pics=[];if(want)for(const n of z.files.keys())if(n.startsWith('word/media/')&&MIME[ext(n)]){const p=await picture(new Blob([await z.bytes(n)],{type:MIME[ext(n)]}));if(p)pics.push({loc:'Document',...p})}
 return{units:group(ps),pics,bare:[]}}
const group=(ps,size=1400)=>{const out=[];let b=[];const push=()=>{if(b.length)out.push({loc:'Part '+(out.length+1),text:b.join('\n')});b=[]};for(const p of ps){if(b.join('\n').length+p.length>size)push();b.push(p)}push();return out};
async function readText(file){return{units:group((await file.text()).replace(/\r/g,'').split('\n').map(l=>/<[a-z][^>]*>/i.test(l)?plain(l):l).filter(l=>l.trim()&&!/^#(separator|html|deck|tags|notetype|columns|guid)/i.test(l))),pics:[],bare:[]}}
// Anki: older packages hold plain SQLite, newer ones hold it compressed with zstd.
async function openAnki(file,prog){const z=await openZip(file);prog('Opening the Anki deck',.1);await Lib.js(BASE+'lib/sql.js');const name=['collection.anki21b','collection.anki21','collection.anki2'].find(n=>z.files.has(n));if(!name)throw Error('No Anki collection was found inside this file.');
 if(z.files.get(name).us>260e6)throw Error('This deck is too large to open in a browser. In Anki, export one sub-deck or tag at a time.');
 let b=await z.bytes(name);const zs=x=>x[0]==0x28&&x[1]==0xb5&&x[2]==0x2f&&x[3]==0xfd;if(zs(b)){await Lib.js(BASE+'lib/fzstd.js');b=fzstd.decompress(b)}prog('Reading cards',.5);await tick();
 const SQL=await initSqlJs(),db=new SQL.Database(b),rows=q=>db.exec(q)[0]?.values||[];let decks={};
 try{decks=Object.fromEntries(rows('select id,name from decks').map(([i,n])=>[i,String(n).replace(/\x1f/g,'::')]))}catch(e){try{decks=Object.fromEntries(Object.entries(JSON.parse(rows('select decks from col')[0][0])).map(([i,d])=>[i,d.name]))}catch(x){}}
 const nd=new Map(rows('select nid,min(did) from cards group by nid'));const notes=rows('select id,flds,tags from notes').map(([id,f,t])=>({f:String(f).split('\x1f'),tags:String(t).trim(),deck:decks[nd.get(id)]||'Deck'}));db.close();
 const media=async()=>{const raw=await z.bytes('media');if(!raw)return{};let m=raw,map={};if(zs(m)){await Lib.js(BASE+'lib/fzstd.js');m=fzstd.decompress(m);let p=0,k=0;const vi=()=>{let r=0,s=1,c;do{c=m[p++];r+=(c&127)*s;s*=128}while(c&128);return r};while(p<m.length){vi();const e=vi()+p;while(p<e){const tag=vi();if((tag&7)==2){const l=vi();if(tag>>3==1)map[new TextDecoder().decode(m.subarray(p,p+l))]=String(k);p+=l}else vi()}k++}}
   else try{map=Object.fromEntries(Object.entries(JSON.parse(new TextDecoder().decode(m))).map(([a,n])=>[n,a]))}catch(e){}
   return map};
 return{notes,media,get:async k=>{let d=await z.bytes(k);if(d&&zs(d)){await Lib.js(BASE+'lib/fzstd.js');d=fzstd.decompress(d)}return d}}}
// A card keeps its front (fl letters of its text) and its fill-in marks (cl), so Flashcards can use it as it was in Anki.
const fillIn=h=>plain(String(h).replace(/\{\{(c\d+)::/g,'\uE000$1\uE001').replace(/\}\}/g,'\uE002')).replace(/\uE000(c\d+)\uE001/g,'{{$1::').replace(/\uE002/g,'}}');
async function readAnki(deck,notes,prog,want){const units=[],pics=[],bare=[],map=want?await deck.media():{};for(let i=0;i<notes.length;i++){const loc='Card '+(i+1),n=notes[i],fl=plain(n.f[0]).length,cl=/\{\{c\d+::/.test(n.f[0])&&fillIn(n.f[0]);units.push({loc,text:n.f.map(plain).filter(Boolean).join('\n').slice(0,2400)+(n.tags?'\nTags: '+n.tags.slice(0,200):''),fl,...(cl&&cl.length<2400?{cl}:{})});
  if(want&&pics.length<picMax())for(const m of n.f.join(' ').matchAll(/<img[^>]*?src=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)){let nm=m[1]||m[2]||m[3];try{nm=decodeURIComponent(nm)}catch(e){}const k=map[nm]??map[nm.normalize('NFC')],mt=MIME[ext(nm)];if(k==null||!mt)continue;const d=await deck.get(k),p=d&&await picture(new Blob([d],{type:mt}));if(p)pics.push({loc,...p})}
  if(i%60==0){prog(`Reading card ${i+1} of ${notes.length}`,i/notes.length);await tick()}}
 return{units:units.filter(u=>u.text),pics,bare}}

// ---------- adding a source ----------
T.library={kind:'',pics:true,job:null,q:''};
const KINDS=['Lecture','Slides','Anki','Bootcamp','Sketchy','Textbook or notes','Images','Other'];
// The type chosen beside the upload button wins. Otherwise it comes from the file's name and what sort of file it is.
const guessKind=n=>T.library.kind||(/sketchy/i.test(n)?'Sketchy':/bootcamp/i.test(n)?'Bootcamp':MIME[ext(n)]?'Images':/^(pptx?|key)$/.test(ext(n))||/\bslides?\b/i.test(n)?'Slides':/^(docx|txt|md|csv|tsv|html?)$/.test(ext(n))||/\b(notes?|textbook|chapter|outline)\b/i.test(n)?'Textbook or notes':'Lecture');
A.files=(e,el)=>{addFiles([...el.files]);el.value=''};
A.kind=(e,el)=>{T.library.kind=el.value};A.wantPics=(e,el)=>{T.library.pics=el.checked};
// On the Files page a file can be dropped anywhere, not only on the box.
const dropBox=e=>view=='library'&&$('#modal').hidden&&[...(e.dataTransfer?.types||[])].includes('Files')?$('.drop'):null;
document.addEventListener('dragover',e=>{const d=dropBox(e);if(d){e.preventDefault();d.classList.add('over')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('.drop')?.classList.remove('over')});
document.addEventListener('drop',e=>{const d=dropBox(e);if(d){e.preventDefault();d.classList.remove('over');addFiles([...e.dataTransfer.files])}});
const prog=(text,p)=>{T.library.job={text,p};const g=$('#gujob');if(g)g.textContent=text;const j=$('#job');if(j){j.hidden=false;j.firstElementChild.textContent=text;j.lastElementChild.value=p}};
async function addFiles(files){if(T.library.job)return say('Finish the current file first.');T.library.last=[];const shots=[],guess=guessKind;
 for(const f of files){const x=ext(f.name);try{prog('Opening '+f.name,0);
   if(MIME[x]||f.type.startsWith('image/')){const p=await picture(f,60);if(!p)throw Error('That picture could not be read.');shots.push({name:f.name,...p});continue}
   let r;if(x=='pptx')r=await readPptx(f,prog,T.library.pics);else if(x=='pdf')r=await readPdf(f,prog,T.library.pics);else if(x=='docx')r=await readDocx(f,prog,T.library.pics);
   else if(x=='apkg'||x=='colpkg'){const deck=await openAnki(f,prog);T.library.job=null;render();await pickNotes(f,deck);continue}
   else if(['txt','md','csv','tsv','html','htm'].includes(x))r=await readText(f);
   else throw Error(x=='ppt'?'Old .ppt files cannot be read. Save it as .pptx or PDF.':x=='key'?'Export this Keynote file as PowerPoint or PDF first.':x=='doc'?'Save this file as .docx or PDF first.':'This file type is not supported. Use .pptx, .pdf, .docx, .apkg, .txt, .csv or an image.');
   await keep(f.name.replace(/\.[^.]+$/,''),guess(f.name),r,{file:f})}catch(e){T.library.job=null;render();say(f.name+': '+(e.message||'could not be read'))}}
 if(shots.length){try{await keep(shots.length==1?shots[0].name.replace(/\.[^.]+$/,''):plural(shots.length,'image')+', '+nice(day()),guess(shots[0].name),{units:shots.map((s,i)=>({loc:'Image '+(i+1),text:''})),pics:T.library.pics?shots.map((s,i)=>({loc:'Image '+(i+1),...s})):[],bare:shots.map((s,i)=>({u:i,loc:'Image '+(i+1),blob:s.blob}))})}catch(e){say(e.message||'Those images could not be added.')}}
 T.library.job=null;render();
  // One file that lists objectives or holds questions: go straight to the next step.
  const s=T.library.last.length==1&&S.sources[T.library.last[0]];if(s&&$('#modal').hidden){if(roleOf(s,'obj'))outFile(s);else if(roleOf(s,'quiz'))quizFile(s)}}
function pickNotes(file,deck){const name=file.name;return new Promise(done=>{const count={};deck.notes.forEach(n=>count[n.deck]=(count[n.deck]||0)+1);const ds=Object.entries(count).sort((a,b)=>a[0].localeCompare(b[0]));
 const match=()=>{const d=$('#pd').value,q=$('#pq').value.toLowerCase().trim();return deck.notes.filter(n=>(!d||n.deck==d||n.deck.startsWith(d+'::'))&&(!q||(n.tags+' '+n.deck+' '+n.f.join(' ')).toLowerCase().includes(q)))};
 const upd=()=>{const n=match().length;$('#pn').textContent=n>1500?`${n.toLocaleString()} cards match. The first 1,500 will be added, so narrow the list to choose which.`:plural(n,'card')+' will be added.';$('#modal .go').disabled=!n};
 modal(html`<h2>Choose cards from ${name}</h2><p>Add one topic at a time so questions stay focused.</p><label class="f">Deck<select id="pd" data-i="pn"><option value="">All decks (${deck.notes.length.toLocaleString()})</option>${ds.map(([d,n])=>html`<option value="${d}">${d} (${n})</option>`)}</select></label><label class="f">Only cards or tags containing<input id="pq" data-i="pn" placeholder="cardio, #Sketchy, heart_failure" autofocus></label><p id="pn" class="mute"></p><div class="row"><button class="go" data-a="pok">Add these cards</button><button data-a="pno">Cancel</button></div>`);
 A.pn=upd;upd();A.pno=()=>{closeModal();done()};A.pok=async()=>{const notes=match().slice(0,1500),q=$('#pq').value.trim(),d=$('#pd').value;closeModal();try{await keep((d?d.split('::').pop():name.replace(/\.[^.]+$/,''))+(q?' · '+q:''),'Anki',await readAnki(deck,notes,prog,T.library.pics),{file,from:d&&d!='Default'?d.replace(/::/g,' > '):name.replace(/\.[^.]+$/,'')})}catch(e){say(e.message||'Those cards could not be added.')}T.library.job=null;render();done()}})}
async function keep(name,kind,r,o={}){const seen={};r.pics.forEach(p=>seen[p.hash]=(seen[p.hash]||0)+1);const used=new Set();
 const pics=r.pics.filter(p=>{if(seen[p.hash]>2&&r.units.length>4||used.has(p.hash))return false;used.add(p.hash);return true}).slice(0,picMax()); // logos repeat; findings do not
 if(!r.units.some(u=>u.text.trim())&&!r.bare.length)throw Error('no readable text or images were found.');
 const id=uid(),saved=[],kept=new Map();let fail=0;for(let i=0;i<pics.length&&fail<3;i++){prog(`Saving image ${i+1} of ${pics.length}`,i/pics.length);try{const pid=await Pics.save(pics[i].blob);kept.set(pics[i].hash,pid);saved.push({id:pid,loc:pics[i].loc})}catch(e){fail++;if(e?.code=='rate_limited')await new Promise(r=>setTimeout(r,4000))}}
 if(fail)say(`${plural(pics.length-saved.length,'image')} could not be saved. The text was kept.`);
 // The same picture on another page points at the one already saved, so a question there finds it too.
 const again=r.pics.filter(p=>kept.has(p.hash)&&!saved.some(s=>s.id==kept.get(p.hash)&&s.loc==p.loc)).map(p=>({id:kept.get(p.hash),loc:p.loc}));saved.push(...again);
 const src={id,name,kind,n:r.units.length,chars:r.units.reduce((a,u)=>a+u.text.length,0),pics:saved,used:{},rd:2,at:Date.now(),on:true,parts:0,dir:dirAt(T.library.dir),tags:[...T.library.newTags],...(o.from?{from:o.from}:{}),...(o.file?{file:o.file.name}:{}),...(SITE&&Share.key&&P.share===false?{sent:{off:true}}:{})};
 let part=[],len=0;const flush=()=>{if(part.length)Store.put('texts',{id:`${id}-${src.parts++}`,src:id,units:part});part=[];len=0};
 for(const u of r.units){if(len+u.text.length>60000)flush();part.push(u);len+=u.text.length}flush();Text.mem[id]=r.units;Undo.as('Added '+name,()=>Store.put('sources',src));
 if(r.bare.length){src.bare=r.bare.length;Bare[id]=r.bare}T.library.job=null;say(`Added ${name}`);T.library.last=[...(T.library.last||[]),id];if(Share.on())Share.add(id,o.file);else if(SITE&&o.file)Share.held.set(id,o.file);render()}
const Bare={}; // picture-only pages waiting to be read, this visit only
const Text={mem:{},async get(id){if(this.mem[id])return this.mem[id];const s=S.sources[id],ps=await Promise.all(Array.from({length:s.parts},(_,i)=>Store.be.get('texts',`${id}-${i}`)));return this.mem[id]=ps.flatMap(p=>p?.units||[])},
 save(id){const s=S.sources[id],u=this.mem[id];let k=0,part=[],len=0;const fl=()=>{Store.put('texts',{id:`${id}-${k++}`,src:id,units:part});part=[];len=0};for(const x of u){if(len+x.text.length>60000&&part.length)fl();part.push(x);len+=x.text.length}if(part.length)fl();s.chars=u.reduce((a,x)=>a+x.text.length,0);s.parts=k;Store.put('sources',s)}};
A.readBare=async(e,b)=>{const id=b.dataset.id,list=Bare[id],s=S.sources[id];if(!list)return;await AI.open();const max=Math.min(4,AI.lim?.images?.maxCount||0);if(!max)return say('Claude cannot read images in this view.');
 const units=await Text.get(id);b.disabled=true;try{while(list.length){prog(`Reading pictures, ${list.length} left`,1-list.length/s.bare);const g=list.slice(0,max);
  const r=await AI.ask(`These ${g.length} images are study material a medical student uploaded (slides, notes or diagrams), in order. For each, write the medical facts it teaches as concise plain notes: labels, findings, relationships and values. If it is a visual mnemonic, list the medical facts it encodes; do not describe the artwork or characters. If an image has no medical content, use an empty string. Reply with only a JSON array of ${g.length} strings, one per image.`,{json:true,images:g.map(x=>x.blob)});
  g.forEach((x,i)=>{units[x.u].text=[units[x.u].text,typeof r[i]=='string'?r[i]:''].filter(Boolean).join('\n')});list.splice(0,g.length);Text.save(id)}
  delete Bare[id];s.bare=0;Store.put('sources',s);say('Pictures read and added to the text.')}catch(x){say(why(x))}T.library.job=null;render()};
