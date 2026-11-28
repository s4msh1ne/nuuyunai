# NuuYuNai

แผนที่ผลตรวจสารหนูและข้อมูลที่เกี่ยวข้องในประเทศไทย ดูย้อนหลังตามจังหวัดหรือสถานี สำรวจข้อมูลแม่น้ำชายแดน ผลตรวจในคน ดิน ข้าวและพืชผัก อ่านข่าวในพื้นที่ หรือติดตามจังหวัดเพื่อรับแจ้งเตือนเมื่อมีรายการใหม่

สีของจังหวัดในชั้นสารหนูในน้ำอ้างอิงค่าสูงสุดที่วัดเป็นตัวเลขได้ในชุดข้อมูล ผลตรวจแต่ละรายการอธิบายตัวอย่าง ณ จุดและช่วงเวลาที่เก็บเท่านั้น หากนำข้อมูลไปอ้างอิง ให้ตรวจหน่วย วันที่ และรายงานต้นทางประกอบ [รายละเอียดชุดข้อมูล](arsenic_dataset/README_TH.md)

## รันบนเครื่อง

ใช้ [Bun](https://bun.sh/) และ Node.js 22.13 ขึ้นไป ถ้าใช้ runtime ใน Dockerfile ให้รันตามหัวข้อ [Docker](#docker) ได้เลย

```sh
bun install --frozen-lockfile
bun run dev
```

เปิด [localhost:3000](http://localhost:3000) แผนที่และรายการข่าวใช้ข้อมูลใน repo จึงเปิดดูได้โดยไม่ต้องตั้ง API key

```sh
bun run build
```

## แชตหนูจัง

แชตค้นผลตรวจจากชุดข้อมูลบนเซิร์ฟเวอร์และใช้โมเดลช่วยตีความคำถามหรือเรียบเรียงคำตอบ เลือกใช้ Gemini API หรือโมเดลในเครื่องได้

**Gemini** สร้างคีย์ใน [Google AI Studio](https://aistudio.google.com/apikey) แล้วใส่ใน `.env.local`

```dotenv
GEMINI_API_KEY=your_api_key
# GEMINI_MODEL=gemini-3.5-flash-lite
```

ค่าเริ่มต้นคือ `gemini-3.5-flash-lite` ระบบลอง `gemini-3.1-flash-lite` เมื่อรุ่นหลักตอบ 503 หรือหมดเวลารอ ถ้าระบุ `GEMINI_MODEL` ระบบจะใช้ Gemini รุ่นที่ระบุ เมื่อ Gemini ใช้งานไม่ได้ ระบบจะลองโมเดลในเครื่อง และยังแสดงผลจากชุดข้อมูลโดยตรงได้เมื่อค้นข้อมูลสำเร็จ

**โมเดลในเครื่อง** ติดตั้ง [llama.cpp](https://github.com/ggml-org/llama.cpp/releases) แล้วเปิดเซิร์ฟเวอร์อีกหน้าต่างหนึ่ง

```sh
llama-server -hf lmstudio-community/Qwen3-4B-Instruct-2507-GGUF:Q4_K_M --alias nuu-arsenic --host 127.0.0.1 --port 8081 -c 4096 -np 1 --no-webui
```

แอปเรียก `http://127.0.0.1:8081` และใช้ชื่อ `nuu-arsenic` เป็นค่าเริ่มต้น เปลี่ยนได้ผ่าน `ARSENIC_MODEL_URL` และ `ARSENIC_MODEL` ถ้า Next.js รันใน container ให้ใช้ URL ที่ container เข้าถึงได้

เมื่อต้องการใช้ชุดข้อมูลแชตจากโฟลเดอร์อื่น ให้ตั้ง `ARSENIC_DATA_DIR` ไปยังโฟลเดอร์ที่มี `arsenic_dataset.csv`, `station_registry.csv`, `source_inventory.csv` และ `arsenic_place_names.json` หากมี การเปลี่ยนค่านี้มีผลกับแชต ส่วนแผนที่ใช้ JSON ที่สร้างจากขั้นตอนด้านล่าง

## แจ้งเตือนตามจังหวัด

เปิด **กระดิ่ง → ตั้งค่า** เพื่อเลือกจังหวัดและเปิดแจ้งเตือน การเลือกจังหวัดและการอนุญาตตำแหน่งเป็นคนละขั้นตอน ผู้ใช้เลือกจังหวัดเองได้

ค่าเริ่มต้นรองรับการแจ้งเตือนขณะเปิดเว็บ สำหรับการแจ้งเตือนแม้ปิดแท็บ ให้ตั้งค่า Web Push บนเซิร์ฟเวอร์ เปิดเว็บผ่าน HTTPS หรือทดสอบบนเครื่องเดียวกันผ่าน `http://localhost` แล้วอนุญาตแจ้งเตือนในเบราว์เซอร์ สำหรับ iPhone และ iPad ให้เพิ่มเว็บลงหน้าจอโฮมแล้วเปิดจากไอคอนนั้น

สร้าง VAPID key และ secret สำหรับตัวส่งแจ้งเตือน

```sh
bunx web-push generate-vapid-keys
bun -e "console.log(crypto.randomUUID())"
```

ใส่ค่าที่ได้ใน `.env.local` สำหรับรันบนเครื่อง หรือใน environment ของเซิร์ฟเวอร์ แล้วเริ่มแอปใหม่

```dotenv
ARSENIC_VAPID_PUBLIC_KEY=your_public_key
ARSENIC_VAPID_PRIVATE_KEY=your_private_key
ARSENIC_VAPID_SUBJECT=mailto:admin@example.org
ARSENIC_PUSH_DB=./.arsenic/push.sqlite
ARSENIC_PUSH_SECRET=your_generated_secret
```

กด **ส่งแจ้งเตือนทดสอบ** เพื่อส่งข่าวหรือผลตรวจล่าสุดจากจังหวัดที่ติดตามไปยังอุปกรณ์นี้ เมื่อกดแจ้งเตือน เว็บจะเปิดรายการต้นทาง

เซิร์ฟเวอร์ที่เปิดค้างไว้ตรวจรายการใหม่ประมาณทุกหนึ่งนาที ถ้าโฮสต์พักโปรเซสระหว่างคำขอ ให้ตั้งงานภายนอกให้เรียก `POST /api/arsenic/alerts/dispatch` พร้อม header `Authorization: Bearer <ARSENIC_PUSH_SECRET>` เก็บไฟล์ SQLite และ VAPID key ชุดเดิมไว้ระหว่าง deploy เพื่อให้การติดตามเดิมยังใช้งานได้

## อัปเดตข้อมูล

| ต้องการอัปเดต | ไฟล์หรือขั้นตอน |
| --- | --- |
| ผลตรวจสารหนูในน้ำบนแผนที่ | แก้ `arsenic_dataset/arsenic_dataset.csv` และตรวจชื่อสถานีหรือแหล่งน้ำใน `arsenic_dataset/arsenic_place_names.json` จากนั้นรันสคริปต์นำเข้าด้านล่าง |
| ข่าวรายจังหวัด | แก้ [lib/arsenic-news.ts](lib/arsenic-news.ts) พร้อมรหัสจังหวัดและลิงก์ต้นทาง ถ้าข่าวมีค่าตรวจ ให้ใส่จุดตรวจและค่าใน `waterResults` ของจังหวัดนั้น |
| ชั้นข้อมูลและขอบเขตแผนที่ | รัน `python scripts/build-site-data.py` ด้วย Shapely 2.1 ขึ้นไป ใช้ `--boundaries-only` หากต้องการสร้างเฉพาะขอบเขตจังหวัดและอำเภอ |

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\import-arsenic-map.ps1
```

สคริปต์นำเข้าสร้าง `lib/thailand-arsenic-measurements.json` ให้ตรวจ diff และเก็บ CSV กับ JSON รุ่นเดียวกันเมื่อส่งการเปลี่ยนแปลง ข่าวและผลตรวจชุดใหม่จะเข้าแอปหลัง deploy

ดูที่มาและข้อจำกัดใน [คู่มือชุดข้อมูลสารหนู](arsenic_dataset/README_TH.md) และ [แหล่งข้อมูลของชั้นแผนที่](arsenic_dataset/peoples_party/SOURCES.md)

## Docker

[Dockerfile](Dockerfile) สร้าง Next.js แบบ standalone และรวมไฟล์ static ให้พร้อมเสิร์ฟ ตัวอย่างนี้เปิดพอร์ตเฉพาะบนเครื่องโฮสต์เพื่อใช้หลัง reverse proxy ที่ให้บริการ HTTPS

```sh
docker build -t nuuyunai .
docker run --rm --name nuuyunai -p 127.0.0.1:3000:3000 --env-file .env.local --mount type=volume,source=nuuyunai-push,target=/app/.arsenic nuuyunai
```

ตัวอย่างใช้ `ARSENIC_PUSH_DB=./.arsenic/push.sqlite` และเก็บฐานข้อมูลใน named volume หากรันเฉพาะแผนที่และข่าว ตัด `--env-file` และ `--mount` ออกได้
