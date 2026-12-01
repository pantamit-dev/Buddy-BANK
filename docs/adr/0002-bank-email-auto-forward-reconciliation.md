---
status: proposed
---

# Reconcile Bank Transactions via Per-Pool Email Auto-Forward and Inbound Webhook

To verify **Deposit**s automatically without requiring full-mailbox access to a **Pool** owner's personal Gmail, we propose ingesting real-time bank alert emails via Gmail Filter Auto-Forward to a per-**Pool** inbound address routed to a dedicated webhook, paired with 2-way **Reconciliation** and fail-safe Auto-Approve.

## Considered Options

- **MCP Server polling Gmail on demand**: Rejected as the primary ingestion path because MCP is pull-based and still requires full Gmail API/IMAP credentials; however, it remains optional for ad-hoc AI Copilot queries.
- **Direct Gmail API OAuth per **Pool****: Viable free fallback when no custom domain is available for Cloudflare Email Routing, but carries broader mailbox scope and OAuth refresh token management.

## Consequences

- Each **Pool** gets an isolated inbound token, enabling multi-**Pool** support from day one at zero cost on Cloudflare Email Routing.
- **Reconciliation** enforces strict 1-to-1 matching; ambiguous matches (e.g., two identical amounts within the same time window) never auto-approve and fall back to manual review.
