# แฟ้มสะสมผลงานออนไลน์ — นายณัฐสิทธิ์ ศรีรักษ์ (NADTASIT SRIRAK)

เว็บแอปพลิเคชันแฟ้มสะสมผลงาน นวัตกรรม และผลงานทางวิชาการ ตำแหน่งนักวิชาการสาธารณสุข รองรับสองภาษา (**TH / EN**), **Interactive Live Demo** 3 ระบบจริง, **Dark/Light Mode**, และ **Print-to-PDF (A4)**

---

## วิธีนำขึ้นออนไลน์ฟรีผ่าน GitHub Pages (ทำได้ใน 2 นาที ไม่ต้องใช้คำสั่ง Git)

1. เข้าไปที่ https://github.com/new (ล็อกอินบัญชี GitHub ของคุณ)
2. ตั้งชื่อ Repository เช่น `nadtasit-portfolio` และเลือกเป็น **Public** จากนั้นกด **Create repository**
3. ในหน้า Repository ใหม่ ให้กดลิงก์ **uploading an existing file**
4. ลากไฟล์ทั้งหมดในโฟลเดอร์นี้ (`index.html`, `styles.css`, `data.js`, `app.js`, `.nojekyll`, `README.md` และโฟลเดอร์ `assets/`) มาวางแล้วกด **Commit changes**
5. ไปที่เมนู **Settings** → แถบซ้ายเลือก **Pages**
6. ในหัวข้อ **Build and deployment** → **Branch** ให้เลือก `main` และโฟลเดอร์ `/ (root)` แล้วกด **Save**
7. รอประมาณ 30–60 วินาที เว็บของคุณจะออนไลน์ทันทีที่ลิงก์:
   `https://<ชื่อ-username-github-ของคุณ>.github.io/nadtasit-portfolio/`

*(เมื่อเปิดเว็บผ่านลิงก์ GitHub Pages แล้ว ระบบ QR Code ท้ายหน้าเว็บจะสร้าง QR Code ชี้มาที่เว็บของคุณให้อัตโนมัติทันที!)*

---

## การเพิ่มรูปภาพจริงและลิงก์ระบบภายนอก

- **เพิ่มรูปภาพจริง:** นำไฟล์รูปภาพมาวางในโฟลเดอร์ `assets/` ตามชื่อไฟล์ใน `assets/README.md`
- **เชื่อมลิงก์ระบบจริงภายนอก (ถ้ามี):** เปิดไฟล์ `data.js` แล้ววาง URL ลงในช่อง `demoUrl: "https://..."` ของแต่ละผลงาน
