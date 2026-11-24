from pathlib import Path
import json, subprocess,sys
inv=json.loads(Path('work/inventory.json').read_text(encoding='utf8'))
exe='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/native/poppler/Library/bin/pdftoppm.exe'
Path('work/render').mkdir(parents=True,exist_ok=True)
for spec in sys.argv[1:]:
    sid,p=spec.split(':');p=int(p);i=int(sid[1:])
    r=subprocess.run([exe,'-f',str(p),'-l',str(p),'-scale-to','1700','-singlefile','-png',str(Path('C:/Users/hotco/Downloads/data หนู')/inv[i-1]['filename']),f'work/render/{sid}_{p}'],capture_output=True)
    print(spec,r.returncode,r.stderr.decode(errors='replace')[:400],flush=True)
