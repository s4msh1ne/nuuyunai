from pathlib import Path
import json,subprocess,concurrent.futures
ROOT=Path(__file__).parent
inv={e['source_id']:e for e in json.loads((ROOT/'work/inventory.json').read_text(encoding='utf8'))}
exe='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/native/poppler/Library/bin/pdftoppm.exe'
(ROOT/'work/ocr_images').mkdir(exist_ok=True);(ROOT/'work/ocr').mkdir(exist_ok=True)
def render(spec):
    sid,n=spec;dest=ROOT/f'work/ocr_images/{sid}_{n}'
    if not dest.with_suffix('.png').exists():subprocess.run([exe,'-f',str(n),'-l',str(n),'-scale-to','2500','-singlefile','-png',str(Path('C:/Users/hotco/Downloads/data หนู')/inv[sid]['filename']),str(dest)],capture_output=True)
    return {'source_id':sid,'page':n,'image':str(dest.with_suffix('.png')),'output':str(ROOT/f'work/ocr/{sid}_{n}.json')}
if __name__=='__main__':
    targets=[]
    for sid,e in inv.items():
        for f in (ROOT/'standard'/sid).glob('*.json'):
            if f.name=='summary.json':continue
            d=json.loads(f.read_text(encoding='utf8'))
            if len(d['text'])<100:targets.append((sid,d['page']))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(render,targets))
    (ROOT/'work/ocr_targets.json').write_text(json.dumps(results,ensure_ascii=False),encoding='utf8')
    print('RENDERED',len(results),flush=True)
