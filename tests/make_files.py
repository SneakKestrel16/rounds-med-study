# Makes sample lecture, PDF, Word and Anki files for site.py. Needs: pip install pillow python-pptx reportlab python-docx anki
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('files',exist_ok=True)
import os,random,io
from PIL import Image,ImageDraw
random.seed(3)
def tissue(path,seed):
    random.seed(seed);im=Image.new('RGB',(900,600),(246,214,226));d=ImageDraw.Draw(im)
    for _ in range(420):
        x,y,r=random.randint(0,900),random.randint(0,600),random.randint(5,14);d.ellipse([x-r,y-r,x+r,y+r],fill=(random.randint(90,140),60,random.randint(120,170)))
    im.save(path)
for i in range(4): tissue(f'files/h{i}.png',i)
logo=Image.new('RGB',(400,300),(20,60,140));ImageDraw.Draw(logo).ellipse([50,50,300,250],fill=(255,200,0));logo.save('files/logo.png')
from pptx import Presentation
from pptx.util import Inches
p=Presentation()
T=[('Nephrotic syndrome','Proteinuria above 3.5 g/day, hypoalbuminemia, edema, hyperlipidemia'),('Membranous nephropathy','Anti-PLA2R antibodies. Subepithelial deposits with spike and dome pattern on silver stain. Associated with hepatitis B, solid tumors, NSAIDs.'),('Focal segmental glomerulosclerosis','Associated with HIV, heroin use, obesity, sickle cell disease'),('Minimal change disease','Podocyte effacement. Responds to corticosteroids.'),('Diabetic nephropathy','Kimmelstiel-Wilson nodules. Hyperfiltration first.'),('','')]
for i,(a,b) in enumerate(T):
    s=p.slides.add_slide(p.slide_layouts[5]);
    if a: s.shapes.title.text=a;s.shapes.add_textbox(Inches(1),Inches(1.6),Inches(7),Inches(1)).text_frame.text=b
    s.shapes.add_picture('files/logo.png',Inches(9),Inches(0),Inches(.6))
    if i<4: s.shapes.add_picture(f'files/h{i}.png',Inches(1),Inches(3),Inches(5))
    if i==5: s.shapes.add_picture('files/h0.png',Inches(0),Inches(0),Inches(9))
    if i==1: s.notes_slide.notes_text_frame.text='Remember the PLA2R story'
p.save('files/Renal lecture.pptx')
from reportlab.pdfgen import canvas
c=canvas.Canvas('files/Bootcamp heart failure.pdf')
for i in range(3):
    c.drawString(72,760,f'Heart failure page {i+1}. ACE inhibitors, beta blockers, spironolactone and SGLT2 inhibitors reduce mortality in HFrEF.');c.drawString(72,740,'Furosemide relieves symptoms only.');c.drawImage(f'files/h{i+1}.png',72,300,400,266);c.showPage()
c.drawImage('files/h0.png',0,0,595,842);c.showPage();c.save()
import docx
d=docx.Document();[d.add_paragraph(f'Paragraph {i}: Graves disease causes hyperthyroidism through TSH receptor antibodies.') for i in range(30)];d.save('files/Endocrine notes.docx')
from anki.collection import Collection
import anki.collection as ac,shutil
for f in os.listdir('.'):
    if f.startswith('col'): (shutil.rmtree if os.path.isdir(f) else os.remove)(f)
col=Collection('col.anki2');did=col.decks.id('AnKing::Cardio');did2=col.decks.id('Sketchy::Micro')
name=col.media.add_file(os.path.abspath('files/h2.png'))
cl=col.models.by_name('Cloze')
for i in range(40):
    n=col.new_note(cl);n['Text']=f'{{{{c1::Metoprolol {i}}}}} reduces mortality in <b>heart failure</b>'+(f'<br><img src="{name}">' if i==0 else '');n.tags=['#AK::Cardio'];col.add_note(n,did)
ba=col.models.by_name('Basic')
for i in range(5):
    n=col.new_note(ba);n['Front']=f'Bug {i}?';n['Back']='Staph aureus &amp; friends';n.tags=['Sketchy'];col.add_note(n,did2)
for leg,fn in ((True,'old.apkg'),(False,'new.apkg')):
    o=ac.ExportAnkiPackageOptions(with_scheduling=False,with_deck_configs=False,with_media=True,legacy=leg)
    col.export_anki_package(out_path=os.path.abspath('files/'+fn),options=o,limit=None)
col.close()
