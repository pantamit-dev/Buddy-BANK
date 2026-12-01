# Bank Buddy (Money Pool)

A shared-fund management platform for friend groups and clubs operated through LINE Group Chat and a LINE Mini App (LIFF), backed by an immutable double-entry ledger.

## Language

### Core Fund & Membership

**Pool**:
A shared fund belonging to a single LINE group, with its own contribution target, rules, and **Ledger**.
_Avoid_: Group wallet, pot, shared account

**Member**:
A registered LINE user who belongs to a **Pool** with a defined role (`owner`, `treasurer`, `member`, `viewer`) and status (`pending_approval`, `active`, `suspended`).
_Avoid_: User, participant, contributor

### Deposits & Verification

**Deposit**:
A **Member**'s contribution claim submitted to a **Pool**, moving through a verification lifecycle from `pending` to `verified` (or `rejected` / `cancelled`).
_Avoid_: Payment, transfer, top-up

**Slip**:
The bank transfer image attached to a **Deposit** as proof of payment, retained temporarily for audit and archived after 90 days while its extracted data remains permanent.
_Avoid_: Receipt, proof image, screenshot

**Bank Email Transaction**:
A real-time credit or debit alert received from the **Pool**'s bank via email, stored as an independent reference record for **Reconciliation**.
_Avoid_: Bank statement row, email log, alert

**Reconciliation**:
The 1-to-1 matching of a **Deposit** against an unmatched **Bank Email Transaction** to either auto-approve the **Deposit** or flag it for human review when ambiguous.
_Avoid_: Syncing, clearing, checking

### Accounting & Payouts

**Ledger**:
The append-only sequence of **Ledger Entry** records (`credit` and `debit`) from which a **Pool**'s running balance is strictly derived.
_Avoid_: Balance sheet, transaction log, account balance

**Ledger Entry**:
An immutable `credit` or `debit` record posted to the **Ledger** only after a **Deposit** is verified or a **Withdrawal** reaches **Quorum**.
_Avoid_: Balance update, history row

**Withdrawal**:
A request by a **Member** to disburse funds from a **Pool** for a stated purpose, subject to group voting before debiting the **Ledger**.
_Avoid_: Payout, expense, claim

**Quorum**:
The minimum proportion of active **Member**s required to approve a **Withdrawal** before its voting window expires.
_Avoid_: Majority, threshold, vote count
