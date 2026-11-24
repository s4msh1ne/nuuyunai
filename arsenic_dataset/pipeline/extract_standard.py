from pathlib import Path
import json, concurrent.futures, time, re
import pdfplumber
ROOT=Path(__file__).parent
SOURCE=Path('C:/Users/hotco/Downloads/data หนู')
def extract(entry):
    sid=entry['source_id']; out=ROOT/'standard'/sid;out.mkdir(parents=True,exist_ok=True)
    stats={'source_id':sid,'pages':0,'arsenic_pages':[],'image_or_low_text_pages':[],'errors':[]}
    try:
        with pdfplumber.open(SOURCE/entry['filename']) as pdf:
            stats['pages']=len(pdf.pages)
            for n,p in enumerate(pdf.pages,1):
                target=out/f'{n}.json'
                if target.exists():
                    d=json.loads(target.read_text(encoding='utf8'))
                else:
                    try:
                        text=p.extract_text(x_tolerance=2,y_tolerance=3) or ''
                        words=p.extract_words(x_tolerance=2,y_tolerance=3,keep_blank_chars=False)
                        candidate=bool(re.search(r'สารหนู|arsenic|\bAs\b',text,re.I))
                        tables=[]
                        if candidate:
                            for table in p.find_tables():
                                tables.append({'bbox':list(table.bbox),'cells':table.extract(x_tolerance=2,y_tolerance=3)})
                        d={'source_id':sid,'page':n,'width':p.width,'height':p.height,'text':text,'words':words,'tables':tables,'image_count':len(p.images),'arsenic_candidate':candidate}
                        target.write_text(json.dumps(d,ensure_ascii=False),encoding='utf8')
                    except Exception as e:
                        stats['errors'].append({'page':n,'error':str(e)});continue
                if d['arsenic_candidate']:stats['arsenic_pages'].append(n)
                if len(d['text'])<100:stats['image_or_low_text_pages'].append(n)
                p.close()
    except Exception as e:stats['errors'].append(str(e))
    (out/'summary.json').write_text(json.dumps(stats,ensure_ascii=False),encoding='utf8')
    return stats
if __name__=='__main__':
    entries=json.loads((ROOT/'work/inventory.json').read_text(encoding='utf8'))
    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
        for result in pool.map(extract,entries):print(json.dumps(result,ensure_ascii=False),flush=True)
