# Tests question sets from lecture to app: reading files, the blind check, locking, opening, and requests. Needs Node 18+ and make_files.py run once. Ends with ERR [].
import json,mimetypes,os,re,shutil,subprocess,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);T=tempfile.mkdtemp();ROOT=T+'/app';PRIV=T+'/rounds-private';W=PRIV+'/work/'
shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'))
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
    p.goto(H);p.wait_for_selector('text=3 new questions for you');shot('pk1');p.click('text=Enter code');p.wait_for_selector('#pkc')
    ev("Store.put('items',{id:'wk',kind:'week',title:'Renal week',start:day(),objs:[{id:'ob1',t:'Compare nephritic and nephrotic syndromes'}],src:null,at:1});render()")
    p.fill('#pkc','WRNG-WRNG-WRNG-WRNG-WRNG');p.press('#pkc','Enter');p.wait_for_selector('text=did not open this set');assert ev('Packs.code')==''
    p.fill('#pkc',CODE.lower().replace('-',' '));p.press('#pkc','Enter');p.wait_for_selector('text=Code saved');shot('pk2');p.click('.go[data-a=setAdd]');p.wait_for_selector('text=3 questions added')
    print(ev("Object.values(S.questions).map(q=>[q.id.slice(-2),secOf(q),q.ch[q.ans],q.why[q.ans],q.vs.filter(x=>x).length,!!q.pic,q.obj.length,q.from])"));assert ev("Object.values(S.questions).every(q=>q.ch[q.ans]=='Right'&&q.why[q.ans]=='yes'&&q.vs[q.ans]=='')");shot('pk3')
    p.click('[data-a=setPlay]');p.wait_for_selector('.vig');shot('pk4');assert ev("$('#exam img[data-pic]').naturalWidth")>100;ev("Exam.a().pick=Exam.q().ans;A.xsubmit();Exam.close()")
    ev("Store.del('questions',Object.keys(S.questions).find(k=>!S.questions[k].log.length));render()");p.click('text=Restore deleted');p.wait_for_selector('text=1 question added');assert ev("[bank().length,allLogs().length]")==[3,1]
    p.fill('#rst','Cushing & Addison');p.select_option('#rsk','wk');p.check('#rsf');u=p.get_attribute('#rsgo','href');print(u[:150]);assert u.startswith('https://github.com/tester/rounds-private/issues/new?title=Questions%3A%20Cushing%20%26%20Addison') and 'Compare%20nephritic' in u and 'Lecture%20files' in u
    ev("location.hash='assist'");p.wait_for_selector('#rqt');p.fill('#rqt','Dark theme');assert '/tester/rounds-private/issues/new?title=App%20change%3A%20Dark%20theme' in p.get_attribute('#rqgo','href')
    # the owner's settings: message, hidden pages, request forms
    dump({'v':1,'message':'New <b>renal</b> set','at':7,'hide':['ecg','papers','rotations','programs','today','nope'],'requests':False},ROOT+'/settings.json');ev("location.hash='today'");p.reload();p.wait_for_selector('text=New <b>renal</b> set');m=p.inner_text('nav');assert 'ECG' not in m and 'Career' not in m and 'Today' in m and 'Acid-base' in m,m;shot('ow1')
    p.click('[data-a=ownerOk]');assert not p.locator('[data-a=ownerOk]').count();ev("location.hash='sets'");p.wait_for_selector('[data-a=rsCopy].go');assert not p.locator('#rsgo').count();ev("location.hash='assist'");p.wait_for_selector('#rqt');assert not p.locator('#rqgo').count() and p.locator('[data-a=rqCopy]').count();ev("location.hash='ecg'");p.wait_for_selector('h1:has-text("ECG")')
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
    dump({'v':1,'claude':False},ROOT+'/settings.json');ev('Store.settle()');ev("location.hash='today'");p.reload();p.wait_for_selector('text=2 new patients for you');shot('pk5');p.click('.go[data-a=setAdd]');p.wait_for_selector('text=2 patients added');ev("location.hash='patient'");p.wait_for_selector('text=8 patients waiting');assert 'Breathless <b>' in p.inner_text('main');p.click('[data-a=csGo] >> nth=6');p.fill('#cssay','recent flights?');p.press('#cssay','Enter');p.wait_for_selector('text=Tokyo');ev('csQuit()')
    ev("location.hash='sets'");p.click('[data-a=rsKind][data-v="App change"]');p.fill('#rso','Bigger text');assert 'App%20change%3A%20Bigger%20text' in p.get_attribute('#rsgo','href')
    p.set_viewport_size({'width':375,'height':667});ev("location.hash='sets'");p.wait_for_timeout(150);assert ev('document.documentElement.scrollWidth-innerWidth')<=0
    print('ERR',errs);b.close()
shutil.rmtree(T,ignore_errors=True)
