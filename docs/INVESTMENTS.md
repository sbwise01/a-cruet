# Investment tracking

**Status:** Shipped (2026-11-07). [`PRODUCT.md`](PRODUCT.md) §14. Percent report **retired** (2027-01-01); dollar split lives on [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md). Same train as §15: [`REPORTING_QUEUE.md`](REPORTING_QUEUE.md).

This file is the decided implementation plan. It is **not** envelope transactions and **not** holdings/tickers. It adds a monthly **net contribution** on opted-in snapshot **assets**.

Value over time ([`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md)) is the dollar path **and** this month’s principal / contributions / growth split. This feature is the **investment flag** and **`flowCents`** so that split (and the net-worth sketch) can tell new money from gain or loss.

## What this is (and is not)

Snapshot items stay a **register of totals**, not a ledger of trades. An investment-type asset is still one account number (401k, brokerage). Once a month the household records **ending value** plus **net cash in or out**.

```text
asset (investment flag) ── monthly snapshot { cents, flowCents }
        │
        └── value over time stack (principal / contributions / growth)
        └── net-worth sketch (flagged assets: 10% blended with long-run returns)
```

This is **not**:

- Envelope deposits / withdrawals / transfers (too much precision; different asset class)
- Holdings, lots, tickers, cost basis, or a price feed
- A server enum named `INVESTMENTS` (the **Investments** group remains a household ciphertext label)
- Liabilities (paying down a loan is not a contribution)
- A percent-return or trailing-annualized-performance report (`/reports/investment-performance` is gone)

## Decisions

| Item | Decision |
|------|----------|
| Who | Snapshot **assets** only. Optional. Existing items stay off until opted in |
| Flag | Plaintext `investment` boolean on `financial_position`, default **false**. Same class of metadata as `ASSET`/`LIABILITY`. Server may know *how many* flagged items, never names or amounts |
| Set flag | **Add asset** checkbox. Existing items: compact row control (not the Update-value form). Toggle does not append a valuation |
| Monthly update | Same Update-value form as today. If flagged: **Current value** + **Net contribution this month** (empty = 0). If not flagged: value only |
| Payload | Ciphertext `{ cents, flowCents? }`. Missing `flowCents` = 0 (old snapshots) |
| Several updates in one month | **Sum** `flowCents` whose **assigned month-end** is that close ([`PERIOD_END.md`](PERIOD_END.md)). Ending value = latest snapshot assigned on or before that month-end (same as value over time) |
| Dollar report | [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md) value line + monthly contribution/growth overlay. No separate percent page |
| Timing | Contribution sits in the **assigned** month of the snapshot (Dec 2 → November) |
| Groups | Filter only. **Investments** is still a ciphertext label, not a server enum |
| Mixed groups | A flagged brokerage in a mixed group still carries `flowCents`; the car does not |
| Liabilities | Never flagged. Reject `investment: true` on a liability |
| Envelopes | Out of this feature (use Envelope balance / value over time as appropriate) |
| Membership | Current members (same rewrite-the-past rule as value over time) |
| Scope | Household-wide (same DEK). Unlocked to write flows or view the report |
| Admin | No extra `/users` column in v1 (`position_count` is enough) |
| Offboard | Positions include `investment`. Snapshot export includes `flowCents` when present |

Key loss unchanged. Admins still cannot decrypt.

## Data model

New Flyway migration **`V16__position_investment.sql`**, schema version **1.6.0**.

- `financial_position.investment` — `BOOLEAN NOT NULL DEFAULT false`
- Check: `investment` is false when `kind = 'LIABILITY'` (or reject in the service; DB check is better)
- No household counter. No new table. Snapshot rows unchanged (flow lives in ciphertext)

Do **not** reuse `ledger_transaction`. Do **not** store `flowCents` in plaintext.

## API (user WAR)

`/positions` (existing resource):

- `GET` includes `investment` (boolean)
- `POST` accepts optional `investment` (default false). Reject if `kind` is `LIABILITY` and `investment` is true
- `PUT /positions/{id}` can set `investment` without a valuation (omit = no change; same omit-vs-value pattern as `groupId`)

`POST /positions/{id}/snapshots` unchanged at the HTTP layer (`encryptedPayload` is opaque). Client puts `flowCents` in the blob for flagged assets.

## UI

### `/assets`

- Add asset: checkbox **Track as investment**
- Row: compact **I** control (filled when flagged), not on the amount form — same idea as **G** for groups
- Update value: extra **Net contribution this month** only when flagged. Hint: money added (+) or withdrawn (−) since the last total; not a trade list
- Live Net **unchanged** (still latest values; flows are not a second net)

### Reports

No `/reports/investment-performance` page. Old URL redirects to `/reports/value-over-time`.

Bump `UserNav.STATIC_ASSET_VERSION` when JS ships.

## Releases

One train with piggyback and net-worth sketch: [`REPORTING_QUEUE.md`](REPORTING_QUEUE.md).

This feature’s **schema** is release 1. Its **assets UI** is release 2. **Offboard / marketing** is release 3. The performance **percent page** shipped in R2 and was **removed** 2027-01-01.

## Out of scope

- Envelope ledger for investments
- Holdings, tickers, lots, dividends as their own lines, brokerage connections
- Modified Dietz / intra-month weighting
- IRR / trailing annualized percent as a report
- Investment flag on liabilities
- Admin **Investments** count
- Membership history
- `incomeCents` / drawdown (later-scope)
