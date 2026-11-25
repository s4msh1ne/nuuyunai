from pathlib import Path
import json,re,concurrent.futures,pdfplumber
ROOT=Path(__file__).parent
INV=json.loads((ROOT/'work/inventory.json').read_text(encoding='utf8'))
def one(e):
 sid=e['source_id'];out=ROOT/'work/location_tables'/f'{sid}.json';out.parent.mkdir(exist_ok=True)
 if out.exists():return sid
 docs=[]
 targets=[]
 for f in (ROOT/'standard'/sid).glob('[0-9]*.json'):
  d=json.loads(f.read_text(encoding='utf8'));t=d['text']
  if re.search(r'พิกัด|จุดตรวจวัด|รหัสจุด',t) and re.search(r'[A-Z]{1,5}\s*\d{2}',t) and not re.search(r'\bAs\b|สารหนู',t,re.I):targets.append(d['page'])
 with pdfplumber.open(Path('C:/Users/hotco/Downloads/data หนู')/e['filename']) as pdf:
  for n in targets:
   p=pdf.pages[n-1]
   ts=[]
   try:
    for t in p.find_tables():ts.append(t.extract(x_tolerance=2,y_tolerance=3))
   except Exception:pass
   if ts:docs.append({'page':n,'tables':ts})
   p.close()
 out.write_text(json.dumps(docs,ensure_ascii=False),encoding='utf8');return sid
if __name__=='__main__':
 with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
  for sid in pool.map(one,INV):print(sid,flush=True)
