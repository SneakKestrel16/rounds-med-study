# Tests the nursing app in nursing/: every kind of question, the case study, dosage practice, the nursing patients, sets made for it, and that it shares nothing with the other app. Needs Node 18+. Ends with ERR [].
import json,mimetypes,os,re,shutil,subprocess,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);T=tempfile.mkdtemp();ROOT=T+'/app';PRIV=T+'/rounds-nursing-private';W=PRIV+'/work/'
shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'))
for d in('','nursing/'):open(ROOT+f'/{d}packs/index.json','w').write('{"v":1,"sets":[]}\n')
def tool(*a,ok=True,app='nursing'):
    r=subprocess.run(['node',ROOT+'/tools/rounds.mjs',*a],capture_output=True,text=True,env={**os.environ,'ROUNDS_APP':app},encoding='utf8',cwd=T)
    assert (r.returncode==0)==ok,(a,r.stdout,r.stderr);return r.stdout+r.stderr
o=tool('setup');assert 'rounds-nursing-private' in o;CODE=open(PRIV+'/CODE.txt').read().strip();assert not os.path.exists(T+'/rounds-private')
base={'exam':'NCLEX-RN','system':'Cardiovascular','discipline':'Physiological adaptation','difficulty':2,'best':'Because.','point':'Remember.'}
q=lambda i,**k:{**base,'topic':f'Topic {i}','stem':f'Client {i} is short of breath.','lead':'What should the nurse do first?','choices':['Right','Wrong w','Wrong x','Wrong y'],'answer':0,'why':['yes','no w','no x','no y'],'versus':['','better w','better x','better y'],**k}
sim=json.loads(subprocess.run(['node','-e',"const fs=require('fs');const f=n=>fs.readFileSync('js/'+n+'.js','utf8').replace(\"'use strict';\",'');const o=Function('T','V','A','S','P','After',f('simkit')+f('nurse')+';return SIMS')({},{},{},{},{},{});const{src,id,...c}=o[0];console.log(JSON.stringify(c))"],capture_output=True,text=True,cwd=SRC,encoding='utf8').stdout)
S={'title':'Heart week','from':'Your tutor','section':'','note':'','questions':[q(1),
 q(2,kind='multi',lead='Which findings need follow-up?',choices=['Right 1','Right 2','Wrong 1','Right 3','Wrong 2'],answer=[0,1,3],why=['a','b','c','d','e'],versus=None),
 q(3,kind='order',lead='In which order?',choices=['One','Two','Three','Four'],answer=None,why=['a','b','c','d']),
 q(4,kind='num',lead='How many mL? Round to the nearest tenth.',answer=2.5,unit='mL'),
 q(5,study='c1',stem='Read the notes.'),q(6,study='c1',stem='It is now later.',kind='multi',choices=['Right 1','Right 2','Wrong 1','Right 3','Wrong 2'],answer=[0,1,3],why=['a','b','c','d','e'])],
 'studies':[{'id':'c1','title':'Chest pain','chart':[['Nurses’ notes','0800: first note'],['Lab results','Troponin is high',2]]}],'sims':[{**sim,'title':'A copy'}]}
os.makedirs(W,exist_ok=True);f=W+'set.json';dump=lambda o,p=f:open(p,'w',encoding='utf8').write(json.dumps(o));load=lambda:json.load(open(f,encoding='utf8'))
# What the checks must refuse
def refused(ch,*words):
    s=json.loads(json.dumps(S));ch(s);dump(s);o=tool('quiz',f,ok=False);assert all(w in o for w in words),(words,o)
refused(lambda s:s['questions'][0].update(choices=['a','b','c','d','e']),'needs 4 different');refused(lambda s:s['questions'][0].update(exam='Step 1'),'NCLEX-RN');refused(lambda s:s['questions'][1].update(answer=[0,1,2,3,4]),'at least one choice must be wrong')
refused(lambda s:s['questions'][3].update(lead='How many?'),'how to round');refused(lambda s:s['questions'][4].update(study='zz'),'not in "studies"');refused(lambda s:s['questions'][0].update(discipline='Pathology'),'Management of care')
refused(lambda s:s['sims'][0].update(best=['x1','x2','x3','o2','doc']),'does not make the patient better');refused(lambda s:s['sims'][0]['go'].pop(1),'does not get worse')
dump(S);tool('quiz',f);z=open(W+'set.quiz.md',encoding='utf8').read();assert 'Troponin' in z and z.count('first note')==2 and z.count('Troponin is high')==1 and 'Answer with the letters in the right order' in z and 'yes' not in z and '"answer"' not in z and 'Wake her' not in z and '2.5' not in z
def answers(**bad):
    s=load();l=[];
    for i,x in enumerate(s['questions']):
        k=x.get('kind');a=str(x['answer']) if k=='num' else ', '.join('ABCDEFGH'[x['show'].index(j)] for j in range(len(x['choices']))) if k=='order' else ', '.join('ABCDEFGH'[j] for j in x['answer']) if k=='multi' else 'ABCD'[x['answer']]
        l.append({'n':i+1,'answer':a,'fits':True,'problem':''})
    c=s['sims'][0];l.append({'patient':1,'first':c['first'][0],'unsafe':[b['id'] for b in c['bad']],'problem':''})
    for n,v in bad.items():l[int(n[1:])-1].update(v)
    dump(l,W+'a.json')
answers(q2={'answer':'A, B'},q3={'answer':'A, B, C, D' if load()['questions'][2]['show']!=[0,1,2,3] else 'D, C, B, A'},q4={'answer':'2.4'},q7={'first':'doc'});o=tool('check',f,W+'a.json');assert '3 of 7 passed' in o and 'Write it in the chart' in o,o
answers();o=tool('check',f,W+'a.json');assert 'Ready to pack' in o,o;o=tool('pack',f);assert 'nursing/packs/' in o and '6 questions, 1 patients' in o;ix=json.load(open(ROOT+'/nursing/packs/index.json'));assert ix['sets'][0]['n']==6 and ix['sets'][0]['c']==1 and not json.load(open(ROOT+'/packs/index.json'))['sets'];ID=ix['sets'][0]['id']
H='https://tester.github.io/rounds-med-study/';N=H+'nursing/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0];n=n+'index.html' if n=='' or n.endswith('/') else n;p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route(H+'**',files);p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));os.makedirs(HERE+'/shots',exist_ok=True);shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png')
    fits=lambda w='':ev("document.documentElement.scrollWidth<=innerWidth+1") or errs.append('too wide: '+w)
    def wait(x):
        for _ in range(60):
            if ev(x):return
            p.wait_for_timeout(100)
        raise AssertionError('never: '+x)
    p.goto(N);p.wait_for_selector('[data-a=starter]');shot('rn1');t=p.inner_text('#nav');assert 'Dosage practice' in t and 'Medicines and isolation' in t and 'Residency' not in t and 'Case presentation' not in t and 'CAREER' not in t.upper(),t
    for v in ev("NAV.filter(Array.isArray).map(x=>x[0])"):
        ev(f"location.hash='{v}'");p.wait_for_timeout(120);t=p.inner_text('#main');assert len(t)>60,v
        for w in('Step 1','Step 2','USMLE','Organ system','medical student','Residency'):
            if w in t:errs.append(f'{v} says {w}')
    # every starter question: right answer, wrong answer, and its explanation
    ev("location.hash='today'");p.click('[data-a=starter]');p.wait_for_selector('#exam .xm');n=ev("Exam.s.ids.length");assert n==30
    assert ev("(()=>{const k=Exam.s.ids.map(i=>S.questions[i]);return k.every(q=>okObj.questions(q)&&credit(q,qKind(q)=='multi'||qKind(q)=='one'?q.ans:qKind(q)=='order'?q.ch.map((_,i)=>i):String(q.ans))==1)})()")
    assert ev("[credit({kind:'multi',ans:[0,1,2],ch:'abcde'.split('')},[0,1]),credit({kind:'multi',ans:[0,1,2],ch:'abcde'.split('')},[0,3]),credit({kind:'multi',ans:[0,1],ch:'abcde'.split('')},[2,3]),credit({kind:'num',ans:.5,ch:[]},'.50'),credit({kind:'num',ans:1100,ch:[]},'1,100'),credit({kind:'num',ans:5,ch:[]},'five')]")==[2/3,0,0,1,1,0]
    go=lambda k:ev(f"Exam.to(Exam.s.ids.findIndex(i=>{k}))")
    go("S.questions[i].kind=='multi'");assert p.locator('[data-a=xsubmit]').is_disabled();a=ev("Exam.q().ans");bad=ev("Exam.q().ch.findIndex((_,i)=>!Exam.q().ans.includes(i))")
    for i in a[:2]+[bad]:p.click(f'.ch [data-a=xpick][data-v="{i}"]')
    p.click(f'.ch [data-a=xpick][data-v="{bad}"]');assert ev("Exam.a().pick")==a[:2];p.click('[data-a=xsubmit]');t=p.inner_text('.xm');assert 'Partly right, 2 of' in t and 'you left it out' in t;shot('rn2');assert ev("Exam.q().log[0].ok")is False and 0<ev("Exam.q().log[0].pt")<1
    go("S.questions[i].kind=='order'");k=ev("Exam.q().ch.length");assert ev("Exam.a().ord.some((v,i)=>v!=i)")
    for i in range(k):p.click(f'.ch [data-a=xpick][data-v="{i}"]')
    p.click('.ch [data-a=xpick][data-v="1"]');assert p.locator('[data-a=xsubmit]').is_disabled();p.click('.ch [data-a=xpick][data-v="1"]');shot('rn3');p.click('[data-a=xsubmit]');t=p.inner_text('.xm');assert 'Incorrect' in t and 'You put it' in t;shot('rn4')
    go("S.questions[i].kind=='num'");p.fill('#xnum','abc');assert p.locator('[data-a=xsubmit]').is_disabled();p.fill('#xnum',str(ev("Exam.q().ans")));p.press('#xnum','Enter');p.wait_for_selector('text=How to work it out');assert 'Correct' in p.inner_text('.xm');shot('rn5')
    go("S.questions[i].cs?.n==1");t=p.inner_text('.chart');assert 'Question 1 of 6' in t and 'Lab results' not in t and 'Orders' not in t;shot('rn6');ev("Exam.to(Exam.i+1)");assert 'Lab results (new)' in p.inner_text('.chart');p.click('.chart >> text=Lab results');assert 'Platelets 92,000' in p.inner_text('.ctext');ev("Exam.to(Exam.i+4)");t=p.inner_text('.chart');assert '(new)' in t;p.click('.chart >> text=Nurses');assert 'reflexes are absent' in p.inner_text('.ctext')
    for w,h,nm in((820,1180,'tab'),(390,844,'ph')):
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(150);shot('rn7'+nm);fits('case '+nm);go("S.questions[i].kind=='multi'&&!Exam.s.a[i]?.done");shot('rn8'+nm);fits('multi '+nm);go("S.questions[i].cs?.n==2")
    p.set_viewport_size({'width':1360,'height':900});p.click('[data-a=xtool][data-v=labs]');assert '135–145' in p.inner_text('.xs');p.click('[data-a=xtool][data-v=labs]')
    ev("Exam.s.ids.forEach((i,k)=>{const q=S.questions[i],a=Exam.a(k);if(!a.done){a.pick=qKind(q)=='order'?q.ch.map((_,i)=>i):qKind(q)=='num'?String(q.ans):q.ans;Exam.mark(k)}});Exam.finish()");p.wait_for_selector('#modal >> text=with partial credit');shot('rn9');assert '28 of 30 correct' in p.inner_text('#modal');p.click('#modal [data-a=xclose]')
    # the bank: kinds, client needs, and a case study stays whole
    ev("location.hash='practice'");p.wait_for_selector('text=Client needs');ev("T.practice.st='all';render()");p.click('[data-k=kind][data-v=case]');assert ev("inBank().length")==6;shot('rn10');ev("T.practice.n=2;A.startSet()");assert ev("Exam.s.ids.map(i=>S.questions[i].cs.n)")==[1,2,3,4,5,6];ev("Exam.close();T.practice.kind='';T.practice.needs=['Psychosocial integrity'];render()");assert ev("inBank().length")==2;ev("T.practice.needs=[]")
    ev("T.practice.n=12;for(let k=0;k<30;k++){A.startSet();const l=Exam.s.ids.map(i=>S.questions[i].cs?.n||0),c=l.filter(x=>x),at=l.indexOf(1);if(c.length&&(c.length!=6||l.slice(at,at+6).join()!='1,2,3,4,5,6'))throw Error('case split '+l);Store.del('sets',Exam.s.id);Exam.s.over=true;Exam.close()}")
    ev("location.hash='misses'");p.wait_for_selector('text=Accuracy by client need')
    # dosage practice
    ev("location.hash='dosage'");p.wait_for_selector('#dsv');shot('rn11')
    for k in ev("Object.keys(DOSE)"):
        p.select_option('#dsk',k);p.fill('#dsv',str(ev("T.ds.cur.a")));p.press('#dsv','Enter');p.wait_for_selector('.num.good');p.click('#dsn')
    ev("T.ds.kind='tab';dsNew();render()");p.fill('#dsv',str(ev("T.ds.cur.a*1000")));p.press('#dsv','Enter');p.wait_for_selector('text=off by a thousand');shot('rn12');assert ev("P.dose.tab.slice(0,2)")==[1,2]
    # every nursing patient, done well and left alone
    ev("location.hash='patient'");p.wait_for_selector('[data-a=nsAny]');shot('rn13');assert p.locator('[data-a=nsGo]').count()==7
    for s in ev("SIMS.map(c=>c.id)"):
        p.click(f'[data-a=nsGo][data-id={s}]')
        for i,a in enumerate(ev("T.ns.run.c.best")):
            ev(f"T.ns.tab=simAct(T.ns.run.c,'{a}').g;render()");p.click(f'[data-a=nsDo][data-v={a}]')
            if p.locator('#nsb').count():p.fill('#nsb','He is worse. Please come.');p.click('#modal .go')
            if s=='sim1' and i==2:shot('rn14')
        p.click('[data-a=nsEnd]');p.wait_for_selector('text=The patient is stable');assert ev("T.ns.run.g.score")==100,s;assert 'He is worse. Please come.' in p.inner_text('#main')
        if s=='sim1':shot('rn15')
        p.click('[data-a=nsAgain]');ev("['wait','wait','wait'].forEach(i=>simDo(T.ns.run,i));render()");p.click('[data-a=nsEnd]')
        if p.locator('#modal [data-a=yes]').count():p.click('#modal [data-a=yes]')
        p.wait_for_selector('text=The patient got worse');assert ev("T.ns.run.g.score")<20,s;p.click('text=All patients')
    p.click('[data-a=nsGo][data-id=sim3]');ev("T.ns.tab='med';render()");p.click('[data-a=nsDo][data-v=x2]');p.wait_for_selector('text=You need an order first');assert ev("T.ns.run.t")==0
    for w,h,nm in((820,1180,'tab'),(390,844,'ph')):p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(100);shot('rn16'+nm);fits('sim '+nm)
    for v in ev("NAV.filter(Array.isArray).map(x=>x[0])"):ev(f"T.ns.run=null;location.hash='{v}'");p.wait_for_timeout(90);fits('phone '+v)
    p.set_viewport_size({'width':1360,'height':900})
    # drills
    ev("location.hash='drills'");p.wait_for_selector('[data-a=dPick]');ev("for(let k=0;k<400;k++){T.drills.set=k%2?'Bugs':'Drugs';drillNext();const c=T.drills.cur,o=c.opts.map(x=>c.rev?x.n:x[c.f]);if(new Set(o).size!=o.length||o.length<4)throw Error('same choices: '+o)}T.drills.set='Bugs';drillNext();render()");shot('rn17');assert 'Isolation' in p.inner_text('#main')
    # a set made for her
    ev("location.hash='sets'");p.wait_for_selector('#pkc');t=p.inner_text('#main');assert 'Step' not in t;p.fill('#pkc',CODE);p.press('#pkc','Enter');p.wait_for_selector('text=Code saved');ev("A.setAdd(null,{dataset:{}})");p.wait_for_selector('text=6 questions');wait("Object.values(S.items).some(i=>i.kind=='sim')")
    assert ev("bank().filter(q=>q.src=='pack').map(q=>[qType(q),Array.isArray(q.ans)?ansText(q).split('; ').sort().join('; '):ansText(q)])")==[['one','Right'],['multi','Right 1; Right 2; Right 3'],['order','1. One\n2. Two\n3. Three\n4. Four'],['num','2.5 mL'],['case','Right'],['case','Right 1; Right 2; Right 3']];assert ev("allSims().length")==8 and ev("askText()").count('NCLEX-RN')==1
    assert ev("repText(bank().find(q=>q.src=='pack'&&q.kind=='multi'),'x','y',[0])").count('(marked right)')==3
    # a backup comes back whole
    ev("window.bk=JSON.parse(JSON.stringify({app:'rounds',v:2,questions:S.questions,cards:S.cards,items:S.items,sets:S.sets,prefs:P}));Object.keys(S.questions).forEach(i=>Store.del('questions',i));applyBackup(bk)");wait("bank().length==36")
    p.wait_for_timeout(500);p.reload();p.wait_for_selector('#nav a');assert ev("[bank().length,allLogs().length]")==[36,30]
    # the other app on the same address sees none of it
    p2=c.new_page();p2.on('pageerror',lambda e:errs.append('med: '+str(e)));p2.goto(H);p2.wait_for_selector('#nav a');assert p2.evaluate("[bank().length,P.exam,Packs.code,PRIVATE,SYSTEMS.length,STARTER.length,typeof DOSE]")==[0,'Step 1','','tester/rounds-private',14,20,'undefined'];assert ev("[PRIVATE,FILESREPO,P.exam]")==['tester/rounds-nursing-private','tester/rounds-nursing-files','NCLEX-RN']
    p2.close();c.close()

    # the same progress on a laptop, a tablet and a phone, through a pretend GitHub
    import base64,hashlib
    store={}
    def hub(r):
        u=r.request.url.split('/repos/')[1].split('?')[0];assert r.request.headers.get('authorization')=='Bearer github_pat_'+'F'*30;assert u.startswith('tester/rounds-nursing-files/contents/') or u.startswith('tester/rounds-nursing-private/'),u
        if 'private' in u:return r.fulfill(status=404,body='{}')
        n=u.split('/contents/')[1];J=lambda s,o:r.fulfill(status=s,body=json.dumps(o),content_type='application/json');sha=lambda b:hashlib.sha1(b).hexdigest()
        if r.request.method=='PUT':
            b=json.loads(r.request.post_data)
            if n in store and b.get('sha')!=sha(store[n]):return J(409,{})
            store[n]=base64.b64decode(b['content']);return J(200,{})
        if n=='README.md':return J(200,{})
        if n in store:return r.fulfill(status=200,body=store[n])
        l=[{'name':k.split('/')[-1],'path':k,'sha':sha(v)} for k,v in store.items() if k.rsplit('/',1)[0]==n];return J(200,l) if l else J(404,{})
    dev=[]
    for w in(1300,390):
        d=b.new_context(viewport={'width':w,'height':844},service_workers='block');d.route(H+'**',files);d.route('https://api.github.com/**',hub);g=d.new_page();g.on('pageerror',lambda e:errs.append('sync: '+str(e)));g.goto(N);g.wait_for_selector('#nav a');g.evaluate("location.hash='sets'");g.wait_for_selector('#pkc');g.fill('#pkc',CODE+' github_pat_'+'F'*30);g.press('#pkc','Enter');g.wait_for_selector('text=Code saved');dev.append(g)
    X,Y=dev
    def match(*o):
        for g in o:
            for _ in range(50):
                if not g.evaluate('Sync.busy'):break
                g.wait_for_timeout(100)
            g.evaluate('Sync.run(true)');assert g.evaluate('Sync.err')=='',g.evaluate('Sync.err')
    X.evaluate("A.setAdd(null,{dataset:{}})");X.wait_for_timeout(1500)
    X.evaluate("(()=>{STARTER.forEach(q=>Store.put('questions',clone(q)));const q=S.questions.n01;q.log.push({t:1000,c:0,ok:true,sec:5});q.flag=true;q.mynote='mine';Store.put('questions',q);const k=bank().find(q=>q.src=='pack');k.log.push({t:2000,c:1,ok:false,sec:9});Store.put('questions',k);Store.put('cards',{id:'c1',type:'basic',f:'front',b:'back',due:day(),tag:'x'});Store.put('items',{id:'wk1',kind:'week',title:'Week 1',objs:[{id:'o1',t:'Do it'}],at:1});P.dose={tab:[3,4,1]};Store.prefs()})()")
    match(X,Y);assert Y.evaluate("[S.questions.n01.log.length,S.questions.n01.flag,S.questions.n01.mynote,S.cards.c1.f,S.items.wk1.title,P.dose.tab.join()]")==[1,True,'mine','front','Week 1','3,4,1'];assert Y.evaluate("bank().some(q=>q.src=='pack')") is False and Y.evaluate("(P.packs||[]).length")==0
    Y.evaluate("A.setAdd(null,{dataset:{}})");Y.wait_for_timeout(2500);assert Y.evaluate("bank().filter(q=>q.src=='pack'&&q.log.length==1).length")==1,'answers to a set that was added later'
    # both used at once: every answer is kept, the newest change wins, and what was deleted stays deleted
    Y.evaluate("(()=>{const q=S.questions.n01;q.log.push({t:3000,c:1,ok:false,sec:5});q.mynote='newer';Store.put('questions',q);Store.del('cards','c1')})()");X.evaluate("(()=>{const q=S.questions.n01;q.log.push({t:2500,c:0,ok:true,sec:5});S.questions.n01=q;Store.line('questions/n01',['set','questions',q])})()")
    match(Y,X,Y,X);z="[S.questions.n01.log.map(l=>l.t).join(),S.questions.n01.mynote,!!S.cards.c1]"
    assert X.evaluate(z)==Y.evaluate(z)==['1000,2500,3000','newer',False],(X.evaluate(z),Y.evaluate(z))
    k=dict(store);match(X,Y);assert k==store,'nothing is sent when nothing changed'
    X.evaluate("Undo.as('Deleted a week',()=>Store.del('items','wk1'))");match(X,Y);assert Y.evaluate("!!S.items.wk1")is False;X.wait_for_timeout(400);X.evaluate("Undo.run(Undo.l[0].id)");X.wait_for_timeout(300);match(X,Y);assert Y.evaluate("S.items.wk1?.title")=='Week 1','undo reaches the other device'
    Y.evaluate("location.hash='backup'");Y.wait_for_selector('text=Matched with your other devices');assert all(not v.startswith(b'{') for v in store.values())
    # without internet, and next to the other app
    import http.server,threading,functools
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s,*a):pass
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=sv.serve_forever,daemon=True).start();L=f'http://localhost:{sv.server_port}/'
    c=b.new_context();m=c.new_page();m.goto(L);m.evaluate("navigator.serviceWorker.ready.then(()=>1)");r=c.new_page();r.on('pageerror',lambda e:errs.append(str(e)));r.goto(L+'nursing/');r.evaluate("navigator.serviceWorker.ready.then(()=>1)");r.reload();r.wait_for_selector('[data-a=starter]');assert r.evaluate("navigator.serviceWorker.controller.scriptURL").endswith('/nursing/sw.js');assert sorted(r.evaluate("caches.keys()"))==['rounds-2','rounds-nursing-1']
    sv.shutdown();sv.server_close();r.reload();r.wait_for_selector('[data-a=starter]');assert 'Rounds RN' in r.title();m.reload();m.wait_for_selector('#nav a');assert m.title()=='Rounds';b.close()
print('ERR',errs)
