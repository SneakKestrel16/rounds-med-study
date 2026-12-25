# Tests linking GitHub, with stand-in GitHub replies. Ends with ERR [].
import json,os,mimetypes
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));H='https://tester.github.io/rounds-med-study/'
def files(r):
    f=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,f)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
seen=[];mode={'v':'ok'}
def gh(r):
    u=r.request.url;seen.append((u,r.request.headers));h={'access-control-allow-origin':'*'}
    if mode['v']=='limit':return r.fulfill(status=403,headers=h,json={})
    if '/users/' in u:return r.fulfill(status=200,headers=h,json={'login':'Study-Friend'}) if u.lower().endswith('/study-friend') else r.fulfill(status=404,headers=h,json={})
    r.fulfill(status=200,headers=h,json=[{'number':4,'title':'Dark <b>blue</b> theme','state':'open','comments':0},{'number':3,'title':'Bug','state':'closed','state_reason':'completed','comments':2},{'number':2,'title':'Big idea','state':'closed','state_reason':'not_planned','comments':1},{'number':1,'title':'Talked about','state':'open','comments':1},{'number':5,'title':'A PR','state':'open','comments':0,'pull_request':{}}])
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route(H+'**',files);c.route('https://api.github.com/**',gh);p=c.new_page();errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and 'status of 40' not in m.text and errs.append(m.text[:300]))
    p.goto(H+'#assist');p.wait_for_selector('#ghu');assert p.evaluate('REPO')=='tester/rounds-med-study'
    p.fill('#asx','half written');p.fill('#rqt','my title')
    for bad in('not a name','-x','a/../b'):p.fill('#ghu',bad);p.press('#ghu','Enter');p.wait_for_timeout(60);assert not seen,bad
    p.fill('#ghu','nobody-here');p.press('#ghu','Enter');p.wait_for_selector('text=No GitHub account has that name');assert p.input_value('#ghu')=='nobody-here'
    p.fill('#ghu','https://github.com/study-friend/');p.press('#ghu','Enter');p.wait_for_selector('text=Waiting for the owner')
    print(p.inner_text('#ghbox').replace('\n',' | '));assert p.locator('#ghbox .list>div').count()==4 and p.locator('#ghbox .list b').count()==0
    assert p.input_value('#asx')=='half written' and p.input_value('#rqt')=='my title'
    assert not any('authorization' in h for _,h in seen);os.makedirs(ROOT+'/tests/shots',exist_ok=True);p.locator('#asreq').scroll_into_view_if_needed();p.screenshot(path=ROOT+'/tests/shots/github.png',full_page=True)
    p.evaluate('Store.settle()');p.wait_for_timeout(150);p.reload();p.wait_for_selector('text=Study-Friend');p.evaluate("location.hash='backup'");p.wait_for_selector('text=Linked as Study-Friend');p.screenshot(path=ROOT+'/tests/shots/github2.png')
    p.evaluate("location.hash='assist'");p.wait_for_selector('#ghbox');mode['v']='limit';p.wait_for_selector('[data-a=ghLoad]:not([disabled])');p.click('[data-a=ghLoad]');p.wait_for_selector('text=GitHub is limiting requests')
    p.click('[data-a=ghOff]');p.wait_for_selector('#ghu');p.click('#toast button');p.wait_for_selector('[data-a=ghOff]')
    p.set_viewport_size({'width':375,'height':667});p.wait_for_timeout(100);assert p.evaluate('document.documentElement.scrollWidth-innerWidth')<=0
    print('ERR',errs);b.close()
