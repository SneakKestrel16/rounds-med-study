# Tests folders in the Library: making, nesting, moving, dragging, deleting, and keeping them after a reload. Ends with ERR [].
import json,os,subprocess,time
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));U='http://127.0.0.1:8127/';srv=subprocess.Popen(['python3','-m','http.server','8127','--bind','127.0.0.1'],cwd=os.path.dirname(HERE),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(viewport={'width':1360,'height':900},service_workers='block');c.route('**/settings.json',lambda r:r.fulfill(json={'v':1,'claude':False}));c.route('**/packs/index.json',lambda r:r.fulfill(json={'v':1,'sets':[]}));p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));T=lambda s:p.wait_for_selector('text='+s);shot=lambda n:p.screenshot(path=f'{HERE}/shots/{n}.png')
    p.goto(U+'#library');T('Your library is empty');assert not p.locator('[data-a=dirNew]').count()
    def add(n):p.click('main summary:has-text("Paste text")');p.fill('#ptitle',n);p.fill('#ptext','Some notes about '+n);p.click('[data-s=paste] .go');T('Added '+n)
    add('Renal 1');add('Heart 1')
    def new(n,inside=None):
        p.click('[data-a=dirNew][data-id=""]') if not inside else p.locator('div[data-dropdir]',has=p.locator('b',has_text=inside)).locator('[data-a=dirNew]').click();p.fill('#dn',n);p.press('#dn','Enter');p.wait_for_selector('.dirb b:has-text('+json.dumps(n)+')')
    new('Block <b>1</b>');new('Kidney','Block <b>1</b>');ids=ev("Object.fromEntries(Object.values(S.items).filter(i=>i.kind=='dir').map(i=>[i.name,i.id]))");k=ids['Kidney'];bl=ids['Block <b>1</b>'];src=ev("Object.fromEntries(Object.values(S.sources).map(s=>[s.name,s.id]))")
    # by the menu beside the file, by dragging, and by adding a new file straight into a folder
    p.select_option('#sd'+src['Renal 1'],k);T('Moved to Kidney');assert '1 file' in p.inner_text('#db'+bl) and p.locator('.dirin .dirin >> text=Renal 1').count()
    p.drag_and_drop(f'div[data-drag="{src["Heart 1"]}"]',f'[data-dropdir="{bl}"]');p.wait_for_function if 0 else p.wait_for_timeout(200);assert ev(f"S.sources['{src['Heart 1']}'].dir")==bl and '2 files' in p.inner_text('#db'+bl)
    p.select_option('#ldir',k);add('Renal 2');assert ev("Object.values(S.sources).find(s=>s.name=='Renal 2').dir")==k;shot('l1')
    # open and close, with the keyboard too
    p.click('#db'+bl);assert p.get_attribute('#db'+bl,'aria-expanded')=='false' and not p.locator('main >> text=Renal 1').count();ev('Store.settle()');p.wait_for_timeout(200);p.reload();p.wait_for_selector('#db'+bl);assert p.get_attribute('#db'+bl,'aria-expanded')=='false';p.focus('#db'+bl);p.keyboard.press('Enter');p.wait_for_selector('#db'+k);assert ev('document.activeElement.id')=='db'+bl
    # a folder never goes inside itself
    ev(f"dirMove('{bl}','{k}')");T('cannot go inside itself');p.locator('div[data-dropdir="'+bl+'"] [data-a=dirEdit]').click();assert not p.locator('#modal #du').count() or 'Kidney' not in p.inner_text('#modal #du');p.fill('#dn','Block 1');p.click('#modal .go');p.wait_for_selector('.dirb b:text-is("Block 1")')
    p.locator('div[data-dropdir="'+k+'"] [data-a=dirEdit]').click();p.select_option('#du','');p.click('#modal .go');assert ev(f"S.items['{k}'].up")=='';ev(f"dirMove('{k}','{bl}')")
    p.locator('div[data-dropdir="'+bl+'"] [data-a=dirEdit]').click();p.click('[data-a=dirDel]');T('No files are deleted');p.click('#modal [data-a=yes]');T('Folder deleted');assert ev("Object.keys(S.sources).length")==3 and ev(f"S.items['{k}'].up")=='' and ev(f"S.sources['{src['Heart 1']}'].dir")==''
    p.set_viewport_size({'width':375,'height':667});p.wait_for_timeout(150);assert ev('document.documentElement.scrollWidth-innerWidth')<=0,ev('document.documentElement.scrollWidth')
    print('ERR',errs);b.close()
finally:srv.kill()
