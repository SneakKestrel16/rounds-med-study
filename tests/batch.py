# Tests asking for questions from many files at once: choosing files, a number and a note for each, guidelines, what each request says, files sent first, and carrying on after a failure. Ends with ERR [].
import json,mimetypes,os,shutil,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);ROOT=tempfile.mkdtemp()+'/app';shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'));open(ROOT+'/packs/index.json','w').write('{"v":1,"sets":[]}')
H='https://tester.github.io/rounds-med-study/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
sent=[];put=[];st={'fail':0,'bad':''}
def api(r):
    q=r.request;h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=h)
    if '/rounds-files/' in q.url:
        if q.method=='PUT':
            if st['bad'] and st['bad'] in q.url:return r.fulfill(status=500,headers=h,json={})
            if '.backup' not in q.url:put.append(q.url.split('/contents/')[1])
        return r.fulfill(status=201 if q.method=='PUT' else 404,headers=h,json={})
    if q.method=='POST':
        if st['fail'] and len(sent)+1==st['fail']:return r.fulfill(status=500,headers=h,json={})
        sent.append(q.post_data_json);return r.fulfill(status=201,headers=h,json={'number':1})
    r.fulfill(headers=h,json=[])
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1360,'height':1000});c.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());c.route('https://api.github.com/**',api);p=c.new_page();errs=[];ev=p.evaluate;os.makedirs(HERE+'/shots',exist_ok=True)
    p.on('pageerror',lambda e:errs.append(str(e)));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true',timeout=9000);shot=lambda n:p.screenshot(path=f'{HERE}/shots/batch-{n}.png',full_page=True)
    p.goto(H+'#library');
    for _ in range(100):
        if ev("!!document.querySelector('#undo')&&Store.kind=='local'"):break
        p.wait_for_timeout(80)
    ev("""()=>{P.guide={on:false};P.share=false;P.split=1;Store.prefs();const I=o=>Store.put('items',{at:1,...o});I({id:'bk',kind:'dir',t:'block',name:'Oceans',up:''});I({id:'wk',kind:'week',title:'Week 1',up:'bk',objs:[{id:'o1',t:'Explain tides',n:'LO1'},{id:'o2',t:'Define slack water',n:'LO2'}]});I({id:'fb',kind:'dir',t:'block',name:'Oceans',up:'',f:1});
      const f=(id,name,kind,x)=>{Store.put('texts',{id:id+'-0',src:id,units:[{loc:'Page 1',text:'words about '+name}]});Store.put('sources',{id,name,kind,n:1,chars:900,pics:[],used:{},rd:2,cp:1,ob:1,at:1,on:true,parts:1,dir:'',tags:['Lecture Material'],...x})};
      f('f1','Tide <b>talk','Lecture',{dir:'fb',objs:['o1','o2'],sent:{path:'Oceans/Tide talk.pdf',at:1}});f('f2','Harbor notes','Textbook or notes',{dir:'fb'});f('f3','Reef deck','Slides',{});f('f4','Photos','Images',{});f('f5','Old scan','Lecture',{sent:{path:'Old scan.png',at:1}});f('f6','Goals','Lecture',{tags:['Objectives']});f('f7','Wave talk','Lecture',{sent:{path:'Wave talk.pdf',at:1}});render()}""")
    # without the sending key the page says what is missing
    ev("askFor({many:[msRow('f1'),msRow('f2')]})");T('needs the sending key');assert p.is_disabled('#msgo');ev("(async()=>{Mail.key='k';Share.key='k';T.sets.many=null;render()})()")
    # choosing: pictures, unreadable files and objective lists are not offered; a whole folder at once; search
    p.click('text=Ask for several files at once');T('Choose files');names=p.locator('#modal label[data-n]').all_inner_texts();assert len(names)==4 and not any(x in ' '.join(names) for x in('Photos','Old scan','Goals')),names
    p.fill('#msf','harbor');assert p.locator('#modal label[data-n]:visible').count()==1;p.fill('#msf','');p.locator('#modal [data-c=msGrp]').first.check();T('2 chosen');p.check('#modal [value=f3]');shot('pick');p.click('#modal .go');T('30 questions from 3 files');assert p.locator('.msr').count()==3 and 'Tide <b>talk' in p.inner_text('.msl')
    # from Files: selecting several opens the same list, one opens the ordinary form
    ev("T.sets.many=null;go('library')");p.wait_for_selector('#fpf4');ev("T.library.pick=new Set(['f1','f2','f3','f4']);render()");p.click('[data-a=fAsk]');T('1 file left out');T('30 questions from 3 files');ev("T.library.pick=new Set(['f1']);A.fAsk()");p.wait_for_selector('#rst');assert not ev('many()');ev("askFor({many:['f1','f2','f3'].map(msRow)})");T('30 questions from 3 files')
    # numbers and notes: typing is not interrupted, too many becomes 200, none leaves a file out
    p.fill('#msn-f1','900');T('220 questions from 3 files');T('can take a long time');p.fill('#msn-f3','0');T('210 questions from 2 files');assert p.inner_text('#msgo')=='Send 2 requests';p.fill('#mst-f1','Slides 10 to 30 only.\nFocus on <treatment>');p.fill('#rso','Friday quiz')
    p.click('[data-a=glOpen]');p.check('#gl-lvl-hard');assert p.input_value('#msn-f1')=='200' and p.input_value('#mst-f1').startswith('Slides 10') and not p.is_disabled('#gl-src-only') and not p.is_disabled('#gl-cov-even');p.check('#gl-cov-even')
    ev("P.gls=[{id:'g1',n:'Easy week',g:{lvl:'easy'}}];Store.prefs();render()");p.select_option('#msg-f2','g1');p.fill('#msn-f2','25');p.select_option('#rsx','Step 2 CK');shot('list')
    t=lambda i:ev("i=>msAs(many().find(r=>r.id==i),()=>askText())",i);a=t('f1');print(a);assert '**Questions:** 200' in a and '**Exam:** Step 2 CK' in a and '**Files:** Oceans/Tide talk.pdf\n' in a and '- Explain tides\n- Define slack water' in a and '**Place:** Oceans' in a and '- Harder:' in a and '- Even:' in a and '**Notes:** Slides 10 to 30 only.\nFocus on <treatment>\nFriday quiz' in a
    x=t('f2');assert '- Easier:' in x and 'Harder' not in x and 'Even:' not in x and '**Place:** Oceans\n' in x and 'Objectives' not in x and '**Notes:** Friday quiz' in x;assert ev('T.sets.src')==[] and ev('!!T.sets.many')
    # the file that was not sent goes first, then one request for each file; a failure keeps the rest
    st['fail']=2;p.fill('#msn-f3','5');p.click('#msgo');T('The rest are still on the list');assert put==['Oceans/Harbor%20notes.md','Reef%20deck.md'],put
    assert [s['title'] for s in sent]==['Questions: Tide <b>talk'] and ev('many().map(r=>r.id)')==['f2','f3'] and p.input_value('#msn-f2')=='25';st['fail']=0;p.click('#msgo');T('Sent 2 requests for 30 questions');p.wait_for_selector('#rst')
    assert [s['title'] for s in sent]==['Questions: Tide <b>talk','Questions: Harbor notes','Questions: Reef deck'] and '**Files:** Oceans/Harbor notes.md\n' in sent[1]['body'] and len(put)==2 and ev('T.sets.note')=='' and ev('T.sets.g')in(None,ev('noG()'))
    # a file that cannot be sent keeps its place and its request is not made without it
    ev("Store.put('sources',{...S.sources.f3,sent:undefined});askFor({many:['f3','f7'].map(msRow)})");st['bad']='Reef';T('20 questions from 2 files');p.click('#msgo');T('could not be sent, so it is still');assert ev('many().map(r=>r.id)')==['f3'] and sent[-1]['title']=='Questions: Wave talk' and len(sent)==4;st['bad']=''
    # the same number for all, taking one out, and one mixed set instead
    ev("askFor({many:['f1','f2','f7'].map(msRow)})");p.fill('#msall','40');p.press('#msall','Enter');T('120 questions from 3 files');p.click('[data-a=msDrop] >> nth=1');T('80 questions from 2 files');p.fill('#mst-f7','Waves only');p.click('[data-a=msMix]');p.wait_for_selector('#rst');m=ev('askText()');assert '**Files:** Oceans/Tide talk.pdf; Wave talk.pdf' in m and '**Questions:** 80' in m and 'Wave talk: Waves only' in m
    # a deleted file leaves the list; other kinds of request are untouched
    ev("askFor({many:['f1','f2'].map(msRow)});dropSrc(S.sources.f2);render()");T('10 questions from 1 file');p.click('[data-a=rsKind][data-v=Patients]');assert not p.query_selector('.msl') and '**Patients:**' in ev('askText()');p.click('[data-a=rsKind][data-v=Questions]');assert p.query_selector('.msl')
    p.set_viewport_size({'width':390,'height':800});p.wait_for_timeout(100);shot('phone');assert ev("document.documentElement.scrollWidth<=innerWidth")
    print('ERR',errs);b.close()
