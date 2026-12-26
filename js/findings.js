'use strict';
// What a student can ask, examine or order with a ready-made patient, and the answer when the case says nothing special.
// One line each: id | what the student sees | phrases that mean it, separated by ; | usual answer.
// h = history, e = examination, t = test. tools/rounds.mjs reads this file too. Never rename an id: finished cases use them.
const FINDINGS=`h.onset|When did it start, and how did it begin?|when start;when begin;how long;onset;how start;how begin;sudden;first notice;what doing when;since when;duration|I can't say exactly.
h.where|Where is it?|where hurt;where pain;where is;location;point spot;show where;point where;which part;which side|I can't point to one spot.
h.quality|What does it feel like?|what feel like;pain feel like;describe;what kind pain;type pain;character;quality;sharp dull;sharp;crushing;burning pain;cramp|It's hard to describe.
h.severity|How bad is it from 0 to 10?|how bad;scale;severity;how severe;1 10;0 10;rate pain;out ten;worst pain|About a 4 out of 10.
h.radiate|Does it spread anywhere?|spread;radiate;move anywhere;go anywhere;pain travel;shoot;arm jaw;through back;into back|No, it stays put.
h.course|Has it changed or come and gone?|come go;constant;getting worse;getting better;change over time;progress;intermittent;how often;episode;all time;worse better since;better worse since|It's been about the same.
h.worse|What makes it worse?|make worse;worse when;aggravate;trigger;bring on by;set off;provoke;exertion;worse with|Nothing in particular.
h.better|What makes it better?|make better;better when;relieve;help it;alleviate;improve;ease|Nothing in particular.
h.tried|What have you tried for it?|tried;taken anything;take tylenol;take aspirin;take advil;tylenol;take anything for;treat yourself;home remedy|Just resting.
h.before|Has this happened before?|happen before;had this before;previous episode;similar before;ever had;first time|No, this is the first time.
h.contacts|Is anyone around you sick?|sick contact;anyone sick;anyone else;family sick;exposed anyone;around sick|Not that I know of.
h.injury|Any recent injury or fall?|injury;fall;fell;trauma;hit;accident;hurt yourself;struck|No.
h.fever|Any fever, chills or night sweats?|fever;chill;night sweat;rigor;drenched night;wake drenched night;temperature;hot cold|No.
h.weight|Any change in weight?|weight;lost weight;gain weight;lost pounds;gain pounds;how many pounds;clothes loose|No, it's been steady.
h.appetite|How is your appetite?|appetite;eating;hungry;food intake|It's fine.
h.tired|Are you more tired than usual?|tired;fatigue;energy;exhausted;weak all over;malaise|Not especially.
h.chest|Any chest pain?|chest pain;chest hurt;chest discomfort;chest tight;chest pressure|No.
h.breath|Any shortness of breath?|short breath;shortness breath;trouble breathing;difficulty breathing;breathless;dyspnea;catch breath;hard breathe|No.
h.flat|Can you breathe lying flat, or do you wake up breathless?|lie flat;lying flat;pillow;orthopnea;wake breath;wake up breath;sleep flat|I sleep fine lying down.
h.cough|Any cough?|cough;phlegm;sputum;mucus|No.
h.hemoptysis|Any blood when you cough?|cough blood;blood sputum;hemoptysis;blood phlegm|No.
h.wheeze|Any wheezing?|wheeze;whistl;whistling sound breath|No.
h.palp|Does your heart race or skip?|palpitation;heart race;heart skip;heart flutter;heart pound;irregular heartbeat|No.
h.faint|Have you fainted or felt lightheaded?|faint;pass out;blackout;lightheaded;syncope;lose consciousness;lost consciousness|No.
h.sweat|Have you been sweating?|sweat;sweaty;clammy;diaphoresis|No.
h.swelling|Any swelling in your legs?|leg swelling;swelling leg;ankle swell;swollen leg;swollen;swelling;edema|No.
h.legpain|Any pain in your calves or legs?|calf pain;leg pain;calf;leg cramp;pain walk;claudication|No.
h.nausea|Any nausea or vomiting?|nausea;vomit;throw up;sick stomach;queasy|No.
h.vomitblood|Any blood in the vomit?|vomit blood;blood vomit;hematemesis;coffee ground|No.
h.belly|Any belly pain?|belly pain;abdominal pain;stomach pain;stomach ache;belly hurt;tummy|No.
h.bowels|How are your bowel movements?|bowel;diarrhea;constipation;stool;poop;loose stool;pass gas|Normal.
h.bloodstool|Any blood in the stool, or black stool?|blood stool;black stool;tarry;melena;rectal bleed;bleed bottom;blood toilet|No.
h.swallow|Any trouble swallowing, or heartburn?|swallow;food stuck;get stuck;heartburn;reflux;dysphagia;acid taste|No.
h.jaundice|Have your skin or eyes turned yellow?|yellow;jaundice;dark urine|No.
h.urine|Any trouble or pain when you urinate?|urinate;urination;pee;burn pee;dysuria;pain urinate;urinate often;urgency;frequency urination|No.
h.bloodurine|Any blood in the urine?|blood urine;hematuria;blood pee;pee red;pee color;cola colored;red urine;urine color;pink urine;cola urine;brown urine;foamy urine|No.
h.polyuria|Are you very thirsty or urinating a lot?|thirsty;thirst;pee lot;pee more;pee way more;lot water;reaching water;urinate more;drinking more;polyuria;polydipsia|No.
h.discharge|Any discharge or sores in the genital area?|discharge;genital sore;genital;vaginal discharge;penile discharge|No.
h.headache|Any headache?|headache;head hurt;head pain;migraine|No.
h.neck|Any neck stiffness, or trouble with bright light?|stiff neck;neck stiff;light bother;light hurt;photophobia;neck pain|No.
h.vision|Any change in your vision?|vision;see double;blurry;blurred;eyesight;blind;double vision|No.
h.hearing|Any ear pain, hearing loss or ringing?|ear pain;hearing;ringing;tinnitus;earache|No.
h.throat|Any sore throat or runny nose?|sore throat;runny nose;congestion;cold symptoms;stuffy nose;sinus|No.
h.dizzy|Does the room spin?|spin;vertigo;dizzy;dizziness;off balance;balance|No.
h.weak|Any weakness in an arm or leg?|weakness;arm weak;leg weak;move arm;move leg;weak one side;paralysis;drop things|No.
h.numb|Any numbness or tingling?|numb;tingling;pins needles;loss feeling|No.
h.speech|Any trouble speaking or finding words?|speech;speaking;slur;words;talking trouble|No.
h.seizure|Any seizures or shaking?|seizure;convulsion;shaking;tremor;fit|No.
h.memory|Any confusion or memory trouble?|confus;memory;forget;disoriented|No.
h.joints|Any joint pain or morning stiffness?|joint;stiff morning;knees stiff;knees achy;fingers stiff;stiff wake;knees fingers;knees hurt;morning stiffness;arthritis;swollen joint|No.
h.back|Any back pain?|back pain;back hurt;lower back;back bother;flank pain|No.
h.rash|Any rash or skin changes?|rash;skin change;skin;itch;hives;spots|No.
h.bruise|Do you bruise or bleed easily?|bruise;bleed easily;nosebleed;gum bleed|No.
h.cold|Do you feel hot or cold when others don't?|heat intolerance;cold intolerance;feel cold;feel hot;always cold;always hot|No.
h.mood|How has your mood been?|mood;depress;sad;feel down;hopeless;enjoy;interest things|Pretty good.
h.anxiety|Do you worry a lot, or have panic attacks?|anxious;anxiety;worry;panic;nervous;stress|No more than anyone.
h.suicide|Have you had thoughts of hurting yourself or ending your life?|suicid;hurt yourself thought;kill yourself;end life;harm yourself;thought death|No.
h.voices|Do you hear or see things others don't?|hear voice;hear things;see things;hallucinat;paranoi;watching you|No.
h.sleep|How are you sleeping?|sleep;insomnia;fall asleep;stay asleep;trouble falling asleep;asleep;snore;wake night|Fine.
h.period|When was your last period, and are your periods regular?|period;menstru;last period;lmp;cycle|It was two weeks ago, and they're regular.
h.bleedvag|Any vaginal bleeding?|vaginal bleed;spotting;spotting between periods;bleed after sex;bleed vagina;bleed between|No.
h.pregnant|Could you be pregnant? Any past pregnancies?|pregnan;expecting;baby;miscarriage;how many children|No.
h.contracept|Do you use birth control?|birth control;contracepti;pill;iud;condom;protection|No.
h.sex|Are you sexually active? Tell me about your partners.|sexually active;sexual;partner;sex;intercourse;std;sti|Just with my spouse.
h.pmh|What medical problems do you have?|medical problem;medical history;past history;health problem;medical condition;diagnosed;diabetes;high blood pressure;hypertension;cholesterol;other illness;chronic|None that I know of.
h.surgery|Have you had any surgery or hospital stays?|surger;surgic;past surgic history;operation;hospital;procedure past|No.
h.meds|What medicines do you take?|medicine;medication;meds;prescription;over counter;supplement;vitamins;drugs taking;blood thinner;ibuprofen|Nothing regularly.
h.allergy|Any allergies?|allerg;reaction medicine|No.
h.vaccine|Are your vaccines up to date?|vaccin;immuniz;shots;flu shot|Yes, as far as I know.
h.family|What illnesses run in your family?|family history;run family;parents;mother father;family heart;family cancer;siblings;relatives|Nothing that I know of.
h.smoke|Do you smoke or vape?|smoke;smoking;tobacco;cigarette;vape;nicotine|No.
h.alcohol|How much alcohol do you drink?|alcohol;drink much;beer;wine;liquor;drinking|A glass of wine now and then.
h.drugs|Do you use any other drugs?|recreational drug;street drug;illicit;cocaine;marijuana;heroin;inject;illegal drug;use drugs|No.
h.job|What do you do for work?|work;job;occupation;occupation|I work in an office.
h.home|Who is at home with you? Do you feel safe there?|home;live with;safe;support;married;who live;anyone hurting;abuse|I live with family, and yes, I feel safe.
h.travel|Have you travelled lately, or sat still for a long time?|travel;trip;flight;plane;long drive;abroad;sitting long;immobil;bed rest|No.
h.animals|Any tick bites, pets or time outdoors?|tick;pet;animal;hiking;woods;camping;insect;bite;outdoor|No.
h.diet|What do you usually eat and drink?|diet;usually eat;what eat;eat normal day;typical day;meals;exercise;active physically;vegan;vegetarian|A pretty normal diet.
h.function|How does this affect your daily life?|daily life;daily activities;affect life;how affecting;stop working;normally do things;things normally do;walk far;stairs|I'm managing.
h.worry|What worries you most about this?|concern;worried about;think going on;think it is;afraid;what hoping today;questions for me|I just want to know what it is.
e.general|General appearance|general appearance;general exam;overall appearance;appearance;distress|Comfortable, in no distress.
e.vitals|Repeat the vital signs|vital;recheck blood pressure;take blood pressure;pulse rate;oxygen saturation;pulse ox;check temperature|Unchanged.
e.bpboth|Blood pressure in both arms|both arms;arm blood pressure;pressure each arm|Equal in both arms.
e.ortho|Blood pressure lying and standing|orthostatic;standing blood pressure;lying standing|No drop on standing.
e.head|Head|examine head;head exam;scalp;palpate head|Normal, with no signs of injury.
e.eyes|Eyes and pupils|eyes;pupil;conjunctiva;sclera;eye exam|Pupils equal and reactive. No pallor or jaundice.
e.fundus|Look at the back of the eyes|fundus;fundoscop;ophthalmoscop;optic disc;retina|Normal optic discs.
e.ears|Ears|examine ear;otoscop;tympanic;eardrum;ear exam|Normal eardrums.
e.mouth|Mouth and throat|mouth;throat exam;look throat;pharynx;tonsil;tongue;oral;mucous membrane|Moist, with no redness or exudate.
e.nodes|Lymph nodes|lymph node;nodes;lymphadenopathy;glands neck|No enlarged nodes.
e.thyroid|Thyroid|thyroid exam;examine thyroid;palpate thyroid;goiter;thyroid gland|Not enlarged.
e.jvp|Neck veins|jvp;jugular;neck vein;jvd|Not distended.
e.carotid|Carotid arteries|carotid;bruit neck|No bruits.
e.neckflex|Neck stiffness, Kernig and Brudzinski signs|meningismus;kernig;brudzinski;nuchal;neck flexion;flex neck;neck stiffness exam|Neck supple. Signs negative.
e.heart|Listen to the heart|heart sound;listen heart;auscultate heart;cardiac exam;heart exam;murmur;cardiovascular exam;examine heart;s1 s2|Regular, with no murmur, rub or gallop.
e.lungs|Listen to the lungs|lung;listen chest;breath sound;auscultate chest;respiratory exam;pulmonary exam;crackle|Clear on both sides.
e.chestwall|Press on the chest wall, percuss|chest wall;press chest;palpate chest;percuss chest;tender chest;tactile fremitus;examine chest|Not tender. Resonant on both sides.
e.breast|Breasts|breast exam;examine breast;breasts|No masses.
e.abdinspect|Listen to the abdomen|bowel sound;listen abdomen;listen belly;auscultate abdomen;abdominal bruit|Normal bowel sounds, with no bruit.
e.abd|Feel the abdomen|palpate abdomen;abdominal exam;feel belly;press belly;examine abdomen;abdomen exam;examine belly;rebound;guarding;abdomen|Soft and not tender.
e.murphy|Murphy sign|murphy;press under right ribs;right ribs|Negative.
e.appendix|McBurney point, Rovsing and psoas signs|mcburney;rovsing;psoas;obturator|Negative.
e.liver|Liver and spleen|liver exam;spleen;hepatomegaly;splenomegaly;palpate liver;liver edge;shifting dullness;ascites|Not enlarged. No free fluid.
e.cva|Tap over the kidneys|cva;costovertebral;tap kidney;kidney tender;flank tender;percuss back|Not tender.
e.hernia|Groin and hernia check|hernia;groin;inguinal|No hernia.
e.rectal|Rectal exam|rectal;prostate exam;digital rectal;occult|Normal tone, brown stool, no blood.
e.pelvic|Pelvic exam|pelvic exam;bimanual;speculum;cervical motion;adnexa;cervix;examine pelvis|Normal, with no tenderness or masses.
e.testes|Testicular exam|testic;scrot;cremaster;genital exam|Normal.
e.pulses|Pulses in the arms and legs|pulses;radial pulse;pedal pulse;femoral pulse;peripheral pulse;distal pulse|Strong and equal.
e.legs|Legs: swelling, warmth, tenderness|examine leg;leg exam;pitting edema;swollen calf;hot calf;calf tender;pitting;examine calf;calves exam;ankle exam;homan;extremit|No swelling or tenderness.
e.skin|Skin and nails|skin exam;examine skin;look rash;nails;inspect skin;cyanosis;clubbing;petechiae|No rash or colour change.
e.joints|Joints|joint exam;examine joint;examine knee;knee exam;hand exam;range motion;effusion joint;examine hands|No swelling, with full movement.
e.spine|Spine and straight leg raise|spine;straight leg;back exam;examine back;vertebra|Not tender. Straight leg raise negative.
e.mental|Alertness and orientation|mental status;orient;alert;mmse;moca;cognit;level consciousness;gcs|Alert and fully oriented.
e.mse|Mood, thought and behaviour|psychiatric exam;affect;thought process;insight judgment;mental state|Calm, with organized thoughts.
e.cn|Cranial nerves|cranial nerve;facial droop;smile;eye movement;visual field;face symmetr|Normal.
e.motor|Strength|strength;motor exam;squeeze;push pull;pronator;arm drift;power|Full strength everywhere.
e.sensory|Sensation|sensation;sensory exam;touch feel;pinprick;vibration;monofilament|Normal.
e.reflex|Reflexes|reflex;babinski;plantar;tendon|Normal and equal. Toes go down.
e.coord|Coordination and walking|coordination;finger nose;gait;romberg;walk exam;heel shin;watch walk|Normal.
e.dix|Dix-Hallpike and head impulse tests|dix;hallpike;head impulse;nystagmus;hints exam|No nystagmus.
t.ecg|ECG|ecg;ekg;electrocardiogram;12 lead|Normal sinus rhythm.
t.trop|Troponin|troponin;cardiac enzyme;cardiac marker|Not raised.
t.bnp|BNP|bnp;natriuretic|Normal.
t.cbc|Complete blood count|cbc;blood count;hemoglobin;white count;platelets;hematocrit;wbc|Normal.
t.bmp|Electrolytes, kidney function and glucose|bmp;electrolytes;chem panel;chemistry panel;chemistries;basic metabolic;creatinine;kidney function;renal function;sodium;potassium;metabolic panel;bun|Normal.
t.glucose|Fingerstick glucose|glucose;fingerstick;blood sugar;finger stick;sugar check|95 mg/dL.
t.lft|Liver tests|lft;liver test;liver function;ast alt;bilirubin;alkaline phosphatase;hepatic panel|Normal.
t.lipase|Lipase|lipase;amylase;pancreatic enzyme|Normal.
t.coag|Clotting tests|inr;ptt;coagulation;clotting;prothrombin|Normal.
t.dimer|D-dimer|dimer|Below the cutoff.
t.abg|Arterial blood gas|abg;blood gas;arterial gas;vbg|Normal.
t.lactate|Lactate|lactate;lactic|Normal.
t.crp|ESR and CRP|esr;crp;sed rate;inflammatory marker;c reactive|Normal.
t.tsh|TSH|tsh;thyroid test;thyroid function;thyroid level;free t4|Normal.
t.a1c|Hemoglobin A1c|a1c;glycated|5.3%.
t.lipid|Lipids|lipid;cholesterol panel;ldl|Normal.
t.ketone|Ketones|ketone;hydroxybutyrate|Negative.
t.iron|Ferritin and iron studies|iron;ferritin;tibc|Normal.
t.b12|Vitamin B12 and folate|b12;folate;cobalamin|Normal.
t.hcg|Pregnancy test|hcg;pregnancy test|Negative.
t.ua|Urinalysis|urinalysis;urine test;urine dip;dipstick;test urine|Normal.
t.uculture|Urine culture|urine culture|No growth.
t.tox|Urine drug screen and alcohol level|drug screen;tox screen;toxicology;alcohol level;utox|Negative.
t.bculture|Blood cultures|blood culture|No growth.
t.sculture|Sputum culture|sputum culture;sputum gram;culture sputum|Normal flora.
t.resp|Flu and COVID tests|flu test;covid;influenza test;respiratory panel;viral swab|Negative.
t.strep|Rapid strep test|strep;throat swab;throat culture|Negative.
t.hiv|HIV test|hiv|Negative.
t.sti|Gonorrhea, chlamydia and syphilis tests|gonorrhea;chlamydia;syphilis;naat;rpr;sti test;std test|Negative.
t.hep|Hepatitis tests|hepatitis|Negative.
t.stool|Stool tests|stool test;stool culture;c diff;difficile;ova parasite;stool sample|Negative.
t.ana|ANA and rheumatoid factor|ana;rheumatoid factor;anti ccp;autoantibod;autoimmune test;anti dsdna|Negative.
t.cxr|Chest x-ray|chest xray;cxr;chest x ray;chest film;chest radiograph|Normal.
t.axr|Abdominal x-ray|abdominal xray;kub;abdominal x ray;abdomen film|Normal.
t.xray|X-ray of the painful bone or joint|xray joint;xray bone;xray knee;xray hand;xray ankle;xray hip;xray spine;plain film|No fracture.
t.cthead|CT of the head|ct head;head ct;brain ct;ct brain;cat scan head;noncontrast ct|Normal.
t.cta|CT angiogram of the chest|ct angiogram;cta;ctpa;ct pulmonary;ct chest;chest ct;pe protocol|No clot, and a normal aorta.
t.ctabd|CT of the abdomen and pelvis|ct abdomen;abdominal ct;ct abd;ct belly;ct pelvis;ct kidney|Normal.
t.mri|MRI|mri;magnetic resonance|Normal.
t.echo|Echocardiogram|echo;echocardiogram;tte;heart ultrasound|Normal.
t.usabd|Abdominal ultrasound|abdominal ultrasound;ruq ultrasound;quadrant ultrasound;gallbladder ultrasound;ultrasound abdomen;ultrasound belly;ultrasound gallbladder;ultrasound kidney;renal ultrasound|Normal.
t.uspelvis|Pelvic ultrasound|pelvic ultrasound;transvaginal;ultrasound pelvis;ultrasound uterus|Normal.
t.usleg|Leg vein ultrasound|leg ultrasound;duplex;doppler leg;venous ultrasound;compression ultrasound;ultrasound leg|No clot.
t.lp|Lumbar puncture|lumbar puncture;spinal tap;csf;spinal fluid;lp|Normal.
t.eeg|EEG|eeg;electroencephalogram|Normal.
t.pft|Spirometry or peak flow|spirometry;pulmonary function;peak flow;pft;lung function|Normal.
t.stress|Stress test|stress test;treadmill;exercise test|Normal.
t.endo|Upper endoscopy|endoscopy;egd;scope stomach|Normal.
t.colon|Colonoscopy|colonoscopy|Normal.
t.joint|Joint aspiration|joint fluid;aspirate joint;arthrocentesis;synovial;tap joint|Clear fluid, no crystals.
t.biopsy|Biopsy|biopsy|Not needed at this point.
t.cortisol|Morning cortisol|cortisol;acth|Normal.
t.phq|Depression questionnaire|phq;depression screen;depression questionnaire|Score 2, in the normal range.`.split('\n').map(l=>{const[id,label,ph,say]=l.split('|');return{id,k:id[0],label,ph:ph.split(';'),say}});

// ---------- reading words ----------
const FSTOP=new Set('a an the is are was were be been do does did have has had you your yours i me my we it its this that these those of in on at to for from with and or any some there here can could would will should may please tell about let lets want need also just ever now today patient ma am sir ok okay thanks hi hello if so then than as by up out'.split(' '));
const fstem=w=>w.length<4?w:w.replace(/(?:'s|s')$/,'').replace(/(ies)$/,'y').replace(/(?:ings?|edly|ed|es|s|ly)$/,m=>w.length-m.length>2?'':m).replace(/([^e])e$/,'$1');
// Shorthand students use, written out before matching.
const SHORT=[[/\bn\s*\/\s*v(\s*\/\s*d)?\b/g,(m,d)=>'nausea vomiting'+(d?' and diarrhea':'')],[/\bsob\b|\bdoe\b/g,'shortness of breath'],[/\bcp\b/g,'chest pain'],[/\bloc\b/g,'lose consciousness'],[/\bpmhx?\b/g,'medical history'],[/\bpshx?\b/g,'past surgical history'],[/\bfhx?\b|\bfamhx\b/g,'family history'],[/\bshx\b|\bsocial (hx|history)\b/g,'smoke and alcohol and occupation'],[/\bhx\b/g,'history'],[/\bnkda\b/g,'allergies'],[/\bg'?s (and|&) p'?s\b|\bgravida\b/g,'pregnancies'],[/\betoh\b/g,'alcohol'],[/\bivdu?\b/g,'inject drugs'],[/\bfor (a|your|his|her) living\b/g,'occupation'],[/\bdre\b/g,'rectal exam'],[/\ba\s*(&|and|\+)\s*o\b|\baa?ox?\s?[1-4]\b/g,'oriented'],[/\bcns?\s*(\d|ii|2)[\w -]*/g,'cranial nerves'],[/\bdtr'?s?\b/g,'reflexes'],[/\bd ?-?dimers?\b/g,'d dimer'],[/\b(blood|urine|sputum) (cx|cxs|cultures?)\b/g,'$1 culture'],[/\bbcx\b/g,'blood culture'],[/\bucx\b/g,'urine culture'],[/\bct a\s*\/\s*p\b|\bct ap\b/g,'ct abdomen'],[/\blfts\b/g,'lft'],[/\bchem ?-?7\b/g,'bmp'],[/\btfts?\b|\bthyroid (labs?|panel)\b/g,'tsh'],[/\bruq\b/g,'right upper quadrant'],[/\bu\/?a\b/g,'urinalysis'],[/\bu\/?s\b/g,'ultrasound'],[/\bbp\b/g,'blood pressure'],[/\bekgs?\b/g,'ecg'],[/x[- ]rays?\b/g,'xray']];
const ftok=t=>SHORT.reduce((a,[r,x])=>a.replace(r,x),String(t).toLowerCase().replace(/[’']/g,"'")).replace(/n't\b/g,' not').replace(/[^a-z0-9' ]+/g,' ').split(/\s+/).filter(Boolean).map(fstem);
// One wrong, missing, extra or swapped letter. Used only when nothing matches as typed.
function ftypo(w,x){if(x.length<5||w.length<5||w[0]!=x[0])return false;return[x.length-1,x.length,x.length+1].some(n=>{const a=w.slice(0,n),b=x;if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&i<b.length&&a[i]==b[i])i++;const r=(p,q)=>a.slice(i+p)==b.slice(i+q);return r(1,1)||r(1,0)||r(0,1)||a[i]==b[i+1]&&a[i+1]==b[i]&&r(2,2)})}
const fsame=(a,b)=>a==b||Math.min(a.length,b.length)>4&&Math.abs(a.length-b.length)<4&&(a.startsWith(b)||b.startsWith(a));
// Is what was written the same condition as one of these names? Used for grading and by tools/rounds.mjs.
const DXSTOP=new Set('acute chronic primary secondary likely probable possible suspected disease syndrome disorder severe mild left right type of due to with and the a an'.split(' ').map(fstem));
function sameDx(text,names){const t=ftok(text),core=l=>l.filter(w=>!DXSTOP.has(w));return names.some(n=>{const a=ftok(n);if(!a.length||!t.length)return false;if(a.join(' ')==t.join(' '))return true;const x=core(a),y=core(t);if(!x.length||!y.length)return a.every(w=>t.some(v=>fsame(v,w)));if(x.every(w=>y.some(v=>fsame(v,w))))return !/\b(no|not|without|ruled out|unlikely)\b/i.test(text);return y.length>=2&&y.length>=x.length*.6&&y.every(w=>x.some(v=>fsame(v,w)))})}
