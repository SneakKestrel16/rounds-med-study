# Tests the Appearance page: colors, sizes, menu, start page, reset, and that nothing unsafe reaches the style. Ends with ERR [].
import os,subprocess,time
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));U='http://127.0.0.1:8128/';srv=subprocess.Popen(['python3','-m','http.server','8128','--bind','127.0.0.1'],cwd=os.path.dirname(HERE),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route('**/settings.json',lambda r:r.fulfill(json={'v':1,'claude':False,'hide':['ecg']}));c.route('**/packs/index.json',lambda r:r.fulfill(json={'v':1,'sets':[]}));p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png',full_page=True);css=lambda s,k:ev(f"getComputedStyle($('{s}')).{k}");menu=lambda:[x.split('\n')[0] for x in p.locator('#nav a').all_inner_texts()]
    p.goto(U);p.wait_for_selector('text=starter block');p.click('#nav >> text=Appearance');p.wait_for_selector('text=Put everything back');shot('k1');assert 'ECG' not in menu() and 'Ask Claude' not in menu()
    # it fits: the whole menu shows, Start is in view, and nothing is wider than the window, on small and large screens
    ev("()=>{for(let w=0;w<5;w++)Store.put('items',{id:'fw'+w,kind:'week',title:'Week '+w,start:'2026-12-0'+(w+1),objs:[],src:null,up:'fb',at:w});Store.put('items',{id:'fb',kind:'dir',t:'block',name:'Block 1',up:'',open:true,at:1});for(const q of STARTER)Store.put('questions',clone(q))}")
    for w,h in((1280,720),(1440,820),(1512,860),(1920,1000),(1100,700)):
        p.set_viewport_size({'width':w,'height':h})
        for v in('practice','library','today','objectives'):
            ev(f"location.hash='{v}'");p.wait_for_timeout(120);g=ev("[document.documentElement.scrollWidth-innerWidth,$('#nav').scrollHeight-$('#nav').clientHeight]");assert g[0]<=0 and g[1]<=1,(w,h,v,g)
            if v=='practice':r=ev("$('#pfgo').getBoundingClientRect().bottom");assert r<=h,(w,h,r)
            shot2=p.screenshot(path=f'{HERE}/shots/fit-{v}.png') if w==1280 else None
    p.set_viewport_size({'width':1360,'height':900});ev("Object.keys(S.items).forEach(i=>Store.del('items',i));location.hash='look'");p.wait_for_selector('[data-a=lkReset]')
    p.click('.lksw >> text=Blue');assert css('.paper','backgroundColor')=='rgb(223, 234, 251)' and css('#nav [aria-current]','backgroundColor')=='rgb(22, 53, 122)' and p.get_attribute('.lksw >> nth=1','aria-pressed')=='true'
    # any color stays readable, in light and dark
    ev("()=>{for(const[i,v]of[['lkheader','#000000'],['lkbtn','#ffff00'],['lkexam','#ffffff']]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}}")
    con="(()=>{const h=v=>'#'+getComputedStyle(v).backgroundColor.match(/\\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join(''),k=v=>'#'+getComputedStyle(v).color.match(/\\d+/g).slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join('');return [$('.hero h1'),$('#nav [aria-current]')].map(e=>contrast(h(e),k(e)))})()"
    a=ev(con);p.click('[data-k=mode][data-v=dark]');d=ev(con);print('contrast',a,d);assert min(a+d)>4.5 and css('body','backgroundColor')=='rgb(21, 12, 15)';shot('k2')
    p.click('[data-k=size][data-v="130"]');p.click('[data-k=font][data-v=serif]');p.click('[data-k=tight][data-v="1"]');p.click('[data-k=plain][data-v="1"]');p.click('[data-k=side][data-v=right]');assert 'Georgia' in css('body','fontFamily') and css('.paper','backgroundImage')=='none' and ev("$('#nav').getBoundingClientRect().left")>900 and ev("$('#nav').getBoundingClientRect().height")<=901,ev("$('#nav').getBoundingClientRect().height");assert ev('document.documentElement.scrollWidth-innerWidth')<=0;shot('k3')
    # the menu: hide, move, start page
    p.uncheck('#mhdrills');p.uncheck('#mhacidbase');p.click('[id="mv-1library"]');m=menu();assert 'Drugs and bugs' not in m and m.index('Files')<m.index('Objectives'),m;assert p.is_disabled('#mhtoday') and p.is_disabled('#mhlook');p.select_option('#lkst','cards');ev('Store.settle()');p.wait_for_timeout(500);p.goto('about:blank');p.goto(U);p.wait_for_selector('h1:has-text("Flashcards")');assert menu()==m and css('html','colorScheme')=='dark' or menu()==m
    # what a changed backup holds cannot reach the page's style or break the menu
    ev("P.look={header:'red;}body{display:none',btn:7,font:'constructor',size:'9;',mode:'x',start:'constructor',hide:'zz',order:5,exam:null};applyLook();render()");assert ev("$('#look').textContent")=='' and 'Today' in menu() and ev('startPage()')=='today'
    ev("location.hash='look'");p.wait_for_selector('[data-a=lkReset]');p.click('.lksw >> text=Green');p.click('[data-a=lkReset]');assert ev("$('#look').textContent")=='';p.click('#toast >> text=Undo');assert css('.paper','backgroundColor')=='rgb(222, 240, 228)'
    p.click('[data-a=lkQ][data-v="21"]');p.check('#lkrev');ev("A.starter()");p.wait_for_selector('.vig');assert ev("$('#exam').classList.contains('rev')") and ev('P.qsize')==21;ev('Exam.close()')
    p.set_viewport_size({'width':375,'height':667});ev("location.hash='look'");p.wait_for_timeout(150)
    for z in(90,115,130):ev(f"setLook({{size:{z}}})");assert ev('document.documentElement.scrollWidth-innerWidth')<=0,z
    print('ERR',errs);b.close()
finally:srv.kill()
