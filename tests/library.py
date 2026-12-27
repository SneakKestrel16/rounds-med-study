# Tests Files, blocks, weeks and folders, and how the Question bank and Objectives use them. Needs make_files.py run once. Ends with ERR [].
import json,os,subprocess,time
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));F=HERE+'/files/';U='http://127.0.0.1:8127/';srv=subprocess.Popen(['python3','-m','http.server','8127','--bind','127.0.0.1'],cwd=os.path.dirname(HERE),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route('**/settings.json',lambda r:r.fulfill(json={'v':1,'claude':False}));c.route('**/packs/index.json',lambda r:r.fulfill(json={'v':1,'sets':[]}));p=c.new_page();p.set_default_timeout(12000);errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true');shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png')
    def wf(x):
        for _ in range(100):
            if ev(x):return
            p.wait_for_timeout(60)
        raise Exception(x)
    # a folder and a week saved by the version before this one still work
    p.goto(U+'#library');T('No files yet');ev("Store.put('items',{id:'oldd',kind:'dir',name:'Old folder',up:'',open:true,at:1});Store.put('items',{id:'oldw',kind:'week',title:'Old week',start:'2026-12-01',objs:[{id:'oo',t:'Explain X'}],src:null,at:1});render()");T('Old folder');T('Old week')
    row=lambda n:p.locator('div[data-dropdir]',has=p.locator('.dirb b:text-is('+json.dumps(n)+')'))
    def new(t,n,inside=None):
        row(inside).locator('[data-a=dirNew]').click() if inside else p.click(f'main [data-a=dirNew][data-id=""][data-t={t}]')
        if p.locator(f'[data-a=dirType][data-v={t}]').count():p.click(f'[data-a=dirType][data-v={t}]')
        p.fill('#dn',n);p.press('#dn','Enter');p.wait_for_selector('.dirb b:text-is('+json.dumps(n)+')')
    new('block','Block <b>2</b>');new('week','Week 1','Block <b>2</b>');new('week','Week 2','Block <b>2</b>');new('week','Week 10','Block <b>2</b>');new('folder','Slides','Week 1');new('folder','Extra','Slides')
    I=ev("Object.fromEntries(Object.values(S.items).map(i=>[pname(i),i.id]))");B=I['Block <b>2</b>'];assert ev(f"placePath('{I['Extra']}')")=='Block <b>2</b> / Week 1 / Slides / Extra';assert ev(f"weeksIn('{B}').map(pname)")==['Week 1','Week 2','Week 10']
    # the rules: blocks stay on top, weeks only in blocks, nothing inside itself
    for a,b2,t in((B,I['Old folder'],'stays at the top'),(I['Week 1'],I['Old folder'],'goes inside a block'),(I['Slides'],I['Extra'],'cannot go inside itself')):ev(f"dirMove('{a}','{b2}')");T(t)
    ev(f"dirMove('{I['Old week']}','{B}')");assert ev("placePath('oldw')")=='Block <b>2</b> / Old week'
    # files: into a place while adding, Anki with its deck as the source, the Anki tab
    p.select_option('#ldir',I['Slides']);p.set_input_files('#lf',F+'Renal lecture.pptx');T('Added Renal lecture');p.select_option('#ldir','');p.set_input_files('#lf',F+'new.apkg');p.wait_for_selector('#pq');p.click('[data-a=pok]');T('Added new');wf("Object.keys(S.sources).length==2")
    p.click('main summary:has-text("Paste text")');p.fill('#ptitle','Notes');p.fill('#ptext','Zebra stripes are unusual');p.click('[data-s=paste] .go');T('Added Notes');D=ev("Object.fromEntries(Object.values(S.sources).map(s=>[s.name,s.id]))");assert ev(f"[S.sources['{D['new']}'].file,S.sources['{D['Renal lecture']}'].file]")==['new.apkg','Renal lecture.pptx']
    p.click('[data-a=libTab][data-v=Anki]');assert p.locator('.frow').count()==1 and 'Not sorted yet' in p.inner_text('.frow');p.click('[data-a=libTab][data-v=""]')
    # types are worked out, can be sorted and grouped by, and changed for several at once; the choice is remembered
    assert ev("Object.fromEntries(Object.values(S.sources).map(s=>[s.name,s.kind]))")=={'Renal lecture':'Slides','new':'Anki','Notes':'Textbook or notes'} and ev("['x.png','a.pdf','Sketchy a.pdf','slides 3.pdf','b.docx'].map(guessKind)")==['Images','Lecture','Sketchy','Slides','Textbook or notes']
    p.click('[data-a=libBy][data-v=type]');assert [x.split()[0] for x in p.locator('.kh').all_inner_texts()]==['Slides','Anki','Textbook'];shot('l5');p.click('[data-a=libBy][data-v=name]');assert p.locator('.frow b').all_inner_texts()==['new','Notes','Renal lecture'];p.check('#fp'+D['Renal lecture']);p.select_option('#fkd','Lecture');T('1 file marked as Lecture');p.reload();p.wait_for_selector('.frow');assert p.get_attribute('[data-a=libBy][data-v=name]','aria-pressed')=='true';p.click('[data-a=libBy][data-v=place]')
    # a file can be dropped anywhere on the page
    ev("()=>{const d=new DataTransfer();d.items.add(new File(['Dropped words here'],'drop me.txt',{type:'text/plain'}));$('.hero').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d}))}");T('Added drop me');ev("dropSrc(Object.values(S.sources).find(s=>s.name=='drop me'));render()")
    # several at once: move, tag, then look by tag
    p.check('#fp'+D['new']);p.check('#fp'+D['Notes']);T('2 files selected');p.fill('#ftg','high yield');p.press('#ftg','Enter');T('Tagged 2 files');p.select_option('#fmv',I['Week 2']);T('2 files moved to Week 2');assert not p.locator('.pickbar').count();shot('l1')
    p.check('#fa'+B);T('3 files selected');p.click('[data-a=fNone]');p.click('.ftag >> nth=0');assert p.locator('.frow').count()==2;p.click('.ftag >> nth=0')
    # finding a source by what is written inside, and opening it at the card
    p.fill('#lfind','metoprolol 7');p.wait_for_selector('#lhits [data-a=srcOpen]');assert 'Week 2' in p.inner_text('#lhits') and 'Anki' in p.inner_text('#lhits');p.locator('#lhits [data-a=srcOpen]').first.click();p.wait_for_selector('#hit');assert 'Metoprolol 7' in p.inner_text('#hit');p.click('#modal [data-a=close]');p.fill('#lfind','');p.wait_for_selector('.dirb')
    # one file: name, kind, place, system, tags, where from
    p.locator(f'[data-a=srcEdit][data-id="{D["Notes"]}"]').click();p.fill('#sen','Zebra notes');p.select_option('#sek','Bootcamp');p.fill('#ses','Renal');p.fill('#set','a, a, #b');p.fill('#sef','https://example.com/x');p.click('#modal .go');s=ev(f"S.sources['{D['Notes']}']");assert (s['name'],s['kind'],s['sec'],s['tags'],s['from'])==('Zebra notes','Bootcamp','Renal',['a','b'],'https://example.com/x');assert p.get_attribute('.frow a','href')=='https://example.com/x'
    ev(f"Store.put('sources',{{...S.sources['{D['Notes']}'],from:'javascript:alert(1)'}});render()");assert not p.locator('.frow a').count()
    # dragging, open and close, keyboard, and a reload
    p.drag_and_drop(f'div[data-drag="{D["Notes"]}"]',f'[data-dropdir="{I["Extra"]}"]');wf(f"S.sources['{D['Notes']}'].dir=='{I['Extra']}'");p.click('#db'+B);assert p.get_attribute('#db'+B,'aria-expanded')=='false' and not p.locator('.frow').count();ev('Store.settle()');p.wait_for_timeout(200);p.reload();p.wait_for_selector('#db'+B);p.focus('#db'+B);p.keyboard.press('Enter');p.wait_for_selector('#db'+I['Week 1']);assert ev('document.activeElement.id')=='db'+B
    # choices come in a new order each time; after answering, the picked one is first, the right one second, and letters stay put
    ev("location.hash='today'");p.click('main [data-a=starter]');p.wait_for_selector('.vig');rows=lambda:[(x.split('.')[0],x.split('\n')[1].strip()) for x in p.locator('.ch .pick').all_inner_texts()];seen=set()
    for _ in range(12):ev("Exam.close()");ev("Exam.start({ids:['s01'],mode:'tutor',name:'o'})");seen.add(tuple(t for _,t in rows()));assert [l for l,_ in rows()]==list('ABCDE')
    assert len(seen)>4 and len({x.index('Diffuse effacement of podocyte foot processes') for x in seen})>2
    r0=dict((t,l) for l,t in rows());right='Diffuse effacement of podocyte foot processes';wrong=next(t for t in r0 if t!=right);p.keyboard.press(r0[wrong].lower());assert ev("S.questions.s01.ch[Exam.a().pick]")==wrong;p.keyboard.press('Shift+'+r0[right]);assert ev("Exam.a().out.map(i=>S.questions.s01.ch[i])")==[right];p.keyboard.press('Shift+'+r0[right]);p.click('[data-a=xsubmit]')
    r1=rows();assert [t for _,t in r1[:2]]==[wrong,right] and dict((t,l) for l,t in r1)==r0,r1;t=p.inner_text('.ch');assert t.index('Your answer.')<t.index('Right answer.')<t.index('Why this is the best answer')<t.index('The other choices');p.wait_for_timeout(700);shot('l4');v=lambda q:ev(f"(()=>{{const r=$('{q}').getBoundingClientRect(),m=$('.xm').getBoundingClientRect();return r.top>=m.top-2&&r.bottom<=m.bottom+2}})()");assert v('.ch>.wrong') and v('.ch>.right')
    ev("Exam.close()");ev("Exam.start({ids:['s01'],mode:'tutor',name:'o'})");p.click(f'.pick:has-text("{right}")');p.click('[data-a=xsubmit]');assert rows()[0][1]==right and 'Your answer, and it is right' in p.inner_text('.ch')
    ev("Exam.close()");ev("Store.put('sets',{id:'old',kind:'set',name:'Old',mode:'tutor',ids:['s01'],a:{s01:{pick:2,out:[],hl:[],sec:3,done:false}},left:null,at:1,i:0,over:false});Exam.open(S.sets.old)");assert [t for _,t in rows()]==ev('S.questions.s01.ch');ev("Exam.close();for(const q of bank())q.log=[];Store.del('sets','old')")
    # the question bank: only block, week and system, several at once
    ev("A.starter()");p.wait_for_selector('.vig');ev("Exam.a().pick=0;A.xsubmit()");p.click('[data-a=xfind]');p.wait_for_selector('#xhits .list, #xhits p:not(:has-text("Looking"))');p.keyboard.press('Escape');ev('Exam.close()');ev("location.hash='practice'");p.wait_for_selector('.pks');assert not p.locator('#pfex,#pfdi,#pfsr,#pfpi').count()
    n=lambda:int(p.inner_text('#pfgo').split()[1]);p.click('[data-k=st][data-v=all]');assert n()==20;q=ev("bank().map(q=>[q.id,q.sys])");ren=[i for i,s in q if s=='Renal'];neu=[i for i,s in q if s=='Neurology'];ix={s:i for i,s in enumerate(ev('SYSTEMS'))}
    p.check(f'#py{ix["Renal"]}');assert n()==len(ren);p.check(f'#py{ix["Neurology"]}');assert n()==len(ren)+len(neu);p.click('[data-a=pfNone][data-v=syss]');assert n()==20
    p.click('[data-k=list]');p.fill('#pfq','minimal change');wf("document.querySelectorAll('[data-c=qPick]').length==1");p.check('#qall');p.fill('#pfq','');wf("document.querySelectorAll('[data-c=qPick]').length==20");p.check('#qp'+neu[0]);T('2 questions chosen');p.select_option('#qput',I['Week 1']);T('2 questions put in Week 1');p.check('#qp'+neu[1]);p.select_option('#qput',I['Week 2']);T('1 question put in Week 2')
    ev(f"Store.put('questions',{{...S.questions['{ren[1]}'],obj:['oo']}});Store.put('questions',{{...S.questions['s07'],sec:'week 10'}});render()") # through an objective, and through a bookmark with the week's name
    box=lambda i:f'[id="pp{i}"]';p.check(box(B));assert n()==5 and p.is_checked(box(I['Week 2']));p.uncheck(box(I['Week 1']));assert n()==3 and not p.is_checked(box(B)),n();p.check(f'#py{ix["Renal"]}');assert n()==1;p.check(box(I['Week 1']));assert n()==2;p.click('[data-a=pfNone][data-v=syss]');p.check(box('none'));assert n()==20;p.click('[data-a=pfNone][data-v=pl]');shot('l2')
    p.check('#qp'+ren[0]);p.check('#qp'+neu[0]);p.click('[data-a=qFlag]');T('Marked');p.click('[data-a=qStart]');p.wait_for_selector('.vig');assert sorted(ev('Exam.s.ids'))==sorted([ren[0],neu[0]]);ev('Exam.close()');p.check(box(I['Week 1']));p.click('#pfgo');p.wait_for_selector('.vig');assert ev('Exam.s.name').startswith('Week 1');ev('Exam.close()')
    # answered questions come back when they are due, longest overdue first, mixed with new ones
    r=ev('''()=>{const ago=n=>Date.now()-n*864e5,L=(...a)=>a.map(([n,ok])=>({t:ago(n),c:0,ok,sec:1,m:'tutor'})),q=l=>({log:l}),d=l=>Math.round((fromDay(backOn(q(l)))-fromDay(day()))/864e5);
      return[d(L([0,true])),d(L([0,false])),d(L([4,true],[0,true])),d(L([9,true],[7,true],[0,true])),d(L([9,true],[7,false],[0,true])),d(L([5,true])),isDue(q(L([5,true]))),isDue(q(L([0,true]))),isDue(q([])),d(L(...Array(12).fill([0,true])))]}''');assert r==[1,1,3,7,1,-4,True,False,False,140],r
    r=ev('''()=>{const mk=(i,n)=>({id:i,log:n?[{t:Date.now()-n*864e5,ok:true}]:[]}),l=[...Array(30)].map((_,i)=>mk('n'+i,0)).concat([...Array(30)].map((_,i)=>mk('d'+i,2+i))),a=mixed(l,20),c=mixed(l.slice(0,3).concat(l.slice(30)),20),e=mixed(l.slice(0,30),20);return[a.filter(q=>q.log.length).length,a.some(q=>q.id=='d29'),a.some(q=>q.id=='d0'),c.length,c.filter(q=>q.log.length).length,e.length,new Set(a).size]}''');assert r==[12,True,False,20,17,20,20],r
    ev("Store.put('questions',{...S.questions.s05,log:[{t:Date.now()-3*864e5,c:0,ok:true,sec:9,m:'tutor'}]});Store.put('questions',{...S.questions.s06,log:[{t:Date.now(),c:0,ok:true,sec:9,m:'tutor'}]});T.practice.pl=[];T.practice.syss=[];location.hash='practice'");p.wait_for_selector('.pks');p.click('[data-a=pf][data-v=due]');assert ev("inBank().some(q=>q.id=='s05')&&!inBank().some(q=>q.id=='s06')");p.click('[data-a=pf][data-v=ready]');T('to review and');ev("Exam.start({ids:['s06'],mode:'tutor',name:'z'});Exam.a().pick=0;A.xsubmit()");p.wait_for_selector('text=Comes back');ev("Exam.close();for(const i of['s05','s06'])Store.put('questions',{...S.questions[i],log:[]})")
    # objectives: weeks sit in their block, and a new week can make a new block
    ev("location.hash='objectives'");p.wait_for_selector('.wks');assert p.locator('.wks .blk').first.inner_text()=='Block <b>2</b>';p.click('.wks [data-a=wkNew]');assert p.input_value('#wkb')==B;p.fill('#wkt','Week 4');p.fill('#wknb','Block 3');p.fill('#wko','- Compare A and B\n- Explain C');p.click('[data-s=wkSave] .go');T('2 objectives saved');assert ev("placePath(Object.values(S.items).find(i=>i.title=='Week 4').id)")=='Block 3 / Week 4';shot('l3')
    p.click('.wks [data-a=blkPlay] >> nth=0');p.wait_for_selector('.pks');assert n()==5
    # a request carries the block, week, files and every objective in the block
    ev("location.hash='library'");p.check('#fp'+D['new']);r=ev("(()=>{T.sets.src=[...T.library.pick];T.sets.wk='%s';return askText()})()"%B);assert '**Place:** Block <b>2</b>\n' in r and '**Files:** new' in r and '- Explain X' in r and '(see objectives)' in r,r;ev('A.fNone()')
    # deleting a place keeps files and questions, and Undo puts it back
    p.locator(f'[data-a=dirEdit][data-id="{I["Week 2"]}"]').click();p.click('[data-a=dirDel]');T('No files or questions are deleted');p.click('#modal [data-a=yes]');T('Week 2 deleted');assert ev(f"S.sources['{D['new']}'].dir")==B and len(ev('bank()'))==20;p.click('#toast >> text=Undo');assert ev(f"S.sources['{D['new']}'].dir")==I['Week 2']
    p.locator(f'[data-a=dirEdit][data-id="{B}"]').click();p.click('[data-a=dirDel]');p.click('#modal [data-a=yes]');wf(f"!S.items['{B}']");assert ev(f"S.items['{I['Week 1']}'].up")=='';p.click('#toast >> text=Undo')
    p.check('#fp'+D['new']);p.click('[data-a=fDel]');p.click('#modal [data-a=yes]');wf("Object.keys(S.sources).length==2")
    # an Anki deck becomes flashcards as it was: fill-in cards stay fill-in, and new ones are spread over days
    ev("location.hash='library'");p.set_input_files('#lf',F+'new.apkg');p.wait_for_selector('#pq');p.click('[data-a=pok]');T('Added new');A=ev("Object.values(S.sources).find(s=>s.name=='new').id");n0=ev("Object.keys(S.cards).length")
    ev("location.hash='cards'");p.select_option('#csrc',A);p.click('[data-a=pairCards]');T('45 cards from new');T('45 cards will be added, 20 a day for 3 days');shot('l6');p.uncheck('#dkl input >> nth=0');T('44 cards will be added');p.fill('#dkq','bug');T('5 cards will be added, all ready today');p.press('#dkq','Enter');p.wait_for_timeout(60);assert ev("Object.keys(S.cards).length")==n0;p.fill('#dkq','no such');assert p.is_disabled('#modal .go');p.fill('#dkq','');p.click('#modal .go');T('44 cards added')
    r=ev(f"(()=>{{const l=Object.values(S.cards).filter(c=>c.src=='{A}'),d=i=>l.filter(c=>c.due==addDays(day(),i)).length;return[d(0),d(1),d(2),l.filter(c=>c.type=='cloze').length,l.find(c=>c.f.includes('Metoprolol 7')).f,l.find(c=>c.f=='Bug 1?').b]}})()");assert r==[20,20,4,39,'{{c1::Metoprolol 7}} reduces mortality in heart failure','Staph aureus & friends'],r
    p.click('[data-a=study]');p.wait_for_selector('.flip');assert '[…]' in p.inner_text('.flip');p.click('[data-a=flip]');assert 'Metoprolol' in p.inner_text('.flip');p.click('[data-a=stopCards]');p.click('[data-a=pairCards]');T('1 card from new');p.keyboard.press('Escape')
    # a deck added before this version still works, and says how to get its fill-in cards
    r=ev("deckList([{loc:'Card 1',text:'What is A?\\nIt is B\\nMore\\nTags: x y'},{loc:'Card 2',text:'A drug lowers it\\nTags: x'}])");assert r=={'out':[{'f':'What is A?','b':'It is B\nMore','tags':'x y','type':'basic'}],'left':1},r
    r=ev("(async()=>{const n=[...Array(1500)].map((_,i)=>({loc:'Card '+(i+1),text:'Front '+i+'\\nBack',fl:('Front '+i).length}));const t=performance.now();deckCards({id:'big',name:'Big'},n,new Set());A.deckSave();await Store.settle();const a=Math.round(performance.now()-t);Object.values(S.cards).forEach(c=>Store.del('cards',c.id));return a})()");print('1,500 cards in',r,'ms');assert r<6000
    # the warning at the end of a block says it or they
    for k,w in((1,'1 question is not answered. It will count as missed.'),(2,'2 questions are not answered. They will count as missed.')):ev(f"Exam.start({{ids:bank().slice(0,{k}).map(q=>q.id),mode:'timed',name:'w'}});A.xend()");T(w);p.keyboard.press('Escape');ev('Exam.close()')
    # damaged links between places cannot hang the page
    ev(f"S.items['{I['Slides']}'].up='{I['Extra']}';render()");assert ev('dirList().length')>3;ev("location.hash='practice'");p.wait_for_selector('.pks')
    p.set_viewport_size({'width':375,'height':667})
    for v in('library','practice','objectives'):ev(f"location.hash='{v}'");p.wait_for_timeout(150);assert ev('document.documentElement.scrollWidth-innerWidth')<=0,v
    print('ERR',errs);b.close()
finally:srv.kill()
