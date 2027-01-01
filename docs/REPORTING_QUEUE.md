# Reporting queue (one three-release train)

**Status:** Shipped (2026-11-07). Covers PRODUCT §14–§16 in **one** schema / UI / docs split — the same breakdown as asset groups R4–R6.

Do **not** ship these as separate 3-release features. The only new schema in the queue is the investment flag; piggyback, charts, and sketches are client-side on existing rows.

| Release | What |
|---------|------|
| **1 Schema + API** | `V16` `financial_position.investment`. Positions JSON includes `investment`. Reject `true` on a liability. PUT can toggle without a snapshot. **`/assets` and reports unchanged** (everything stays unflagged). |
| **2 UI** | `/assets` Track as investment + **I** + contribution field. Today-as-of snapshot **piggyback** COMPUTED net worth. Net-worth **chart** latest-per-quarter. `/reports/investment-performance` and `/reports/investment-gain` shipped here, **retired 2027-01-01** (dollar split is value over time). Net-worth **5-year** toggle. Hub tiles. Cache-bust. |
| **3 Export, admin, docs** | Offboard `investment` + `flowCents`. README / marketing. PRODUCT §14–§16 shipped. No extra admin column. Do **not** close Flyway-strategy, bootstrap-admin, or credit-cards To Dos. |

Product rules stay in:

- [`INVESTMENTS.md`](INVESTMENTS.md) / §14
- [`NET_WORTH_PROJECTION.md`](NET_WORTH_PROJECTION.md) / §15
- [`INVESTMENT_GAIN.md`](INVESTMENT_GAIN.md) / §16

**Verify R1:** default `investment` false; liability rejected; PUT toggle without snapshot; `GET /positions` includes `investment`; `docker build --target build`. ✅ (2026-11-07)

**Verify R2:** flag a 401k and enter quarterly value + contribution; unflagged car has no contribution field; Net ignores flows; today snapshot appends COMPUTED when register is stale or already today; past as-of does not; net-worth chart one point per quarter; four quarters unlock the net-worth sketch; house marks do not unlock net-worth sketch; package succeeds. ✅ package + cluster UI (2026-11-07). Brad signed the investment reporting queue **done**. **Superseded display/piggyback:** [`PERIOD_END.md`](PERIOD_END.md) (2026-12-26) — assigned month-end + piggyback every today-as-of snapshot. **Retired 2027-01-01:** performance and gain pages; stacked split is [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md). **Sketch gate 2027-01-01:** toggle always on; incomplete items freeze ([`NET_WORTH_PROJECTION.md`](NET_WORTH_PROJECTION.md)).

**Verify R3:** offboard JSON has `investment` and `flowCents`; landing/README mention value over time and the net-worth sketch; admin `/users` still has no Investments column; package succeeds. ✅ package (2026-11-07; `docker build --target build`).

Brad owns commit/PR unless asked that turn.
