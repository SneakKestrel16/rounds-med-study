# Tests tags, numbered objectives, the plus and minus tree, choosing a quiz, copying questions, where a question fits, requests, and the plan by block and week. Ends with ERR [].
import json,mimetypes,os
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));U='https://tester.github.io/rounds-med-study/' # served from this folder, so requests work as they do on the website
os.makedirs(HERE+'/shots',exist_ok=True)
LIST='''Essentials 1.1 Course Guide
01 - Hematology
LO1: Explain how iron is absorbed and
stored in the body
LO2 - Compare the microcytic anemias
LO3. Interpret iron studies
02 - Oncology
LO1: Describe the two-hit hypothesis
LO2: Explain how imatinib works
Office hours are on Monday'''
QUIZ='''Hematology quiz
1. A 34-year-old woman has fatigue and craves ice. Her ferritin is 6 ng/mL. What is the most likely
diagnosis?
A. Iron deficiency anemia
B. Beta thalassemia trait
C. Anemia of chronic disease
D. Sideroblastic anemia
Answer: A
Explanation: A low ferritin is specific for iron deficiency.
2) Which protein carries iron in plasma?
A) Ferritin  B) Transferrin  C) Hepcidin  D) Hemoglobin  E) Albumin
3. Which finding fits lead poisoning?
A. Basophilic stippling
B. Smudge cells
C. Auer rods
4. Which cell makes platelets?
*A. Megakaryocyte
B. Reticulocyte
C. Myoblast
5. Which vitamin helps iron absorption?
A. Vitamin C
B. Vitamin K
C. Vitamin D
Answer Key
2. B 3. A
'''
def serve(r):
    f=os.path.join(os.path.dirname(HERE),r.request.url.split('?')[0].split('#')[0][len(U):] or 'index.html');r.fulfill(path=f,content_type=mimetypes.guess_type(f)[0] or 'text/plain') if os.path.isfile(f) else r.fulfill(status=404)
if 1:
  with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route(U+'**',serve);c.route('**/settings.json',lambda r:r.fulfill(json={'v':1,'claude':False}));c.route('**/packs/index.json',lambda r:r.fulfill(json={'v':1,'sets':[]}));p=c.new_page();p.set_default_timeout(9000);errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true');shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png');go=lambda v:(ev(f"location.hash='{v}'"),p.wait_for_timeout(120))
    up=lambda n,t:p.set_input_files('#lf',{'name':n,'mimeType':'text/plain','buffer':t.encode()})
    # the three tags are there from the start; add, rename, delete, and Undo
    p.goto(U+'#library');T('No files yet');tags=lambda:ev('allTags()');assert tags()==['Lecture Material','Objectives','Practice/Quiz Questions'];p.click('[data-a=tagBox]');p.fill('#tnn','High yield, #1');p.click('#modal .go');T('Tags saved');assert tags()[3]=='High yield 1'
    p.click('[data-a=tagBox]');p.fill('#tn3','lecture material');p.click('#modal .go');T('There are two tags called');p.fill('#tn3','Boards');p.click('#modal .go');T('Tags saved');assert tags()[3]=='Boards'
    # a file tagged Objectives builds them: numbers kept, broken lines joined, page titles and other lines ignored
    ev("Store.put('items',{id:'dess',kind:'dir',t:'block',name:'Essentials 1.1',up:'',open:true,at:1});render()");p.check('#lnt1');up('Course guide.txt',LIST);T('Objectives from Course guide');v=p.input_value('#oux');assert v.split('\n')==['Essentials 1.1','','01 - Hematology','LO1: Explain how iron is absorbed and stored in the body','LO2: Compare the microcytic anemias','LO3: Interpret iron studies','','02 - Oncology','LO1: Describe the two-hit hypothesis','LO2: Explain how imatinib works'],v
    T('1 block, 2 weeks, 5 objectives');shot('g1');p.click('#modal .go');T('2 weeks, 5 objectives added');assert ev("location.hash")=='#objectives';W=ev("Object.fromEntries(weeks().map(w=>[w.title,w.id]))");H=W['01 - Hematology'];O=W['02 - Oncology'];L=lambda w,n:ev(f"S.items['{w}'].objs.find(o=>o.n=='{n}').id")
    p.wait_for_selector('.lo');assert ev(f"placePath('{H}')")=='Essentials 1.1 / 01 - Hematology';shot('g2')
    r=ev('''()=>fileOutline([{text:'Week 3: Cardiology\\nLearning Objectives\\n• Describe the cardiac cycle\\n• Pressure-volume loops in valve disease\\nReading: chapter 4\\n04 - Pulmonology\\nLO1\\nExplain V/Q mismatch\\nLO2\\nInterpret lung function tests\\nDescribe your week in the diary'}],'X')''');assert r=='Week 3: Cardiology\n- Describe the cardiac cycle\n- Pressure-volume loops in valve disease\n\n04 - Pulmonology\nLO1: Explain V/Q mismatch\nLO2: Interpret lung function tests',r
    # the same list again changes nothing; the outline box makes blocks, weeks and objectives, and Undo takes them back
    go('library');p.click('.frow [data-a=srcObj]');p.click('#modal .go');T('Everything in it was already there');p.click('[data-a=outNew]');p.fill('#oux','SCoPE\nEssentials 1.2\n11 - Nephrology\nExplain how the kidney concentrates urine\n1. Compare loop and thiazide diuretics');T('2 blocks, 1 week, 2 objectives');p.click('#modal .go');T('2 blocks, 1 week, 2 objectives added');N=ev("weeks().find(w=>w.title=='11 - Nephrology').id");assert ev(f"[placePath('{N}'),S.items['{N}'].objs.map(o=>o.n+o.t[0])]")==['Essentials 1.2 / 11 - Nephrology',['LO1E','LO2C']]
    p.click('#toast >> text=Undo');assert ev('[blocks().length,weeks().length]')==[1,2]
    # plus and minus: weeks open and close, and this stays after a reload
    n=lambda:p.locator('.lo').count();assert n()==2;p.click('#ob'+O);assert n()==1 and p.inner_text('#ob'+O+' .pm')=='+' and p.inner_text('#ob'+H+' .pm')=='−';ev('Store.settle()');p.wait_for_timeout(150);p.reload();p.wait_for_selector('.lo');assert n()==1;p.click('#obdess');assert n()==0;p.click('#obdess')
    # objectives: add with the next number, edit the number, refuse one in use, move to another week, delete and Undo
    p.fill('#on'+H,'Explain hemolysis');p.press('#on'+H,'Enter');p.wait_for_selector('text=LO4');lo4=L(H,'LO4');p.click(f'[data-a=objEdit][data-id="{lo4}"]');p.fill('#oen','lo2');p.click('#modal .go');T('LO2 is already used');p.fill('#oen','7');p.fill('#oet','Explain <b>hemolysis</b>');p.click('#modal .go');assert L(H,'LO7')==lo4
    p.click(f'[data-a=objEdit][data-id="{lo4}"]');p.select_option('#oew',O);p.click('#modal .go');T('Moved to 02 - Oncology');assert ev(f"[loWeek('{lo4}').id,S.items['{H}'].objs.length]")==[O,3];p.click(f'[data-a=objEdit][data-id="{lo4}"]');p.click('[data-a=objDel]');T('Objective deleted');assert ev(f"!loWeek('{lo4}')");p.click('#toast >> text=Undo');assert ev(f"loWeek('{lo4}').id")==O
    # an old week without numbers counts them, and they do not shift when one is deleted
    ev("Store.put('items',{id:'old',kind:'week',title:'Old',start:'2026-12-01',objs:[{id:'a1',t:'First thing'},{id:'a2',t:'Second thing'},{id:'a3',t:'Third thing'}],src:null,oo:true,at:1});render()");p.click('[data-a=objEdit][data-id=a1]');assert p.input_value('#oen')=='LO1';p.click('[data-a=objDel]');assert ev("S.items.old.objs.map(o=>o.n)")==['LO2','LO3'];ev("Store.del('items','old');render()")
    # several at once: Shift ticks a run, objectives move to a week and keep their questions, taken numbers change, weeks move to a block, Undo restores all
    ev("window.before_=clone(S.items);const o=(w,n)=>[...Array(n)].map((_,i)=>({id:w+i,t:w+' thing '+i,n:'LO'+(i+1)}));for(const b of['x','y'])Store.put('items',{id:'b'+b,kind:'dir',t:'block',name:'Zz '+b,up:'',oo:true,at:1});for(const[w,b,n]of[['wa','bx',5],['wb','bx',2],['wc','by',2]])Store.put('items',{id:w,kind:'week',title:w,start:'',up:b,objs:o(w,n),src:null,oo:true,at:1});Store.put('questions',{...clone(STARTER[0]),id:'mvq',log:[],obj:['wa1']});render()")
    at=lambda w:ev(f"S.items['{w}'].objs.map(o=>o.id+o.n)");k=lambda v:p.locator(f'[id="oc{v}"]');bar=lambda:p.inner_text('#obbar b')
    k('lo:wa1').scroll_into_view_if_needed();y=k('lo:wa1').bounding_box()['y'];k('lo:wa1').click();assert abs(k('lo:wa1').bounding_box()['y']-y)<2,'the list jumped';k('lo:wa3').click(modifiers=['Shift']);assert bar()=='3 objectives selected' and k('wa').evaluate('e=>e.indeterminate') and p.locator('#obw').count()==0;shot('h1');p.select_option('#obo','wc');T('3 objectives moved to wc');assert at('wc')==['wc0LO1','wc1LO2','wa1LO3','wa2LO4','wa3LO5'],at('wc');assert at('wa')==['wa0LO1','wa4LO5'] and ev("objQs('wa1').length")==1 and p.locator('#obbar').count()==0
    p.locator('#toast >> text=Undo').last.click();assert at('wc')==['wc0LO1','wc1LO2'] and len(at('wa'))==5
    k('bx').check();assert bar()=='2 weeks with 7 objectives selected';k('lo:wb0').uncheck();assert bar()=='1 week with 5 objectives and 1 objective selected' and k('bx').evaluate('e=>e.indeterminate');p.select_option('#obw','by');T('1 week moved to Zz y');assert ev("[S.items.wa.up,S.items.wb.up]")==['by','bx'] and bar()=='1 objective selected'
    k('lo:wb0').uncheck();k('wa').check();p.select_option('#obw','by');T('Already there');k('wb').check();p.select_option('#obw','-');T('2 weeks moved out of their block');assert ev("[S.items.wa.up,S.items.wb.up]")==['','']
    # emptying a whole week into another keeps the week, and ticking every objective is the same as ticking the week
    k('lo:wb0').check();k('lo:wb1').check();assert k('wb').is_checked();p.select_option('#obo','wc');T('2 objectives moved to wc');assert at('wb')==[] and len(at('wc'))==4;k('wb').check();assert bar()=='1 week selected' and p.locator('#obo').count()==0;p.click('[data-a=obNone]');assert p.locator('#obbar').count()==0
    ev("for(const i of['bx','by','wa','wb','wc'])Store.del('items',i);Store.del('questions','mvq');render()");assert ev("JSON.stringify(Object.keys(S.items).sort())==JSON.stringify(Object.keys(before_).sort())")
    # a file can be tagged with the objectives it covers, one at a time or several files at once
    go('library');[p.uncheck(f'#lnt{i}') for i in(1,)];p.check('#lnt0');up('Iron lecture.txt','Iron is absorbed in the duodenum.');T('Added Iron lecture');up('Cancer lecture.txt','Imatinib blocks BCR-ABL.');T('Added Cancer lecture');p.uncheck('#lnt0');I=ev("Object.fromEntries(Object.values(S.sources).map(s=>[s.name,s.id]))");assert ev(f"tagsOf(S.sources['{I['Iron lecture']}'])")==['Lecture Material']
    p.click(f'[data-a=srcEdit][data-id="{I["Iron lecture"]}"]');p.click('#sod summary');p.click(f'#op-pm{H}');p.check(f'[id="oplo:{L(H,"LO1")}"]');T('1 objective chosen');assert ev(f"$('#op{H}').indeterminate&&$('#opdess').indeterminate");shot('g3');p.click('#modal .go');T('Covers');assert ev(f"loLabel(S.sources['{I['Iron lecture']}'].objs)")=='01 - Hematology LO1'
    p.check('#fp'+I['Cancer lecture']);p.click('[data-a=fObj]');p.check('#op'+O);T('3 objectives chosen');p.click('#modal .go');T('1 file linked to 3 objectives')
    p.check('#fp'+I['Cancer lecture']);p.select_option('#fts','+Boards');T('Tagged 1 file');p.select_option('#fts','-Boards');T('Tag taken off 1 file');p.click('[data-a=fNone]')
    # renaming a tag keeps its job and follows the files; deleting it takes it off, and Undo brings it back
    p.click('[data-a=tagBox]');p.fill('#tn0','Lectures');p.click('#modal .go');T('Tags saved');assert ev("tagged('src').length")==2 and ev(f"tagsOf(S.sources['{I['Iron lecture']}'])")==['Lectures'];p.click('[data-a=tagBox]');p.click('[data-a=tagDel][data-v="0"]');T('It comes off 2 files');p.click('#modal [data-a=yes]');assert ev("tagged('src').length")==0;p.click('#toast >> text=Undo');assert ev("tagged('src').length")==2
    # copying questions: answers under them, starred, or in a key; 3 to 5 choices; one without an answer is left out
    p.check('#lnt2');up('Heme quiz.txt',QUIZ);T('4 questions in Heme quiz');T('1 more question has no clear answer');assert p.input_value('#qzs')=='Hematology and oncology';shot('g4');p.click('#modal .go');T('4 questions added to your bank');p.uncheck('#lnt2')
    q=ev("bank().sort((a,b)=>b.at-a.at).map(q=>[q.stem,q.lead,q.ch.length,q.ch[q.ans],q.best,q.exam])");assert q[0]==['A 34-year-old woman has fatigue and craves ice. Her ferritin is 6 ng/mL.','What is the most likely diagnosis?',4,'Iron deficiency anemia','A low ferritin is specific for iron deficiency.','Step 1'],q[0];assert [x[3] for x in q[1:]]==['Transferrin','Basophilic stippling','Megakaryocyte'],q
    p.click('.frow [data-a=srcQuiz]');T('already in your bank')
    # after answering: block, week, organ system and objective, and one can be chosen there
    qi=ev("bank().find(q=>q.lead.startsWith('What is the most')).id");ev(f"Exam.start({{ids:['{qi}'],mode:'tutor',name:'x'}});Exam.a().pick=1;A.xsubmit()");t=p.inner_text('.fits');assert 'Not sorted yet' in t and 'Not linked yet' in t and 'Hematology and oncology' in t;assert not p.locator('[data-a=xreport]').count();p.click('[data-a=xobj]');p.click(f'#op-pm{H}');p.check(f'[id="oplo:{L(H,"LO2")}"]');p.click('#modal .go');t=p.inner_text('.fits');assert 'Essentials 1.1' in t and '01 - Hematology' in t and 'LO2 Compare the microcytic anemias' in t,t;p.locator('.fits').scroll_into_view_if_needed();shot('g5');ev('Exam.close()')
    # every starter question explains the right answer and each wrong one
    assert ev("STARTER.every(q=>bestOf(q)&&q.why.every(Boolean)&&q.ch.every((c,k)=>k==q.ans||vsOf(q,k)))")
    # a quiz from the test, blocks, weeks and objectives: a block takes its weeks and objectives; taking one out keeps the rest
    ev(f"for(const x of STARTER)Store.put('questions',{{...clone(x),obj:x.id=='s06'?['{L(H,'LO1')}']:x.id=='s07'?['{L(O,'LO1')}']:x.id=='s12'?['{L(O,'LO2')}']:[]}});T.practice.st='all'");go('practice');p.wait_for_selector('.tree');cnt=lambda:int(p.inner_text('#pfgo').split()[1]);bx=lambda i:f'[id="pp{i}"]';assert cnt()==20
    p.check(bx('dess'));assert cnt()==4;p.click(f'#pp-pm{O}');assert p.is_checked(bx(O)) and p.is_checked(bx('lo:'+L(O,'LO1')));p.uncheck(bx('lo:'+L(O,'LO1')));assert cnt()==3 and p.is_checked(bx(H)) and not p.is_checked(bx(O)) and ev(f"$('{bx(O)}').indeterminate")
    p.click('[data-k=exam][data-v="Step 2 CK"]');assert cnt()==1;shot('g6');p.click('[data-k=exam][data-v=""]');p.uncheck(bx(H));assert cnt()==1;p.check(bx('lo:'+L(O,'LO1')));assert p.is_checked(bx(O)) and cnt()==2;p.focus(f'#pp-pm{O}');p.keyboard.press('Enter');assert not p.locator(bx('lo:'+L(O,'LO1'))).count() and ev('document.activeElement.id')==f'pp-pm{O}'
    # asking for new ones: only the ticked objectives, made from the lecture files that cover them, in the style of the quiz file
    p.click('[data-a=pfAsk]');p.wait_for_selector('#rso');t=ev('askText()');assert '- Describe the two-hit hypothesis\n- Explain how imatinib works' in t and 'iron' not in t.lower().split('**objectives')[1] and '**Files:** Cancer lecture\n' in t and '**Example questions:** Heme quiz\n' in t and '**Place:** Essentials 1.1 / 02 - Oncology\n' in t,t;shot('g7')
    p.check('[id="rkdess"]');t=ev('askText()');assert '**Place:** Essentials 1.1\n' in t and 'Cancer lecture; Iron lecture' in t and 'microcytic' in t,t;p.click('[data-a=rsNoSrc]');assert '**Files:**' not in ev('askText()')
    # the plan by block and week: in order, half an hour an objective, hours kept when a week is renamed
    go('plan');assert p.get_attribute('[data-a=planBy][data-v=week]','aria-pressed')=='true' and p.is_checked('#pldess');p.fill('#pldate',ev('addDays(day(),12)'));p.press('#pldate','Tab');T('Next two weeks');T('Hours for each week');assert ev("planTopics(P.plan).map(x=>[planName(x.n),x.h])")==[['01 - Hematology',2],['02 - Oncology',2]];p.fill('#tw0','9');p.press('#tw0','Tab');s=ev("schedule().flatMap(d=>d.items.map(i=>planName(i.n)))");assert s.index('01 - Hematology')<s.index('02 - Oncology')<s.index('Mixed timed blocks and review') and '01 - Hematology' not in s[s.index('02 - Oncology')+1:],s;shot('g8')
    if ev("schedule()[0].items.length"):p.check('.days .now input >> nth=0');h=ev(f"spent(P.plan,'wk:{H}')");assert h>0;ev(f"Store.put('items',{{...S.items['{H}'],title:'01 - Heme'}});render()");T('01 - Heme');assert ev(f"spent(P.plan,'wk:{H}')")==h
    go('today');T('to your block exam');go('plan');p.click('[data-a=planBy][data-v=sys]');T('Topics');assert p.input_value('#pldate')=='';p.click('[data-a=planBy][data-v=week]')
    # a plan saved before this still opens by organ system
    ev("P.plan={exam:addDays(day(),60),days:[0,1,2,3,4,5,6],hrs:6,off:[],topics:SYSTEMS.map(n=>({n,h:4})),log:{}};render()");T('Next two weeks');assert p.get_attribute('[data-a=planBy][data-v=sys]','aria-pressed')=='true' and ev('schedule().length')==60;p.click('[data-a=planBy][data-v=week]');assert ev("Array.isArray(P.plan.wsel)")
    # suggested objectives: guesses to approve, a choice that can be changed, Undo, and what Claude suggested first
    ev("for(const w of weeks())Store.del('items',w.id);for(const q of bank())Store.del('questions',q.id);for(const x of STARTER)Store.put('questions',clone(x));const M=%s;const by={};for(const o of M.objectives)(by[o.w]??=[]).push({id:'m'+o.id.replace('.','_'),t:o.t});Object.entries(by).forEach(([t,l],i)=>Store.put('items',{id:'mw'+i,kind:'week',title:t,start:'',up:'',objs:l,src:null,at:1}));P.matches={s01:'m9_1',s02:'',s03:'gone'};1"%open(HERE+'/match.json').read());go('objectives');T('20 questions have no objective yet');T('Claude has suggested one for 1 of them');p.click('[data-a=mtGo]');T('Match questions to objectives')
    r=ev("T.mt.rows.map((r,i)=>[r.q.id,r.ai,$('#mt'+i).checked,$('#ms'+i).value])");assert r[0]==['s01',True,True,'m9_1'] and 's02' not in [x[0] for x in r],r;t=json.load(open(HERE+'/match.json'))['truth'];pre=[x for x in r[1:] if x[2]];assert len(pre)>=6 and all(x[3][1:].replace('_','.') in t[x[0]].split() for x in pre),pre;assert len(r)==19;shot('g9')
    p.select_option('#ms0','m11_1');n0=int(p.inner_text('#mtgo').split()[1]);p.uncheck('#mt1');assert int(p.inner_text('#mtgo').split()[1])==n0-1;p.select_option('#ms2','');assert not p.is_checked('#mt2');k=[x for x in ev("T.mt.rows.map((r,i)=>$('#mt'+i).checked?r.q.id:'')") if x];p.click('#mtgo');T(f'{len(k)} questions linked');assert ev("S.questions.s01.obj[0]")=='m11_1' and ev("bank().filter(q=>q.obj?.length).length")==len(k) and 's01' not in ev('P.matches');T('That was the last of them') if False else None
    if p.locator('#modal [data-a=close]').count():p.click('#modal [data-a=close]')
    p.click('#toast >> text=Undo');assert ev("bank().filter(q=>q.obj?.length).length")==0 and ev("P.matches.s01")=='m9_1'
    assert ev("[takeMatches({s04:'m7_1',s05:'nope',zz:'m7_1',s06:5}),P.matches.s04,'s05' in P.matches]")==[1,'m7_1',False]
    # a question says where to check it: the starter block has looked-up links, others search PubMed and say so
    ev("Exam.start({ids:['s12'],mode:'tutor',name:'x'});Exam.a().pick=0;A.xsubmit()");l=p.locator('.src a');assert l.get_attribute('href')=='https://pmc.ncbi.nlm.nih.gov/articles/PMC11343900' and '3.3 to' not in p.inner_text('#exam') and 'Named by Claude' not in p.inner_text('.src');l.scroll_into_view_if_needed();shot('g10');ev("Exam.close();Store.put('questions',{...S.questions.s13,id:'zz1',ref:{t:'A <b>guideline</b>, 2024',u:'javascript:alert(1)'}});Exam.start({ids:['zz1'],mode:'tutor',name:'x'});Exam.a().pick=0;A.xsubmit()");assert p.get_attribute('.src a','href').startswith('https://pubmed.ncbi.nlm.nih.gov/?term=A%20%3Cb') and 'Named by Claude' in p.inner_text('.src');ev('Exam.close()');assert ev("STARTER.every(q=>refOf(q).u.startsWith('https://'))")
    # a corrected starter explanation reaches the saved copy, and answers stay
    ev("Store.put('questions',{...S.questions.s12,why:['old','old','old','old','old'],log:[{t:1,c:0,ok:false,sec:1,m:'tutor'}]});Store.put('questions',{...S.questions.s13,why:['mine','','','',''],fixed:5});freshStarters()");assert ev("[S.questions.s12.why[0]!='old',S.questions.s12.log.length,S.questions.s13.why[0]]")==[True,1,'mine']
    # speed with a big list, and small screens
    r=ev("()=>{for(let b=0;b<8;b++){Store.put('items',{id:'big'+b,kind:'dir',t:'block',name:'Big '+b,up:'',at:1});for(let w=0;w<11;w++)Store.put('items',{id:'bw'+b+'x'+w,kind:'week',title:w+' - W',start:'',up:'big'+b,objs:[...Array(20)].map((_,i)=>({id:'q'+b+'x'+w+'x'+i,t:'Objective '+i,n:'LO'+(i+1)})),src:null,at:1})}const o=[];for(const v of['practice','objectives','library','sets','plan']){view=v;const t=performance.now();render();o.push(Math.round(performance.now()-t))}return o}");print('ms with 1,760 objectives',r);assert max(r)<900
    p.set_viewport_size({'width':375,'height':700})
    for v in('objectives','library','practice','sets','plan'):go(v);p.wait_for_timeout(100);assert ev('document.documentElement.scrollWidth-innerWidth')<=0,v
    print('ERR',errs);b.close()
