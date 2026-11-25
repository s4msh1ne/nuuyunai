from pathlib import Path
import csv,json,collections,hashlib,zipfile,shutil,re,datetime
ROOT=Path(__file__).parent;OUT=ROOT/'outputs/arsenic_dataset'
def read(name):
 with (OUT/name).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def save(name,rows,fields=None):
 fields=fields or list(dict.fromkeys(k for r in rows for k in r))
 with (OUT/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fields,extrasaction='ignore');w.writeheader();w.writerows(rows)
rows=read('arsenic_dataset.csv');raw=read('arsenic_observations_all.csv');summary=json.loads((OUT/'summary.json').read_text(encoding='utf8'))
# Explicit allow-list prevents target leakage into predictor columns.
for r in rows:
 p=r['sampling_period'];r['sample_year']=p[:4] if re.match(r'^\d{4}-',p) else ''
 r['sample_month']=str(int(p[5:7])) if re.match(r'^\d{4}-\d{2}$|^\d{4}-\d{2}-\d{2}$',p) else ''
 r['sample_quarter']=str((int(r['sample_month'])-1)//3+1) if r['sample_month'] else ''
 r['spatial_training_eligible']=str(r['eligible_for_exceedance_training']=='True' and bool(r['latitude']) and bool(r['longitude']) and bool(r['sample_month']) and not any(s in r['quality_flags'] for s in ('station_coordinate_conflict','station_province_conflict')))
save('arsenic_dataset.csv',rows)
eligible=[r for r in rows if r['eligible_for_exceedance_training']=='True']
spatial=[r for r in rows if r['spatial_training_eligible']=='True']
fields=['record_id','station_key','sample_matrix','province','latitude','longitude','coordinate_crs','sample_year','sample_month','sample_quarter']
save('prediction_features.csv',eligible,fields)
save('spatial_classification_dataset.csv',spatial,fields+['exceeds_10ug_l','result_status','censor_limit_ug_l','arsenic_ug_l'])
splits=[]
for r in eligible:
 # Group all versions of a station, including relocated codes, in one partition.
 group=':'.join(r['station_key'].split(':')[:2]);n=int(hashlib.sha256(group.encode()).hexdigest()[:8],16)%10
 fold='test' if n==0 else ('validation' if n==1 else 'train')
 period=r['sampling_period'];timefold='unassigned_imprecise_date'
 if r['sample_month']:timefold='test' if period>='2026-09' else ('validation' if period>='2026-07' else 'train')
 splits.append({'record_id':r['record_id'],'station_group':group,'station_group_split':fold,'temporal_split':timefold})
save('recommended_splits.csv',splits)
stations=collections.defaultdict(list)
for r in rows:stations[r['station_key']].append(r)
reg=[]
for key,rs in stations.items():
 loc=next((r for r in rs if r['latitude']),rs[0]);periods=sorted(r['sampling_period'] for r in rs if r['sampling_period'])
 reg.append({k:loc.get(k,'') for k in ['station_key','agency','station_code','province','district','subdistrict','latitude','longitude','coordinate_crs','coordinate_evidence','location_raw','location_evidence']}|{'record_count':len(rs),'reported_result_count':sum(r['result_status']!='not_reported' for r in rs),'first_period':periods[0] if periods else '', 'last_period':periods[-1] if periods else ''})
save('station_registry.csv',reg)
coverage=[]
inv=json.loads((ROOT/'work/inventory.json').read_text(encoding='utf8'))
for e in inv:
 sid=e['source_id'];s=json.loads((ROOT/'standard'/sid/'summary.json').read_text(encoding='utf8'))
 coverage.append({'source_id':sid,'filename':e['filename'],'pages':s['pages'],'arsenic_keyword_pages':';'.join(map(str,s['arsenic_pages'])),'low_text_pages':';'.join(map(str,s['image_or_low_text_pages'])),'ocr_pages':sum(1 for _ in (ROOT/'work/ocr').glob(sid+'_*.json')),'point_rows_extracted':sum(r['source_id']==sid for r in raw),'extraction_errors':json.dumps(s['errors'],ensure_ascii=False),'disposition':'site_observations_present' if any(r['source_id']==sid for r in raw) else 'context_reference_or_aggregate_only_in_extracted_content'})
save('source_coverage.csv',coverage)
# Keep every page's extracted content, including contextual reports, references and OCR.
with (OUT/'source_page_text.jsonl').open('w',encoding='utf8') as f:
 for e in inv:
  sid=e['source_id']
  for p in sorted((ROOT/'standard'/sid).glob('[0-9]*.json'),key=lambda p:int(p.stem)):
   d=json.loads(p.read_text(encoding='utf8'));ocr=ROOT/f'work/ocr/{sid}_{d["page"]}.json'
   entry={k:d[k] for k in ['source_id','page','text','image_count','arsenic_candidate']}
   if ocr.exists():entry['ocr']=json.loads(ocr.read_text(encoding='utf-8-sig'))
   f.write(json.dumps(entry,ensure_ascii=False)+'\n')
with (OUT/'arsenic_source_tables.jsonl').open('w',encoding='utf8') as f:
 for e in inv:
  sid=e['source_id']
  for p in (ROOT/'standard'/sid).glob('[0-9]*.json'):
   d=json.loads(p.read_text(encoding='utf8'))
   if d['arsenic_candidate']:
    for i,t in enumerate(d['tables'],1):f.write(json.dumps({'source_id':sid,'page':d['page'],'table':i,**t},ensure_ascii=False)+'\n')
# Separate summaries from measurements; never expand a regional min/max into station records.
aggs=[];contexts=[]
for line in (OUT/'unresolved_and_aggregate_tables.jsonl').read_text(encoding='utf8').splitlines():
 t=json.loads(line);text=t['page_text'];cells=t['cells']
 tiny=len(cells)<=2 and max(map(len,cells),default=0)<=2
 if tiny:disposition='nested_header_only'
 elif re.search(r'ค่าต่ำสุด|ค่าต่้าสุด|ค่าสูงสุด|ช่วงค่า|ค่าต่้าสดุ',str(cells)) or 'ค่าต่ำสุด' in text:disposition='aggregate_summary'
 elif t['source_id'] in ('S024','S025','S026','S047'):disposition='parameter_list_or_standard'
 elif t['source_id']=='S038' and t['page']==9:disposition='qualitative_problem_indicator'
 elif 'แนวทางแก้ไข' in text:disposition='qualitative_recommendation'
 else:disposition='retained_for_manual_review'
 contexts.append({'source_id':t['source_id'],'page':t['page'],'table':t['table'],'disposition':disposition})
 for ri,row in enumerate(cells,1):
  if any(c and ('สารหนู' in c or re.fullmatch(r'\s*\(?As\)?\s*',c,re.I)) for c in row):aggs.append({'source_id':t['source_id'],'page':t['page'],'table':t['table'],'row':ri,'disposition':disposition,'arsenic_context_row_json':json.dumps(row,ensure_ascii=False)})
save('arsenic_aggregate_context.csv',aggs)
save('non_observation_table_dispositions.csv',contexts)
notes=[
 {'source_id':'S001','page':'32','issue':'arsenic_symbol_typo','detail':'ต้นฉบับเขียน สารหนู (Pb); ไม่ใช้ข้อความนี้เป็นค่าผลตรวจ อ้างอิงตารางผนวก S003 แทน'},
 {'source_id':'S059;S060;S061;S062','page':'multiple','issue':'reported_reference_threshold_differs','detail':'บางตารางพิมพ์ค่ามาตรฐาน As 0.05 mg/L; ป้ายกำกับในชุดข้อมูลคำนวณจากค่าอ้างอิง WHO 0.01 mg/L อย่างสม่ำเสมอ โดยไม่แก้ค่าผลตรวจ'},
 {'source_id':'S061','page':'2;14','issue':'report_title_month_conflict','detail':'หน้า 2 เขียนกุมภาพันธ์ แต่ตารางครั้งที่ 3 ระบุพฤษภาคม 2569; เก็บเดือนตามตารางพร้อม flag และตัดจาก training eligibility'},
 {'source_id':'S034;S035','page':'1','issue':'KK01_relocation','detail':'ย้าย KK01 ตั้งแต่พฤษภาคม 2569; แยก station_key ก่อน/หลังย้าย และลบพิกัดปัจจุบันจากข้อมูลก่อนย้าย'},
 {'source_id':'S034;S035','page':'1','issue':'KK12_KK13_change','detail':'เอกสารระบุย้ายจุด KK13 ไป KK12 ตั้งแต่กุมภาพันธ์ 2569; ไม่รวมสองรหัสเป็นสถานีเดียว'},
 {'source_id':'S005','page':'22','issue':'unit_not_explicit_in_tap_table','detail':'ตารางน้ำประปาปี 2563 จำนวน 2 จุดไม่พิมพ์หน่วยสารหนูไว้ชัดเจนในตารางนี้ เก็บ <0.01 เป็นค่าดิบและไม่สร้างค่า µg/L/label จากการเดาหน่วย'},
 {'source_id':'all','page':'multiple','issue':'datum_not_explicit','detail':'พิกัดทศนิยมคงค่าตามเอกสาร ไม่ระบุเป็น EPSG:4326 เมื่อเอกสารไม่ระบุ datum; พิกัด UTM ที่ไม่มี CRS ไม่แปลงหรือใส่พิกัดกลางจังหวัด'},
 {'source_id':'all','page':'multiple','issue':'OCR_language','detail':'หน้า low-text ใช้ Windows OCR en-US เพิ่มเพื่อค้นหาตัวเลขและรหัสสถานี ไม่ใช้ OCR ภาษาอังกฤษยืนยันการถอดภาษาไทย และไม่นำค่า OCR ที่ยังไม่ตรวจภาพเข้า training'},
]
save('source_quality_notes.csv',notes)
summary.update({'water_rows':len(rows),'water_rows_with_reported_result':sum(r['result_status']!='not_reported' for r in rows),'water_rows_without_result':sum(r['result_status']=='not_reported' for r in rows),'spatial_classification_rows':len(spatial),'spatial_positive_rows':sum(r['exceeds_10ug_l']=='1' for r in spatial),'station_count':len(stations),'water_rows_with_coordinates':sum(bool(r['latitude']) for r in rows),'water_provinces_resolved':len(set(r['province'] for r in rows if r['province'])),'water_rows_province_unresolved':sum(not r['province'] for r in rows),'low_text_pages_reviewed_with_ocr':sum(r['ocr_pages'] for r in coverage),'pages_processed_by_standard_reader':sum(r['pages'] for r in coverage),'all_source_errors':sum(bool(json.loads(r['extraction_errors'])) for r in coverage),'split_counts':dict(collections.Counter(r['station_group_split'] for r in splits))})
(OUT/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
contract={'purpose':'predict probability that arsenic concentration exceeds 10 ug/L for the specified water source and sampling period; not individual health-risk estimation','reference':{'url':'https://www.who.int/news-room/fact-sheets/detail/arsenic','value_ug_l':10,'type':'provisional WHO drinking-water guideline'},'target':'exceeds_10ug_l','recommended_predictors':['latitude','longitude','sample_year','sample_month','sample_matrix'],'optional_predictors':['province'],'join_key':'record_id','forbidden_predictors':['arsenic_ug_l','arsenic_raw','arsenic_guideline_ratio','censor_limit_ug_l','exceeds_10ug_l','arsenic_screening_class','result_status','source_file','source_page','record_id','duplicate_of','event_key','sampling_round'],'evaluation':['station-group holdout','spatial blocks once CRS and coordinates validated','temporal holdout','PR-AUC, ROC-AUC, sensitivity, specificity, Brier score and calibration'],'deployment_requirements':['independent laboratory validation in deployment area','drinking-water or tap-water data matched to actual supply system','spatial coverage and distance-to-observation limits','uncertainty intervals and abstain outside observed domain','surface-water results do not certify tap-water safety'],'training_performed':False,'health_risk_percentages_available':False}
(OUT/'model_contract.json').write_text(json.dumps(contract,ensure_ascii=False,indent=2),encoding='utf8')
descriptions={
 'record_id':'รหัสรายการสำหรับเชื่อม features, targets และหลักฐาน', 'source_id':'รหัสเอกสาร S001–S067; ดู source_inventory.csv','source_file':'ชื่อ PDF ต้นฉบับ','source_sha256':'SHA-256 ของไฟล์ต้นฉบับ','source_page':'เลขหน้า PDF เริ่มที่ 1 ไม่ใช่เลขหน้าพิมพ์','source_table':'ลำดับตารางที่ตัวอ่านพบในหน้า ไม่จำเป็นต้องตรงเลขตารางพิมพ์','source_row':'ลำดับแถวที่ตัวอ่านพบ; 0 หมายถึงถอดตารางที่ตรวจเฉพาะจุด','agency':'หน่วยงานรายงานและ namespace ของรหัสสถานี','station_code':'รหัสเดิมหรือชื่อจุดเก็บเดิมเมื่อไม่มีรหัส','station_key':'หน่วยงาน+รหัสสถานี ป้องกัน NK01 คนละพื้นที่ชนกัน','sample_matrix':'surface_water=น้ำผิวดิน; tap_water=น้ำประปา; sediment=ตะกอน แยกไฟล์','waterbody_raw':'ชื่อ/หัวตารางดิบ ใช้อ้างอิง ไม่ควรเป็น predictor โดยตรง','province':'จังหวัดที่จับคู่จากหลักฐาน; ว่างเมื่อกำกวม','district':'อำเภอจากข้อความ ต้องตรวจชื่อก่อนใช้เชื่อมขอบเขต','subdistrict':'ตำบลจากข้อความ ต้องตรวจชื่อก่อนใช้เชื่อมขอบเขต','latitude':'ละติจูดตามรายงาน ไม่ใช้จุดกลางจังหวัดเติม','longitude':'ลองจิจูดตามรายงาน','coordinate_crs':'ระบุ datum_not_stated เมื่อรายงานไม่ได้ยืนยัน datum','coordinate_evidence':'เอกสาร:หน้า ที่ให้พิกัด','location_raw':'ข้อความที่ตั้งดิบจากเอกสาร','location_evidence':'เอกสาร:หน้า ของข้อความที่ตั้ง','sampling_period':'ค.ศ. YYYY-MM-DD, YYYY-MM หรือช่วงไตรมาสตามความละเอียดจริง','date_precision':'day, month, quarter หรือ unknown; ไม่เติมวันที่ 1 แทนวันที่ไม่ทราบ','sampling_date_raw':'ข้อความวันหรือรอบเก็บตามหลักฐาน','arsenic_raw':'ค่าดิบ รวม <, ND, เครื่องหมายเชิงอรรถ','original_unit':'หน่วยต้นฉบับ mg/L หรือ ug/L','analyte':'arsenic_as_reported; ไม่อนุมานว่าเป็น inorganic As หรือ speciation','extraction_method':'วิธีถอดเซลล์/ตารางเฉพาะที่ใช้','quality_flags':'ข้อควรตรวจ แยกด้วย semicolon','result_status':'measured, left_censored, right_censored, not_detected_limit_unknown, not_reported','qualifier':'=, <, ≤, >, ≥, ND','arsenic_ug_l':'ค่าที่วัดเป็นตัวเลขจริง หน่วย µg/L; ไม่เติมค่าให้ ND/<','censor_limit_ug_l':'ขอบเขตของค่าที่มี < หรือ > หน่วย µg/L; ไม่ตีความว่าเป็น LOD/LOQ ถ้าต้นฉบับไม่ได้ระบุ','reference_guideline_ug_l':'ค่าอ้างอิง WHO 10 µg/L สำหรับการคัดกรองสารหนู','exceeds_10ug_l':'1=ยืนยันได้ว่า >10; 0=ยืนยันได้ว่าไม่ >10; ว่าง=สรุปไม่ได้; 0 ไม่ได้แปลว่าน้ำดื่มปลอดภัย','arsenic_screening_class':'below_guideline, at_guideline, above_guideline หรือ insufficient_data; ไม่ใช่ระดับความเสี่ยงสุขภาพ','arsenic_guideline_ratio':'ค่าที่วัด/10 เป็นอัตราส่วนความเข้มข้น ไม่ใช่โอกาสเกิดโรค','drinking_safety_conclusion':'not_established ทุกแถว เพราะสารหนูตัวเดียว/น้ำผิวดินไม่ยืนยันความปลอดภัยน้ำดื่ม','duplicate_of':'record_id ตัวแทนเมื่อเป็นหลักฐานซ้ำ; แถวซ้ำอยู่เฉพาะ all.csv','conflict_group':'รหัสกลุ่มค่าขัดแย้ง ถูกตัดจากชุดฝึก','eligible_for_exceedance_training':'ผ่านเกณฑ์โครงสร้างเพื่อทดลองโมเดลเกินค่าอ้างอิง ยังไม่ใช่การรับรองข้อมูลห้องแล็บ','eligible_for_concentration_training':'ใช้ target ตัวเลขความเข้มข้นตรง ๆ ได้ ไม่รวมค่าถูก censor','sampling_round':'รอบเก็บตามรายงานเฉพาะชุดที่ระบุ','event_key':'ตัวระบุรอบช่วยตัดตารางประวัติซ้ำ','arsenic_mg_kg':'สารหนูตะกอน mg/kg ใช้เฉพาะ sediment_context.csv','censor_limit_mg_kg':'ขอบเขตของค่าตะกอนที่ censor','sample_year':'ปี ค.ศ. จากช่วงเก็บ','sample_month':'เดือนเมื่อรายงานละเอียดอย่างน้อยรายเดือน','sample_quarter':'ไตรมาสปฏิทินจากเดือน ไม่ใช่ไตรมาสงบประมาณ','spatial_training_eligible':'มี target และพิกัด/เดือนสำหรับทดลองเชิงพื้นที่ ไม่ใช่การรับรองใช้จริง'}
allkeys=list(dict.fromkeys(k for r in rows for k in r));save('data_dictionary.csv',[{'column':k,'description_th':descriptions.get(k,'ข้อมูลประกอบจากต้นฉบับ'),'missing_policy':'ค่าว่างคือไม่ทราบ/ไม่ใช้ ไม่ใช่ศูนย์'} for k in allkeys])
readme=f'''# ชุดข้อมูลสารหนูในแหล่งน้ำจากรายงานที่ผู้ใช้รวบรวม

จัดทำจาก PDF ทั้ง 67 ไฟล์ รวม 2,632 หน้า ณ 24 พฤศจิกายน 2569 อ่านด้วย pdfplumber/pdfminer และแยกตารางตามตำแหน่งเซลล์ มีการตรวจภาพตัวอย่างหลายรูปแบบ และใช้ OCR เพิ่มกับหน้า low-text {summary['low_text_pages_reviewed_with_ocr']} หน้า ไม่ได้ตรวจยืนยันทุกเซลล์ด้วยคนหรือห้องปฏิบัติการ จึงใช้เป็นชุดข้อมูลวิจัยที่มีหลักฐานย้อนกลับ ไม่ใช่ผลรับรองความปลอดภัยน้ำดื่ม

## จำนวนข้อมูล

| รายการ | จำนวน |
|---|---:|
| แถวน้ำหลังตัดหลักฐานซ้ำ (รวมช่องไม่ได้รายงานผล) | {len(rows):,} |
| แถวน้ำที่มีผลรายงาน รวม ND และค่าที่มี < | {summary['water_rows_with_reported_result']:,} |
| แถวที่ไม่มีผลสารหนูรายงาน | {summary['water_rows_without_result']:,} |
| แถวที่สร้าง target เกิน 10 µg/L ได้และผ่านเงื่อนไขโครงสร้าง | {len(eligible):,} |
| แถวสำหรับทดลองเชิงพื้นที่ที่มี target + พิกัด + เดือน | {len(spatial):,} |
| จุด/รุ่นของสถานี | {len(stations):,} |
| จังหวัดที่จับคู่ได้จากผลรายจุด | {summary['water_provinces_resolved']} |
| แถวน้ำที่จังหวัดยังยืนยันไม่ได้ | {summary['water_rows_province_unresolved']:,} |
| ข้อมูลตะกอนที่แยกออก | 13 |

น้ำประปามีเพียง 3 แถว ที่เหลือเป็นน้ำผิวดิน ข้อมูลไม่ครอบคลุมทุกจังหวัดหรือทุกระบบประปา และจำนวนแถวไม่ใช่จำนวนตัวอย่างที่เป็นอิสระทั้งหมดเพราะวัดสถานีเดิมหลายช่วงเวลา

## ไฟล์ที่ควรเริ่มใช้

- `arsenic_dataset.csv`: CSV หลักหนึ่งแถวต่อสถานี+ช่วงเก็บ+ประเภทตัวอย่าง รวมผล ND/< และช่องไม่ได้รายงานผล เพื่อไม่ให้พื้นที่ที่ไม่มีข้อมูลหายไป
- `prediction_features.csv` + `prediction_targets.csv`: เชื่อมด้วย record_id ใช้ทดลองโมเดลโดยแยก predictors จาก targets
- `spatial_classification_dataset.csv`: ชุดย่อยสำหรับทดลองคาดการณ์เกินค่าอ้างอิงเชิงพื้นที่ มี label และพิกัด ควรตรวจ datum ก่อนเชื่อม GIS
- `recommended_splits.csv`: แบ่งสถานีทั้งกลุ่มและแบ่งเวลา ใช้ประเมินแยกกัน ห้ามสุ่มรายแถวจนสถานีเดิม/ผลซ้ำหลุดไปอยู่ทั้ง train และ test
- `station_registry.csv`, `data_dictionary.csv`, `model_contract.json`: ที่ตั้งสถานี ความหมายคอลัมน์ และข้อกำหนดการสร้างโมเดล
- `source_inventory.csv`, `source_coverage.csv`, `source_quality_notes.csv`: รายชื่อครบ 67 ไฟล์ แฮช จำนวนหน้า และข้อผิดสังเกตในเอกสาร
- `arsenic_observations_all.csv`: ทุกแถวหลักฐานก่อนตัดซ้ำ ใช้ตรวจสอบ ห้ามใช้ฝึกตรง ๆ
- `sediment_context.csv`: ตะกอน mg/kg แยกจากน้ำ µg/L
- `arsenic_aggregate_context.csv`, `unresolved_and_aggregate_tables.jsonl`: ค่าสรุป/ตารางประกอบที่ไม่แจกแจงเป็นผลตรวจรายจุด
- `source_page_text.jsonl`, `arsenic_source_tables.jsonl`: ข้อความทุกหน้าและตารางที่เกี่ยวข้อง เก็บบริบทที่ไม่ได้เข้าโมเดล

## วิธีตีความสารหนู

แปลง mg/L × 1,000 เป็น µg/L เช่น 0.012 mg/L = 12 µg/L เก็บ `<0.010 mg/L` เป็น left_censored พร้อมขอบเขต 10 µg/L โดยไม่ใส่ค่า 0 หรือ 5 แทน คำว่า ND ที่ไม่มีขีดตรวจวัดไม่สามารถยืนยันว่าอยู่ต่ำกว่า 10 µg/L จึงไม่มี label และเครื่องหมาย `-`/ช่องว่างไม่ใช่ผลไม่พบสารหนู

ใช้ค่าอ้างอิง WHO แบบ provisional ที่ 10 µg/L แยกต่ำกว่า/เท่ากับ/สูงกว่า หรือข้อมูลไม่พอ `exceeds_10ug_l=0` หมายถึงยืนยันได้ว่าไม่เกินค่าดังกล่าวเฉพาะสารหนูในตัวอย่างนั้น ไม่ใช่ “ปลอดภัยต่อการดื่ม” ไม่สร้างระดับต่ำ/กลาง/สูงหรือเปอร์เซ็นต์เสี่ยงเกิดโรคที่ไม่มีหลักฐานรองรับ

แหล่งอ้างอิง: https://www.who.int/news-room/fact-sheets/detail/arsenic และ https://cdn.who.int/media/docs/default-source/wash-documents/water-safety-and-quality/chemical-fact-sheets-2022/arsenic-fact-sheet-2022.pdf

## การพัฒนา AI สำหรับพื้นที่ตนเอง

เป้าหมายที่ข้อมูลนี้รองรับคือคาดการณ์ความเข้มข้นสารหนูหรือความน่าจะเป็นที่เกิน 10 µg/L ใน **แหล่งน้ำชนิดเดียวกัน** ณ ตำแหน่งและช่วงเวลา ไม่ใช่ความน่าจะเป็นที่จะป่วยจากการดื่มน้ำในบ้าน ดู predictors ที่อนุญาตใน model_contract.json ห้ามนำค่าผลตรวจสารหนู อัตราส่วนเทียบเกณฑ์ ขีด censor หรือ screening_class มาเป็น input เพื่อทำนาย label ที่คำนวณจากค่าเดียวกัน

ข้อมูลส่วนใหญ่เป็นน้ำแม่น้ำดิบ จึงยังใช้พยากรณ์ความปลอดภัยของน้ำประปา/น้ำบาดาล/น้ำบรรจุขวดแทนกันไม่ได้ หากต้องประเมินน้ำที่คนดื่มจริง ต้องเพิ่มผลตรวจน้ำปลายก๊อก/น้ำดื่มที่จับคู่กับระบบผลิตและแหล่งจ่าย รวมถึงการปรับปรุงคุณภาพน้ำ การตรวจสารปนเปื้อนอื่น และข้อมูลการรับสัมผัส ไม่สรุปพื้นที่ไม่มีผลตรวจว่าเสี่ยงต่ำ

แบบจำลองยังไม่ได้ฝึกหรือประเมิน จึงไม่มีค่า accuracy หรือค่าความเสี่ยงที่ยืนยันได้ การใช้งานจริงต้องทดสอบกับสถานี/ลุ่มน้ำที่ไม่เคยเห็นและช่วงอนาคต ตรวจ calibration พร้อมแสดงความไม่แน่นอน และให้ระบบตอบว่าข้อมูลไม่พอเมื่ออยู่นอกขอบเขตข้อมูล พิกัดเป็นค่าจากเอกสาร ไม่เติมพิกัดกลางจังหวัด ไม่แปลง UTM ที่ขาด zone/datum และไม่อ้างว่าเป็น WGS84 หากรายงานไม่ได้ระบุ

## จุดตรวจสอบก่อนใช้งาน

บางเอกสารพิมพ์เกณฑ์สารหนู 0.05 mg/L หรือพิมพ์สัญลักษณ์ Pb คู่กับคำว่าสารหนู จึงเก็บหมายเหตุไว้และใช้ค่าอ้างอิง WHO 0.01 mg/L คงที่โดยไม่เปลี่ยนผลตรวจจริง KK01 ย้ายสถานีในพฤษภาคม 2569 จึงแยกก่อน/หลังย้ายและลบพิกัดปัจจุบันจากผลเก่า ส่วน KK13/KK12 เป็นคนละรหัสตามการเปลี่ยนจุดเก็บ ไม่รวมโดยอัตโนมัติ

ข้อมูลวันเดือนปีใช้ความละเอียดตามรายงาน บางแถวทราบเพียงเดือนหรือไตรมาส ไม่เติมวันที่ 1 ผลอดีตในรายงานติดตามหลายฉบับถูกตัดซ้ำตามหน่วยงาน+สถานี+รอบ/ช่วงเวลา+ประเภทตัวอย่าง และเก็บทุกต้นทางไว้ใน all.csv กรณีผลขัดแย้งจะติด conflict_group และตัดจาก eligibility คอลัมน์ eligible หมายถึงผ่านการตรวจโครงสร้างและ target เท่านั้น ไม่ใช่ตรวจยืนยันทุกแถวโดยผู้เชี่ยวชาญ

## การทำซ้ำ

โค้ดหลักอยู่ใน `pipeline/` ใช้ Python 3.12 และ pdfplumber โค้ดอ่านจากโฟลเดอร์ต้นฉบับที่ผู้ใช้ระบุและไม่แก้ไข PDF การอ่านมาตรฐานเป็นฐานของชุดข้อมูลนี้ ไม่ใช้ตัวอ่าน PDF ทดลองที่พัฒนาระหว่างสำรวจ โค้ดสร้างข้อมูลต้องทำงานในโฟลเดอร์ที่มี `work/inventory.json`, `standard/` และ `work/location_tables/` ตามลำดับของสคริปต์ การสร้างรุ่นใหม่ควรตรวจ source_coverage และภาพ PDF ซ้ำเมื่อรูปแบบเอกสารเปลี่ยน
'''
(OUT/'README_TH.md').write_text(readme,encoding='utf8')
(OUT/'pipeline').mkdir(exist_ok=True)
for name in ['inventory_sources.py','extract_standard.py','extract_locations.py','build_dataset.py','finalize_package.py','render.py','prepare_ocr.py','ocr.ps1']:
 shutil.copy2(ROOT/name,OUT/'pipeline'/name)
(OUT/'pipeline/work').mkdir(exist_ok=True)
shutil.copy2(ROOT/'work/inventory.json',OUT/'pipeline/work/inventory.json')
(OUT/'pipeline/requirements.txt').write_text('pdfplumber=='+__import__('importlib.metadata',fromlist=['version']).version('pdfplumber')+'\nPillow\n',encoding='utf8')
save('validation_summary.csv',[{'check':'all_67_sources_processed','passed':len(coverage)==67 and sum(r['pages'] for r in coverage)==2632},{'check':'no_parser_errors','passed':not any(json.loads(r['extraction_errors']) for r in coverage)},{'check':'unique_record_ids','passed':len(set(r['record_id'] for r in rows))==len(rows)},{'check':'no_duplicates_in_primary_dataset','passed':not any(r['duplicate_of'] for r in rows)},{'check':'water_and_sediment_separated','passed':all(r['sample_matrix']!='sediment' for r in rows)},{'check':'ND_not_replaced_by_zero','passed':all(r['arsenic_ug_l']=='' and r['exceeds_10ug_l']=='' for r in rows if r['result_status']=='not_detected_limit_unknown')},{'check':'missing_result_not_labelled_safe','passed':all(r['exceeds_10ug_l']=='' for r in rows if r['result_status']=='not_reported')},{'check':'left_censored_not_given_exact_concentration','passed':all(r['arsenic_ug_l']=='' for r in rows if r['result_status']=='left_censored')},{'check':'no_target_columns_in_features','passed':not set(contract['forbidden_predictors']).difference({'record_id'}).intersection(fields)},{'check':'relocated_KK01_no_new_coordinates_on_old_samples','passed':all(not r['latitude'] for r in rows if r['station_key']=='REO01:KK01:before_move')}])
# Meaningful extraction fixtures across units, censored results, layouts and site namespaces.
fixtures=[('S006','CH21','2','2.0'),('S008','CH15','1.4','1.4'),('S003','LT01','0.012*','12.0'),('S038','NK05','0.016','16.0'),('S038','NK06','0.019','19.0'),('S018','PN01','0.01','10.0')]
checks=[]
for sid,code,rawval,value in fixtures:
 matches=[r for r in raw if r['source_id']==sid and r['station_code']==code and r['arsenic_raw']==rawval]
 ok=any(abs(float(r['arsenic_ug_l'])-float(value))<1e-8 for r in matches if r['arsenic_ug_l'])
 checks.append({'source_id':sid,'station_code':code,'raw_expected':rawval,'ug_l_expected':value,'passed':ok})
save('verified_extraction_examples.csv',checks)
assert all(c['passed'] for c in checks),checks
assert all(r['passed']=='True' for r in read('validation_summary.csv'))
manifest=[]
for p in sorted(OUT.rglob('*')):
 if p.is_file() and p.name!='manifest.json':manifest.append({'path':p.relative_to(OUT).as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
zipout=ROOT/'outputs/arsenic_prediction_dataset.zip'
with zipfile.ZipFile(zipout,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for p in OUT.rglob('*'):
  if p.is_file():z.write(p,'arsenic_dataset/'+p.relative_to(OUT).as_posix())
with zipfile.ZipFile(zipout) as z:assert z.testzip() is None
print(json.dumps({k:summary[k] for k in ['water_rows','water_rows_with_reported_result','eligible_exceedance_rows','spatial_classification_rows','water_provinces_resolved','water_rows_province_unresolved','low_text_pages_reviewed_with_ocr']},ensure_ascii=False));print(zipout,zipout.stat().st_size)
