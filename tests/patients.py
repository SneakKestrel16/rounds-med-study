# Rounds with no Claude on this side: patients, requests, cards, objectives and the presentation check. Nothing may leave the computer.
# Needs: pip install playwright && playwright install chromium.
import json,threading,http.server,functools,os,re
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('srv',exist_ok=True);os.makedirs('shots',exist_ok=True)
if not os.path.islink('srv/rounds-med-study'):os.symlink(os.path.abspath('..'),'srv/rounds-med-study')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8126),functools.partial(H,directory='srv'));threading.Thread(target=srv.serve_forever,daemon=True).start();U='http://127.0.0.1:8126/rounds-med-study/'
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1300,'height':850});p=c.new_page();errs=[];out=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));p.on('request',lambda r:r.url.startswith(('http://127','data:','blob:')) or out.append(r.url))
    c.route('**/settings.json',lambda r:r.fulfill(json={'v':1,'claude':False}));c.grant_permissions(['clipboard-read','clipboard-write'],origin='http://127.0.0.1:8126')
    ev=p.evaluate;T=lambda s:p.wait_for_selector('text='+s,timeout=8000);shot=lambda n:p.screenshot(path=f'shots/{n}.png',full_page=True);go=lambda v:(ev(f"location.hash='{v}'"),wf(f"view=='{v}'"),p.wait_for_timeout(60))
    def wf(x):
        for _ in range(100):
            if ev(x):return
            p.wait_for_timeout(50)
        raise Exception(x)
    p.goto(U);T('starter block');wf('!Owner.claude')
    # no page offers something that needs Claude
    ev("STARTER.forEach(q=>Store.put('questions',clone(q)))");bad=re.compile(r'Connect Claude|API key|Uses your Claude|Uses the Claude|Have Claude|Ask Claude|claude\.ai|Write \d+ questions|Write about 20')
    for v in ev("NAV.filter(Array.isArray).map(x=>x[0])"):
        if v=='assist':continue
        go(v);t=p.inner_text('body');assert not bad.search(t),(v,bad.search(t))
    assert 'assist' not in ev("Owner.menu().map(x=>x[0])");ev("location.hash='backup'");p.wait_for_timeout(100);assert not bad.search(p.inner_text('body')) and 'No account or key is needed' in p.inner_text('body')
    ev("Exam.start({ids:['s01'],mode:'tutor',name:'x'})");p.keyboard.press('a');p.keyboard.press('Enter');p.wait_for_timeout(100);assert not p.locator('[data-s=xask],[data-a=xlike],[data-a=xdeep]').count();ev('Exam.close()')
    # a whole visit
    go('patient');T('6 patients waiting');shot('p1');p.click('[data-a=csGo][data-id=pt01]');T('Walter Ames');assert p.is_disabled('[data-a=csEnd]')
    def ask(x):p.fill('#cssay',x);p.press('#cssay','Enter');p.wait_for_timeout(30);return p.locator('#cschat p').last.inner_text()
    assert 'lawn mower' in ask('when did this start?');assert 'sildenafil' in ask('what meds are you on');assert 'jaw' in ask('does it go to your arm');assert 'ST elevation in leads II' in ask('Get an ECG');assert 'V4R' in ask('right sided ekg');assert 'Distended' in ask('check JVP');assert 'Clear on both' in ask('lung exam');assert ask('any rashes?').endswith('No.')
    n=p.locator('#cschat p').count();ask('zzz qqq');assert p.locator('#cschat p').last.inner_text().startswith(('I’m not sure','Which'));ask('belly exam');p.click('[data-a=csOops]');T('Which of these did you mean');assert 'e.abd' not in ev('T.cs.run.did');p.click('[data-a=csPick] >> nth=0')
    ask('<img src=x onerror=alert(1)>');assert not p.locator('main img').count()
    p.click('#csd summary');p.click('[data-a=csTab][data-v=t]');p.fill('#csfind','tropon');p.click('#cslist button');assert '86 ng/L' in p.locator('#cschat p').last.inner_text();shot('p2')
    p.click('[data-a=csEnd]');p.fill('#cd1','aortic dissection');p.fill('#cd2','inferior STEMI');p.fill('#cpl','Aspirin 325\nCath lab now\nGive nitroglycerin, small saline bolus\nAvoid beta blockers');p.click('#modal .go');T('was on your list, but not first');t=p.inner_text('main');assert 'Nitroglycerin is unsafe' in t and 'A beta blocker now is unsafe' not in t,t;s1=ev('T.cs.run.g.score');assert ev('T.cs.run.g.plan')==[True,True,True,False];p.check('#cp3');s2=ev('T.cs.run.g.score');assert s2>s1;p.click('[data-a=csUn]');assert ev('T.cs.run.g.score')==s2+5;shot('p3')
    print('score',s1,'->',ev('T.cs.run.g.score'));assert ev("Object.values(S.items).filter(i=>i.kind=='case').length")==1
    p.click('[data-a=csQuit]');T('Past encounters');assert 'Best' in p.inner_text('main');p.click('[data-a=pOld]');T('You covered');p.keyboard.press('Escape');ev('Store.settle()');p.reload();T('6 patients waiting');assert 'Best' in p.inner_text('main')
    # a right answer in words Rounds does not know can be counted
    p.click('[data-a=csGo][data-id=pt06]');[ask(x) for x in('when did it start','vomiting?','belly exam','do you smoke')];assert 'doesn’t apply' in p.locator('#cschat p').last.inner_text();p.click('[data-a=csEnd]');p.fill('#cd1','bowel folding into itself');p.click('#modal .go');T('was not on your list');p.click('[data-a=csDx]');T('You put the right diagnosis first');p.click('[data-a=csQuit]')
    # every patient can be finished with a perfect score
    for i in range(6):
        r=ev("i=>{const c=PATIENTS[i];T.cs.run=csNew(c);csDo(c.key.map(k=>caseItem(c,k.id.split(' ')[0])));go('patient');render();A.csEnd();$('#cd1').value=c.dx.also[0];$('#cpl').value=c.plan.map(p=>p.w.split('|')[0]).join('\\n');A.csGrade();const g=T.cs.run.g;return[c.id,g.score,g.rank,g.unsafe.length,okCase(c)]}",i);assert r[1:]==[100,1,0,True],r
    ev('csQuit()')
    # greetings, openers and treatments get a natural answer, count for nothing, and treatments wait in the plan
    p.click('[data-a=csGo][data-id=pt01]');assert ask('Hi Mr. Ames, I’m the medical student')=='Hello, doctor.' and ask('thank you, that’s helpful')=='Thank you, doctor.' and 'heavy pressure' in ask('what brings you in today?') and ev('T.cs.run.did')==[] and p.is_disabled('[data-a=csEnd]')
    assert 'lawn mower' in ask('walk me through what happened') and ev('T.cs.run.did')==['h.onset'];assert 'Your plan' in ask('give aspirin 325') and 'Your plan' in ask('Activate the <b>cath</b> lab') and ev('T.cs.run.did')==['h.onset'];ask('does it hurt when you breathe in');assert ev('T.cs.run.did.at(-1)')=='h.worse';ask('any chest pain?');assert ev('T.cs.run.did.length')==3
    p.click('[data-a=csEnd]');assert p.input_value('#cpl')=='give aspirin 325\nActivate the <b>cath</b> lab';shot('p5');p.keyboard.press('Escape');p.click('[data-a=csQuit]');p.click('#modal [data-a=yes]');T('6 patients waiting')
    # asking for more, without GitHub
    ev('Owner.requests=false;render()');go('sets')
    # cards and objectives from a file, and the presentation check
    txt='Learning objectives\n- Compare nephritic and nephrotic syndromes\n2. Explain how loop diuretics work\nThe grade is 40% exam\n\nFurosemide: blocks the Na/K/2Cl cotransporter in the thick ascending limb\nSpironolactone = aldosterone antagonist in the collecting duct\nhttps: //x.test\n'
    go('library');p.click('main summary:has-text("Paste text")');p.fill('#ptitle','Renal');p.fill('#ptext',txt);p.click('[data-s=paste] .go');wf("Object.keys(S.sources).length==1");go('cards');p.click('[data-a=pairCards]');T('2 cards found');p.click('#modal .go');assert ev("Object.values(S.cards).map(c=>c.f).sort()")==['Furosemide','Spironolactone']
    go('objectives');p.click('[data-a=wkNew]');p.click('[data-a=wkPull]');wf("$('#wko').value");assert p.input_value('#wko').split('\n')==['Compare nephritic and nephrotic syndromes','Explain how loop diuretics work'],p.input_value('#wko');p.fill('#wkt','01 - Renal');p.click('[data-s=wkSave] .go');T('Ask for questions on these objectives');p.click('[data-a=askObj]');wf("view=='sets'")
    go('present');p.fill('#prx','This is a 58-year-old man with hypertension who presents with chest pain for two hours. He denies fever. He takes lisinopril. Blood pressure is 150/90. Exam: lungs clear. Troponin is raised. Assessment: likely a heart attack. Plan: aspirin and cath.');p.click('[data-a=prGo]');T('Missing, or hard to hear');t=p.inner_text('#pro');assert 'Allergies' in t and 'it is short for this type' in t;shot('p4')
    p.set_viewport_size({'width':390,'height':800});go('patient');p.click('[data-a=csAny]');p.wait_for_timeout(80);assert ev('document.documentElement.scrollWidth-innerWidth')<=0
    print('left the computer:',out);assert not out;print('ERR',errs);b.close()
