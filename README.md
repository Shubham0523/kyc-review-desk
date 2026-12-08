# KYC Review Desk

**Live demo: https://shubham0523.github.io/kyc-review-desk/** (no login, no install; data stays in your browser)

> All clients, names, jurisdictions and documents are **synthetic**. This is not connected to any firm's systems
> and is not legal or compliance advice.

After a wealth manager onboards a client, the file has to stay current: re-rate risk, re-review the client on a
schedule set by that rating, chase expired IDs and old proofs of address, escalate possible sanctions matches to the
MLRO, and get a second person to sign off each review. In many small firms that lives in spreadsheets and inboxes.

This desk runs that loop end to end on 40 synthetic clients:

- **Work queue** sorted by what matters most: sanctions matches and expired IDs first, then overdue reviews,
  re-ratings and upcoming expiries. Each issue says why it's there.
- **Transparent risk rating**: a points-based score (PEP, higher-risk jurisdiction, adverse media, source of wealth,
  channel, ownership layers, products, size) with an editable model. Change a weight and every client is re-scored;
  anyone whose band changes is flagged for re-rating and their next review date moves.
- **Case workflow**: start review → request info (client email drafted from the issues found) → client reply →
  submit → approve. Expired documents block submission; a possible sanctions match must go to the MLRO.
- **Four-eyes approval**: only Compliance can approve, and never their own submission.
- **Tamper-evident audit log**: every action is SHA-256 hash-chained. "Simulate tampering" edits an entry and
  "Verify chain" shows exactly where the chain breaks.
- **CSV export** of the queue.

## Try it in 3 minutes

1. Open the top client in the queue and read the issues and the risk breakdown.
2. As Maya (Analyst): Start review → Request info → Simulate client reply → Submit for approval.
3. Try to approve as Maya (blocked), then switch to Lina (Compliance) and approve.
4. Open a client with a possible sanctions match: submission is blocked; escalate, then clear it or exit as Lina.
5. Risk model tab: raise the PEP weight or lower the High threshold, press Apply.
6. Audit log: Verify chain, Simulate tampering, Verify again.

## Design

- Plain HTML, CSS and JavaScript. No backend, no build step, no tracking. State is kept in `localStorage`;
  "Reset demo" regenerates the same 40 clients (seeded generator). Dates are relative to today, so the demo stays live.
- All rules are deterministic and in `app.js` (`score`, `issues`, `can`), so every decision is reviewable.
- Default policy (editable): Medium from 25 points, High from 50; reviews every 36 / 24 / 12 months for
  Low / Medium / High. These are demo values, not a regulator's rulebook.

## Limits

No real screening, CRM or email: "request info" drafts the email and marks it sent. A real deployment would
connect to the firm's CRM and screening provider, keep data in-region, and store the audit log in write-once
storage, with a server-side hash chain rather than one in the browser.

Companion project: [kyc-pack-checker](https://github.com/Shubham0523/kyc-pack-checker), which reads onboarding
document packs with an LLM behind a PII-masking proxy.

MIT licence.
