# Tests what a real school's files look like, with made-up text: objectives in a table, a quiz whose choices end in a tick, questions and answers on separate pages. Then Undo, the daily questions, folders kept apart, and the notice for an accepted app change. Ends with ERR [].
import json,mimetypes,os,shutil,tempfile
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);ROOT=tempfile.mkdtemp()+'/app';shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'));IX=ROOT+'/packs/index.json';open(IX,'w').write('{"v":1,"sets":[]}')
H='https://tester.github.io/rounds-med-study/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
U=lambda *pages:[{'loc':f'Page {i+1}','text':t} for i,t in enumerate(pages)]
TABLE=U('''Week 1: Tides
Date Session LO Learning objective Canvas module
Sep 21 1 Describe how the moon raises the tide on both sides of the earth
Sep 21 2
Explain why spring tides are larger than neap tides, and predict the dates of both from a calendar of
moon phases
Sep 22 1 List three kinds of estuary
Sep 22 2 Compare the harbors of the following towns:
Northport
Southport
Sep 22 3 Define slack water
The Moon and the Sea
Estuaries
Open module
Open module''','''Week 1: Tides
Date Session LO Learning objective Canvas module
Sep 22 4 Read a tide table. Convert its times to local time [1]
TBL: Tides #1
Open module''','''Week 2: Winds
Date & Time Session LO Learning objective Canvas module
Sep 28, 2026
1:00–2:00 PM
1 Define a trade wind
2
Trace the path of a parcel of air from the horse latitudes to
the equator
Trade Winds
coming soon''')
MARKS=U('''Quiz Review
Question 1
A sailor sees the water stand still at noon. Which of the following is the best name for this?
Rationale. Slack water is the short time without a current. An ebb (A) flows out.
Question 2
Which town has the deeper harbor in the attached chart?
Question 2 attachment
A Ebb ×
B Slack water ✓
C Flood ×
A Northport ✓
B Southport ×
C
Neither of
them ×''','''Question 3
Name the instrument in the picture.
Question 3 attachment
Question 4
What pulls the tide?
Source note. The photograph does not display the correct response.
Answer Tide gauge | tide staff''','''Week 2
Question 1
Name the wind at the arrow.
Question 1 attachment
Answer Trade wind''','''Question 2
Which wind is steady?
A Trade wind ✓
B Gust ×
C Squall ×''')
CARDS=U('Week 1',*[x for i in range(5) for x in(f'''A crew {i} waits for the tide to turn. The gauge reads:
Depth: {i+3} m
What should crew {i} do first?
A. Wait for slack water {i}
B. Raise the anchor
C. Drop the sail''',f'''Correct Answer: A. Wait for slack water {i}
Slack water is safest.
Incorrect Answer Explanations:
● B. Raise the anchor: The current would carry the boat.
● C. Drop the sail: This does not help
at anchor.
1. Tides turn twice''')])
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1300,'height':900});c.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true',timeout=9000);shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png');os.makedirs(HERE+'/shots',exist_ok=True)
    def wf(x):
        for _ in range(120):
            if ev(x):return
            p.wait_for_timeout(60)
        raise Exception(x)
    ready=lambda:wf("!!document.querySelector('#nav a')&&!!document.querySelector('#undo')&&Store.kind=='local'");go=lambda v:(ev(f"location.hash='{v}'"),p.wait_for_timeout(120))
    p.goto(H);ready()
    ev('P.guide={on:false};Store.prefs()') # the steps for older files have their own test
    # objectives in a table: every row, whole, numbered by session, with nothing from the foot of the page
    t=ev("u=>tableText(u)",TABLE);assert t.split('\n')==['Week 1: Tides','LO1.1: Describe how the moon raises the tide on both sides of the earth','LO1.2: Explain why spring tides are larger than neap tides, and predict the dates of both from a calendar of moon phases','LO2.1: List three kinds of estuary','LO2.2: Compare the harbors of the following towns: Northport; Southport','LO2.3: Define slack water','LO2.4: Read a tide table. Convert its times to local time','','Week 2: Winds','LO1: Define a trade wind'.replace('LO1','LO1.1'),'LO1.2: Trace the path of a parcel of air from the horse latitudes to the equator'],t
    assert ev("tableText([{loc:'Page 1',text:'LO1: Explain tides\\nLO2: Explain wind'}])")==''
    # built again from the better list: the ids stay, cut-off words are completed, and a renamed week is still the same week
    ev("""u=>{const pt=(c,o)=>Store.put(c,o);pt('items',{id:'bl',kind:'dir',t:'block',name:'Sea',up:'',at:1});pt('items',{id:'w1',kind:'week',title:'Week 1: Oceans',start:'',up:'bl',objs:[{id:'o1',t:'Explain why spring tides are larger than neap tides',n:'LO1'},{id:'o2',t:'My own objective about boats',n:'LO2'}],src:null,at:1});
      pt('items',{id:'fb',kind:'dir',t:'block',f:1,name:'Sea',up:'',open:true,at:1});pt('items',{id:'ff',kind:'dir',f:1,name:'Week 01 - Lectures',up:'fb',open:true,at:1});const src=(id,n,u,tags,pics=[])=>{pt('texts',{id:id+'-0',src:id,units:u});pt('sources',{id,name:n,kind:'Lecture',n:u.length,chars:900,pics,used:{},at:1,on:true,parts:1,dir:'fb',tags})};
      src('st','Table',u[0],['Objectives']);src('sm','Marks',u[1],['Practice/Quiz Questions'],[{id:'p1',loc:'Page 1'},{id:'p2',loc:'Page 2'}]);src('sc','Cards',u[2],['Practice/Quiz Questions'])}""",[TABLE,MARKS,CARDS]);go('library');p.click('[data-a=srcObj][data-id=st]');T('2 weeks, 8 objectives');p.click('#modal .go');T('7 objectives added, 1 objective completed or renumbered')
    assert ev("[S.items.w1.objs.length,S.items.w1.objs.find(o=>o.id=='o1').n,S.items.w1.objs.find(o=>o.id=='o1').t.endsWith('moon phases'),S.items.w1.objs.some(o=>o.id=='o2'),weeks().length]")==[7,'LO1.2',True,True,2]
    # a quiz whose choices end in a tick. Nothing without an answer is guessed, and short answers become flashcards with their picture
    r=ev("u=>readQuiz(u)",MARKS);assert [(q['n'],q['ch'],q['ans'],q['fig']) for q in r['list']]==[(1,['Ebb','Slack water','Flood'],1,False),(2,['Northport','Southport','Neither of them'],0,True),(2,['Trade wind','Gust','Squall'],0,False)],r['list'];assert [(q['f'],q['b']) for q in r['short']]==[('Name the instrument in the picture.','Tide gauge (also accepted: tide staff)'),('Name the wind at the arrow.','Trade wind')] and r['noAns']==1 and r['list'][0]['why'].startswith('Slack water is the short time')
    go('library');p.click('[data-a=srcQuiz][data-id=sm]');T('3 questions and 1 short answer in Marks');T('1 question needs a picture');p.click('#modal .go');T('3 questions added to your bank, 1 flashcard added');q=ev("bank().filter(q=>q.src=='sm').map(q=>[q.pic,q.pl.map(i=>S.items[i].title)])");assert sorted(map(str,q))==sorted(map(str,[[None,['Week 1: Oceans']],['p1',['Week 1: Oceans']],[None,['Week 2: Winds']]])),q;assert ev("Object.values(S.cards).map(c=>[c.pic,c.b.split('.')[0]])")==[['p2','Tide gauge (also accepted: tide staff)']]
    # question pages and answer pages: lab lines stay in the question, and each choice keeps its own explanation
    r=ev("u=>readQuiz(u)",CARDS);assert len(r['list'])==5 and r['noAns']==0;x=r['list'][1];assert x['lead']=='What should crew 1 do first?' and x['stem'].endswith('Depth: 4 m') and x['ans']==0 and x['whys'][2]=='This does not help at anchor.',x;assert x['whys'][1]=='The current would carry the boat.' and 'Slack water is safest.' in x['why'],x
    go('library');p.click('[data-a=srcQuiz][data-id=sc]');p.click('#modal .go');T('5 questions added to your bank');ev("Exam.start({ids:[bank().find(q=>q.src=='sc').id],mode:'tutor',name:'x'})");p.wait_for_selector('.pick');assert ev("Exam.ord()")==[0,1,2];ev('Exam.close()');ev("quizFile(S.sources.sc)");T('already in your bank')
    # Undo is on every page, lists what was done, and takes back any one of them
    for v in('today','practice','objectives','library','cards','plan','look'):
        go(v);assert p.is_visible('.undob'),v
    ev('Store.settle()');p.wait_for_timeout(300);p.click('.undob');l=p.locator('.undol .list>div').all_inner_texts();assert len(l)==3 and '5 questions added' in l[0] and '3 questions added' in l[1] and '7 objectives added' in l[2],l;shot('school1')
    p.locator('.undol [data-a=undoOne]').nth(1).click();T('Undone: 3 questions added');assert ev("[bank().filter(q=>q.src=='sm').length,Object.keys(S.cards).length,bank().filter(q=>q.src=='sc').length]")==[0,0,5]
    # a later change to the same thing has to go first, so nothing is half undone
    go('objectives');ev("S.items.w1.oo||A.obOpen(null,{dataset:{id:'w1'}})");p.check('[id="oclo:o1"]');p.select_option('#obo',ev("weeks().find(w=>w.title=='Week 2: Winds').id"));T('1 objective moved');p.check('[id="oclo:o2"]');p.select_option('#obo',ev("weeks().find(w=>w.title=='Week 2: Winds').id"));T('1 objective moved');ev('Store.settle()');p.wait_for_timeout(300);p.click('.undob');p.locator('.undol [data-a=undoOne]').nth(1).click();T('first. It changed the same thing later');assert ev("loWeek('o1').title")=='Week 2: Winds'
    p.locator('.undol [data-a=undoOne]').nth(0).click();p.wait_for_selector('text=Undone');assert ev("loWeek('o2').id")=='w1';p.keyboard.press('Control+z');wf("loWeek('o1').id=='w1'")
    # deleting folders in Files never touches objectives, a deleted file comes back whole, and the list outlives a reload
    n=ev("weeks().map(w=>w.objs.length).join()");go('library');ev("for(const i of Object.values(S.items).filter(i=>i.f))delPlace(i.id)");assert ev("weeks().map(w=>w.objs.length).join()")==n and ev("dirsIn('',true).length")==0
    p.check('#fpsc');p.click('[data-a=fDel]');p.click('#modal [data-a=yes]');wf("!S.sources.sc");ev('Store.settle()');p.wait_for_timeout(400);p.reload();ready();p.click('.undob');p.locator('.undol [data-a=undoOne]').first.click();wf("!!S.sources.sc");assert ev("Text.get('sc').then(u=>u.length)")==11
    # only ten are kept, typing in one box is one action, and answering questions is not on the list
    for i in range(12):ev("i=>{Undo.cur=Undo.begin();Store.put('items',{id:'x'+i,kind:'note',at:1});say('Note '+i)}",i)
    ev('Store.settle()');p.wait_for_timeout(300);assert ev("[Undo.l.length,Undo.l[0].label,Undo.l[9].label]")==[10,'Note 11','Note 2'];ev("Exam.start({ids:[bank()[0].id],mode:'tutor',name:'x'})");p.click('.pick >> nth=0');p.click('[data-a=xsubmit]');ev('Exam.close();Store.settle()');p.wait_for_timeout(300);assert ev("Undo.l[0].label")=='Note 11'
    # the daily questions: chosen once, used by the button, and never filled up with others
    go('today');p.click('[data-a=dqSet]');T('Your daily questions');p.fill('#dqc','2');p.select_option('#dqt','all');p.select_option('#dqf','own');p.check('[id="dqbl"]');T('5 questions match');shot('school2');p.click('#modal .go');T('Daily questions saved');T('Start 2 questions');assert 'from Sea' in p.inner_text('#dqs')
    p.click('[data-a=quick]');p.wait_for_selector('.pick');assert ev("Exam.s.ids.length==2&&Exam.s.ids.every(i=>S.questions[i].src=='sc')");ev('Exam.close()');go('today');p.click('[data-a=dqSet]');p.select_option('#dqx','Step 2 CK');T('No questions match');p.click('#modal .go');p.click('[data-a=quick]');T('No questions match your daily settings');assert p.is_visible('#dqc');p.click('[data-a=dqAll]');T('Start 20 questions');assert ev('P.daily')is None
    # a change to the app he asked for: a notice at the top right, one click loads it, and it is said once
    json.dump({'v':1,'sets':[],'app':{'v':'abc123','t':'Folders are <b>separate</b> now.'}},open(IX,'w'));ev('Packs.check()');p.wait_for_selector('#pop >> text=Your app change was accepted');assert 'Folders are <b>separate</b> now.' in p.inner_text('#pop') and 'Click to load' in p.inner_text('#pop');shot('school3');bx=p.locator('#pop').bounding_box();assert bx['y']<40 and bx['x']+bx['width']>1250
    with p.expect_event('load'):p.click('[data-a=popGo]')
    ready();p.wait_for_timeout(600);assert not p.locator('#pop').count() and ev("P.appSeen")=='abc123'
    c2=b.new_context(service_workers='block');c2.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());p2=c2.new_page();p2.goto(H);p2.wait_for_timeout(1800);assert not p2.locator('#pop').count(),'a new person did not ask for anything'
    p.set_viewport_size({'width':390,'height':800});go('objectives');assert ev('document.documentElement.scrollWidth-innerWidth')<=0 and p.is_visible('.undob');shot('school4')
    print('ERR',errs);b.close()
