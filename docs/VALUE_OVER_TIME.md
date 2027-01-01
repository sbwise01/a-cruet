# Value over time (snapshot items and groups)

**Status:** Shipped (2026-11-07). Period split (2027-01-01). Value line + contribution/growth overlay (2027-01-01). Locked in [`PRODUCT.md`](PRODUCT.md) §13. Investment **flag + `flowCents`** stay in [`INVESTMENTS.md`](INVESTMENTS.md). Percent and household-gain pages are retired ([`INVESTMENT_GAIN.md`](INVESTMENT_GAIN.md)).

This file is the decided implementation plan for a household **value-over-time** report of snapshot assets, liabilities, and groups.

## What this is (and is not)

The net-worth report plots **saved household observations** on a yearly time axis. This report plots **snapshot register history** for one series the user picks: an asset, an asset group, a liability, or a liability group.

Amounts stay ciphertext. The browser decrypts `GET /positions/{id}/snapshots` and resamples to **assigned month-end** (7-day grace; [`PERIOD_END.md`](PERIOD_END.md)), carrying the last known value forward, then splits **each month** as:

```text
this month's value = this month's principal + this month's contributions + this month's growth
```

Prior growth is **not** stacked again. It has already become next month’s principal.

```text
dropdown ── asset | liability ── that item's snapshots
        └── asset group | liability group ── current members of that kind ── sum
                              └── month-end points, carry last value forward
                              └── value line + this month’s contribution / growth overlay
```

This is **not**:

- Holdings, tickers, or price feeds
- Percent return, Modified Dietz, or trailing annualized performance (those pages were retired)
- Reconstructing envelope cash (**Envelopes / Savings** is not on this dropdown; use Envelope balance chart)
- Membership history — regrouping **rewrites** a group chart’s past (current members’ histories, as if they were always in the group)
- Interpolating a slope between two values inside a month (carry-forward is hold-last)
- A substitute for the net-worth register ([`NET_WORTH.md`](NET_WORTH.md))

## Decisions

| Item | Decision |
|------|----------|
| Series | One of four: **asset**, **asset group**, **liability**, **liability group** |
| Dropdown | One `<select>` with those four optgroups. Active items and groups only |
| Mixed groups | Appear **twice** when they have both kinds: asset-side sum and liability-side sum |
| Empty groups | Omitted. Ungrouped items appear only as individuals |
| Envelopes | **Not** on this dropdown |
| Membership | **Current** members of that kind. No membership ledger |
| Liabilities | Positive amounts owed (same as `/assets`) |
| Chart | Two panels at each **assigned month-end**: stepped **value** line, then **overlaid lines** of this month’s contributions and growth on one scale (growth above contributions is the crossover; negatives drop below zero). First snapshot month through the **last elapsed month-end**, plus the **in-progress** month-end when a snapshot already assigns to it |
| Carry-forward | y = latest snapshot whose **assigned month-end** ≤ that close (tie-break `created_at`). Repeat last value through this month. No point before the first snapshot (do not start at $0) |
| Principal | Prior assigned month-end value (carry-forward). First month of an item = first snapshot `cents`. Last month’s growth is already inside this pile |
| Contributions | `flowCents` whose **assigned month-end is this close only**. Missing `flowCents` = 0. First-snapshot flow is **not** counted (opening is principal, not a contribution) |
| Growth | This month only: `value − principal − contributions` (= EMV − BMV − C). May be negative. Does **not** include prior months’ gains |
| Unflagged items | Contributions stay 0. Growth is this month’s value change |
| Group sum | Each month, sum members’ principal, contributions, value, then growth; a member with no snapshot yet contributes 0 that month |
| X axis | Monthly ticks; **year** label when the month is January; other months unlabeled |
| Table | Same monthly series: **as of, principal, contributions, growth** |
| Scope | Household-wide (same DEK). Unlocked session required |
| Storage | **None new.** Existing position snapshots |
| Origin | User app `/reports/value-over-time`. No admin column, no extra offboard (already in positions export) |
| Retired paths | `/reports/investment-performance` and `/reports/investment-gain` redirect here |
| Hub tile | Reuse `/media/report-graphs.png` |

Key loss unchanged. Admins still cannot decrypt.

## Data / API

No Flyway. No new resource.

- `GET /positions` — active items (`kind`, `groupId`, `encryptedName`)
- `GET /position-groups` — active groups
- `GET /positions/{id}/snapshots` — `asOfDate` + ciphertext `{ cents, flowCents? }`

Selecting a group may fetch snapshots for each current member of that kind (household cap 50 items).

## UI

`/reports/value-over-time` while unlocked. Same chrome/unlock as other reports. No bundle picker.

- Heading **Value over time**
- One dropdown; changing it redraws the chart and table
- Value line and contribution/growth overlay (Chart.js), then table
- Hub tile on `/reports` next to Net worth

Bump `UserNav.STATIC_ASSET_VERSION` when JS ships.

## Releases

1. **Page + chart** — route, dropdown, monthly carry-forward line + table, cache-bust. ✅ (2026-11-07; `docker build --target build`)
2. **Hub tile + docs** — `/reports` tile; PRODUCT §13; README / marketing; README To Do **#3** closed. ✅ (2026-11-07; `docker build --target build`)
3. **Stacked split** — retire percent/gain reports; chart and table are principal / contributions / growth. ✅ (2027-01-01)
4. **Period growth** — principal rolls forward; contributions and growth are this month only. ✅ (2027-01-01)
5. **Two-panel chart** — value line plus contribution/growth overlay. ✅ (2027-01-01)

Verify with `docker build --target build`. Brad owns commit/PR unless asked that turn.

## Out of scope

- Envelope cash / Envelopes / Savings on this dropdown
- Group membership history
- Holdings, tickers, or percent-return metrics
- Archived items
- Date-range filters (series is first snapshot → last elapsed month-end)
- Editing snapshot history
