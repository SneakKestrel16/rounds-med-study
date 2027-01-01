'use strict';
// Saves this person's progress to the owner's private rounds-files repository, with the same key as their files, and brings it back.
// Each browser writes its own copies under .backup, so an empty or new browser can never replace a full save.
//   .backup/<device>.json.gz   questions, answers, cards, objectives, plan and settings     .backup/<device>.json   when, how much, which computer
//   .backup/<device>-pics.json.gz   pictures in questions     .backup/files/<file id>.json.gz   text and pictures of one uploaded file, sent once
const HOUR=36e5,SAVEDIR='.backup';
const gz=async t=>new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).blob(),ungz=b=>new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text();
const hashOf=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('');
const Saves={me:null,busy:false,list:null,err:'',
 async load(){this.me=await Store.be.get('meta','saves').catch(()=>null)||{id:'saves',dev:uid(),at:0,hash:'',files:{},pics:''}},
 keep(){return Store.be.set('meta',this.me)},on(){return SITE&&!!Share.key&&!!this.me&&P.autosave!==false&&typeof CompressionStream!='undefined'},
 name(){const u=navigator.userAgent;return(/iPad/.test(u)||/Mac/.test(u)&&navigator.maxTouchPoints>1?'iPad':/iPhone/.test(u)?'iPhone':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':/Linux/.test(u)?'Linux':'Computer')+', '+(/Edg\//.test(u)?'Edge':/Chrome\//.test(u)?'Chrome':/Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'browser')},
 async put(path,blob,note){const url='contents/'+path.split('/').map(encodeURIComponent).join('/'),dir='contents/'+path.split('/').slice(0,-1).map(encodeURIComponent).join('/'),content=await base64(blob);
  for(let t=0;t<5;t++){let sha;try{sha=arr(await Mail.call(dir,{key:Share.key,repo:FILESREPO,raw:true})).find(x=>x.path==path)?.sha}catch(e){if(e!=404)throw e}
   try{return await Mail.call(url,{key:Share.key,repo:FILESREPO,raw:true,method:'PUT',body:JSON.stringify({message:note,content,...(sha?{sha}:{})})})}catch(e){if(![409,422].includes(e))throw e;await new Promise(r=>setTimeout(r,700*(t+1)))}}throw 409},
 get(path){return Mail.call('contents/'+path.split('/').map(encodeURIComponent).join('/'),{key:Share.key,repo:FILESREPO,raw:true,blob:true,accept:'application/vnd.github.raw+json'})},
 size(){return bank().reduce((a,q)=>a+q.log.length,0)},
 async pack(ids){const o={};for(const i of ids){const b=await Pics.blob(i).catch(()=>null);if(b)o[i]=await dataUrl(b)}return o},
 // Nothing is sent when nothing changed. asked: the person pressed the button.
 async save(asked){if(!Share.key||!this.me||this.busy)return;this.busy=true;this.draw();try{
   const main=JSON.stringify({app:'rounds',v:2,questions:S.questions,cards:S.cards,items:S.items,sets:S.sets,sources:S.sources,prefs:P}),h=await hashOf(main);
   if(h!=this.me.hash){await this.put(`${SAVEDIR}/${this.me.dev}.json.gz`,await gz(main),'Save progress');await this.put(`${SAVEDIR}/${this.me.dev}.json`,new Blob([JSON.stringify({v:1,at:Date.now(),answers:this.size(),questions:bank().length,cards:Object.keys(S.cards).length,on:this.name()})]),'Save progress');this.me.hash=h}
   const own=new Set(Object.values(S.sources).flatMap(s=>s.pics.map(p=>p.id))),pq=[...new Set([...bank(),...Object.values(S.cards)].map(q=>q.pic).filter(i=>i&&!own.has(i)))].sort(),ph=pq.length?await hashOf(pq.join()):'';
   if(ph&&ph!=this.me.pics){await this.put(`${SAVEDIR}/${this.me.dev}-pics.json.gz`,await gz(JSON.stringify({pics:await this.pack(pq)})),'Save pictures');this.me.pics=ph}
   if(P.share!==false)for(const s of Object.values(S.sources)){const v=s.parts+'-'+s.chars+'-'+s.pics.length;if(this.me.files[s.id]==v)continue;const u=await Text.get(s.id),wrap=pics=>gz(JSON.stringify({texts:{[s.id+'-0']:{id:s.id+'-0',src:s.id,units:u}},pics}));let b=await wrap(await this.pack([...new Set(s.pics.map(p=>p.id))]));if(b.size>MAXSEND)b=await wrap({});if(b.size<=MAXSEND)await this.put(`${SAVEDIR}/files/${s.id}.json.gz`,b,'Save a file');this.me.files[s.id]=v}
   this.me.at=Date.now();this.err='';await this.keep();this.list=null;if(asked)say('Progress saved')}
  catch(e){this.err=[401,403,404].includes(e)?'The files key no longer works. Ask for a new one.':'It could not be saved just now. It will try again.';await this.keep().catch(()=>{});if(asked)say(this.err)}this.busy=false;this.draw();if(view=='backup')this.look()},
 // About once an hour while the app is open, and after a block when the last save is old.
 tick(gap=HOUR){if(this.on()&&!this.busy&&!document.hidden&&(this.size()||Object.keys(S.sources).length)&&Date.now()-Math.max(this.me.at,this.tried||0)>gap){this.tried=Date.now();return this.save()}},
 async look(){if(this.list||!Share.key)return;this.list=[];try{const l=arr(await Mail.call('contents/'+SAVEDIR,{key:Share.key,repo:FILESREPO,raw:true})),out=[];for(const x of l.filter(x=>/^[\w-]+\.json$/.test(x.name)).slice(0,12)){const j=JSON.parse(await(await this.get(x.path)).text());out.push({dev:x.name.slice(0,-5),at:Number(j.at)||0,answers:Number(j.answers)||0,questions:Number(j.questions)||0,on:String(j.on||'').slice(0,40)})}this.list=out.sort((a,b)=>b.at-a.at)}catch(e){this.list=e==404?[]:null}this.draw()},
 async restore(dev){if(this.busy)return;this.busy=true;say('Getting your saved progress');try{const d=JSON.parse(await ungz(await this.get(`${SAVEDIR}/${dev}.json.gz`)));if(d.app!='rounds')throw 0;d.texts={};d.pics={};let miss=0;const add=async p=>{const x=JSON.parse(await ungz(await this.get(p)));Object.assign(d.texts,x.texts||{});Object.assign(d.pics,x.pics||{})};
   if(Object.values(d.questions||{}).some(q=>q?.pic))await add(`${SAVEDIR}/${dev}-pics.json.gz`).catch(()=>{});
   for(const s of Object.values(d.sources||{})){if(!okId(s?.id)||S.sources[s.id]&&S.sources[s.id].chars==s.chars){delete d.sources[s?.id];continue}try{await add(`${SAVEDIR}/files/${s.id}.json.gz`);s.parts=1}catch(e){delete d.sources[s.id];miss++}}
   await applyBackup(d);applyLook();if(miss)say(`${plural(miss,'file')} had not been saved. Add ${miss==1?'it':'them'} again.`)}catch(e){say('That save could not be opened. Try again, or choose another one.')}this.busy=false;this.draw()},
 draw(){const e=$('#svb');if(e)e.outerHTML=val(saveBox())}};
const ago=t=>{const m=(Date.now()-t)/6e4;return m<2?'just now':m<60?plural(Math.round(m),'minute')+' ago':m<1440?plural(Math.round(m/60),'hour')+' ago':nice(day(new Date(t)))};
const saveBox=()=>{if(!SITE||!Share.key)return html``;const m=Saves.me||{},l=arr(Saves.list).filter(x=>x.answers||x.questions);return html`<div id="svb" class="note stackv" style="gap:12px"><div class="row sp"><div><b>${Saves.busy?'Saving…':m.at?`Progress saved ${ago(m.at)}`:'Progress not saved yet'}</b>${Saves.err?html`<p class="bad">${Saves.err}</p>`:''}</div><button class="go" data-a="svNow" ${raw(Saves.busy?'disabled':'')}>Save now</button></div>
<label class="c"><input type="checkbox" id="svon" data-c="svOn" ${raw(P.autosave===false?'':'checked')}><span>Save my progress by itself, about once an hour</span></label><p class="small">It goes to the private folder you share with the person who makes your questions, so they could open it.</p>${RN?syncLine():''}
${l.length?html`<details id="svl"><summary>Bring back a save</summary><div class="list" style="margin-top:8px">${l.map(x=>html`<div class="row sp"><span>${nice(day(new Date(x.at)))}, ${plural(x.answers,'answer')}, ${plural(x.questions,'question')} <span class="mute small">${x.dev==m.dev?'This browser':x.on}</span></span><button data-a="svBack" data-id="${x.dev}">Bring back</button></div>`)}</div></details>`:''}</div>`};
A.svNow=()=>Saves.save(true);A.svOn=(e,el)=>{P.autosave=el.checked;Store.prefs();if(el.checked)Saves.tick(0)};
A.svBack=(e,b)=>{if(!okId(b.dataset.id))return;sure('Bring back this save?','What is in it is added here, and replaces older copies of the same questions, cards and settings. Nothing else is removed.','Bring back',()=>Saves.restore(b.dataset.id))};
// Without a key, a reminder to download a backup once there is something to lose.
const backupNote=()=>{const n=bank().reduce((a,q)=>a+q.log.length,0);if(!SITE||Share.key&&P.autosave!==false||n<20||Date.now()-Math.max(P.bkAt||0,P.bkLater||0)<7*864e5)return html``;return html`<div class="note row sp"><div><b>Back up your work</b><p>Your ${n} answers are only in this browser.</p></div><div class="row"><button class="go" data-a="go" data-v="backup">Back up</button><button data-a="bkLater">Remind me next week</button></div></div>`};
A.bkLater=()=>{P.bkLater=Date.now();Store.prefs();render()};
After.backup=()=>{Saves.look()};
if(SITE)setInterval(()=>{if(Store.be&&Saves.me)Saves.tick()},60000);
