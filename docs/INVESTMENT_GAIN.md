# Investment gain over time

**Status:** Retired (2027-01-01). PRODUCT §16. Dollar split of snapshot value is [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md) (principal / contributions / growth). Old path `/reports/investment-gain` redirects there.

The household **percent × principal** chart (annualized return times current pile) produced trillion-dollar gains and is **removed**. Flag + `flowCents` stay in [`INVESTMENTS.md`](INVESTMENTS.md) for the value-over-time stack and the net-worth sketch.

The remainder of this file is the **historical** plan that shipped 2026-11-07. Do not re-implement it.

## Historical plan (do not ship)

Household **dollar-gain** of opted-in investments, plus an optional 5-year sketch that reused the **investment slice** of net-worth projection ([`NET_WORTH_PROJECTION.md`](NET_WORTH_PROJECTION.md)).

Performance answered **percent**. Value over time answered **level**. This report answered **what annual dollar income this pile would produce at its trailing return if you stopped contributing**:

```text
all flagged assets ── per-asset first month is principal ── sum gains ── annualized % ── EMV × that %
                                              └── optional dash: 5 years, C = 0, pile grows from r only
```

### Decisions (historical)

| Item | Decision |
|------|----------|
| When | Same UI release as performance ([`REPORTING_QUEUE.md`](REPORTING_QUEUE.md) R2). Reuses `investment` + `flowCents`. No new column |
| Series | **Household only** — every flagged asset. No dropdown. **No groups** |
| Gain | Each asset: `EMV − BMV − C` only after it has a beginning value. **First snapshot is principal, not gain**. Household gain = sum of those item gains. **Annualized gain** is combined `EMV × mean(r) × 12`. Not YTD. Not cumulative |
| Chart | **Principal × trailing annualized return** through every month-end. January **year** labels. Contributions change EMV (the pile), they are not income |
| Table | Month, that month’s gain, annualized gain. Red when negative. **Only** months with a snapshot on the series **or** a non-zero gain |
| Path | `/reports/investment-gain` (unlocked). Hub tile on `/reports` |
| Empty | Nothing flagged → hint to **Track as investment** on Assets. One snapshot → no line until a second month-end exists |
| Name | **Investment gain over time** — not “income” |

### Projection (historical)

Same investment **return** run-rate as net worth, plotted as **annualized dollar income on a static pile** (`value ×` last trailing annualized `%`; **C = 0** on the dash).

The two dashed lines **may disagree** with `/reports/net-worth`: this page summed first; net worth projects each flagged asset then sums.

## Why it was removed

Annualizing a short window of simple monthly returns, then multiplying by current principal, is not a dollar path. On real household snapshots it produced 100–300% “performance” and trillion-dollar “gains.” Snapshot **levels** plus recorded **contributions** already give a correct split on value over time: `growth = value − principal − contributions`.
