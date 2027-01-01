# Net worth register follow-on (piggyback + projection)

**Status:** Shipped (2026-11-07). Locked in [`PRODUCT.md`](PRODUCT.md) §15. One train with §14 and §16: [`REPORTING_QUEUE.md`](REPORTING_QUEUE.md).

This file is the decided plan for two follow-ons to the shipped net-worth register ([`NET_WORTH.md`](NET_WORTH.md) / PRODUCT §11):

1. **Piggyback** — stamp a COMPUTED observation when a **today** position snapshot is saved, and collapse the **chart and table** to one point per **assigned month** ([`PERIOD_END.md`](PERIOD_END.md)).
2. **Projection** — optional 5-year dashed line on `/reports/net-worth`, a **clarity sketch** of today’s run-rate, not a prediction.

```text
today's position snapshot (as-of = today)
        └── append COMPUTED (live Net)

/reports/net-worth
        ├── table: latest observation per assigned month
        ├── chart history: same monthly series
        └── optional dash: 5 years from live Net (engine B)
```

This is **not**:

- Fitting a line through saved net-worth observations (manual year-end totals have no asset split)
- A new report page
- A server cron or a silent write on unlock
- Replacing or deleting register rows (append-only stays)
- Inventing line items for past years
- Drawdown / retirement income (later-scope; README To Do **#4** is the revolving-credit brand question)

## Decisions

### Piggyback (amends §11 “no opportunistic write”)

| Item | Decision |
|------|----------|
| When | After a successful **asset or liability** snapshot whose **as-of is today** |
| What | Append COMPUTED from **live Net** (same payload as **Save net worth**) |
| Gate | **None** beyond today-as-of. Do not wait for the register to be a month stale |
| Same day | **Append** every qualifying snapshot. No replace. Display collapses to latest per **assigned month** |
| Not when | Unlock, envelope tx, **past** as-of (statement backfill), locked session |
| Save button | Unchanged. Home reminder unchanged (envelope-only months still need it) |
| Cap | Still **600** rows |

### Chart display (history)

| Item | Decision |
|------|----------|
| Table | **Latest observation per assigned month** (7-day grace). Shown as-of is the month-end. Newest-first. Raw rows stay in storage |
| Chart | Same monthly series, plotted at the assigned month-end. Year ticks stay. No invented months between yearly backfills |
| Same day | Extra auto rows collapse with the assigned month |

### Projection (engine B)

Project **today’s live ingredients** item-by-item, then sum. Vesting, transfers, and one-time spikes belong in **history**; they do not repeat in the future.

| Item | Decision |
|------|----------|
| Horizon | **5 years**, **20** quarter-end steps from today. Not 10. Not a year picker |
| Join | **Live Net today** (join B). Sparse quarterly history may leave a **gap**. Do **not** write a register row for “today” just to join |
| Where | Dashed overlay on `/reports/net-worth` **chart only**. Table stays facts |
| Toggle | Off by default. **Always enabled** — a new item does not lock the household sketch |
| Copy | *If this pace continued — not a prediction.* Hint also names the 10%/20-year blend and projected vs frozen-for-history items |
| Grain | **Investment `r`:** all **closed calendar years** with a snapshot (skip years with only carry-forward). **`C` and loan Δ:** last **4 closed calendar quarters**. The in-progress year/quarter is not required |
| Investments | Flagged assets only. Always project. Annual `r` starts at **10%** and blends toward the geometric mean of that item’s annual simple returns `r = (EMV − BMV − C) / BMV` (`w = min(n/20, 1)`). Do **not** use net-worth-register CAGR (that series already includes deposits and house marks). Convert with `r_q = (1+r)^(1/4)−1`. `C` = median of last 4 closed-quarter `flowCents` (constant dollars). Future: `C` lands on the notional balance; gain is `r_q × BMV` each quarter |
| Non-investment assets | **Freeze** last snapshot. No phantom house appreciation |
| Envelopes | **Freeze** last bundle totals |
| Liabilities | Quarter change = balance at quarter-end minus prior quarter-end (carry-forward). **Median of the 4 deltas**. If median **< 0**, keep applying that dollar paydown each future quarter, **floor $0**. If median **≥ 0**, **freeze** last balance (do not project new borrowing). Revolving-credit *brand* is README To Do **#4**, not a second engine |
| Moving item | A **flagged investment** (always; `r` may still be the 10% thumb) or a **paying-down** liability (median Δ < 0) with **4 closed quarters**. House, car, envelopes, and short-history loans freeze |
| Gate | **None** on the checkbox. Investments always move. Loans need 4 closed quarters to pay down. Year-end net-worth stamps, houses, cars, and envelopes **do not** count toward `r` |
| Locked UI | **None.** Checkbox stays clickable. Hint lists frozen-for-history names (`Frozen until 4 closed quarters: Mortgage.`) and projected names when mixed |
| Empty months | A closed year with no snapshot is **omitted** from `r̂` (not 0%). Empty quarters still count as $0 `flowCents` in the 4-quarter `C` median |
| Depends on | Investment flag + contribution field ([`INVESTMENTS.md`](INVESTMENTS.md) R1–R2) |

Investment `r` (10% blended with long-run annual returns) and `C` (4-quarter median) are **item-by-item** then summed. The net-worth register is not the source of `r`. The retired gain report used to sum first ([`INVESTMENT_GAIN.md`](INVESTMENT_GAIN.md)); that page is gone.

## Releases

One train with investments: [`REPORTING_QUEUE.md`](REPORTING_QUEUE.md).

No new tables. **Piggyback + assigned-month chart + dashed line** shipped in release 2 (UI). **Landing copy** in release 3. Display/piggyback amended 2026-12-26: [`PERIOD_END.md`](PERIOD_END.md).

## Out of scope

- 10-year horizon
- Fitting the net-worth observation series
- Same-day **replace** / edit / delete
- Silent write on unlock or envelope tx
- Extra home nag for the projection
- Projecting new borrowing (growing credit cards)
- Drawdown, RMDs, `incomeCents`
- Server-side amounts
