# End-to-end test of the website: saving, restoring, both Claude connections (with stand-in replies) and offline use.
# Needs: pip install playwright && playwright install chromium. Run make_files.py once first.
import json,re,threading,http.server,functools,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('srv',exist_ok=True);os.makedirs('shots',exist_ok=True)
if not os.path.islink('srv/rounds-med-study'):os.symlink(os.path.abspath('..'),'srv/rounds-med-study')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8124),functools.partial(H,directory='srv'));threading.Thread(target=srv.serve_forever,daemon=True).start()
F=os.path.abspath('files')+'/';U='http://127.0.0.1:8124/rounds-med-study/'
def sse(text,stop='end_turn'):
    ev=[('content_block_start',{'index':0,'content_block':{'type':'thinking','thinking':''}}),('content_block_delta',{'index':0,'delta':{'type':'thinking_delta','thinking':'hm'}}),('content_block_stop',{'index':0}),('content_block_start',{'index':1,'content_block':{'type':'text','text':''}})]
    ev+=[('content_block_delta',{'index':1,'delta':{'type':'text_delta','text':text[i:i+90]}}) for i in range(0,len(text),90)]
    ev+=[('content_block_stop',{'index':1}),('message_delta',{'delta':{'stop_reason':stop}}),('message_stop',{})]
    return ''.join(f'event: {t}\ndata: {json.dumps({"type":t,**d},ensure_ascii=False)}\n\n' for t,d in ev)
Q=lambda n,img:json.dumps({"system":"Renal","discipline":"Pathology","topic":f"Topic {n}","difficulty":2,"stem":"A 40-year-old man — with edema.","labs":[],"lead":"Which finding is most likely?","choices":["Right one","Wrong w","Wrong x","Wrong y","Wrong z"],"answer":0,"why":["r","w","x","y","z"],"best":"b","versus":["","vw","vx","vy","vz"],"point":"p","from":"Slide 2","caution":"","image":img,"imageNote":""})
reqs=[];mode={'v':'ok'}
def api(r):
    q=r.request;h={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
    if q.method=='OPTIONS':return r.fulfill(status=200,headers=h)
    b=json.loads(q.post_data);reqs.append((q.headers,b))
    if mode['v']=='401':return r.fulfill(status=401,headers=h,json={'error':{'type':'authentication_error','message':'invalid x-api-key'}})
    if mode['v']=='credit':return r.fulfill(status=400,headers=h,json={'error':{'message':'Your credit balance is too low'}})
    m=b['messages'][-1]['content'];t=m if isinstance(m,str) else ' '.join(x.get('text','') for x in m).strip();im=0 if isinstance(m,str) else sum(x['type']=='image' for x in m)
    if t.startswith('You write original'):out='\n'.join(Q(i,'IMG1' if im and i==0 else None) for i in range(int(re.search(r'Write (\d+) question',t)[1])))
    elif t.startswith('You are checking'):out='Here:\n```json\n'+json.dumps([{'n':i+1,'answer':re.search(r'([A-E])\. Right one',x)[1],'problem':'','fits':True} for i,x in enumerate(re.split(r'QUESTION \d+\n',t)[1:])])+'\n```'
    else:out='{"reply":"hello","actions":[{"do":"settings","text_size":"small"}]}'
    r.fulfill(status=200,headers={**h,'content-type':'text/event-stream'},body=sse(out))
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':850},accept_downloads=True);c.route('https://api.anthropic.com/**',api);c.route('**/settings.json',lambda r:r.fulfill(json={'v':1}));p=c.new_page();errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    p.goto(U);p.wait_for_selector('text=starter block');ev=p.evaluate
    def wf(x):
        for _ in range(200):
            if ev(x):return
            p.wait_for_timeout(100)
        raise Exception(x+p.inner_text('#toast'))
    shot=lambda n:p.screenshot(path=f'shots/{n}.png')
    print('store',ev("[SITE,Store.kind,REPO]"),'font',ev("document.fonts.ready.then(()=>[...document.fonts].filter(f=>f.status=='loaded').map(f=>f.family+f.weight))"));wf("navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true)");shot('s0')
    print('manifest',ev("fetch('manifest.webmanifest').then(r=>r.json()).then(j=>j.name)"));cdp=c.new_cdp_session(p);print('installability',cdp.send('Page.getInstallabilityErrors'),cdp.send('Page.getAppManifest').get('errors'))
    ev("location.hash='backup'");p.wait_for_timeout(150);shot('s1')
    # restore from the Claude version
    p.set_input_files('#bkf','sample-backup.json');p.click('[data-a=yes]');wf("bank().length>20");ev("Store.settle()");p.wait_for_timeout(300)
    pid=ev("bank().find(q=>q.pic).pic");print('restored',ev("[bank().length,Object.keys(S.sources).length,S.sources[Object.keys(S.sources)[0]].pics.length]"),pid[:4],p.inner_text('#toast').replace('\n',' | '))
    p.reload();p.wait_for_selector('nav a');wf("bank().length>20");ev("Exam.start({ids:[bank().find(q=>q.pic).id],mode:'tutor',name:'pic'})");p.wait_for_timeout(500);print('pic after reload',ev("$('#exam img[data-pic]').naturalWidth"));ev("Exam.close()")
    # no connection yet
    ev("T.make.topic='x';make()");p.wait_for_timeout(300);print('asks to connect',p.locator('text=Connect Claude').count());shot('s2')
    p.check('#modal [value=key]');p.fill('#aik','sk-ant-test-SECRET');p.click('#modal .go');p.wait_for_timeout(200)
    ev("T.make.topic='';T.make.n=5;make()");wf("T.make.job&&!T.make.job.live");print('key',ev("T.make.job.text"),ev("T.make.job.ids.map(i=>S.questions[i].chk+!!S.questions[i].pic)"));h,bd=reqs[0];print({k:h.get(k) for k in('x-api-key','anthropic-version','anthropic-dangerous-direct-browser-access')},bd['model'],bd['max_tokens'],bd['stream'],[x['type'] for x in bd['messages'][-1]['content']])
    ev("location.hash='assist'");p.wait_for_timeout(100);p.fill('#asx','hi');p.click('[data-s=asSend] .go');p.wait_for_timeout(500);print('assist',ev("T.assist.turns.at(-1).did"))
    for m in('401','credit'):
        mode['v']=m;p.fill('#asx','hi');p.click('[data-s=asSend] .go');p.wait_for_timeout(300);print(m,p.inner_text('#toast').split('\n')[-1])
    mode['v']='ok';p.reload();p.wait_for_timeout(500);print('key remembered',ev("Local.key.slice(0,7)"))
    ev("location.hash='backup'");p.wait_for_timeout(100)
    with p.expect_download() as d:p.click('[data-a=bkOut]')
    x=open(d.value.path()).read();print('backup has key?','SECRET' in x,'sk-ant' in x,d.value.suggested_filename)
    # copy and paste
    p.click('[data-a=aiSetup]');p.check('#modal [value=paste]');p.click('#modal .go');p.wait_for_timeout(100);n=len(reqs)
    c.grant_permissions(['clipboard-read','clipboard-write'],origin='http://127.0.0.1:8124');c.route('https://claude.ai/**',lambda r:r.fulfill(body='claude'));clip=lambda t:ev("t=>navigator.clipboard.writeText(t)",t)
    def carry(reply): # one button copies and opens Claude, the other brings the reply back
        p.wait_for_selector('[data-a=ppCopy]')
        with c.expect_page() as t:p.click('[data-a=ppCopy]')
        assert t.value.url=='https://claude.ai/new';t.value.close();p.bring_to_front();q=ev('navigator.clipboard.readText()');p.click('[data-a=ppPaste]');p.wait_for_selector('#ppe:has-text("That is the request")');clip(reply(q));p.click('[data-a=ppPaste]');return q
    ev("T.make.check=true;T.make.n=10;T.make.topic='gout';make();0");n0=ev('bank().length');p.wait_for_selector('[data-a=ppCopy]');shot('s3')
    q1=carry(lambda q:'I could not do that');p.wait_for_selector('#ppe:has-text("not the whole reply")');assert int(re.search(r'Write (\d+)',q1)[1])==10
    clip('Sure!\n'+'\n'.join(Q(i,None) for i in range(10)));p.click('[data-a=ppPaste]');p.wait_for_selector('text=fresh chat');carry(lambda q:'```json\n'+json.dumps([{'n':i+1,'answer':re.search(r'([A-E])\. Right one',x)[1],'problem':'','fits':True} for i,x in enumerate(re.split(r'QUESTION \d+\n',q)[1:])])+'\n```')
    wf("!T.make.job.live");print('paste: 10 questions in 2 trips',ev("[T.make.job.text,T.make.job.ids.filter(i=>S.questions[i].chk=='ok').length]"),'api calls',len(reqs)-n);assert ev('bank().length')==n0+10 and p.locator('#modal').is_hidden()
    ev("T.make.n=5;make();0");p.wait_for_selector('[data-a=ppCopy]');p.click('#modal summary');p.fill('#ppr','x');p.click('[data-a=ppUse]');p.wait_for_selector('#ppe:has-text("not the whole")');p.keyboard.press('Escape');wf("!T.make.job.live")
    # a whole patient case in one Claude chat
    ev("location.hash='patient'");p.wait_for_selector('[data-a=phOpen]');p.fill('#pcc','Chest pain <b>');shot('s4')
    with c.expect_page() as t:p.click('[data-a=phOpen]')
    t.value.close();p.bring_to_front();x=ev('navigator.clipboard.readText()');assert 'Chief concern: Chest pain <b>.' in x and 'DONE' in x and 'internal medicine' in x;p.click('[data-a=phBack]');p.wait_for_selector('#phe:has-text("not the graded reply")')
    g={'name':'Ann <img src=x onerror=alert(1)>','age':'54-year-old woman','setting':'Clinic','vitals':'BP 120/80','dx':'Pericarditis','score':'82','summary':'Good. Clear.','covered':['Onset'],'missed':['ECG: needed',{'a':1}],'differential':'ok','plan':['x','y'],'communication':'kind','next':'Ask why'};clip('Well done!\n```json\n'+json.dumps(g)+'\n```');p.click('[data-a=phBack]');p.wait_for_selector('text=Pericarditis');shot('s5');assert '82' in p.inner_text('main') and not p.locator('main img').count()
    p.click('[data-a=pQuit]');p.wait_for_selector('[data-a=phBack]');p.click('[data-a=phBack]');p.wait_for_selector('#phe:has-text("already saved")');assert ev("Object.values(S.items).filter(i=>i.kind=='case'&&i.dx=='Pericarditis').length")==1;p.click('[data-a=pOld] >> nth=0');p.wait_for_selector('#modal >> text=You covered');p.keyboard.press('Escape')
    c.clear_permissions();ev("navigator.clipboard.readText=()=>Promise.reject(1);0");p.click('[data-a=phBack]');p.wait_for_selector('#phr');assert p.is_visible('#phr');print('patient case ok')
    # offline
    ev("A.starter()");p.keyboard.press('a');p.keyboard.press('Enter');ev("Exam.close()");ev("Store.settle()");p.wait_for_timeout(500);k=ev("[bank().length,allLogs().length]")
    srv.shutdown();srv.server_close();c.set_offline(True);p.reload();p.wait_for_selector('nav a',timeout=15000);wf("bank().length>0");print('offline same data',ev("[bank().length,allLogs().length]")==k,k)
    ev("location.hash='library'");p.wait_for_timeout(100);p.set_input_files('#lf',F+'new.apkg');p.wait_for_selector('#pq');print('anki offline ok');p.click('[data-a=pno]')
    print('ERR',[e for e in errs if 'ERR_INTERNET' not in e and '401' not in e and '400' not in e]);b.close()
