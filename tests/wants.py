# Tests the Guidelines part of a request: what each choice writes, choices that cannot work yet, saving a mix, Undo, and what is sent. Ends with ERR [].
import json,mimetypes,os,shutil,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);ROOT=tempfile.mkdtemp()+'/app';shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'));open(ROOT+'/packs/index.json','w').write('{"v":1,"sets":[]}')
H='https://tester.github.io/rounds-med-study/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1360,'height':1000});c.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());p=c.new_page();errs=[];ev=p.evaluate;os.makedirs(HERE+'/shots',exist_ok=True)
    p.on('pageerror',lambda e:errs.append(str(e)));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true',timeout=9000);shot=lambda n:p.screenshot(path=f'{HERE}/shots/wants-{n}.png',full_page=True)
    def boot():
        if p.url!='about:blank':ev('Store.settle()');p.wait_for_timeout(200)
        p.goto('about:blank');p.goto(H+'#sets')
        for _ in range(100):
            if ev("!!document.querySelector('#undo')&&Store.kind=='local'&&!!document.querySelector('#rst')"):break
            p.wait_for_timeout(80)
    lines=lambda:ev('glLines()');box=lambda i:p.locator('#gl-'+i)
    boot();base=ev('askText()');assert 'Guidelines' not in base;T('None chosen');p.click('[data-a=glOpen]');T('Say what the questions should be like')
    # nothing goes with the request yet, so these say why
    for i,w in(('src-only','No lecture file'),('sty-school','Tag a file'),('cov-even','at least two objectives'),('cov-weak','not missed a question')):assert box(i).is_disabled() and w in p.locator(f'label:has(#gl-{i})').inner_text(),i
    assert p.is_disabled('#glsv') and p.is_disabled('#glcl')
    # one choice in a group replaces the other; the rest add up
    box('lvl-easy').check();box('lvl-hard').check();assert not box('lvl-easy').is_checked();box('ask-next').check();box('ask-comp').check();box('sty-short').check();p.check('#gl-labs')
    p.fill('#gl-own','No <b>pediatrics</b>\n\n- Always   include a drug side effect');assert lines()==['Harder: more steps, with very close answer choices','Next step: which test or treatment comes next','Compare: tell apart conditions that look alike','Short: 2 to 3 sentences before the question','Lab values: include some to interpret','No <b>pediatrics</b>','Always include a drug side effect'],lines()
    assert p.inner_text('#gls').startswith('Harder, Next step, Compare, Short and 3 more');t=ev('askText()');assert '\n**Guidelines**\n- Harder: more steps' in t;box('lvl-hard').uncheck();assert 'Harder' not in ev('askText()');box('lvl-hard').check()
    box('src-doc').check();T('cannot open it');assert not any('Follow' in l for l in lines());p.fill('#gl-doc','2025 AHA/ACC high blood pressure guideline');assert 'Follow this medical guideline: 2025 AHA/ACC high blood pressure guideline' in lines();shot('open')
    # saved, used again, replaced, deleted and brought back with Undo; kept after a reload
    p.click('#glsv');p.fill('#gln','Exam <i>week');p.press('#gln','Enter');T('Saved as Exam');p.click('#glcl');assert lines()==[] and p.inner_text('#gls')=='None chosen';p.click('[data-a=glUse]');assert len(lines())==8
    boot();p.click('[data-a=glOpen]');assert lines()==[];p.click('[data-a=glUse]');assert len(lines())==8;box('lvl-exam').check();p.click('#glsv');p.fill('#gln','exam <I>week');p.press('#gln','Enter');p.wait_for_timeout(100);assert ev('P.gls.length')==1 and ev('P.gls[0].g.lvl')=='exam'
    p.click('[data-a=glDel]');assert ev('P.gls.length')==0;p.wait_for_timeout(100);p.keyboard.press('Control+z');p.wait_for_timeout(300);assert ev('P.gls.length')==1
    # with objectives, lecture files, a quiz file and misses, everything can be chosen
    ev("""()=>{Store.put('items',{id:'bk',kind:'dir',t:'block',name:'Oceans',up:'',at:1});Store.put('items',{id:'wk',kind:'week',title:'Week 1',up:'bk',at:1,objs:[{id:'o1',t:'Explain tides',n:'LO1'},{id:'o2',t:'Define slack water',n:'LO2'}]});
      const f=(id,name,tag)=>Store.put('sources',{id,name,kind:'Lecture',n:1,chars:900,pics:[],used:{},rd:2,cp:1,at:1,on:true,parts:1,dir:'',tags:[tag],objs:['o1'],sent:{path:name+'.md',at:1}});f('f1','Tide talk',SRCTAG=TAGS_SRC());f('f2','Tide quiz','Practice/Quiz Questions');
      Store.put('questions',{...clone(STARTER[0]),id:'m1',topic:'Rip\\ncurrents',log:[{t:1,c:0,ok:false}]})}""".replace('SRCTAG=TAGS_SRC()',"'Lecture Material'"))
    ev("T.sets.src=['f1'];T.sets.pl=['wk'];render()");assert ev('askSrc().length')==1 and ev('askEx().length')==1 and ev('askObjs().length')==2
    for i in('src-only','sty-school','cov-even','cov-weak','cov-fresh'):box(i).check()
    l=lines();print(l);assert 'Only my lecture files: nothing that is not in them' in l and 'School style: like the quiz files I tagged' in l and 'Even: the same number of questions for each objective' in l and 'What I miss: more on Rip currents' in l and 'New topics: none from sets made before' in l and not any(x.startswith('Follow') for x in l)
    # taking the file away leaves the choice out and says why; it is not sent
    p.click('[data-a=rsNoSrc]');assert not any(x.startswith('Only') for x in lines()) and 'No lecture file' in p.locator('label:has(#gl-src-only)').inner_text() and box('src-only').is_checked()
    t=ev('askText()');assert t.index('**Guidelines**')<t.index('**Objectives');u=ev('decodeURIComponent(askUrl())');assert '**Guidelines**\n- Exam level' in u
    # patients and app changes have none, and a new request from another page starts empty
    p.click('[data-a=rsKind][data-v=Patients]');assert not p.query_selector('.glh') and 'Guidelines' not in ev('askText()');p.click('[data-a=rsKind][data-v="App change"]');assert not p.query_selector('.glh');ev("askFor({topic:'x'})");assert lines()==[]
    # a damaged saved mix cannot break the page
    ev("P.gls=[{id:'z',n:'Odd',g:{lvl:'<x>',ask:'no',own:5,cov:['even','zz']}},null,{id:'y'}];T.sets.kind='Questions';render()");p.click('[data-a=glUse]');assert ev('T.sets.g.lvl')=='' and ev('T.sets.g.cov')==['even']
    p.set_viewport_size({'width':390,'height':800});p.wait_for_timeout(100);shot('phone');assert ev("document.documentElement.scrollWidth<=innerWidth")
    print('ERR',errs);b.close()
