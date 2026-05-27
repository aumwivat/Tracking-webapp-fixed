# Road Tracking Web App

เว็บแอปติดตามงานถนนรายวันสำหรับแชร์ลิงก์ให้พนักงานอัปเดตข้อมูลร่วมกัน

## สิ่งที่มีในเวอร์ชันนี้

- โครงการและขั้นตอนงานมาตรฐาน
- Daily Report พร้อมผู้บันทึก งานที่ทำ ปริมาณงาน แรงงาน น้ำมัน ปัญหา
- รายชื่อคนขาดงานและสาเหตุ
- ซ่อมบำรุงเครื่องจักรแบบรวมภาพบริษัท
- แนบภาพ/เอกสารผ่าน Supabase Storage
- ฐานข้อมูลกลางผ่าน Supabase
- Deploy ได้บน Vercel

## 1. สร้าง Supabase

1. เข้า Supabase แล้วสร้าง Project ใหม่
2. ไปที่ SQL Editor
3. เปิดไฟล์ `supabase/schema.sql`
4. คัดลอก SQL ทั้งหมดไปรัน
5. ไปที่ Project Settings > API แล้วคัดลอก:
   - Project URL
   - anon public key

## 2. ตั้งค่า env

คัดลอก `.env.example` เป็น `.env.local`

```bash
cp .env.example .env.local
```

แล้วใส่ค่าจริง:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET=road-attachments
```

## 3. รันบนเครื่อง

```bash
npm install
npm run dev
```

เปิด:

```text
http://localhost:3000
```

## 4. Deploy เพื่อเอาลิงก์ส่งให้พนักงาน

วิธีแนะนำคือ Vercel:

1. Push โฟลเดอร์นี้ขึ้น GitHub
2. เข้า Vercel แล้ว Import Project
3. ตั้ง Environment Variables ให้เหมือน `.env.local`
4. Deploy
5. ได้ลิงก์ประมาณ `https://your-app.vercel.app`

ส่งลิงก์นี้ให้พนักงานใช้อัปเดตได้

## หมายเหตุเรื่องสิทธิ์

SQL ปัจจุบันเปิดให้อ่าน/เขียนผ่าน anon key เพื่อให้เริ่มใช้งานง่าย เหมาะกับการทดสอบหรือใช้ภายในทีมเล็ก

ก่อนใช้งานจริงกับข้อมูลบริษัท ควรเพิ่มระบบ Login และปรับ Row Level Security เช่น:

- พนักงานเพิ่ม Daily Report ได้
- แอดมินเพิ่ม/แก้โครงการได้
- ผู้บริหารดูภาพรวมได้
- จำกัดสิทธิ์การลบข้อมูล

## โครงสร้างไฟล์

```text
app/page.js              หน้าเว็บหลัก
app/globals.css          สไตล์ของแอป
lib/supabase.js          Supabase client
supabase/schema.sql      ตาราง ฐานข้อมูล policy และ storage bucket
.env.example             ตัวอย่าง environment variables
```
