from pathlib import Path
import json,re,csv,hashlib,collections,datetime,unicodedata
ROOT=Path(__file__).parent;OUT=ROOT/'outputs/arsenic_dataset';OUT.mkdir(parents=True,exist_ok=True)
INV=json.loads((ROOT/'work/inventory.json').read_text(encoding='utf8'));SOURCE={e['source_id']:e for e in INV}
MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม']
ABBR=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.']
PROVINCES='กรุงเทพมหานคร กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ แพร่ พะเยา ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อุดรธานี อุทัยธานี อุตรดิตถ์ อุบลราชธานี อำนาจเจริญ'.split()
AGENCY={}
for ids,agency in [([1,2,3,4,63,64],'REO12'),([5],'REO15'),(list(range(6,13))+[23],'REO06'),([13,19,20,21,33,41],'REO03'),([18],'REO14'),([22,34,35,46,52],'REO01'),([24,25,26,47,53],'REO02'),([27,28,29,30,56],'REO13'),([31,54],'REO11'),([32,55,58],'REO05'),([36,37,38,39,40],'REO09'),([42,43,44,45,48,49,50,51],'REO07'),([57],'REO08'),([59,60,61,62],'REO04')]:
 for i in ids:AGENCY[f'S{i:03}']=agency
DEFAULT_PERIOD={1:('2026-05','month'),2:('2026-08','month'),3:('2026-05','month'),4:('2026-08','month'),6:('2026-07','month'),7:('2026-07','month'),8:('2026-07','month'),9:('2026-07','month'),10:('2026-07','month'),11:('2022-07/2022-09','quarter'),13:('2025-10/2025-12','quarter'),19:('2026-01/2026-03','quarter'),20:('2026-04/2026-06','quarter'),21:('2026-07/2026-09','quarter'),23:('2023-03','month'),24:('2026-05','month'),25:('2026-02','month'),26:('2026-08','month'),36:('2025-11','month'),37:('2026-02','month'),38:('2025-08','month'),39:('2026-05','month'),40:('2026-08','month'),45:('2026-07','month'),46:('2026-08','month'),47:('2025-11','month'),48:('2025-11','month'),49:('2026-02','month'),52:('2024-06','month'),59:('2025-11','month'),60:('2026-02','month'),61:('2026-05','month'),62:('2026-07','month'),63:('2025-05','month'),64:('2025-08','month')}
SINGLE_PROV={6:'อ่างทอง',7:'พระนครศรีอยุธยา',8:'นนทบุรี',9:'สิงห์บุรี',10:'ปทุมธานี',11:'กรุงเทพมหานคร',5:'ระนอง',52:'เชียงราย'}
def norm(v):return unicodedata.normalize('NFKC',str(v or '')).replace('\x00','').strip()
def compact(v):return re.sub(r'\s+','',norm(v))
def thai(v):
 return str(v or '').translate({0xF70A:0x0E48,0xF70B:0x0E49,0xF70C:0x0E4A,0xF70D:0x0E4B,0xF70E:0x0E4C,0xF710:0x0E31})
def station(v):
 s=compact(v).replace('*','').strip('()')
 if s in ('P20','P80','NO3','NH3','CR6','Cr6','CO2'):return ''
 m=re.fullmatch(r'([A-Z]{1,5})(\d{1,3}(?:\.\d+)?)',s)
 return m[1]+m[2] if m else ''
def find_station(v):
 m=re.findall(r'(?<![A-Z])([A-Z]{1,5}\s*\d{1,3}(?:\.\d+)?)(?![\dA-Z])',norm(v))
 return list(dict.fromkeys(station(x) for x in m if station(x)))
def is_as(v):
 s=compact(v);return (('สารหนู' in s and len(s)<45) or bool(re.fullmatch(r'\(?As\)?(?:\([^)]*\))?',s,re.I))) and 'Pb' not in s
def parse_result(raw):
 s=compact(raw).replace(',','').replace('−','-').rstrip('*')
 if s in ('','-','–','—','ไม่มีการตรวจวัด','ไม่ได้ตรวจวัด','ไม่ตรวจวัด'):return {'result_status':'not_reported','qualifier':'','arsenic_ug_l':None,'censor_limit_ug_l':None}
 if s.upper() in ('ND','N.D.','NOTDETECTED') or s in ('ไม่พบ','ตรวจไม่พบ'):return {'result_status':'not_detected_limit_unknown','qualifier':'ND','arsenic_ug_l':None,'censor_limit_ug_l':None}
 m=re.fullmatch(r'([<>≤≥]=?)?(\d+(?:\.\d+)?)',s)
 if m:return {'result_status':'measured' if not m[1] else ('left_censored' if m[1][0] in '<≤' else 'right_censored'),'qualifier':m[1] or '=','arsenic_ug_l':float(m[2]) if not m[1] else None,'censor_limit_ug_l':float(m[2]) if m[1] else None}
 return {'result_status':'unparsed','qualifier':'','arsenic_ug_l':None,'censor_limit_ug_l':None}
def value_at(row,col):
 if col>=len(row):return ''
 if row[col] is not None and norm(row[col]):return row[col]
 k=col
 while k>=0 and row[k] is None:k-=1
 if k>=0 and norm(row[k]):return row[k]
 if len(row)>30:
  for k in [col-1,col+1]:
   if 0<=k<len(row) and norm(row[k]):return row[k]
 return ''
def unit_of(text):
 s=compact(text).lower()
 if any(x in s for x in ['μg/l','µg/l','ug/l','มคก./ล.']):return 'ug/L'
 if any(x in s for x in ['mg/l','มก./ล.','มิลลิกรัมต่อลิตร']):return 'mg/L'
 if 'mg/kg' in s or 'มก./กก.' in s:return 'mg/kg'
 return ''
def date_of(text,year=None):
 t=norm(text);c=compact(t)
 # Full dates, abbreviated or full Thai months. No guessed days.
 for mi,(full,ab) in enumerate(zip(MONTHS,ABBR),1):
  for token in [full,ab]:
   m=re.search(r'(\d{1,2})'+re.escape(token)+r'(?:พ\.?ศ\.?)?(\d{4}|\d{2})(?!\d)',c)
   if m:
    y=int(m[2]);y=y+2500 if y<100 else y;y=y-543 if y>2400 else y
    try:return datetime.date(y,mi,int(m[1])).isoformat(),'day',m[0]
    except ValueError:pass
 m=re.search(r'(?<!\d)(\d{1,2})/(\d{1,2})/(\d{4}|\d{2})(?!\d)',c)
 if m:
  d,mo,y=map(int,m.groups());y=y+2500 if y<100 else y;y=y-543 if y>2400 else y
  try:return datetime.date(y,mo,d).isoformat(),'day',m[0]
  except ValueError:pass
 for mi,(full,ab) in enumerate(zip(MONTHS,ABBR),1):
  m=re.search('(?:'+re.escape(full)+'|'+re.escape(ab)+r')(?:พ\.?ศ\.?)?(25\d{2})',c)
  if m:return f'{int(m[1])-543}-{mi:02}','month',m[0]
 return None
PAGES={};SOURCE_TEXT={}
for e in INV:
 sid=e['source_id'];pages=[]
 for f in sorted((ROOT/'standard'/sid).glob('[0-9]*.json'),key=lambda p:int(p.stem)):
  d=json.loads(f.read_text(encoding='utf8'));PAGES[(sid,d['page'])]=d;pages.append(d['text'])
 SOURCE_TEXT[sid]='\n'.join(pages)
# Conservative, source-specific station location evidence. Never use province centroids.
METADATA=collections.defaultdict(list)
COORDS=collections.defaultdict(list)
for (sid,pno),p in PAGES.items():
 lines=p['text'].splitlines()
 for i,line in enumerate(lines):
  codes=find_station(line)
  if len(codes)!=1:continue
  # Prefer full place descriptions; up to one continuation line if no second station.
  context=line
  if i+1<len(lines) and not find_station(lines[i+1]) and ('จ.' in lines[i+1] or 'จังหวัด' in lines[i+1]):context+=' '+lines[i+1]
  provinces=[pr for pr in PROVINCES if re.search(r'(?:จ\s*\.|จังหวัด)\s*'+re.escape(pr),context)]
  if len(provinces)==1 and ('ต.' in context or 'อ.' in context or 'สะพาน' in context):METADATA[(sid,codes[0])].append({'province':provinces[0],'location_raw':context,'location_source':f'{sid}:p{pno}','score':sum(x in context for x in ['ต.','อ.','จ.'])})
 # Location pages frequently put province and coordinates on continuation lines.
 if re.search(r'พิกัด|\bLat\b|\bLong\b',p['text'],re.I):
  hits=list(re.finditer(r'(?<![A-Za-z0-9])([A-Z]{1,5}\s*\d{1,3}(?:\.\d+)?)(?![\dA-Z])',p['text']))
  for hi,m in enumerate(hits):
   code=station(m[1]);end=hits[hi+1].start() if hi+1<len(hits) else min(len(p['text']),m.end()+650)
   context=p['text'][m.start():end][:650];provs=[pr for pr in PROVINCES if re.search(r'(?:จ\s*\.|จังหวัด)\s*'+re.escape(pr),context)]
   lat=re.search(r'Lat\.?\s*[:.]?\s*(\d{1,2}\.\d{3,})',context,re.I);lon=re.search(r'Long\.?\s*[:.]?\s*(\d{2,3}\.\d{3,})',context,re.I)
   if not lat or not lon:
    nums=re.findall(r'(?<!\d)(\d{1,3}\.\d{4,})(?!\d)',context)
    lats=[float(n) for n in nums if 5<float(n)<22];lons=[float(n) for n in nums if 97<float(n)<106]
    pair=(lats[0],lons[0]) if len(lats)==len(lons)==1 else None
   else:pair=(float(lat[1]),float(lon[1]))
   if pair and 5<pair[0]<22 and 97<pair[1]<106:COORDS[(sid,code)].append({'lat':pair[0],'lon':pair[1],'evidence':f'{sid}:p{pno}'})
   if len(provs)==1 and pair:METADATA[(sid,code)].append({'province':provs[0],'location_raw':context,'location_source':f'{sid}:p{pno}','score':5})
for e in INV:
 sid=e['source_id'];lf=ROOT/'work/location_tables'/f'{sid}.json'
 if not lf.exists():continue
 for page in json.loads(lf.read_text(encoding='utf8')):
  for table in page['tables']:
   colprov={};group_province=''
   for row in table:
    for ci,c in enumerate(row):
     raw=thai(c);cs=compact(raw)
     if cs in PROVINCES:colprov[ci]=cs
     if cs.startswith('จังหวัด') and cs[7:] in PROVINCES:group_province=cs[7:]
    codecells=[(ci,c,find_station(c)) for ci,c in enumerate(row) if find_station(c)]
    for ci,c,codes in codecells:
     # Avoid WQI history headers and image annotations as station metadata.
     if len(codes)>12:continue
     context=' '.join(thai(v) for v in row if v)
     explicit=[pr for pr in PROVINCES if re.search(r'(?:จ\s*\.|จังหวัด)\s*'+re.escape(pr),context)]
     prov=explicit[0] if len(explicit)==1 else ''
     if not prov:
      valid=[pr for cj,pr in colprov.items() if cj<ci and cj<len(row) and (row[cj] is None or compact(thai(row[cj]))==pr)]
      if len(set(valid))==1:prov=valid[0]
     if not prov:prov=group_province
     for code in codes:
      if prov:METADATA[(sid,code)].append({'province':prov,'location_raw':context,'location_source':f'{sid}:p{page["page"]}','score':10})
      if len(codes)==1 and re.search(r'พิกัด|Lat|Long|\d{1,3}\.\d{4,}',context,re.I):
       nums=re.findall(r'(?<!\d)(\d{1,3}\.\d{4,})(?!\d)',context)
       lats=[float(n) for n in nums if 5<float(n)<22];lons=[float(n) for n in nums if 97<float(n)<106]
       if len(lats)==len(lons)==1:COORDS[(sid,code)].append({'lat':lats[0],'lon':lons[0],'evidence':f'{sid}:p{page["page"]}'})
ROWS=[];AUDIT=[];TABLE_LOG=[];AGG=[]
def add(sid,pno,tno,rowno,code,raw,unit,period='',precision='',date_raw='',matrix='surface_water',method='table_cell',waterbody='',extra=None):
 if not code:return
 result=parse_result(raw);factor=1000 if unit=='mg/L' else 1
 if unit not in ('mg/L','ug/L'):result['result_status']='unit_unresolved' if matrix!='sediment' else result['result_status']
 for k in ['arsenic_ug_l','censor_limit_ug_l']:
  if result[k] is not None:result[k]=round(result[k]*factor,8)
 if unit not in ('mg/L','ug/L','mg/kg'):result['arsenic_ug_l']=None;result['censor_limit_ug_l']=None
 number=int(sid[1:]);default=DEFAULT_PERIOD.get(number,('','unknown'))
 if not period:period,precision=default
 locs=METADATA.get((sid,code),[])
 # Allow location metadata transfer only within the same reporting agency and station namespace.
 if not locs:
  for (other,c),vals in METADATA.items():
   if c==code and AGENCY.get(other)==AGENCY.get(sid):locs.extend(vals)
 locs=sorted(locs,key=lambda x:-x['score'])
 if locs:locs=[x for x in locs if x['score']==locs[0]['score']]
 provs=set(x['province'] for x in locs)
 province=locs[0]['province'] if len(provs)==1 else SINGLE_PROV.get(number,'')
 coords=COORDS.get((sid,code),[])
 if not coords:
  for (other,c),vals in COORDS.items():
   if c==code and AGENCY.get(other)==AGENCY.get(sid):coords.extend(vals)
 pairs=set((x['lat'],x['lon']) for x in coords)
 coordinate=coords[0] if len(pairs)==1 else None
 flags=[]
 if len(provs)>1:flags.append('station_province_conflict')
 if len(pairs)>1:flags.append('station_coordinate_conflict')
 if not province:flags.append('province_unresolved')
 if not period:flags.append('sampling_period_unresolved')
 if precision=='quarter':flags.append('quarter_precision_only')
 if result['result_status'] in ('unparsed','unit_unresolved'):flags.append(result['result_status'])
 if sid=='S061':flags.append('source_date_inconsistency')
 if sid in ('S034','S035') and code=='KK01':flags.append('station_relocated_2026_05')
 if sid in ('S034','S035') and code in ('KK12','KK13'):flags.append('station_location_change_note_2026_02')
 if matrix!='surface_water' and matrix!='tap_water':flags.append('exclude_from_water_model')
 row={'record_id':'','source_id':sid,'source_file':SOURCE[sid]['filename'],'source_sha256':SOURCE[sid]['sha256'],'source_page':pno,'source_table':tno,'source_row':rowno,'agency':AGENCY.get(sid,'PCD'),'station_code':code,'station_key':AGENCY.get(sid,sid)+':'+code,'sample_matrix':matrix,'waterbody_raw':waterbody,'province':province,'district':'','subdistrict':'','latitude':None,'longitude':None,'coordinate_crs':'','location_raw':locs[0]['location_raw'] if locs and len(provs)==1 else '', 'location_evidence':locs[0]['location_source'] if locs and len(provs)==1 else '', 'sampling_period':period,'date_precision':precision,'sampling_date_raw':date_raw,'arsenic_raw':norm(raw),'original_unit':unit,'analyte':'arsenic_as_reported','extraction_method':method,'quality_flags':';'.join(flags),**result}
 if extra:row.update(extra)
 if matrix=='sediment':
  row['arsenic_mg_kg']=row['arsenic_ug_l'];row['censor_limit_mg_kg']=row['censor_limit_ug_l'];row['arsenic_ug_l']=None;row['censor_limit_ug_l']=None
 if coordinate:row.update(latitude=coordinate['lat'],longitude=coordinate['lon'],coordinate_crs='geographic_decimal_degrees_datum_not_stated',coordinate_evidence=coordinate['evidence'])
 if row['location_raw']:
  for k,pat in [('subdistrict',r'(?:ต\s*\.|ตำบล)\s*([^\s\d]+)'),('district',r'(?:อ\s*\.|อำเภอ)\s*([^\s\d]+)')]:
   m=re.search(pat,row['location_raw'])
   if m:row[k]=m[1]
 if sid in ('S034','S035') and code=='KK01':
  old=period and period[:7]<'2026-05'
  row['station_key']+=':before_move' if old else ':after_move'
  if old:row['location_raw']='สะพานท่าตอน ต.ท่าตอน อ.แม่อาย จ.เชียงใหม่ (ตำแหน่งเดิม ตามหมายเหตุการย้ายสถานี)';row['location_evidence']='S035:p1';row['province']='เชียงใหม่';row['district']='แม่อาย';row['subdistrict']='ท่าตอน';row['latitude']=None;row['longitude']=None;row['coordinate_crs']='';row['coordinate_evidence']=''
 if sid in ('S034','S035') and code=='KK12' and period and period[:7]<'2026-02':
  row['latitude']=None;row['longitude']=None;row['coordinate_crs']='';row['coordinate_evidence']='';row['location_raw']='';row['location_evidence']=''
 value=row['arsenic_ug_l'];lim=row['censor_limit_ug_l'];status=row['result_status'];qual=row['qualifier']
 label=None;band='insufficient_data'
 if status=='measured' and unit in ('mg/L','ug/L'):
  label=int(value>10);band='above_guideline' if value>10 else ('at_guideline' if value==10 else 'below_guideline')
 elif status=='left_censored' and unit in ('mg/L','ug/L') and lim<=10:label=0;band='below_guideline' if lim<10 or qual=='<' else 'at_or_below_guideline'
 elif status=='right_censored' and unit in ('mg/L','ug/L') and (lim>10 or (lim==10 and qual=='>')):label=1;band='above_guideline'
 if matrix=='sediment':label=None;band='not_applicable'
 row.update({'reference_guideline_ug_l':10 if matrix!='sediment' else None,'exceeds_10ug_l':label,'arsenic_screening_class':band,'arsenic_guideline_ratio':round(value/10,8) if value is not None and matrix!='sediment' else None,'drinking_safety_conclusion':'not_established','duplicate_of':'','conflict_group':'','eligible_for_exceedance_training':False,'eligible_for_concentration_training':False})
 ROWS.append(row)
def row_period(row):
 for c in row:
  d=date_of(c)
  if d and d[1]=='day':return d
 return None
def generic(sid,pno,tno,t,p):
 cells=t['cells'];before=len(ROWS);handled=False
 # Columns are stations, rows are analytes.
 asrows=[(ri,ci) for ri,row in enumerate(cells) for ci,c in enumerate(row) if is_as(c)]
 station_headers=[]
 for ri,row in enumerate(cells):
  found=[(ci,station(c)) for ci,c in enumerate(row) if station(c)]
  if found:station_headers.append((ri,found))
 for ar,ac in asrows:
  hdr=[x for x in station_headers if x[0]<ar]
  if hdr and len(hdr[0][1])>=1:
   hr,codes=hdr[0];unit=unit_of(' '.join(str(c or '') for c in cells[ar]))
   if not unit:continue
   for ci,code in codes:
    raw=value_at(cells[ar],ci);d=None
    for dr in cells[hr+1:ar]:
     if any('Date' in str(c) or 'วันที่' in str(c) for c in dr[:2]):d=date_of(value_at(dr,ci))
    add(sid,pno,tno,ar+1,code,raw,unit,*(d[:2] if d else ('','')),date_raw=d[2] if d else '',method='analyte_row',waterbody=p['text'][:150]);handled=True
 # Rows are stations, columns are analytes. Exclude analyte summary rows.
 if not handled:
  for ar,ac in asrows:
   if ar>8:continue
   # A problem-indicator column containing "As" is not an analyte concentration header.
   if any('ปัญหา' in norm(cells[r][ac]) for r in range(ar) if ac<len(cells[r])):continue
   if 'mg/kg' in compact(p['text']).lower() and 'ตะกอน' in p['text'][:250]:matrix='sediment'
   elif 'น้ำประปา' in p['text'][:250]:matrix='tap_water'
   else:matrix='surface_water'
   # Multiple repeated As headers inside a time-series block need specialized handling.
   if sid in ('S034','S035','S005'):continue
   unit=unit_of(cells[ar][ac])
   if not unit:
    for rr in cells[ar+1:ar+5]:
     u=unit_of(value_at(rr,ac))
     if u:unit=u;break
   if not unit:unit=unit_of(p['text'][:700])
   if not unit:continue
   for ri,row in enumerate(cells[ar+1:],ar+1):
    codecol=None;codes=[]
    for ci,c in enumerate(row[:ac]):
     parts=[station(x) for x in norm(c).splitlines()]
     if parts and all(parts):codecol=ci;codes=parts;break
     embedded=find_station(c) if re.search(r'\([A-Z]{1,5}\s*\d',norm(c)) else []
     if len(embedded)==1 and len(norm(c))<100 and not any(x in norm(c) for x in ['มาตรฐาน','P20','P80']):codecol=ci;codes=embedded;break
    if not codes:continue
    raw=value_at(row,ac);parts=norm(raw).splitlines();d=row_period(row)
    if not d:d=date_of(p['text'][:350])
    if len(codes)>1 and len(parts)!=len(codes):AUDIT.append({'source_id':sid,'page':pno,'table':tno,'row':ri+1,'issue':'merged_station_count_mismatch','evidence':json.dumps(row,ensure_ascii=False)});continue
    for k,code in enumerate(codes):
     val=parts[k] if len(codes)>1 else raw
     if parse_result(val)['result_status']=='unparsed':
      AUDIT.append({'source_id':sid,'page':pno,'table':tno,'row':ri+1,'issue':'non_numeric_analyte_cell','evidence':norm(val)});continue
     add(sid,pno,tno,ri+1,code,val,unit,*(d[:2] if d else ('','')),date_raw=d[2] if d else '',matrix=matrix,waterbody=norm(row[0]),method='analyte_column')
     handled=True
 return len(ROWS)-before
def kok(sid,pno,tno,t,p):
 cells=t['cells'];heads=' '.join(norm(c) for row in cells[:7] for c in row)
 if not ('สารหนู' in heads and ('2568' in heads or '2569' in heads)):return 0
 if 'ตะกอน' in p['text'][:300]:return 0
 yr=2025 if '2568' in heads else 2026
 # One record per original sampling round. Never interpret report publication dates as sampling dates.
 data=[]
 for ri,row in enumerate(cells):
  ci=next((ci for ci,c in enumerate(row[:4]) if station(c)),None)
  if ci is None:continue
  vals=[norm(c) for c in row[ci+1:] if norm(c) and parse_result(c)['result_status']!='unparsed']
  code=station(row[ci]);data.append((ri,row,code,vals))
 if not data:return 0
 n=collections.Counter(len(x[3]) for x in data).most_common(1)[0][0]
 if yr==2025 and n==14:rounds=list(range(1,15));months=[3,4,5,5,6,6,7,7,8,8,9,9,11,12]
 elif yr==2026 and n in (9,10):rounds=list(range(15,15+n));months=list(range(1,n+1))
 elif n==23:rounds=list(range(1,24));months=[3,4,5,5,6,6,7,7,8,8,9,9,11,12]+list(range(1,10))
 else:return 0
 cnt=0
 for ri,row,code,vals in data:
  if len(vals)!=n:AUDIT.append({'source_id':sid,'page':pno,'table':tno,'row':ri+1,'issue':'time_series_column_count','evidence':json.dumps(row,ensure_ascii=False)});continue
  for rnd,mo,raw in zip(rounds,months,vals):
   actual_year=2025 if rnd<=14 else 2026
   add(sid,pno,tno,ri+1,code,raw,'mg/L',f'{actual_year}-{mo:02}','month',f'ปี {actual_year+543}; ครั้งที่ {rnd}',method='kok_round_series',extra={'sampling_round':rnd,'event_key':f'kok_round_{rnd}'})
   cnt+=1
 return cnt
for (sid,pno),p in PAGES.items():
 for ti,t in enumerate(p['tables'],1):
  asfound=any(is_as(c) for row in t['cells'] for c in row)
  if not asfound:continue
  n=kok(sid,pno,ti,t,p) if sid in ('S034','S035') else 0
  # Explicitly verified KRB multi-level headers (As is the fourth analyte block).
  if sid=='S005' and pno in (14,16,18,20,22,23):
   dates={1:'2020-12-22',2:'2023-04-26',3:'2025-06-05',4:'2025-11-22',5:'2026-02-09',6:'2026-04-22',7:'2026-07-07'}
   for ri,row in enumerate(t['cells']):
    ci=next((i for i,c in enumerate(row[:4]) if station(c) or norm(c)=='KRB3/KR02'),None)
    if ci is not None and pno in (14,16,18,20):
     code=station(row[ci]) or 'KRB3/KR02';values=[norm(c) for c in row[ci+1:] if norm(c) and parse_result(c)['result_status']!='unparsed']
     rounds=[1,2,3] if pno==14 else ([4,5,6] if pno==16 else ([7] if pno==18 else [1,3,5]))
     asvals=values[9:12] if pno in (14,16) else (values[3:4] if pno==18 else values[:3])
     if len(asvals)!=len(rounds):continue
     for rnd,raw in zip(rounds,asvals):
      effective_code=('KRB3' if rnd in (1,3) else 'KR02') if code=='KRB3/KR02' else code
      add(sid,pno,ti,ri+1,effective_code,raw,'mg/kg' if pno==20 else 'mg/L',dates[rnd],'day',dates[rnd],matrix='sediment' if pno==20 else 'surface_water',method='verified_KRB_header',extra={'sampling_round':rnd});n+=1
    if pno==22 and norm(row[0]).startswith('ระบบประปาหมู่บ้าน'):
     add(sid,pno,ti,ri+1,norm(row[0]),value_at(row,27),'','2020-12-22','day','22 ธันวาคม 2563',matrix='tap_water',method='verified_KRB_tap_table',extra={'unit_note':'unit_not_explicit_in_this_table; contextual water tables use mg/L'});n+=1
    if pno==23 and norm(row[0])=='สารหนู (As)':
     add(sid,pno,ti,ri+1,'KRB(S)',row[2],'mg/L','2025-06-05','day','5 มิถุนายน 2568',matrix='tap_water',method='verified_KRB_tap_table');n+=1
  if sid=='S023' and pno in (44,45) and ti==1:
   # Source table omits an As-specific unit cell; the report states common units.
   values={'PPC05':'0.002','PPC06':'0.0026','PPC07':'0.0024','PPR01':'0.0016'} if pno==44 else {'PPC05':'6.06','PPC06':'5.39','PPC07':'6.11','PCC01':'4.29'}
   for code,raw in values.items():
    add(sid,pno,ti,0,code,raw,'mg/L' if pno==44 else 'mg/kg','2023-03-07','day','7 มี.ค. 66',matrix='surface_water' if pno==44 else 'sediment',method='verified_source_table');n+=1
  if not n:n=generic(sid,pno,ti,t,p)
  TABLE_LOG.append({'source_id':sid,'page':pno,'table':ti,'rows':len(t['cells']),'columns':max(map(len,t['cells']),default=0),'observations_extracted':n,'disposition':'extracted' if n else 'review_required','context':p['text'][:200]})
  if not n:AGG.append({'source_id':sid,'page':pno,'table':ti,'bbox':t['bbox'],'cells':t['cells'],'page_text':p['text']})
def savecsv(name,rows,columns=None):
 if not rows and not columns:return
 keys=columns or list(dict.fromkeys(k for r in rows for k in r))
 with (OUT/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,keys,extrasaction='ignore');w.writeheader();w.writerows(rows)
def finish():
 # Stable IDs; deduplicate repeated historical tables while retaining every provenance row.
 groups=collections.defaultdict(list)
 for i,r in enumerate(ROWS,1):
  r['record_id']=f'AS{i:06}'
  event=r.get('event_key') or r['sampling_period']
  key=(r['station_key'],r['sample_matrix'],event)
  if event:groups[key].append(r)
 for key,rs in groups.items():
  vals=collections.defaultdict(list)
  for r in rs:vals[(r['result_status'],r['qualifier'],r['arsenic_ug_l'],r['censor_limit_ug_l'],r['original_unit'])].append(r)
  for same in vals.values():
   for r in same[1:]:r['duplicate_of']=same[0]['record_id']
  # Not reported is absence of a measurement, not a conflicting measurement.
  measured=[k for k in vals if k[0] not in ('not_reported','unparsed','unit_unresolved')]
  if len(measured)>1:
   cg=hashlib.sha256(str(key).encode()).hexdigest()[:12]
   for r in rs:r['conflict_group']=cg;r['quality_flags']+=';conflicting_results_same_station_period'
 for r in ROWS:
  clean=not r['duplicate_of'] and not r['conflict_group'] and r['sample_matrix'] in ('surface_water','tap_water') and r['original_unit'] in ('mg/L','ug/L') and r['sampling_period'] and 'source_date_inconsistency' not in r['quality_flags']
  r['eligible_for_exceedance_training']=bool(clean and r['exceeds_10ug_l'] is not None)
  r['eligible_for_concentration_training']=bool(clean and r['result_status']=='measured')
  r['quality_flags']=r['quality_flags'].strip(';')
 savecsv('arsenic_observations_all.csv',ROWS)
 unique=[r for r in ROWS if not r['duplicate_of']]
 water=[r for r in unique if r['sample_matrix'] in ('surface_water','tap_water')]
 savecsv('arsenic_dataset.csv',water)
 savecsv('sediment_context.csv',[r for r in unique if r['sample_matrix']=='sediment'])
 # Separate feature matrix and labels, excluding measured As and its derived values from predictors.
 elig=[r for r in unique if r['eligible_for_exceedance_training']]
 features=['record_id','station_key','agency','sample_matrix','waterbody_raw','province','district','subdistrict','latitude','longitude','sampling_period','date_precision']
 savecsv('prediction_features.csv',elig,features)
 savecsv('prediction_targets.csv',elig,['record_id','arsenic_ug_l','result_status','qualifier','censor_limit_ug_l','exceeds_10ug_l','eligible_for_concentration_training'])
 savecsv('source_inventory.csv',[{**e,'arsenic_pages':';'.join(map(str,e['arsenic_pages'])),'agency':AGENCY.get(e['source_id'],''),'standard_extraction':(ROOT/'standard'/e['source_id']/'summary.json').exists()} for e in INV])
 savecsv('table_coverage.csv',TABLE_LOG);savecsv('extraction_issues.csv',AUDIT,['source_id','page','table','row','issue','evidence'])
 with (OUT/'unresolved_and_aggregate_tables.jsonl').open('w',encoding='utf8') as f:
  for t in AGG:f.write(json.dumps(t,ensure_ascii=False)+'\n')
 summary={'source_files':len(INV),'total_pages':sum(e['pages'] for e in INV),'raw_observation_rows':len(ROWS),'unique_observation_rows':len(unique),'duplicate_provenance_rows':len(ROWS)-len(unique),'eligible_exceedance_rows':len(elig),'exact_concentration_rows':sum(r['eligible_for_concentration_training'] for r in unique),'result_status_counts':dict(collections.Counter(r['result_status'] for r in unique)),'matrix_counts':dict(collections.Counter(r['sample_matrix'] for r in unique)),'province_counts':dict(collections.Counter(r['province'] or 'unresolved' for r in unique)),'source_observation_counts':dict(collections.Counter(r['source_id'] for r in ROWS)),'as_tables':len(TABLE_LOG),'tables_with_observations':sum(t['observations_extracted']>0 for t in TABLE_LOG),'tables_for_review':sum(t['observations_extracted']==0 for t in TABLE_LOG),'conflicting_rows':sum(bool(r['conflict_group']) for r in unique),'positive_training_labels':sum(r['exceeds_10ug_l']==1 for r in elig)}
 (OUT/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
 print(json.dumps(summary,ensure_ascii=False,indent=2))
if __name__=='__main__':finish()
