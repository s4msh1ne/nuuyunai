This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## อัปเดตผลตรวจบนแผนที่

แผนที่สร้างจาก `backend/data/arsenic_dataset.csv` และแสดงค่าสารหนูในน้ำผิวดินที่ระบุจังหวัดได้ รายการ ND และค่าที่รายงานเป็นขีดจำกัดดูได้ในประวัติ สีของจังหวัดอ้างอิงค่าสูงสุดที่วัดเป็นตัวเลขในชุดข้อมูล

แผนที่และแชตใช้ชื่อจุดเก็บตัวอย่าง ชื่อแหล่งน้ำ และคำแก้จากการอ่าน PDF จาก `backend/data/arsenic_place_names.json` โดยอ้างอิงทะเบียนสถานีและรายงานต้นทาง

หลังอัปเดต CSV ให้รันจากโฟลเดอร์โปรเจกต์ใน PowerShell แล้วบันทึกไฟล์ JSON ที่สร้างใหม่พร้อมกัน

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\import-arsenic-map.ps1
```

## แจ้งเตือนสารหนูตามจังหวัด

กดไอคอนกระดิ่งหรือเปิดรายละเอียดจังหวัดเพื่อเริ่มติดตาม การอนุญาตตำแหน่งและการแจ้งเตือนแยกจากกันและข้ามได้ เบราว์เซอร์ใช้ตำแหน่งเพื่อหาจังหวัด และบันทึกเฉพาะจังหวัดที่ผู้ใช้เลือกติดตาม

รายการแจ้งเตือนใช้ข่าวจาก `lib/arsenic-news.ts` และค่าสูงสุดที่วัดเป็นตัวเลขได้ในแต่ละรายงานของจังหวัดจากชุดข้อมูลแผนที่ ข่าวที่มีผลตรวจน้ำระบุ `waterResults` ตามรหัสจังหวัด โดยใส่ `location` และ `valueMgL` จากแหล่งข่าวเดียวกัน รายการที่ไม่มีตัวเลขจะแสดงว่ายังประเมินระดับไม่ได้ เกณฑ์เปรียบเทียบสารหนูอยู่ที่ 0.01 mg/L โดยระดับต่ำกว่าเกณฑ์ใช้เฉพาะกับตัวอย่างที่ตรวจ [เกณฑ์อ้างอิงและคำแนะนำของ WHO](https://www.who.int/news-room/fact-sheets/detail/arsenic)

เมื่อไม่ได้ตั้งค่า Web Push ผู้ใช้ยังดูรายการและเปิดรับการแจ้งเตือนขณะเปิดเว็บได้ สำหรับการแจ้งเตือนหลังปิดเว็บ ให้รัน Next.js บน Node.js 22.13 ขึ้นไป ใช้ HTTPS และเก็บฐานข้อมูล SQLite บนดิสก์ถาวรของเซิร์ฟเวอร์ สำหรับ iOS ให้เปิดเว็บจากไอคอนที่เพิ่มไว้บนหน้าจอโฮม

สร้าง VAPID key ด้วย `bunx web-push generate-vapid-keys` แล้วตั้งค่าในสภาพแวดล้อมเซิร์ฟเวอร์หรือ `.env.local`

```dotenv
ARSENIC_VAPID_PUBLIC_KEY=...
ARSENIC_VAPID_PRIVATE_KEY=...
ARSENIC_VAPID_SUBJECT=mailto:admin@example.org
ARSENIC_PUSH_DB=./.arsenic/push.sqlite
ARSENIC_PUSH_SECRET=...
```

เริ่ม Next.js ใหม่ แล้วตั้งงานตามเวลาให้ส่ง `POST /api/arsenic/alerts/dispatch` พร้อม header `Authorization: Bearer <ARSENIC_PUSH_SECRET>` เช่น ทุกหนึ่งนาที งานแต่ละรอบส่งได้สูงสุด 25 รายการ เมื่อเพิ่มข่าวหรืออัปเดตชุดข้อมูลให้ deploy เว็บใหม่ งานตามเวลาจะส่งเฉพาะรายการที่เพิ่มหลังเริ่มติดตามและลองใหม่หากส่งไม่สำเร็จ การตั้งค่านี้ต้องใช้โฮสต์ที่รองรับดิสก์ถาวร

## รันแชตหนูจังในเครื่อง

แชตค้นผลตรวจย้อนหลังจาก CSV ใน `backend/data` ผ่าน FastAPI ใช้ Python 3.11 ขึ้นไป เปิด PowerShell ที่โฟลเดอร์โปรเจกต์แล้วรัน

```powershell
python -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\backend\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

อีกหน้าต่างให้รัน `bun run dev` แล้วกด «คุยกับหนูจัง AI» FastAPI ค้นผลตรวจจากชุดข้อมูล ส่วน Gemini หรือโมเดลในเครื่องเรียบเรียงคำตอบตามคำถามและบริบท

สำหรับการใช้โมเดลในเครื่อง ใช้ `llama-server` จาก [llama.cpp](https://github.com/ggml-org/llama.cpp/releases) กับโมเดล Qwen3-4B-Instruct-2507 (~2.5 GB) เปิดอีกหน้าต่างแล้วรัน

```powershell
llama-server -hf lmstudio-community/Qwen3-4B-Instruct-2507-GGUF:Q4_K_M --alias nuu-arsenic --host 127.0.0.1 --port 8081 -c 4096 -np 1 --no-webui --cors-origins localhost
```

หากใช้ URL หรือชื่อโมเดลในเครื่องที่ต่างออกไป ให้ตั้ง `ARSENIC_MODEL_URL` และ `ARSENIC_MODEL` ใน `.env.local` ที่รากโปรเจกต์

### ใช้ Gemini API

สร้าง API key ใน [Google AI Studio](https://aistudio.google.com/apikey) แล้วใส่คีย์ใน `.env.local` ที่รากโปรเจกต์

```dotenv
GEMINI_API_KEY=YOUR_API_KEY
# ค่าเริ่มต้นคือ gemini-3.5-flash-lite หากต้องการเปลี่ยนจึงค่อยตั้งบรรทัดนี้
# GEMINI_MODEL=gemini-3.5-flash-lite
```

เริ่ม Next.js ใหม่เพื่อโหลดคีย์ แชตส่งคำถามและประวัติที่ตอบแล้วสูงสุด 6 รอบให้ Gemini Interactions API โดยตั้ง `store: false` คำถามผลตรวจจะค้นจาก FastAPI แล้วส่งข้อมูลที่พบให้โมเดลเรียบเรียงคำตอบ คำแนะนำเรื่องสารหนูอ้างอิง WHO และ CDC

หากโมเดลเริ่มต้นตอบ HTTP 503 หรือหมดเวลารอ ระบบจะลอง `gemini-3.1-flash-lite` ก่อนใช้โมเดลในเครื่อง เมื่อตั้ง `GEMINI_MODEL` ระบบจะใช้โมเดล Gemini ที่ระบุ ถ้าตัวโมเดลเรียบเรียงคำตอบไม่ได้ แชตยังแสดงผลจาก FastAPI สำหรับคำถามที่ค้นข้อมูลได้

ตั้ง `ARSENIC_API_URL` ใน Next.js หาก FastAPI อยู่ที่ URL อื่น เมื่อรัน FastAPI นอกเครื่อง ให้ตั้ง `ARSENIC_API_TOKEN` ค่าเดียวกันทั้งบนโฮสต์ FastAPI และฝั่งเซิร์ฟเวอร์ Next.js

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
