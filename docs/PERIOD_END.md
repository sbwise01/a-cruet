# Period-end assignment (month-end grace)

**Status:** Locked (2026-12-26). Amends PRODUCT §13–§16. Client-side only. No schema.

Snapshot **as-of dates are facts** (the day entered or the statement date). Reports treat many of those dates as **period closes**. The household’s intended cadence is **last day of each month**; in practice that close is a few days early or late (example: **2026-12-02** is the November close).

Hard “calendar month of as-of” / “as-of ≤ month-end” rules put a Dec 2 mark in December, miss November, and (for net worth) used to skip piggyback until the register was a month stale.

## Rule

**Grace = 7 local days** (same width as the quarterly reminder window).

`assignedMonthEnd(asOf)`:

1. Let **thisEnd** = last day of as-of’s calendar month.
2. Let **prevEnd** = last day of the previous calendar month.
3. If `asOf − prevEnd ≤ 7` **and** that distance is **strictly less** than `thisEnd − asOf`, the snapshot **belongs to prevEnd** (late close).
4. Otherwise it **belongs to thisEnd** (on-time, early close, or true intra-month).

Typed as-of is **not rewritten**. Export, the form, and `as_of_date` stay what was saved.

| Entered as-of | Assigned month-end |
|---------------|-------------------|
| Nov 26 | Nov 30 |
| Dec 2 | **Nov 30** |
| Dec 26 | Dec 31 |
| Jan 3 | Dec 31 |
| Nov 15 | Nov 30 (intra-month still this month) |
| Nov 30 | Nov 30 |

## Where it applies

| Surface | Change |
|---------|--------|
| **Value over time** | Value at month-end **T** = latest snapshot whose `assignedMonthEnd ≤ T`. Series through last **elapsed** month-end, **plus** the in-progress month-end when any snapshot already assigns to it. **Principal** = value at the prior month-end. **Contributions** = `flowCents` whose `assignedMonthEnd = T` (after the first snapshot). **Growth** = this month only. |
| **Investment flag / flows** | Same assigned-month rule. **Flows** sum where `assignedMonthEnd = T` (not `as_of`’s `YYYY-MM`). Used by value-over-time stack and the net-worth sketch. Retired percent/gain pages are gone. |
| **Projection run-rate** | Quarter membership and “on or before quarter-end” use **assigned month-end**, so Jan 3 counts as Q4. Run-rate window is the last **4 closed** quarters (in-progress quarter is not required). Incomplete items freeze; the checkbox stays on. |
| **Net worth table** | **Last observation per assigned month** (the last of seven same-day piggybacks, not all seven). **As of** shown is the assigned month-end. Storage stays every row (600 cap). |
| **Net worth chart** | Same monthly series (not latest-per-quarter). Sparse yearly manuals stay sparse — no invented months. |
| **Piggyback** | Every **today-as-of** asset/liability snapshot **appends** COMPUTED live Net. Drop the “register ≥ 1 calendar month stale **or** already today” gate. **Past as-of** still does not stamp. Unlock / envelope txs still do not. **Save net worth** unchanged. |

Home net-worth **reminder** still uses latest stored `as_of_date` + 1 calendar month (plaintext; not assigned month-end).

## Releases

One client train (cache-bust `STATIC_ASSET_VERSION`). Verify `docker build --target build`. Brad owns merge.

**Verify:** Dec 2 today-as-of investment update assigns to Nov 30 on value-over-time (November value and flow); seven piggyback rows collapse to one November table/chart point; a later today-as-of in the same month (e.g. Dec 26) piggybacks again and becomes December; past as-of does not piggyback; package succeeds.
