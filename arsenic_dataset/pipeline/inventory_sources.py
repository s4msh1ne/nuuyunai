from pathlib import Path
import json,hashlib,pdfplumber
ROOT=Path(__file__).parent
SOURCE=Path('C:/Users/hotco/Downloads/data หนู')
(ROOT/'work').mkdir(exist_ok=True)
inventory=[]
for i,p in enumerate(sorted(SOURCE.glob('*.pdf'),key=lambda p:p.name),1):
    with pdfplumber.open(p) as pdf:n=len(pdf.pages)
    inventory.append({'source_id':f'S{i:03}','filename':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size,'pages':n,'text_pages':0,'arsenic_pages':[],'error':''})
(ROOT/'work/inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),encoding='utf8')
print(len(inventory),'PDFs',sum(e['pages'] for e in inventory),'pages')
