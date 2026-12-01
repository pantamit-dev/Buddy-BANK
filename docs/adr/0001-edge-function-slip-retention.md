---
status: accepted
---

# Archive Slip Images After 90 Days via Supabase Edge Function and pg_cron

Bank Buddy runs on the Supabase Free Plan (1 GB Storage, 500 MB Database), where raw **Slip** images are the fastest-growing asset while financial **Ledger** data is small and must remain permanent. We decided to delete finalized **Slip** image files older than 90 days via a daily `pg_cron` job calling a Supabase Edge Function (`cleanup-old-slips`) authenticated with a Vault-stored secret, marking `slip_storage_path` as `'archived'` while preserving all OCR, bank reference, and fraud-hash metadata indefinitely.

## Considered Options

- **Direct SQL `DELETE FROM storage.objects` in `pg_cron`**: Rejected because Supabase blocks/discourages direct deletion on `storage.objects` and bypassing the Storage API risks orphaned files that continue consuming the 1 GB quota.
- **Offload **Slip** images to Google Drive**: Rejected because it adds OAuth token maintenance, external API latency, and loses native Supabase Storage RLS isolation.

## Consequences

- Frees Storage quota automatically every day at 03:00 Asia/Bangkok while never touching `pending`, `processing`, or `needs_review` **Deposit**s.
- Keeps the Supabase Free Plan database active daily, reducing the risk of 7-day inactivity auto-pause.
- Any UI displaying a **Deposit** older than 90 days must treat `slip_storage_path === 'archived'` as "image archived" rather than a broken image link.
