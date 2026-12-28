# Tests the daily questions by block: a number from each, one objective at a time, missed ones back the next day with another question, parts of 40, and asking for a new question. Days are moved with a pretend clock. Ends with ERR [].
import mimetypes,os,shutil,tempfile,datetime
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.path.dirname(HERE);ROOT=tempfile.mkdtemp()+'/app';shutil.copytree(SRC,ROOT,ignore=shutil.ignore_patterns('.git','tests','node_modules'));open(ROOT+'/packs/index.json','w').write('{"v":1,"sets":[]}');open(ROOT+'/settings.json','w').write('{"v":1,"claude":false}')
H='https://tester.github.io/rounds-med-study/'
def files(r):
    n=r.request.url[len(H):].split('?')[0].split('#')[0] or 'index.html';p=os.path.join(ROOT,n)
    r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream') if os.path.isfile(p) else r.fulfill(status=404)
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(service_workers='block',viewport={'width':1300,'height':1000});c.route('**/*',lambda r:files(r) if r.request.url.startswith(H) else r.abort());p=c.new_page();errs=[];ev=p.evaluate
    p.on('pageerror',lambda e:errs.append(str(e)));T=lambda s:p.wait_for_selector('text='+s+' >> visible=true',timeout=9000);os.makedirs(HERE+'/shots',exist_ok=True);D0=datetime.datetime(2027,1,4,9)
    p.clock.set_fixed_time(D0);p.goto(H)
    for _ in range(100):
        if ev("!!document.querySelector('#undo')&&Store.kind=='local'"):break
        p.wait_for_timeout(80)
    today=lambda n:(p.clock.set_fixed_time(D0+datetime.timedelta(days=n)),ev("location.hash='today';render()"))
    ev("""()=>{const pt=(c,o)=>Store.put(c,o);for(const[b,n]of[['ba','Alpha'],['bb','Beta'],['bc','Gamma']])pt('items',{id:b,kind:'dir',t:'block',name:n,up:'',at:1});
      const wk=(i,up,k)=>pt('items',{id:i,kind:'week',title:'Week '+i,start:'',up,objs:[...Array(k)].map((_,x)=>({id:i+x,t:`Objective ${i}${x} about things`,n:'LO'+(x+1)})),src:null,at:1});wk('wa','ba',3);wk('wb','bb',2);wk('wc','bc',60);
      const q=(id,obj,pl=[])=>pt('questions',{...clone(STARTER[0]),id,log:[],obj,pl,topic:id});for(const x of[0,1,2])for(const y of['p','q'])q(`a${x}${y}`,['wa'+x]);q('b0p',['wb0']);q('b1p',['wb1']);for(const x of[1,2,3])q('bf'+x,[],['wb']);for(let x=0;x<60;x++)q('c'+x,['wc'+x])}""")
    today(0);p.click('[data-a=dqSet]');p.click('[data-a=dqBy][data-v=block]');T('3 of 3 objectives have a question');T('3 questions are not linked');p.click('#modal .go');T('Give at least one block a number');p.fill('#dqpba','2');p.fill('#dqpbb','3');T('5 questions a day');p.screenshot(path=HERE+'/shots/daily1.png');p.click('#modal .go');T('Start 5 daily questions');assert '2 from Alpha, 3 from Beta' in p.inner_text('#dqs')
    def play(wrong=(),n=None):
        p.click('[data-a=quick]');p.wait_for_selector('.pick');ids=ev('Exam.s.ids')
        for k,i in enumerate(ids[:n]):ev("([k,w])=>{Exam.i=k;const q=Exam.q();Exam.a().pick=w?(q.ans+1)%5:q.ans;A.xsubmit()}",[k,i in wrong or any(i.startswith(x) for x in wrong if len(x)==2)])
        ev("Exam.finish();Exam.close();location.hash='today';render()");return ids
    objs=lambda l:sorted({i[:2] for i in l if i[0]=='a'})
    # day 1: two objectives of Alpha, both of Beta and one filling; one objective is missed
    d1=ev("dqBuild(daily())");assert sorted(x[0] for x in d1['ids'])==['a','a','b','b','b'] and len(objs(d1['ids']))==2 and {'b0p','b1p'}<=set(d1['ids']) and len(d1['tgt'])==4,d1
    p.click('[data-a=quick]');p.wait_for_selector('.pick');ids=ev('Exam.s.ids');miss,right=objs(ids);bad=[i for i in ids if i.startswith(miss)][0]
    for k,i in enumerate(ids):ev("([k,w])=>{Exam.i=k;const q=Exam.q();Exam.a().pick=w?(q.ans+1)%5:q.ans;A.xsubmit()}",[k,i==bad])
    ev("Exam.finish();Exam.close();location.hash='today';render()");T('Daily questions done');assert ev("dqLeft(dqPlan()).length")==0
    st=ev('P.dqo');assert st['w'+miss]=={'n':0,'m':'2027-01-04','last':bad} and st['w'+right]['n']==1,st
    # a quiz made by hand does not count
    ev("Exam.start({ids:['a0p'],mode:'tutor',name:'x'});Exam.a().pick=Exam.q().ans;A.xsubmit();Exam.finish();Exam.close()");assert ev('P.dqo')==st
    # day 2: the missed one is back with its other question, with the one not used yet, and not the one that was right
    today(1);T('Start 5 daily questions');third=[x for x in('a0','a1','a2') if x not in(miss,right)][0];ids=play();assert objs(ids)==sorted([miss,third]) and bad not in ids,(ids,miss,third);st=ev('P.dqo');assert all(st['wa%d'%i]['n']==1 and 'm' not in st['wa%d'%i] for i in range(3)),st
    # day 3 and 4: nobody is used a third time before all were used twice
    today(2);d3=objs(play());today(3);d4=objs(play());assert len(d3)==2 and set(d3)|set(d4)=={'a0','a1','a2'},(d3,d4);n=sorted(ev("['wa0','wa1','wa2'].map(o=>P.dqo[o].n)"));assert n==[2,2,3],n
    today(4);left=ev("['wa0','wa1','wa2'].filter(o=>P.dqo[o].n==2)");assert set('w'+x for x in objs(ev("dqBuild(daily())").get('ids')))==set(left)
    # only some weeks or objectives, and no filling
    ev("P.daily={...P.daily,pl:['lo:wa1'],fill:false,per:{ba:5,bb:3}};P.dq=null;render()");x=ev("dqBuild(daily())");assert objs(x['ids'])==['a1'] and x['short']=={'ba':4,'bb':1} and sorted(i for i in x['ids'] if i[0]=='b')==['b0p','b1p'];T('4 short in Alpha, 1 short in Beta')
    # 50 a day come in parts, and the list stays the same during the day
    ev("P.daily={by:'block',per:{bc:50}};P.dq=null;render()");T('Start 40 of 50 daily questions');first=play(n=3);T('Start 40 of 50 daily questions');T('3 of 50 answered today');second=play();assert not set(first[:3])&set(second) and len(second)==40;T('Start 7 of 50 daily questions');last=play();assert len(set(first[:3])|set(second)|set(last))==50;T('Daily questions done')
    today(5);x=ev("dqBuild(daily()).ids");never=ev("[...Array(60)].map((_,i)=>'c'+i).filter(i=>!P.dqo['w'+i])");assert len(never)==10 and set(never)<=set(x)
    # missing an objective with no other question asks for a new one, once a day
    ev("""()=>{window.sent_=[];Mail.key='k';Mail.send=async(t,b)=>{sent_.push([t,b]);return true};P.daily={by:'block',per:{bb:2},fill:false};P.dq=null;P.dqo={};render()}""");has=ev('!!PRIVATE&&SITE');ids=play(wrong=['b0','b1']);p.wait_for_timeout(300);s=ev('sent_');assert has and len(s)==1 and s[0][0]=='Questions: missed objectives' and '**Questions:** 2\n**Place:** Beta\n' in s[0][1] and all(f'- Objective wb{x} about things\n' in s[0][1] for x in(0,1)),s;ev('dqAsk()');p.wait_for_timeout(100);assert len(ev('sent_'))==1
    today(6);assert sorted(ev("dqBuild(daily()).ids"))==['b0p','b1p'],'with no other question the same one comes back'
    # objectives without a question can be asked for, and old choices still work
    ev("Store.put('items',{...S.items.wa,objs:[...S.items.wa.objs,{id:'wa9',t:'A bare objective here',n:'LO9'}]});P.daily={by:'block',per:{ba:1}};render()");p.click('[data-a=dqSet]');T('3 of 4 objectives have a question');p.click('[data-a=dqNew]');p.wait_for_selector('#rso');assert 'A bare objective here' in ev('askText()')
    ev("P.daily={n:3,exam:'',st:'all',from:'',pl:[],syss:[],mode:'tutor'};location.hash='today';render()");T('Start 3 questions');p.click('[data-a=quick]');p.wait_for_selector('.pick');assert ev('Exam.s.ids.length')==3
    print('ERR',errs);b.close()
