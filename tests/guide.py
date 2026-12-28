# Tests the steps for files added before the readers got better: who sees them, each step going there and back, replacing a file, skipping and later. Then the What's new page. Ends with ERR [].
import json,mimetypes,os,shutil,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);ROOT=tempfile.mkdtemp()+'/app';shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'));open(ROOT+'/packs/index.json','w').write('{"v":1,"sets":[]}')
H='https://tester.github.io/rounds-med-study/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
QUIZ='''1. A sailor sees the water stand still at noon. Which of the following is the best name for this?
A. Ebb
B. Slack water
C. Flood
D. Neap
Answer: B
2. A town floods twice a month at new and full moon. Which of the following tides explains it?
A. Spring tide
B. Neap tide
C. Slack tide
D. Ebb tide
Answer: A
'''
OBJ='Week 1: Tides\nLO1: Explain why spring tides are larger than neap tides\nLO2: Define slack water and say when it happens\n'
TMP=tempfile.mkdtemp();open(TMP+'/Tide Quiz (1).txt','w').write(QUIZ);open(TMP+'/Wrong.txt','w').write('nothing to see here at all')
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1300,'height':950});c.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());p=c.new_page();errs=[];ev=p.evaluate;os.makedirs(HERE+'/shots',exist_ok=True)
    p.on('pageerror',lambda e:errs.append(str(e)));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true',timeout=9000);shot=lambda n:p.screenshot(path=f'{HERE}/shots/guide-{n}.png')
    def boot(u=H):
        if p.url!='about:blank':ev('Store.settle()');p.wait_for_timeout(150)
        p.goto('about:blank');p.goto(u)
        for _ in range(100):
            if ev("!!document.querySelector('#undo')&&Store.kind=='local'"):break
            p.wait_for_timeout(80)
        p.wait_for_timeout(250)
    # nobody without older files sees it, and a file added now is not an older one
    boot();assert not p.query_selector('#gu') and not ev('P.guide')
    ev("location.hash='library'");p.wait_for_selector('.drop');p.set_input_files('#lf',TMP+'/Wrong.txt');T('Added Wrong');assert ev("Object.values(S.sources)[0].rd")==2;boot();assert not p.query_selector('#gu')
    # files as the older version left them
    ev("""async([q,o])=>{Store.put('items',{id:'bk',kind:'dir',t:'block',name:'Oceans',up:'',at:1});Store.put('items',{id:'fb',kind:'dir',t:'block',name:'Oceans',up:'',f:1,at:1});
      const f=(id,name,tag,text,n)=>{Store.put('texts',{id:id+'-0',src:id,units:[{loc:'Page 1',text}]});Store.put('sources',{id,name,kind:'Lecture',n:1,chars:text.length,pics:[...Array(n)].map((_,i)=>({id:'m'+id+i,loc:'Page 9'})),used:{},at:1,on:true,parts:1,dir:'fb',tags:[tag]})};
      f('old1','Tide Quiz','Practice/Quiz Questions',q,120);f('old2','Harbor Quiz','Practice/Quiz Questions',q.replace(/slack/gi,'still').replace(/spring/gi,'great'),30);f('ob1','Tide Objectives','Objectives',o,0);
      Store.put('questions',{...clone(STARTER[0]),id:'uold',own:true,src:'old1',log:[],obj:[]});P.split=1;Store.prefs();await Store.settle()}""",[QUIZ,OBJ])
    boot();T('A few things to do once');T('Rebuild your objectives');shot('1')
    # cancel comes back to the steps
    p.click('#gu [data-a=guGo]');T('Objectives from Tide Objectives');p.click('#modal [data-a=close]');p.wait_for_selector('#gu');p.click('#gu [data-a=guGo]');p.keyboard.press('Escape');p.wait_for_selector('#gu')
    p.click('#gu [data-a=guGo]');p.click('#modal .go');T('1 of 5 done');assert ev("weeks().flatMap(w=>w.objs).length")==2 and ev("S.sources.ob1.ob")==1
    # replacing: a wrong file is refused, the right one takes the old one's place
    T('Rounds only saved the first 120 pictures');shot('2');assert p.locator('#gu .how li').all_inner_texts()==['Tide Quiz']
    p.set_input_files('#guf',TMP+'/Wrong.txt');T('is not one of the files on the list');assert ev("!!S.sources.old1")
    p.set_input_files('#guf',TMP+'/Tide Quiz (1).txt');T('2 of 5 done');n=ev("Object.values(S.sources).find(s=>s.name=='Tide Quiz')");assert n['id']!='old1' and n['rd']==2 and n['dir']=='fb' and n['tags']==['Practice/Quiz Questions'] and not ev("!!S.sources.old1") and ev("S.questions.uold.src")==n['id'] and ev("T.library.newTags.length+T.library.kind.length+(T.library.dir||'').length")==0,n
    # one button for each file
    assert p.locator('#gu [data-a=guGo]').count()==2;shot('3');p.click('#gu [data-a=guGo] >> nth=0');T('Right answer');p.click('#modal .go');p.wait_for_selector('#gu');assert p.locator('#gu [data-a=guGo]').count()==1 and ev("bank().filter(q=>q.own).length")>=3
    # later: closed today, a note on Today, and open again tomorrow
    p.click('#gu [data-a=guLater]');assert not p.query_selector('#gu');boot();assert not p.query_selector('#gu');T('3 steps left to set up your files');shot('today');ev("P.guide.later='2020-01-01';Store.prefs()");p.wait_for_timeout(200);boot();p.wait_for_selector('#gu')
    p.click('#gu [data-a=guGo]');T('Right answer');p.click('#modal .go');T('3 of 5 done');T('no objective yet');shot('4')
    p.click('#gu [data-a=guGo]');T('Match questions to objectives');p.wait_for_timeout(100)
    if p.locator('#modal [id^=mt]:not(#mtgo)').count():
        p.evaluate("()=>{const c=document.querySelector('#modal input[type=checkbox]');if(!c.checked)c.click()}");p.click('#mtgo')
    for _ in range(4):
        if p.query_selector('#gu'):break
        p.click('#modal [data-a=close]');p.wait_for_timeout(100)
    T('4 of 5 done');shot('5');p.click('#gu [data-a=guGo]');T('Your daily questions');p.click('[data-a=dqBy][data-v=block]');p.fill('#dqpbk','2');p.click('#modal .go');T('You’re all set');p.click('[data-a=guEnd]');boot();assert not p.query_selector('#gu') and not ev('Guide.active()')
    # outside the steps, closing a box opens nothing, and a skipped step counts as finished
    p.click('[data-a=dqSet]');p.click('#modal [data-a=close]');assert p.is_hidden('#modal')
    ev("P.guide={on:true,skip:[],m:1};Store.put('sources',{...S.sources.ob1,ob:0});Guide.open()");p.click('#gu [data-a=guSkip]');T('You’re all set');p.click('[data-a=guEnd]')
    # What's new
    p.click('#nav a[href="#changes"]');T('Everything that changed');assert p.locator('.chg').count()==len(json.load(open(SRC+'/changes.json'))['log']);shot('new')
    open(ROOT+'/changes.json','w').write(json.dumps({'v':1,'log':[{'d':'2026-12-30','n':['A <b>new</b> thing']},{'d':'bad','n':['no']},{'d':'2026-12-29','n':[5,'']}]}));ev("location.hash='today'");p.wait_for_timeout(100);ev("location.hash='changes'");T('A <b>new</b> thing');assert p.locator('.chg').count()==1
    p.set_viewport_size({'width':390,'height':800});ev("P.guide={on:true,skip:[]};Guide.open()");p.wait_for_timeout(150);shot('phone');assert ev("document.documentElement.scrollWidth<=innerWidth")
    print('ERR',errs);b.close()
