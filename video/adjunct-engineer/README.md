# คลิป "ไม่มีใบ กว.? ยื่นขอได้!" (ภาคีวิศวกรพิเศษ งานไฟฟ้า)

สร้างจาก `../../prompts/PROMPT_3D_ภาคีวิศวกรพิเศษ_ไม่มีใบกว.md` ภาพ 3D ด้วย Three.js เรนเดอร์ทีละเฟรมผ่าน Chromium
ดนตรีและเอฟเฟกต์สังเคราะห์ในโค้ด (`tools/audio.py`)

## เรนเดอร์คลิปจริง
1. สร้างเสียง Gemini (Orus) ตามข้อ 02 ของ prompt บันทึกเป็น `narration.mp3`
2. `npm ci && pip install faster-whisper`
3. `./build.sh narration.mp3`

ได้ไฟล์ `out/AdjunctEngineer_NoLicense_TikTok_3D_Final.mp4` (1080×1920, 30 fps, H.264, AAC 256k)

`tools/align.py` จับเวลาซับจากไฟล์เสียงให้เอง และพิมพ์รายการคิวที่ควรฟังตรวจ
ถ้าแก้เวลาใน `data/timing.json` ด้วยมือ ให้รัน `SKIP_ALIGN=1 ./build.sh narration.mp3`

## ตรวจภาพนิ่ง
`node render.js stills 0,12.5,40` (ต้องมี `data/timing.json` ก่อน สร้างคร่าว ๆ ได้ด้วย `python3 tools/estimate.py 62`)
ต้องใช้ Playwright กับ Chromium ที่ติดตั้งในเครื่อง
