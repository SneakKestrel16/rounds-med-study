# Tests question sets from lecture to app: reading files, the blind check, locking, opening, and requests. Needs Node 18+ and make_files.py run once. Ends with ERR [].
import json,mimetypes,os,re,shutil,subprocess,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);T=tempfile.mkdtemp();ROOT=T+'/app';PRIV=T+'/rounds-private';W=PRIV+'/work/'
shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'))
open(ROOT+'/packs/index.json','w').write('{"v":1,"sets":[]}\n') # the sets already sent stay out of the test
def tool(*a,ok=True):
    r=subprocess.run(['node',ROOT+'/tools/rounds.mjs',*a],capture_output=True,text=True,env={**os.environ,'ROUNDS_PRIVATE':PRIV},encoding='utf8')
    assert (r.returncode==0)==ok,(a,r.stdout,r.stderr);return r.stdout+r.stderr
tool('setup');CODE=open(PRIV+'/CODE.txt').read().strip();assert re.fullmatch(r'([A-Z2-9]{4}-){4}[A-Z2-9]{4}',CODE);assert CODE in tool('setup'),'setup must keep the code'
F=HERE+'/files/';print(tool('read',*[F+n for n in('Renal lecture.pptx','Bootcamp heart failure.pdf','Endocrine notes.docx','new.apkg','old.apkg')]).strip())
t=open(W+'Renal lecture/text.md',encoding='utf8').read();assert 'PLA2R story' in t and 'Slide 6' in t;assert len(os.listdir(W+'Renal lecture/images'))==5;assert 'Furosemide' in open(W+'Bootcamp heart failure/text.md',encoding='utf8').read();assert len(os.listdir(W+'Bootcamp heart failure/images'))==4;assert 'Metoprolol 3' in open(W+'new/text.md',encoding='utf8').read()
IM='Renal lecture/images/'+sorted(os.listdir(W+'Renal lecture/images'))[0];PDFIM='Bootcamp heart failure/images/'+sorted(os.listdir(W+'Bootcamp heart failure/images'))[0]
def q(i,**k):return{'exam':'Step 1','system':'Renal','discipline':'Pathology','topic':f'Topic {i}','difficulty':2,'stem':f'A {30+i}-year-old man has <b>edema</b>.','labs':[['Serum albumin','2.0 g/dL']],'lead':'Which is most likely?','choices':['Right','Wrong w','Wrong x','Wrong y','Wrong z'],'answer':0,'why':['yes','no w','no x','no y','no z'],'best':'Because.','versus':['','vs w','vs x','vs y','vs z'],'point':'Learn it.','from':'Slide 2','objective':'','caution':'',**k}
S={'title':'Nephrotic <i>set</i>','from':'Your tutor','section':'Block 2','note':'Good luck','questions':[q(1,image=IM,imageNote='Look here'),q(2,objective='Compare nephritic and nephrotic syndromes'),q(3,image=PDFIM)]}
f=W+'set.json';dump=lambda o,p=f:open(p,'w',encoding='utf8').write(json.dumps(o))
dump({**S,'questions':[q(1,choices=['a','a','b','c','d']),q(2,system='Kidney'),q(3,why=['Choice A is right','b','c','d','e']),q(4,image='../../CODE.txt')]});o=tool('quiz',f,ok=False);assert all(x in o for x in('5 different choices','"system"','by letter','was not found')),o
dump(S);tool('pack',f,ok=False);tool('quiz',f);quiz=open(W+'set.quiz.md',encoding='utf8').read();assert 'Because' not in quiz and 'yes' not in quiz and '"answer"' not in quiz
def answers(**bad):
    s=json.load(open(f,encoding='utf8'));l=[{'n':i+1,'answer':'ABCDE'[x['choices'].index('Right')],'fits':True,'problem':''} for i,x in enumerate(s['questions'])]
    for n,v in bad.items():l[int(n[1:])-1].update(v)
    dump(l,W+'a.json')
answers(q2={'fits':False});assert '2 of 3 passed' in tool('check',f,W+'a.json');tool('pack',f,ok=False);tool('quiz',f);assert 'Question 1\n' not in open(W+'set.quiz.md').read();answers();assert 'Ready to pack' in tool('check',f,W+'a.json')
s=json.load(open(f,encoding='utf8'));k=s['questions'][0]['stem'];s['questions'][0]['stem']=k+' New.';dump(s);assert 'changed since' in tool('pack',f,ok=False);s['questions'][0]['stem']=k;dump(s)
print(tool('pack',f).strip().split('\n')[0]);ID=json.load(open(ROOT+'/packs/index.json'))['sets'][0]['id'];raw=open(f'{ROOT}/packs/{ID}.pack','rb').read();assert b'Nephrotic' not in raw and b'edema' not in raw and 'Nephrotic' not in open(ROOT+'/packs/index.json').read()
H='https://tester.github.io/rounds-med-study/'
dump({'v':1},ROOT+'/settings.json')
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route(H+'**',files);p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));os.makedirs(HERE+'/shots',exist_ok=True);shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png')
    p.goto(H);p.wait_for_selector('#pop >> text=3 new questions ready');shot('pk1');p.click('[data-a=popGo]');p.wait_for_selector('#pkc')
    ev("Store.put('items',{id:'wk',kind:'week',title:'Renal week',start:day(),objs:[{id:'ob1',t:'Compare nephritic and nephrotic syndromes'}],src:null,at:1});render()")
    p.fill('#pkc','WRNG-WRNG-WRNG-WRNG-WRNG');p.press('#pkc','Enter');p.wait_for_selector('text=did not open this set');assert ev('Packs.code')==''
    p.fill('#pkc',CODE.lower().replace('-',' '));p.press('#pkc','Enter');p.wait_for_selector('text=Code saved');shot('pk2');p.click('.go[data-a=setAdd]');p.wait_for_selector('text=3 questions added')
    print(ev("Object.values(S.questions).map(q=>[q.id.slice(-2),secOf(q),q.ch[q.ans],q.why[q.ans],q.vs.filter(x=>x).length,!!q.pic,q.obj.length,q.from])"));assert ev("Object.values(S.questions).every(q=>q.ch[q.ans]=='Right'&&q.why[q.ans]=='yes'&&q.vs[q.ans]=='')");shot('pk3')
    p.click('[data-a=setPlay]');p.wait_for_selector('.vig');shot('pk4');assert ev("$('#exam img[data-pic]').naturalWidth")>100;ev("Exam.a().pick=Exam.q().ans;A.xsubmit();Exam.close()")
    ev("Store.del('questions',Object.keys(S.questions).find(k=>!S.questions[k].log.length));render()");p.click('text=Restore deleted');p.wait_for_selector('text=1 question added');assert ev("[bank().length,allLogs().length]")==[3,1]
    # any number can be typed, and the button works on the first press
    p.fill('#rsn','17');assert '**17' in ev("decodeURIComponent($('#rsgo').href)").replace('Questions:** ','**');p.fill('#rsn','900');assert 'Questions:** 200' in ev("decodeURIComponent($('#rsgo').href)");p.fill('#rsn','10')
    ev("location.hash='practice'");p.wait_for_selector('#pfn');p.fill('#pfn','2');assert p.inner_text('#pfgo')=='Start 2 questions';p.click('#pfgo');p.wait_for_selector('.vig');assert ev('Exam.s.ids.length')==2;ev('Exam.close()');p.fill('#mkn','7');assert p.inner_text('#mkgo')=='Write 7 questions' and ev('T.make.n')==7;p.fill('#mkn','1');assert p.inner_text('#mkgo')=='Write 1 question';ev("location.hash='sets'");p.wait_for_selector('#rst')
    p.fill('#rst','Cushing & Addison');p.check('#rkwk');p.check('#rsf');u=p.get_attribute('#rsgo','href');print(u[:150]);assert u.startswith('https://github.com/tester/rounds-private/issues/new?title=Questions%3A%20Cushing%20%26%20Addison') and 'Compare%20nephritic' in u and 'Lecture%20files' in u
    ev("location.hash='assist'");p.wait_for_selector('#rqt');p.fill('#rqt','Dark theme');assert '/tester/rounds-private/issues/new?title=App%20change%3A%20Dark%20theme' in p.get_attribute('#rqgo','href')
    # the owner's settings: message, hidden pages, request forms
    dump({'v':1,'message':'New <b>renal</b> set','at':7,'hide':['ecg','papers','rotations','programs','today','nope'],'requests':False},ROOT+'/settings.json');ev("location.hash='today'");p.reload();p.wait_for_selector('text=New <b>renal</b> set');m=p.inner_text('nav');assert 'ECG' not in m and 'Career' not in m and 'Today' in m and 'Acid-base' in m,m;shot('ow1')
    p.click('[data-a=ownerOk]');assert not p.locator('[data-a=ownerOk]').count();ev("location.hash='sets'");p.wait_for_selector('[data-a=rsText].go');assert not p.locator('#rsgo').count();ev("location.hash='assist'");p.wait_for_selector('#rqt');assert not p.locator('#rqgo').count() and p.locator('[data-a=rqCopy]').count();ev("location.hash='ecg'");p.wait_for_selector('h1:has-text("ECG")')
    os.remove(ROOT+'/settings.json');ev('Store.settle()');ev("location.hash='today'");p.reload();p.wait_for_selector('nav a');p.wait_for_timeout(300);errs[:]=[e for e in errs if '404' not in e];assert 'ECG' not in p.inner_text('nav') and not p.locator('[data-a=ownerOk]').count();dump({'v':1},ROOT+'/settings.json');p.reload();p.wait_for_selector('nav a:has-text("ECG")');assert 'Career' in p.inner_text('nav')
    ev('Store.settle()');p.wait_for_timeout(200);p.reload();p.wait_for_selector('nav a');p.wait_for_timeout(400);assert ev("[Packs.code.length,Packs.fresh().length]")==[20,0];ev("location.hash='backup'");p.wait_for_timeout(100)
    with p.expect_download() as d:p.click('[data-a=bkOut]')
    x=open(d.value.path(),encoding='utf8').read();assert CODE.replace('-','') not in x and CODE not in x
    bad=bytearray(raw);bad[-5]^=1;open(f'{ROOT}/packs/{ID}.pack','wb').write(bad);assert 'did not open' in ev(f"openSet('{ID}').catch(e=>e)")
    # patients in a set: checked blind, locked, added and seen, with everything that needs Claude switched off
    P=json.loads(subprocess.run(['node','-e',"const s=require('fs').readFileSync('js/patients.js','utf8').replace(/^'use strict';/,'');console.log(JSON.stringify(Function(s+';return PATIENTS')()))"],cwd=ROOT,capture_output=True,text=True).stdout);g=W+'pts.json';mk=lambda **k:{**{x:y for x,y in P[4].items() if x!='id'},'title':'Breathless <b>','name':'New Person',**k}
    dump({'title':'P','cases':[mk(a={**P[4]['a'],'h.nope':'x'}),mk(opening='I think I have a pulmonary embolism'),mk(ddx=[{'name':'PE','why':'x'},{'name':'Asthma','why':'x'}])]},g);o=tool('quiz',g,ok=False);assert all(x in o for x in('h.nope','gives the diagnosis away','would be graded as the right')),o
    dump({'title':'New patients','cases':[mk(),mk(name='Second')]},g);assert '2 to check' in tool('quiz',g);z=open(W+'pts.quiz.md',encoding='utf8').read();assert 'embol' not in z.lower() and 'apixaban' not in z and 'Tokyo' in z
    dump([{'patient':1,'dx':'PE','problem':''},{'patient':2,'dx':'pneumonia','problem':''}],W+'b.json');assert '1 of 2 passed' in tool('check',g,W+'b.json');tool('pack',g,ok=False);dump([{'patient':2,'dx':'lung clot','problem':''}],W+'b.json');assert 'Ready to pack' in tool('check',g,W+'b.json');assert '2 patients' in tool('pack',g);assert json.load(open(ROOT+'/packs/index.json'))['sets'][1]['c']==2
    dump({'v':1,'claude':False},ROOT+'/settings.json');ev('Store.settle()');ev("location.hash='today'");p.reload();p.wait_for_selector('#pop >> text=2 new patients ready');assert not p.locator('main [data-a=setAdd]').count();shot('pk5');p.click('[data-a=popNo]');assert not p.locator('#pop').count();ev('Packs.check()');p.wait_for_timeout(200);assert not p.locator('#pop').count();ev('Packs.later=false;pop()')
    with p.expect_event('load'):p.click('[data-a=popGo]')
    p.wait_for_selector('main >> text=New patients');assert ev('Packs.fresh().length')==0 and not p.locator('#pop').count()
    # it appears by itself while the app is open, and never over a question block
    ev("Packs.later=true");ix=json.load(open(ROOT+'/packs/index.json'));dump({'v':1,'sets':ix['sets']+[{'id':'20991231-zzzz','n':4}]},ROOT+'/packs/index.json');ev("Exam.start({ids:[Object.keys(S.questions)[0]],mode:'tutor',name:'x'})");ev('Packs.check()');p.wait_for_selector('#pop',state='attached');assert ev("document.elementFromPoint($('#pop').getBoundingClientRect().left+20,$('#pop').getBoundingClientRect().top+20).closest('#exam')!=null");ev('Exam.close()');p.wait_for_selector('#pop >> text=4 new questions ready');shot('pk8');dump(ix,ROOT+'/packs/index.json');ev('Packs.check()');p.wait_for_selector('#pop',state='detached')
    ev("location.hash='patient'");p.wait_for_selector('text=8 patients waiting');assert 'Breathless <b>' in p.inner_text('main');p.click('[data-a=csGo] >> nth=6');p.fill('#cssay','recent flights?');p.press('#cssay','Enter');p.wait_for_selector('text=Tokyo');ev('csQuit()')
    ev("location.hash='sets'");p.click('[data-a=rsKind][data-v="App change"]');p.fill('#rso','Bigger text');assert 'App%20change%3A%20Bigger%20text' in p.get_attribute('#rsgo','href')
    # requests sent from inside the app with a sending key, and what comes back
    K='github_pat_'+'A1b2C3d4_'*5;sent=[];st={'code':200};box=[{'title':'Questions: Old','state':'closed','created_at':'2026-12-20T10:00:00Z','url':'u1'}]
    def api(r):
        q=r.request;h={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
        if q.method=='OPTIONS':return r.fulfill(status=204,headers=h)
        if '/rounds-files/' in q.url:return r.fulfill(status=404,headers=h,json={})
        assert q.headers['authorization']=='Bearer '+K and '/repos/tester/rounds-private/issues' in q.url,q.url
        if st['code']!=200:return r.fulfill(status=st['code'],headers=h,json={})
        if q.method=='POST':sent.append(q.post_data_json);box.insert(0,{'title':sent[-1]['title'],'state':'open','created_at':'2026-12-26T10:00:00Z','url':'u%d'%(9+len(sent))});return r.fulfill(status=201,headers=h,json={'number':1})
        r.fulfill(headers=h,json=[{'issue_url':'u1','body':'Ready <b>now</b>'}] if 'comments' in q.url else box)
    c.route('https://api.github.com/**',api);ev("location.hash='today'");ev("location.hash='sets'");p.wait_for_selector('[data-a=rsText]');shot('pk6')
    ev("()=>{navigator.share=async o=>{window.__sh=o.text}}");p.fill('#rso','Bigger text');p.click('[data-a=rsText]');assert ev('__sh')=='App change: Bigger text'
    p.click('text=Add a key you were sent');st['code']=401;p.fill('#pkc',K);p.press('#pkc','Enter');p.wait_for_selector('text=no longer works');assert ev('Mail.key')=='';st['code']=200;p.fill('#pkc',CODE+'  '+K);p.press('#pkc','Enter');p.wait_for_selector('[data-a=rsSend]');assert ev('Packs.code').replace('-','')==CODE.replace('-','')
    p.wait_for_selector('text=Ready <b>now</b>');p.fill('#rso','Bigger <text>');p.click('[data-a=rsSend]');p.wait_for_selector('text=App change: Bigger <text>');assert sent==[{'title':'App change: Bigger <text>','body':'Bigger <text>'}] and p.input_value('#rso')=='';shot('pk7')
    st['code']=500;p.fill('#rso','keep me');p.click('[data-a=rsSend]');p.wait_for_selector('text=could not take it');assert p.input_value('#rso')=='keep me' and len(sent)==1;st['code']=200
    ev("location.hash='sets'");p.click('[data-a=rsKind][data-v=Questions]');p.fill('#rst','Heart');p.fill('#rsn','17');p.fill('#rso','');p.click('[data-a=rsSend]');p.wait_for_selector('text=Questions: Heart');assert '**Questions:** 17' in sent[-1]['body']
    # reporting a question: his words, the kind of problem, the whole question and his pick; typing is kept when sending fails
    ev("Exam.start({ids:[bank()[0].id],mode:'tutor',name:'r'})");assert not p.locator('[data-a=xreport]').count();ev("Exam.a().pick=(Exam.q().ans+1)%5;A.xsubmit()");p.click('[data-a=xreport]');p.click('#repgo');p.wait_for_selector('text=or choose a kind of problem');p.click('[data-a=repWhy] >> nth=1');p.fill('#repn','Both fit <b>here</b>\nsee slide 4');shot('pk11');k=len(sent);st['code']=500;p.click('#repgo');p.wait_for_selector('text=could not take it');assert 'slide 4' in p.input_value('#repn') and len(sent)==k;st['code']=200;p.click('#repgo');p.wait_for_selector('text=Reported')
    r=sent[-1];assert r['title'].startswith('Report: ') and r['body'].startswith('**What is wrong:** Two answers fit\n\n> Both fit <b>here</b>\n> see slide 4') and '(marked right)' in r['body'] and '(picked)' in r['body'] and ev('Exam.q().stem') in r['body'] and len(sent)==k+1,r
    p.click('[data-a=xreport]');p.wait_for_selector('text=You reported it on');p.click('#modal [data-a=close]');ev("(()=>{const k=Mail.key;Mail.key='';window.__k=k})()");ev("()=>{navigator.share=async o=>{window.__sh=o.text}}");p.click('[data-a=xreport]');p.fill('#repn','typo');p.click('#repgo');p.wait_for_selector('#modal',state='hidden');assert ev('__sh').startswith('Report: ') and 'typo' in ev('__sh') and '**' not in ev('__sh');ev('Mail.key=__k;Exam.close()')
    # uploaded files go to the owner with a second key, into folders named like the blocks and weeks
    K2='github_pat_'+'Z9y8X7w6_'*5;put=[];bk={};bkn=[];fx={'code':201,'taken':set()}
    def files2(r):
        import base64
        from urllib.parse import unquote
        q=r.request;h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
        if q.method=='OPTIONS':return r.fulfill(status=204,headers=h)
        if q.headers['authorization']!='Bearer '+K2:return r.fulfill(status=404,headers=h,json={})
        path=unquote(q.url.split('/contents/')[1].split('?')[0])
        if path.startswith('.backup'):
            if fx.get('down'):return r.fulfill(status=fx['down'],headers=h,json={})
            if q.method=='PUT':
                j=q.post_data_json;old=bk.get(path)
                if old and j.get('sha')!=old[1]:return r.fulfill(status=422,headers=h,json={})
                bk[path]=(base64.b64decode(j['content']),'s%d'%len(bkn));bkn.append(path);return r.fulfill(status=201,headers=h,json={})
            if path in bk:assert 'raw' in q.headers['accept'];return r.fulfill(headers=h,body=bk[path][0])
            l=[{'name':k[len(path)+1:],'path':k,'sha':v[1]} for k,v in bk.items() if k.startswith(path+'/') and '/' not in k[len(path)+1:]];return r.fulfill(headers=h,json=l) if l else r.fulfill(status=404,headers=h,json={})
        if q.method=='GET':return r.fulfill(headers=h,json={'name':'README.md'})
        if fx['code']!=201:return r.fulfill(status=fx['code'],headers=h,json={})
        if path in fx['taken']:return r.fulfill(status=422,headers=h,json={})
        fx['taken'].add(path);put.append((path,base64.b64decode(q.post_data_json['content'])));r.fulfill(status=201,headers=h,json={})
    c.route('https://api.github.com/repos/tester/rounds-files/**',files2)
    def wf(x):
        for _ in range(100):
            if ev(x):return
            p.wait_for_timeout(60)
        raise Exception(x)
    ev("()=>{Store.put('items',{id:'bk',kind:'dir',t:'block',name:'Block 2: Renal?',up:'',open:true,at:1});Store.put('items',{...S.items.wk,up:'bk'})}");ev("location.hash='library'");p.wait_for_selector('.drop');assert not p.locator('#shl').count();p.set_input_files('#lf',HERE+'/files/Endocrine notes.docx');p.wait_for_selector('text=Added Endocrine');assert put==[];ev('Store.settle()');p.wait_for_timeout(200);p.reload();wf("window.document.querySelector('#nav a')&&typeof P=='object'&&Object.keys(S.sources).length==1")
    ev("location.hash='sets'");p.click('text=Add a key you were sent');p.fill('#pkc',f'{CODE} {K} {K2}');p.press('#pkc','Enter');p.wait_for_selector('[data-a=fkeyForget]');ev("location.hash='library'");assert ev('[Share.key.length>20,Mail.key.length>20,Share.key!=Mail.key]')==[True]*3;p.wait_for_selector('#shon');wf("Object.values(S.sources)[0].sent?.path");assert put[0][0]=='Endocrine notes.md' and b'Original file: Endocrine notes.docx' in put[0][1],put
    ev("()=>{Store.put('items',{id:'fb',kind:'dir',t:'block',f:1,name:'Block 2: Renal?',up:'',open:true,at:1});Store.put('items',{id:'fw',kind:'dir',t:'week',f:1,name:'Renal week',up:'fb',open:true,at:1});render()}");p.select_option('#ldir','fw');p.set_input_files('#lf',HERE+'/files/Endocrine notes.docx');wf("Object.values(S.sources).filter(s=>s.sent).length==2");assert put[1]==('Block 2 Renal/Renal week/Endocrine notes.docx',open(HERE+'/files/Endocrine notes.docx','rb').read());shot('pk9')
    p.set_input_files('#lf',HERE+'/files/Endocrine notes.docx');wf("Object.values(S.sources).filter(s=>s.sent).length==3");assert re.fullmatch(r'Block 2 Renal/Renal week/Endocrine notes \(\w{4}\)\.docx',put[2][0]),put[2][0]
    p.uncheck('#shon');p.set_input_files('#lf',HERE+'/files/Endocrine notes.docx');wf("Object.keys(S.sources).length==4");p.wait_for_timeout(300);assert len(put)==3 and ev("Object.values(S.sources).filter(s=>s.sent?.off).length")==1;p.check('#shon');assert ev('Share.past(true)')==0,'a file added with the box off must wait for the button';fx['code']=404;p.click('[data-a=shareAll]');p.wait_for_selector('text=no longer works');fx['code']=201;p.click('[data-a=shareAll]');wf("Object.values(S.sources).every(s=>s.sent?.path)");assert len(put)==4
    assert ev("['CON','a/b:c','..','x. ','','\u202egnp'].map(safeName)")==['CON_','a b c','File','x','File','gnp']
    r=ev("(()=>{T.sets.kind='Questions';T.sets.pl=['wk'];T.sets.src=[Object.keys(S.sources)[1]];return askText()})()");assert '**Place:** Block 2: Renal? / Renal week' in r and '**Files:** Block 2 Renal/Renal week/Endocrine notes.docx' in r,r;ev("Object.assign(T.sets,{pl:[],src:[]})");errs[:]=[e for e in errs if ' 404' not in e and ' 422' not in e];ev("location.hash='sets'")
    # progress saves itself, only when something changed, and comes back in an empty browser with files, pictures and settings
    import gzip
    wf('!Saves.busy&&Saves.me.at>0');dev=ev('Saves.me.dev');m=json.loads(gzip.decompress(bk[f'.backup/{dev}.json.gz'][0]));assert len(m['questions'])==ev('bank().length') and 'github_pat' not in json.dumps(m) and CODE.replace('-','') not in json.dumps(m);assert f'.backup/{dev}-pics.json.gz' in bk
    ev('Saves.save()');wf('!Saves.busy');n0=len(bkn);ev('Saves.save()');wf('!Saves.busy');assert len(bkn)==n0,bkn[n0:];ev("Store.put('questions',{...bank()[0],mynote:'hello'})");ev("location.hash='backup'");p.wait_for_selector('[data-a=svNow]');p.click('[data-a=svNow]');p.wait_for_selector('text=Progress saved just now');assert bkn[n0:]==[f'.backup/{dev}.json.gz',f'.backup/{dev}.json'];shot('pk10')
    ev("Store.put('questions',{...bank()[0],mynote:'x'})");fx['down']=500;p.click('[data-a=svNow]');p.wait_for_selector('text=It will try again');fx['down']=0;p.click('[data-a=svNow]');wf("!Saves.busy&&!Saves.err");assert ev('Saves.tick()')is None
    c2=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c2.route(H+'**',files);c2.route('https://api.github.com/**',api);c2.route('https://api.github.com/repos/tester/rounds-files/**',files2);p2=c2.new_page();e2=p2.evaluate;p2.on('pageerror',lambda e:errs.append(str(e)));p2.goto(H+'#sets');p2.wait_for_selector('#pkc');p2.fill('#pkc',f'{CODE} {K2}');p2.press('#pkc','Enter');p2.wait_for_selector('[data-a=fkeyForget]');p2.wait_for_timeout(500);assert e2('Saves.me.dev')!=dev and len([k for k in bk if k.endswith('.json')])==1 # an empty browser saves nothing
    e2("location.hash='backup'");p2.click('text=Bring back a save');p2.click('[data-a=svBack]');p2.click('#modal [data-a=yes]');p2.wait_for_selector('text=restored');p2.wait_for_timeout(300)
    same='[bank().length,allLogs().length,Object.keys(S.sources).length,Object.keys(S.items).length,bank().find(q=>q.mynote)?.mynote]';assert e2(same)==ev(same),(e2(same),ev(same));assert e2("Promise.all(Object.keys(S.sources).map(i=>Text.get(i).then(u=>u[0].text.length>10))).then(l=>l.every(x=>x))") and e2("Promise.all(bank().filter(q=>q.pic).map(q=>Pics.blob(q.pic))).then(l=>l.length>0&&l.every(x=>x&&x.size>100))")
    e2('Store.settle()');p2.wait_for_timeout(200);p2.reload();p2.wait_for_selector('#nav a');assert e2(same)==ev(same);p2.close();errs[:]=[e for e in errs if ' 500' not in e and ' 404' not in e and ' 422' not in e]
    ev("location.hash='sets'")
    ev('Store.settle()');p.wait_for_timeout(200);p.reload();p.wait_for_selector('[data-a=rsSend]');ev("location.hash='backup'")
    with p.expect_download() as d:p.click('[data-a=bkOut]')
    assert 'github_pat' not in open(d.value.path(),encoding='utf8').read();ev("location.hash='sets'");i0=ev('Object.keys(P.packInfo)[0]');p.select_option('#sp'+i0,'wk');assert ev(f"bank().filter(q=>q.id.startsWith('p{i0}-')).every(q=>q.pl[0]=='wk')");ev("location.hash='sets'");p.click('[data-a=keyForget]');p.wait_for_selector('[data-a=rsText]')
    errs[:]=[e for e in errs if ' 401' not in e and ' 500' not in e and ' 404' not in e];p.set_viewport_size({'width':375,'height':667});ev("location.hash='sets'");p.wait_for_timeout(150);assert ev('document.documentElement.scrollWidth-innerWidth')<=0
    # a set that names its place lands there
    dump({**S,'title':'Placed','place':'block 2: renal? / Renal week','questions':[q(1)]});tool('quiz',f);answers();tool('check',f,W+'a.json');tool('pack',f);ev('Packs.check()');p.wait_for_selector('#pop');ev("A.setAdd(null,{dataset:{}})");wf("Object.values(P.packInfo).some(x=>x.t=='Placed')");assert ev("bank().filter(q=>q.pl?.[0]=='wk'&&q.from.startsWith('Placed')).length")==1
    # a corrected question takes the old one's place: history, notes, mark and week stay, and a pick that was right all along counts as right
    F=ev("bank().find(q=>q.pic).id");ev("(()=>{const q=S.questions['%s'],w=q.ch.indexOf('Wrong y');Store.put('questions',{...q,log:[{t:1,c:w,ok:false,sec:5,m:'tutor'},{t:2,c:q.ans,ok:true,sec:5,m:'tutor'}],flag:true,mynote:'mine',pl:['wk'],rep:{at:1,why:'x',note:''}});Store.put('sets',{id:'hist',kind:'set',name:'H',mode:'tutor',ids:[q.id],a:{[q.id]:{pick:w,out:[q.ans],hl:[[0,3]],sec:5,done:true,logged:true,ord:[4,3,2,1,0]}},left:null,at:1,i:0,over:true})})()"%F)
    fx1=q(1);fx1.update(replaces=F,stem='Corrected stem',choices=['Wrong y','Right','Wrong w','New one','Wrong z'],topic='Topic 1b');n1=ev('bank().length');dump({'title':'F','questions':[{**fx1,'replaces':'../x'}]});assert 'must be the id' in tool('quiz',f,ok=False);dump({'title':'Fix: T','questions':[fx1]});tool('quiz',f);sx=json.load(open(f));dump([{'n':1,'answer':'ABCDE'[sx['questions'][0]['answer']],'fits':True,'problem':''}],W+'a.json');tool('check',f,W+'a.json');tool('pack',f);e=json.load(open(ROOT+'/packs/index.json'))['sets'][-1];assert e['x']==1 and e['n']==0,e
    ev('Packs.check()');p.wait_for_selector('#pop >> text=1 corrected question ready');r=ev("A.setAdd(null,{dataset:{}})");p.wait_for_selector('text=1 corrected question added');z=ev(f"S.questions['{F}']");assert ev('bank().length')==n1 and z['stem']=='Corrected stem' and z['ch'][z['ans']]=='Wrong y' and [l['ok'] for l in z['log']]==[True,False] and z['flag'] and z['mynote']=='mine' and z['pl']==['wk'] and 'rep' not in z and z['pic'],z
    ev('Exam.open(S.sets.hist)');p.wait_for_selector('text=Your answer, and it is right');p.wait_for_selector('text=Corrected on');ev("Exam.close();location.hash='sets'");p.wait_for_timeout(200);assert 'Fix: T' not in p.inner_text('main')
    # suggested matches: only ids are locked, they open as suggestions, and nothing is linked before he approves
    dump({'links':{'a b':'x'}},W+'l.json');assert 'must pair' in tool('links',W+'l.json',ok=False);dump({'links':{F:''}},W+'l.json');assert 'nothing to send' in tool('links',W+'l.json',ok=False)
    ev("Store.put('questions',{...S.questions['%s'],obj:[],source:undefined});const w=S.items.wk;if(!w.objs.some(o=>o.id=='ob1'))Store.put('items',{...w,objs:[...w.objs,{id:'ob1',t:'Compare nephritic and nephrotic syndromes'}]})"%F);dump({'links':{F:'ob1','nope':'ob1'}},W+'l.json');assert 'Locked 2' in tool('links',W+'l.json');assert json.load(open(ROOT+'/packs/index.json'))['sets'][-1]['m']==2
    ev('Packs.check()');p.wait_for_selector('#pop >> text=2 suggested matches ready');ev("A.setAdd(null,{dataset:{}})");p.wait_for_selector('#modal >> text=Picked by Claude');assert ev(f"P.matches['{F}']")=='ob1' and ev(f"S.questions['{F}'].obj.length")==0 and ev('Packs.fresh().length')==0;p.click('#mtgo');p.wait_for_selector('text=linked');assert ev(f"S.questions['{F}'].obj[0]")=='ob1'
    if p.locator('#modal [data-a=close]').count():p.locator('#modal [data-a=close]').first.click()
    # sources sent after a set was posted: they show on questions already here, and wait for ones added later
    dump({'refs':{F:{'t':'x','u':'http://a'}}},W+'l.json');assert 'must pair' in tool('links',W+'l.json',ok=False);dump({'refs':{F:{'t':'Late <i>guideline</i>, 2024','u':'https://pubmed.ncbi.nlm.nih.gov/2/'},'later-1':{'t':'Named only'}}},W+'l.json');assert 'Locked 2 sources' in tool('links',W+'l.json');ev('Packs.check()');p.wait_for_selector('#pop >> text=2 sources ready');ev("A.setAdd(null,{dataset:{}})");p.wait_for_selector('text=2 sources added')
    assert ev(f"refOf(S.questions['{F}'])")=={'t':'Late <i>guideline</i>, 2024','u':'https://pubmed.ncbi.nlm.nih.gov/2/'} and ev("[refOf({id:'later-1'}).t,refOf({id:'no-such'})??null,Packs.fresh().length]")==['Named only',None,0];ev("(()=>{const i=Packs.sets.find(s=>s.r).id;P.refs={};P.refIn=[];P.packInfo={...P.packInfo,[i]:{t:'Question set',n:0,c:0}}})()");assert ev('Packs.fresh().length')==1,'an older open page swallowed the sources';ev("A.setAdd(null,{dataset:{}})");wf("P.refs['later-1']&&!Packs.busy");assert ev("[Packs.fresh().length,Packs.sets.filter(s=>s.r&&P.packInfo[s.id]).length]")==[0,0];ev('Store.settle()');p.wait_for_timeout(150);p.reload();wf("window.document.querySelector('#nav a')&&typeof P=='object'&&!!P.refs");assert ev("P.refs['later-1'].t")=='Named only'
    ev(f"Exam.start({{ids:['{F}'],mode:'tutor',name:'r'}});Exam.a().pick=0;A.xsubmit()");p.wait_for_selector('.src a');assert p.get_attribute('.src a','href')=='https://pubmed.ncbi.nlm.nih.gov/2/' and '<i>' in p.inner_text('.src');ev('Exam.close()')
    # a source and its address travel with a question; a bad address stops the set
    dump({**S,'title':'Src','questions':[{**q(1),'source':'A guideline, 2024','sourceUrl':'http://x'}]});assert 'full https' in tool('quiz',f,ok=False);dump({**S,'title':'Src','questions':[{**q(1),'source':'A guideline, 2024','sourceUrl':'https://pubmed.ncbi.nlm.nih.gov/1/'}]});tool('quiz',f);answers();tool('check',f,W+'a.json');tool('pack',f);ev('Packs.check()');p.wait_for_selector('#pop');ev("A.setAdd(null,{dataset:{}})");wf("bank().some(q=>q.ref?.t=='A guideline, 2024'&&q.ref.u=='https://pubmed.ncbi.nlm.nih.gov/1/')")
    # deleting a set: by him, with Undo, and everywhere by the owner, but not in the middle of a block
    gi=ev("Object.keys(P.packInfo).find(i=>P.packInfo[i].t=='Placed')");n2=ev('bank().length');p.click(f'[data-a=setDrop][data-id="{gi}"]');p.click('#modal [data-a=yes]');assert ev('bank().length')==n2-1;p.click('#toast >> text=Undo');assert ev('bank().length')==n2
    ix=json.load(open(ROOT+'/packs/index.json'));dump({**ix,'sets':[x for x in ix['sets'] if x['id']!=gi],'gone':[gi,'../x']},ROOT+'/packs/index.json');ev("Exam.start({ids:[bank().find(q=>q.id.startsWith('p%s')).id],mode:'tutor',name:'g'})"%gi);ev('Packs.check()');p.wait_for_timeout(300);assert ev('bank().length')==n2;ev('Exam.close();Packs.check()');p.wait_for_selector('text=was removed by the person');assert ev('bank().length')==n2-1 and ev(f"!P.packInfo['{gi}']&&!P.packs.includes('{gi}')")
    print('ERR',errs);b.close()
shutil.rmtree(T,ignore_errors=True)
