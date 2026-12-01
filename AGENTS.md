# Bank Buddy — Agent Guide

Modular monolith (Next.js 15 App Router + Supabase PostgreSQL/Storage + LINE Messaging API / LIFF) for shared group funds.

## Context Pointers

- **Domain terms**: read [`GLOSSARY.md`](./GLOSSARY.md) before naming tables, types, API fields, or UI copy.
- **Architectural decisions**: read [`docs/adr/`](./docs/adr/) before changing slip retention, storage backends, or bank-email reconciliation.
- **System architecture**: read [`docs/SYSTEM_DESIGN.md`](./docs/SYSTEM_DESIGN.md) when modifying cross-module flows (webhook → OCR → fraud → ledger → withdrawals).
- **OCR Cloud Run deployment**: read [`docs/DEPLOY_OCR_CLOUD_RUN.md`](./docs/DEPLOY_OCR_CLOUD_RUN.md) when changing `third_party/OpenThai2.1-OCR-Text-20261118/`.
- **Recent workflow updates**: read [`docs/WORKFLOW_UPDATES.md`](./docs/WORKFLOW_UPDATES.md) for active roadmap context.

## Invariants & Gotchas

- **Append-only ledger**: `ledger_entries` enforces immutability via a Postgres trigger. Always post verified deposits and approved withdrawals through `LedgerService` and derive balances from ledger entries.
- **Atomic deposit approval**: acquire the conditional state lock via `DepositStateMachine.lockForProcessing()` before posting to `LedgerService` so concurrent LINE postbacks stay idempotent.
- **Slip retention & `NOT NULL`**: `deposits.slip_storage_path` is `TEXT NOT NULL`. The Supabase Edge Function `cleanup-old-slips` (scheduled daily via `pg_cron`) removes finalized slip images older than 90 days through the Storage API and sets `slip_storage_path = 'archived'`. Handle `'archived'` as an archived image state in UI/APIs, and always delete Storage objects through the Storage API rather than SQL on `storage.objects`.
- **LINE Flex compatibility**: use `paddingTop` and `paddingBottom` instead of `paddingVertical` (LINE API rejects `paddingVertical`). In `createPromptPayFlexMessage`, keep the primary Mini App URI button at `footer.contents[0]` and strip non-digits for `clipboard` action `clipboardText`.
- **Dynamic OCR discovery**: `extractSlipWithOpenThai` resolves `OPENTHAI_OCR_URL` from Supabase `system_settings` (60s cache) before falling back to env, localhost, Python CLI, and Tesseract.js.
- **Third-party services**: `third_party/line-bot-mcp-server/` and `third_party/OpenThai2.1-OCR-Text-20261118/` are standalone Cloud Run services; keep them decoupled from the Next.js build (`tsconfig.json` excludes `.mjs`).

## Verification

- Run `vitest run` (all suites green) and `tsc --noEmit` after code edits.
- Keep `main` free of throwaway prototypes; commit prototypes to a throwaway branch.
