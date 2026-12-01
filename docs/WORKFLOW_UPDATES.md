# Bank Buddy — Workflow & Feature Updates

อัปเดตล่าสุด: 2026-12-02

## 1. การปรับปรุง Flex Message QR Code (ดำเนินการแล้ว)
- **เป้าหมาย:** เพิ่มความสะดวกให้สมาชิกในกลุ่ม LINE กดคัดลอกเลขบัญชีกองกลางไปวางในแอปธนาคารได้ทันทีจาก Flex Message ของคำสั่ง `#โอนเงิน` / `#qr`
- **การเปลี่ยนแปลง:**
  - แก้ไข `createPromptPayFlexMessage` ใน `src/modules/line-webhook/flex-templates.ts`
  - เพิ่มปุ่ม `📋 คัดลอกเลขบัญชี` โดยใช้ LINE Messaging API **Clipboard Action** (`type: "clipboard"`)
  - ตัดขีด (`-`) ออกจาก `bankAccountNo` อัตโนมัติก่อนส่งเข้า `clipboardText` เพื่อให้วางในแอปธนาคารไทยได้ทันทีโดยไม่ติดฟอร์แมต

## 2. ระบบลบภาพสลิปเก่าอัตโนมัติเกิน 90 วันบน Supabase (ติดตั้งและทดสอบแล้ว)
- **โปรเจกต์ Supabase:** `Bank-Buddy` (`ydpqinyidnaarggjqslv`, Free Plan — Database 500 MB / Storage 1 GB)
- **การทำงาน:**
  1. เปิดใช้งาน `pg_cron` และ `pg_net` พร้อมเก็บ secret เข้ารหัสใน **Supabase Vault** (`cleanup_slips_cron_secret`)
  2. Deploy Edge Function ชื่อ `cleanup-old-slips` (ตรวจสอบ secret ผ่าน RPC `verify_cleanup_cron_secret` ที่จำกัดสิทธิ์เฉพาะ `service_role`)
  3. ค้นหารายการใน `public.deposits` ที่ `created_at < NOW() - INTERVAL '90 days'` และปิดสถานะแล้ว (`verified`, `rejected`, `cancelled`)
  4. ลบไฟล์ภาพจริงออกจาก Bucket `slips` ผ่าน Storage API เพื่อคืนพื้นที่ 1 GB จริง และเปลี่ยน `slip_storage_path` เป็น `'archived'` โดยเก็บข้อมูลยอดเงิน วันเวลา เลขอ้างอิง OCR และแฮชกันซ้ำไว้ในฐานข้อมูลตลอดไป
  5. ตั้งเวลา `pg_cron` (`cleanup-old-slips-daily`) ให้รันอัตโนมัติทุกวันเวลา **03:00 น. เวลาไทย** (`0 20 * * *` UTC)

## 3. แผนระบบตรวจสอบ Transaction ผ่านอีเมลธนาคาร (อยู่ในขั้น Prototype / รอเลือกแบบ)
- **แนวทางที่สรุปไว้:** Auto-Forward อีเมลแจ้งเตือนเรียลไทม์จาก Gmail ของบัญชีกองกลาง → Inbound Webhook (`/api/webhooks/bank-email`) → 2-Way Reconciliation กับสลิปใน LINE → Auto-Approve เมื่อตรง 100% (และส่งให้แอดมินตรวจกรณีไม่พบ/ยอดซ้ำ)
- **ขั้นตอนตามเวิร์กโฟลว์ Matt Pocock:**
  1. `grilling` — เคลียร์โจทย์หลักแล้ว
  2. `prototype` — สร้าง Mini App UI Prototype 3 เวอร์ชัน (`A`, `B`, `C`) แล้ว รอเลือกแบบที่ชอบ
  3. `to-spec` — สรุปเป็น Spec (User Stories, Implementation Decisions, Testing Seams)
  4. `to-tickets` — แตกเป็น vertical-slice tickets พร้อม dependency
  5. `implement` — พัฒนาและทดสอบทีละ ticket
