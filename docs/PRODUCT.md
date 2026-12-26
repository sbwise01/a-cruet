# A Cruet

**a-cruet** is a **personal financial management** application for a household. Envelope budgeting is still the transaction core — savings set aside by purpose, with deposits, withdrawals, transfers, and reports. The product also covers snapshot **asset and liability** tracking, a household **net worth** history (live Assets Net plus saved observations, including past year-end totals, optional 5-year sketch), **value over time** for snapshot items and groups, **investment performance** on opted-in assets (monthly value plus net contribution — not envelope transactions), and a household **investment gain over time** report (dollar gain, optional sketch).

The vision is unchanged and is the footer verse: *The wise store up choice food and olive oil, but fools gulp theirs down.* (Proverbs 21:20)

Locked feature and engineering decisions stay in the sections below. Public landing copy lives in `MarketingContent` and the README.

## Decisions

Product and technical decisions captured during requirements clarification. Each subsection is locked before moving to the next.

### 1. Identity & signup flow ✅ locked (2026-07-12)

#### Applicant journey

| Step | Decision |
|------|----------|
| 1 | **Public unauthenticated** signup page — no Keycloak account exists yet |
| 2 | Applicant submits profile + email |
| 3 | **a-cruet** sends **verification email** (app SMTP, not Keycloak) |
| 4 | After email verified, application is **queued for admin approval** |
| 5 | Pending applications stored in **Postgres as plaintext metadata** (name, email, status, etc.); ledger data is encrypted later |

#### Admin approval

| Step | Decision |
|------|----------|
| 6 | Admin reviews queue on the **admin hostname** |
| 7 | On approve, **a-cruet server**: calls **Keycloak Admin API** to create user in realm **`wise-k8s`** (or **re-enable** a leftover disabled user for the same email after offboard purge); sets **temporary password** via Admin API; creates initial **a-cruet data objects**; **emails** applicant a sign-in link. Live `acruet_user` for that email still blocks approve. |

#### Admin surface

| Item | Decision |
|------|----------|
| Hostname | **Separate hostname** for admin vs users |
| OIDC | **Same** `wise-k8s` realm and **same OIDC client** on both hosts |
| Authorization | **Keycloak realm role** (e.g. `a-cruet-admin`) checked server-side on admin hostname; non-admins blocked |

#### Keycloak implications (Phase 5, when app is deployed)

- **Confidential** OIDC client (server-side Tomcat sessions)
- Redirect URIs for **both** user and admin hostnames
- **Service account** (client credentials) for a-cruet → Keycloak Admin API (user provisioning on approve)
- Realm role **`a-cruet-admin`** for admin authorization
- **a-cruet SMTP** for verification + approval emails (separate from Keycloak SMTP)
- **No** Keycloak self-registration for applicants

### 2. Hostnames & OIDC ✅ locked (2026-07-12)

| Item | Decision |
|------|----------|
| User hostname | **`acruet.home.bradandmarsha.com`** |
| Admin hostname | **`acruet-admin.home.bradandmarsha.com`** (sibling under `home.bradandmarsha.com`) |
| OIDC client type | **Confidential** — client secret in k8s Secret; Tomcat server-side sessions |
| OIDC client ID | **`acruet`** |
| Redirect path | **`/auth/callback`** on both hostnames |
| Redirect URIs | `https://acruet.home.bradandmarsha.com/auth/callback`, `https://acruet-admin.home.bradandmarsha.com/auth/callback` |
| Admin API client | **Separate service account** — client ID **`acruet-admin`**, client credentials grant for user provisioning on approval |
| Deployment | **Two Tomcat deployments** — separate user and admin instances |
| User edge | **Public** — HTTPRoute `parentRefs` → `gateway-public` (same VIP as Plex, Keycloak, etc.; **`192.168.40.217`**, WAN TCP 443) |
| Admin edge | **Internal** — HTTPRoute `parentRefs` → `gateway-internal` (LAN VIP **`192.168.40.236`**) |
| wise-home-index | **Tiles for both** hostnames — user tile **public**; admin tile **private** (visible on index only from trusted/private network per wise-home-index rules) |
| Keycloak realm | **`wise-k8s`** @ `auth.home.bradandmarsha.com` |

### 3. Envelope encryption ✅ locked (2026-07-12; device unlock 2026-11-01)

Device unlock decisions live in [`DEVICE_UNLOCK.md`](DEVICE_UNLOCK.md). That file is locked with this section.

#### Encryption scope

| Item | Decision |
|------|----------|
| Encrypted (ciphertext only on server) | **All sensitive user data** — ledger account names, transaction memos, amounts, balances, report payloads |
| Plaintext metadata (server may store) | **Keycloak user ID**, record **UUIDs**, **created/updated timestamps**, record **type enums**, plus **operational counts** (ledger account count, transaction count, etc.) for abuse monitoring |
| Pending signup applications | **Plaintext metadata** (Section 1) — separate from ledger encryption |
| Admin visibility | **Operational metadata only** — admins never see decrypted ledger content; counts OK for abuse monitoring |

#### Envelope model

| Item | Decision |
|------|----------|
| Hierarchy | **One user KEK** (master key) → **one DEK** for all user ledger data |
| Key rotation | Re-wrap the **same DEK** with a new KEK — no full re-encryption of all records |
| Algorithms | **AES-256-GCM** for data; **AES-256-KW** or **RSA-OAEP** for DEK wrapping (Web Crypto) |

#### Client key management

| Item | Decision |
|------|----------|
| KEK derivation | **Passphrase-derived** — passphrase never sent to server |
| Recovery | **Mandatory v2 recovery file** at key creation (and after passphrase reset/rotate). File contains a random **recovery secret** (not memorized) plus recovery wrap — **file-only**, no separate recovery code |
| Forgot passphrase | **`/keys/forgot-passphrase`** — signed-in user uploads recovery file, sets new passphrase; new recovery file issued; ledger ciphertext unchanged. An unlocked session (device or passphrase) can also set a new passphrase on `/keys/rotate` without the old passphrase |
| Device unlock | Optional WebAuthn **platform** wrap of the same DEK (Touch ID / Face ID / Windows Hello). Not the Keycloak sign-in password. See [`DEVICE_UNLOCK.md`](DEVICE_UNLOCK.md) |
| Key loss | **Unrecoverable** if user loses **passphrase**, **recovery file**, and **every registered device** — admins cannot decrypt |
| Session unlock | Passphrase or a registered device unlocks the DEK for a **configurable idle timeout** (implementation default 30 min) |
| First-login gate | **Mandatory key creation** on first login — passphrase + recovery file before any ledger feature |
| Legacy v1 users | One-time **`/keys/enroll-recovery`** after deploy (passphrase required); v1 recovery files cannot reset a forgotten passphrase |

#### Reports

| Item | Decision |
|------|----------|
| CSV + stacked area chart | **100% client-side** — API returns ciphertext; browser decrypts, aggregates, renders/downloads |

### 4. Ledger model ✅ locked (2026-07-12)

#### Envelope semantics

| Item | Decision |
|------|----------|
| Model | **Pure envelope** — deposits split directly across 1+ envelopes; no separate "Ready to Assign" pool |
| Deposit rule | **100% allocation required** — sum of splits must equal deposit total in one step |
| Withdraw / transfer | **Warn on overspend** — allowed to drive negative envelope balance, with warning |
| Negative balances | **Allowed with warning** — not blocked |

#### Currency & amounts

| Item | Decision |
|------|----------|
| Currency | **USD only** (v1) |
| Storage | **Integer cents** in encrypted transaction payloads |

#### Ownership & scope

| Item | Decision |
|------|----------|
| v1 (shipped) | **Single-user** — one Keycloak user, one isolated ledger |
| v2 | **Shared household** — up to **5** Keycloak users share **one ledger** (Section 7) |

#### Accounts

| Item | Decision |
|------|----------|
| Limit | **100 accounts default** per **bundle** (Section 8). Household still has a rolled-up envelope count for admin monitoring; v1 per-user limit migrated to household on deploy |
| Removal | **Archive only** — account must be **zero balance** to archive; hidden from active list |

#### Transactions

| Item | Decision |
|------|----------|
| Immutability | **Append-only** — no edits/deletes; corrections via **reversing/adjustment** entries |
| Dates | **Both** — user-specified transaction date (default today) + system **created-at** (UTC) for audit |

### 5. Engineering & deployment ✅ locked (2026-07-12)

#### Build stack

| # | Item | Decision |
|---|------|----------|
| 32 | Java / Tomcat | **Java 17** + **Tomcat 10.1** — match `wise-home-index` (`maven.compiler.release=17`, `tomcat:10.1-jre17-temurin`) |
| 33 | Build system | **Maven** — multi-module project |
| 34 | Code structure | **Two WARs** (user + admin) + **shared library module(s)** for domain, API, and crypto client stubs |
| 35 | REST stack | **JAX-RS Jersey 3.x** on Tomcat — match `wise-home-index` (`jersey.version` 3.1.5) |
| 36 | Postgres | **Dedicated `acruet-cnpg`** cluster on wise-k8s — mirror `keycloak-cnpg` / `plex-cnpg` pattern |
| 37 | GitOps location | **Kustomize manifests in wise-k8s** — `iac/kustomize/acruet/`, `iac/kustomize/acruet-cnpg/`; app code in **a-cruet** repo |

#### Operations & deployment

| # | Item | Decision |
|---|------|----------|
| 38 | Outbound email | **Proton Mail SMTP submission** — `smtp.protonmail.ch:587`, **STARTTLS**, dedicated **SMTP token** (not mailbox password); sender **`noreply@bradandmarsha.com`**; SPF/DKIM/DMARC via existing Proton + Route53 setup |
| 39 | `acruet-cnpg` sizing (v1) | **3 instances**, **20Gi** per instance, **`csi-rbd-sc`** |
| 40 | Tomcat replicas (v1) | **2** user replicas, **1** admin replica |
| 41 | CI/CD | **GitHub Actions** in a-cruet repo (build WARs + container images, push to registry) + **Flux image automation** in wise-k8s (same pattern as `wise-home-index`) |
| 42 | Secrets management | **SOPS-encrypted secrets** in wise-k8s — SMTP token, OIDC client secret, DB credentials |

#### SMTP implementation notes

| Item | Detail |
|------|--------|
| Provider | Proton Mail — paid plan with `bradandmarsha.com` custom domain |
| Auth | Username = full sender address; password = per-app SMTP token (e.g. `a-cruet-wise-k8s`) |
| Java client | **Jakarta Mail** with SMTP properties from k8s Secret |
| Scope | **a-cruet app mail only** — verification + approval notices (Section 1); Keycloak SMTP separate |
| Dev (optional) | **Mailpit** in cluster for local/dev overlays — not used in production |

#### wise-k8s implications

- **`acruet-cnpg/`** — CNPG `Cluster` `acruet-db`, Postgres 17 image, 3 instances, 20Gi, `csi-rbd-sc`
- **`acruet/`** — two Tomcat Deployments (user + admin), HTTPRoutes (public user / internal admin per Section 2; TLS is platform `gateway-home-tls`), SOPS secrets for SMTP + OIDC
- **Flux** — `ImageRepository` / `ImagePolicy` / `ImageUpdateAutomation` per image (user WAR + admin WAR)
- **Egress** — pods must reach `smtp.protonmail.ch:587` (STARTTLS)

### 6. Admin & abuse ✅ locked (2026-07-12)

#### Signup application

| # | Item | Decision |
|---|------|----------|
| 43 | Applicant form fields | **Name**, **email**, **short reason/message**, **phone number**, **mailing address** — stored as plaintext metadata (Section 1) |
| 44 | Rejection | Admin rejects → **rejection email** sent; application marked **rejected**; **no** Keycloak user created |
| 45 | Re-apply rules | **7-day cooldown** after first rejection; if **rejected twice**, email is **permanently blocked** from re-applying (admin must unblock) |

#### Administrator management

| # | Item | Decision |
|---|------|----------|
| 46 | First admin bootstrap | **Manual** — assign **`a-cruet-admin`** realm role in Keycloak console for initial admin(s) |
| 47 | Grant/revoke admins | **Admin UI** — existing admin grants/revokes **`a-cruet-admin`** via app → **Keycloak Admin API** |
| 47a | Reset sign-in password | **Admin UI** — for provisioned users only: set Keycloak **temporary** sign-in password via Admin API; password **shown once** to the acting admin for out-of-band transfer (not emailed); user must change on next sign-in. **Does not** reset encryption passphrase / ledger access — recovery file flow unchanged |

#### User suspension

| # | Item | Decision |
|---|------|----------|
| 49 | Suspension mechanism | **Disable Keycloak login**; data untouched; **email** to user explaining suspension and **length in days** |
| 49b | Suspension duration | **Admin sets** number of days when suspending |
| 49c | End of suspension | **Auto-unsuspend** — app/CronJob re-enables Keycloak user when period ends |
| 49d | Manual unsuspend | **Admin UI** on user list — re-enable Keycloak and clear suspension **before** period ends; audited (same as auto-unsuspend) |

#### User offboarding

| # | Item | Decision |
|---|------|----------|
| 48 | Offboarding flow | Admin initiates offboard → **email** to user with **7-day** data-export window |
| 48a | Data export | User signs in during window → **client-side decrypted export** (CSV/JSON bundle) while key is unlocked |
| 48b | Purge trigger | After **export complete** or **7-day expiration** (whichever first) → **disable Keycloak user** + **purge a-cruet data** automatically — **no** further admin confirmation required. **Household:** purge **shared ledger** only when **last member** is removed; single-member offboard leaves ledger intact for remaining members (Section 7). The Keycloak account stays (disabled). A later approve for that email **re-enables** it and issues a new temporary password (Section 1 step 7). |
| 48c | Force remove | Admin user list **Force remove** while offboarding (including export-complete, waiting for cron). Skips the remaining 7-day window. Same purge as 48b. Confirm in UI. Audited. Not available for own account. |

#### Abuse prevention & monitoring

| # | Item | Decision |
|---|------|----------|
| 50 | Rate limiting | **Signup limits** (per IP/email) **+ per-user API rate limits** on write endpoints — exact thresholds at implementation (homelab-sensible defaults) |
| 51 | Audit logging | **Admin actions** logged in Postgres **+ per-user activity timestamps** (last login, last transaction activity) — no per-API-call log |
| 52 | Admin dashboard (v1) | **Approval queue** + **user list** with operational counts (accounts, transactions, last active) |
| 53 | Spam controls | **Email verification** + **manual admin approval** only — no CAPTCHA (homelab pragmatism) |

#### Cross-references (already locked elsewhere)

| Topic | Section |
|-------|---------|
| 100 account default limit per bundle; admin can raise | Section 4, Section 8 |
| Plaintext operational counts for abuse monitoring | Section 3 |
| Admins never see decrypted ledger content | Section 3 |
| Shared household ledger | Section 7 |
| Envelope bundles (isolated groups) | Section 8 |
| Snapshot assets and liabilities | Section 9 |

### 7. Shared household ✅ locked (2026-07-19)

Extends Section 4 (ledger ownership) and Section 3 (encryption). **Release:** app **2.0.0** when rollout Phase 12 ships.

#### Household model

| Item | Decision |
|------|----------|
| Scope | **One household ledger** — all members see the same bundles, envelopes, and transactions (Section 8) |
| Size cap | **5 members maximum** per household — **active members + pending invites** both count toward the cap |
| Solo users | Every provisioned user belongs to exactly **one** household; existing v1 users migrate to a **1-member** household (owner role) |
| Roles (v2) | **`owner`** (first member / migration default) and **`member`** — invite and offboard rules below |

#### Member invite

| Item | Decision |
|------|----------|
| Who invites | **Existing household member** from the **user app** (must have ledger **unlocked**) |
| Inviter input | **Email address only** in the UI — client-side crypto runs in the background while unlocked |
| Server stores | **Ciphertext invite payload only** (wrapped household DEK + KDF metadata) — same privacy model as `user_encryption_key` |
| Email | App sends invitee a **signup link** with a one-time token |
| Admin | **Separate step** — admin still **approves or rejects** the signup application; approval does **not** create a new solo ledger |
| Signup link | Application row references the invite; on approve, user is provisioned as a **household member** |

#### Encryption (household DEK)

| Item | Decision |
|------|----------|
| DEK | **One DEK per household** for all ledger ciphertext |
| Per member | Each member has **their own passphrase-derived KEK** and **their own recovery file**, each wrapping the **same DEK** |
| Join key setup | New member **does not** generate a fresh DEK — **household join** flow unwraps the invite payload, sets passphrase, stores `user_encryption_key`, issues recovery file |
| Key rotation | Member rotates **their** KEK only (re-wrap same DEK) — unchanged envelope model |
| Inviter crypto | While unlocked, inviter client generates invite wrap and POSTs ciphertext to server before email is sent |

#### Ledger & abuse metadata

| Item | Decision |
|------|----------|
| Ledger rows | Scoped by **`household_id`** (not per-user isolation) |
| Operational counts | **`ledger_account_count`**, **`transaction_count`**, **`ledger_account_limit`**, **`bundle_count`** on **household** |
| Write rate limits | Still **per Keycloak user** (abuse monitoring) |
| Activity timestamps | Still **per user** (`last_login_at`, `last_transaction_at`) |
| Admin UI | Show **household membership** on user list; approval queue shows when applicant **joins an existing household** |

#### Offboard & purge (household)

| Item | Decision |
|------|----------|
| Single member offboard | Remove **that member’s** Keycloak access, key wraps, and app user row; **shared ledger and other members unchanged** |
| Last member offboard | Same as v1 full purge — disable Keycloak + **purge household ledger data** when no members remain |
| Export window | Offboarded member may still export during the **7-day window** if they can sign in and unlock |

#### Cross-references

| Topic | Section |
|-------|---------|
| Signup + admin approval | Section 1 |
| Envelope semantics, append-only ledger | Section 4 |
| Recovery file / forgot-passphrase | Section 3 |
| Offboard email + export window | Section 6 (#48) |
| Envelope bundles | Section 8 |
| Snapshot assets and liabilities | Section 9 |

### 8. Envelope bundles ✅ locked (2026-10-18)

Extends Section 4 (ledger model) and Section 7 (household). **Release:** schema/API in app **3.0.0**; ledger UI and remaining surfaces follow on that major line.

#### Model

| Item | Decision |
|------|----------|
| Isolation | Each bundle is a **closed ledger** — deposits, withdrawals, and transfers stay **inside** the selected bundle. No cross-bundle transfer |
| Visibility | **All household members** see **all** bundles (same household DEK) |
| Default | Every household has one **default** bundle. Existing envelopes and transactions were backfilled onto it (`V11`). Omitted `bundleId` on the API still resolves to this bundle |
| Naming | Bundle names are **ciphertext**, same as envelope names. Flyway **cannot** write “Default”; the client names the default bundle **Default** on first unlock after migration |
| Rename | Names are **editable** (active bundles) |

#### Limits

| Item | Decision |
|------|----------|
| Active bundles | **10** per household. Archived bundles do not count |
| Envelopes | **100** per bundle (not 100 household-wide) |
| Archive | Archive **all active envelopes** in the bundle first. Cannot archive the **last** active bundle |

#### Reports, export, admin

| Item | Decision |
|------|----------|
| Reports | Transaction list and balance chart are scoped to the **currently selected** bundle |
| Offboard export | Client-side CSV/JSON includes **every** bundle (active and archived) |
| Admin | Operational **`bundle_count`** (active) on the user list — never decrypted names |

#### Cross-references

| Topic | Section |
|-------|---------|
| Envelope semantics, append-only txs | Section 4 |
| Household DEK / shared visibility | Section 7 |
| Offboard export window | Section 6 (#48a) |
| Abuse counts | Section 3, Section 6 (#52) |
| Snapshot assets and liabilities | Section 9 |

### 9. Assets and liabilities ✅ locked (2026-10-18)

Extends Section 4 (ledger is one asset class) and Section 7 (household). **Shipped.** Implementation plan: [`ASSETS.md`](ASSETS.md).

Envelopes remain a **transaction ledger**. This feature is a **snapshot register** for other assets and for liabilities (cars, 401k totals, auto loans, mortgages). It begins to turn a-cruet toward personal financial management without copying the envelope engine.

#### Model

| Item | Decision |
|------|----------|
| Valuation | **Snapshot only** — create an item, set a value and date, update infrequently. Keep a **history** of updates. No deposits, withdrawals, or transfers on the item. **No** link to envelope transactions in v1 |
| One value | Each item has a **single** current total. Investment accounts are one number (no holdings, tickers, or price feeds) |
| Kind | Plaintext enum **`ASSET`** or **`LIABILITY`** (same class of metadata as transaction type) |
| Sections | **Assets** and **Liabilities**. Enter liability amounts as **positive** balances owed |
| Envelope lines | Each **active** envelope bundle’s current total appears on the assets page as a **read-only** computed line (not a snapshot row). Archived bundles omitted |
| Current Net | Page may show Assets − Liabilities. That arithmetic is **part of this register**, not the net-worth history (Section 11) |
| Scope | **Household-wide** — all members see all items (same household DEK). **Not** nested under an envelope bundle |
| Naming / amounts | Ciphertext (name + USD cents in the snapshot payload) |
| Current value | Latest snapshot by user **as-of date**, then `created_at` |
| Updates | **Append** a snapshot — no edit or delete of past values |
| Archive | Hide an item (sold car, paid-off loan). No zero-balance rule. Snapshots remain for export |
| Active cap | **50** snapshot items per household (assets + liabilities). Envelope lines do not count |
| Currency / connections | **USD only**. No bank or brokerage connections |

#### Reports, export, admin, follow-ons

| Item | Decision |
|------|----------|
| Offboard export | Client-side CSV/JSON includes all positions and snapshots |
| Admin | Operational **`position_count`** (active) — never decrypted names or values |
| Assets-page Net | Live register arithmetic only. The net-worth **history** is Section 11 / [`NET_WORTH.md`](NET_WORTH.md) |

#### Cross-references

| Topic | Section |
|-------|---------|
| Envelope semantics, append-only txs | Section 4 |
| Envelope bundles (read-only cash lines) | Section 8 |
| Household DEK / shared visibility | Section 7 |
| Offboard export window | Section 6 (#48a) |
| Abuse counts | Section 3, Section 6 (#52) |
| Implementation plan | [`ASSETS.md`](ASSETS.md) |
| Asset groups | Section 12 |
| Investment tracking | Section 14 |

### 10. Quarterly asset reminders ✅ locked (2026-11-01)

Reminds household members to refresh snapshot asset and liability values. Shipped. Net-worth history is Section 11 (shipped).

| Item | Decision |
|------|----------|
| Cadence | Last **7 calendar days** of each quarter: **25–31 Mar**, **24–30 Jun**, **24–30 Sep**, **25–31 Dec** (local date in the browser) |
| Where | **Signed-in home** (`/`) after login or when returning to the launcher — not every inner page |
| Who | Linked users with encryption **key setup complete**. Unlinked / first-login key setup: no dialog |
| UI | Modal: short reminder + link to **`/assets`**. Buttons **Not now** and **Done** only |
| Not now | Hide until the **next local calendar day** still inside the window (or the next quarter) |
| Done | Hide until the **next quarter’s** window. Does not write a snapshot; user confirms they handled the review |
| Storage | **Browser `localStorage`**, keyed by signed-in email. Per browser / device. Server stores nothing |
| Detection | No auto-complete from snapshot writes. Admin app: none |
| Preview | `/?assetReminder=1` forces the dialog for UI review (still requires a linked account with key setup) |

#### Cross-references

| Topic | Section |
|-------|---------|
| Snapshot register | Section 9 |
| Household visibility | Section 7 |

### 11. Net worth register ✅ shipped (2026-11-01)

Household time series of **net-worth observations**. Complete. Former README To Do **#3**. Shipped plan: [`NET_WORTH.md`](NET_WORTH.md).

The Assets page **Net** line stays the live calculator (envelope totals + latest position snapshots − liabilities). It is not a history. Past years the user only recorded as a yearly total are **manual** observations. Going forward, the user **saves current** (computed) when they choose.

The server **cannot** cron-sum ciphertext. No silent monthly write.

| Item | Decision |
|------|----------|
| Model | Separate append-only **net-worth register** — not a fake asset/liability on `/assets` |
| Scope | **Household-wide** (same household DEK). Admin sees a **count** only |
| Row | Plaintext **`as_of_date`** + encrypted payload. No edit/delete of past rows |
| Payload | `{ netCents, source: MANUAL \| COMPUTED }`. Computed may also store `envelopeCents`, `assetCents`, `liabilityCents` |
| Manual / backfill | User enters **date + one total**. No invented line items. Solves year-end history without per-item snapshots |
| Save current | Client does the same math as the Assets Net line and POSTs **COMPUTED** (with breakdown). Button **next to Net** on `/assets` (unlocked). Allowed at will, including the same day |
| Reminder | On signed-in **home** (`/`) when the latest register **`as_of_date` is ≥ 1 calendar month old**, or there are **no rows**. Primary button **saves** a computed snapshot. **Not now** snoozes **7 local days** (`localStorage`). Preview `/?netWorthReminder=1` |
| Staleness | Latest **`as_of_date`**, not `created_at` (backfilling 31 Dec 2025 today still leaves current net unstamped) |
| Two dialogs | Quarterly assets reminder (§10) first; after it closes, show net-worth reminder if still stale |
| Periodic job | **None**. No opportunistic silent write on unlock. Follow-on piggyback (Section 15) is a **today-as-of** snapshot side effect (every such save appends), still not unlock and still not a server job |
| Chart | Plot **stored observations only**. No interpolated monthly points between yearly backfills. Follow-on (Section 15 / [`PERIOD_END.md`](PERIOD_END.md)): table and chart show **latest per assigned month** |
| Cap | **600** observations per household |
| Offboard | Client-side export includes all net-worth rows |
| Reconstruct past | **Do not** derive old year-end totals from today’s position list |

#### Cross-references

| Topic | Section |
|-------|---------|
| Live Assets Net / snapshot register | Section 9 |
| Quarterly line-item reminder | Section 10 |
| Household DEK | Section 7 |
| Shipped plan | [`NET_WORTH.md`](NET_WORTH.md) |
| Piggyback + 5-year sketch | Section 15 |

### 12. Asset groups ✅ locked (2026-11-05)

Household **labels** on snapshot items so later reports can scope **Investments**, **Autos**, and similar sets. Prerequisite for the value-over-time report (Section 13). Implementation plan: [`ASSETS.md`](ASSETS.md) releases 4–6.

Groups are **not** envelope bundles: they do not isolate a ledger and they do not change live Assets Net. Names are ciphertext. Membership is optional.

| Item | Decision |
|------|----------|
| Model | Separate `financial_position_group` table. `financial_position.group_id` nullable |
| Scope | **Household-wide** (same DEK). A group may contain assets and/or liabilities |
| Naming | Ciphertext. Household picks the words (Investments, Autos). **No** server enum. `/assets` client reserves **Envelopes / Savings** for envelope cash |
| Membership | **Optional**. Existing items stay ungrouped. No Flyway default group |
| Move | Change `group_id` only — does not append a valuation |
| Envelope lines | Read-only bundle totals **do not** join a group |
| Archive | Archive a group only after no **active** item still uses it |
| Active cap | **20** groups per household. Archived groups do not count |
| Admin | Operational **`position_group_count`** (active) — never decrypted names |
| Offboard | Export includes groups and each item’s group id |
| Follow-on | Value-over-time (Section 13) and investment performance (Section 14) filter by group. Investment gain over time (Section 16) does **not** |

#### Cross-references

| Topic | Section |
|-------|---------|
| Snapshot register | Section 9 |
| Envelope bundles (different: isolated ledgers) | Section 8 |
| Household DEK | Section 7 |
| Implementation plan | [`ASSETS.md`](ASSETS.md) |

### 13. Value over time ✅ locked (2026-11-07)

Client-side **value-over-time** chart of snapshot register history for one series: an **asset**, **asset group**, **liability**, or **liability group**. Not holdings, tickers, or investment performance. Shipped plan: [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md).

The net-worth report stays the household observation series (stored points only). This report resamples **item snapshots** to **assigned month-end** (7-day grace; [`PERIOD_END.md`](PERIOD_END.md)) and carries the last known value forward.

The server still never sees amounts. **Envelopes / Savings** is not on this dropdown.

| Item | Decision |
|------|----------|
| Series | One dropdown, four optgroups: asset, asset group, liability, liability group |
| Membership | **Current** members of that kind (regrouping rewrites the group chart’s past) |
| Mixed groups | Two entries when a group has both kinds |
| Chart | Assigned month-end points from first snapshot through the last elapsed month-end, **plus** the in-progress month-end if a snapshot already assigns to it; carry last value forward; no $0 before the first snapshot |
| X axis | Monthly ticks; **year** label each January |
| Table | Same monthly series |
| Storage | Existing `financial_position_snapshot` only — no new table |
| Path | `/reports/value-over-time` (unlocked). Hub tile on `/reports` |

#### Cross-references

| Topic | Section |
|-------|---------|
| Snapshot register | Section 9 |
| Asset groups | Section 12 |
| Net worth report (different series) | Section 11 |
| Investment performance (contribution + return) | Section 14 |
| Investment gain over time (dollar gain) | Section 16 |
| Implementation plan | [`VALUE_OVER_TIME.md`](VALUE_OVER_TIME.md) |
| Period-end grace | [`PERIOD_END.md`](PERIOD_END.md) |

### 14. Investment tracking and performance ✅ shipped (2026-11-07)

Monthly **performance** for snapshot **assets** the household opts in. Not envelope transactions (too much precision). Not holdings or tickers. Implementation plan: [`INVESTMENTS.md`](INVESTMENTS.md).

Value over time (Section 13) stays the dollar path. This feature adds a **net contribution** on each monthly update so the client can tell new money from gain or loss.

| Item | Decision |
|------|----------|
| Flag | Plaintext `investment` on `financial_position`, default false, **assets only**. Same class as `kind`. Existing items stay off |
| Set flag | Add-asset checkbox. Existing: row control, **not** the Update-value form |
| Monthly fields | Flagged: current value + **net contribution** (empty = 0). Unflagged: value only |
| Payload | Ciphertext `{ cents, flowCents? }`. Missing flow = 0 |
| Return | Simple monthly `(EMV − BMV − C) / BMV` when BMV > 0; chart is **trailing 12-month annualized** as `mean(r) × 12`. No compound-up of a short window. No Modified Dietz in v1 |
| Several updates in a month | Sum flows whose **assigned month-end** is that close; value from latest snapshot assigned on or before that month-end ([`PERIOD_END.md`](PERIOD_END.md)) |
| Report | `/reports/investment-performance`: flagged assets and groups with ≥1 flagged asset. Chart = trailing 12-month annualized %. Table = value, flow, monthly %, annualized % |
| Groups | Filter only. **Investments** is still a ciphertext label, not a server enum |
| Liabilities / envelopes | Never flagged. Not on this report |
| Storage | `V16` boolean column. No flow table. No envelope reuse |
| Admin | No extra count in v1 |

#### Cross-references

| Topic | Section |
|-------|---------|
| Snapshot register (one total, no trades) | Section 9 |
| Asset groups (filter, not type) | Section 12 |
| Value over time (dollar path) | Section 13 |
| Implementation plan | [`INVESTMENTS.md`](INVESTMENTS.md) |
| Period-end grace | [`PERIOD_END.md`](PERIOD_END.md) |
| Investment gain over time | Section 16 |
| Net-worth sketch (uses `flowCents`) | Section 15 |

### 15. Net worth piggyback + projection ✅ shipped (2026-11-07)

Follow-on to the shipped register (Section 11). Implementation: [`NET_WORTH_PROJECTION.md`](NET_WORTH_PROJECTION.md).

**Piggyback** (no investment flag): a position snapshot whose as-of is **today** **always appends** a COMPUTED net-worth row from live Net. Past statement dates do not stamp. Unlock and envelope txs do not stamp. **Append**, never replace. The **chart and table** show the **latest observation per assigned month** (7-day grace around month-end; [`PERIOD_END.md`](PERIOD_END.md)). Stored rows stay append-only (600 cap).

**Projection**: optional dashed **5-year** overlay on `/reports/net-worth` (chart only). Engine **B** — today’s live ingredients item-by-item, not a fit through saved net-worth points. Toggle **visible but locked** until **4 consecutive trailing quarters** of snapshots on an **investment** or a **paying-down** liability. Short title + quarter-by-quarter hint. *If this pace continued — not a prediction.* Depends on Section 14’s flag and `flowCents`. Revolving-credit brand: README To Do **#3**.

| Item | Decision |
|------|----------|
| Piggyback | Today-as-of asset **or** liability snapshot → **always** append COMPUTED |
| Not piggyback | Unlock, envelope tx, past as-of, locked session |
| Chart / table | Latest observation per **assigned month**. As-of within 7 days of a month-end counts as that close. Do not invent empty months |
| Engine | Item-by-item from live Net. Investments: median 4-quarter `C` and `r`. Non-investment assets and envelopes: freeze last. Liabilities: median 4-quarter dollar change; pay down if negative, freeze if not; floor $0 |
| Horizon | 5 years, 20 quarter-end steps. Join = live Net (gap after last stamp is OK). No register write to join |
| Overlay | Chart only, toggle off by default |
| Gate | 4 consecutive quarters in the trailing 12 months on a moving item, using **assigned month-end** for quarter membership. Year-end net-worth totals and frozen assets do not count |
| Sequence | One train with §14 and §16: [`REPORTING_QUEUE.md`](REPORTING_QUEUE.md) — schema, then all UI (including piggyback and both sketches), then export/docs |

#### Cross-references

| Topic | Section |
|-------|---------|
| Net worth register | Section 11 |
| Investment flag / `flowCents` | Section 14 |
| Investment gain sketch (household cousin) | Section 16 |
| Implementation plan | [`NET_WORTH_PROJECTION.md`](NET_WORTH_PROJECTION.md) |
| Period-end grace | [`PERIOD_END.md`](PERIOD_END.md) |

### 16. Investment gain over time ✅ shipped (2026-11-07)

Household **dollar gain** of opted-in investments. Implementation: [`INVESTMENT_GAIN.md`](INVESTMENT_GAIN.md).

Not percent (that is Section 14). Not account level (that is Section 13). **Household only**, no dropdown, **no groups**. An asset’s **first snapshot is principal, not gain** — a late backfill must not spike household income. After that, each item is `EMV − BMV − C`; household gain is the sum. Chart is **current combined principal × trailing 12-month annualized return** — the annual dollar income on that pile if you stopped contributing. Contributions change the pile, they are not income, and the line does not reset in January. Optional 5-year dash uses the **same investment return** as Section 15 with **C = 0**. Gate is 4 consecutive quarters on the **combined** flagged series. Drawdown / `incomeCents` later-scope.

| Item | Decision |
|------|----------|
| Path | `/reports/investment-gain`. Hub tile. Same UI release as Section 14 ([`REPORTING_QUEUE.md`](REPORTING_QUEUE.md) R2) |
| Series | All flagged assets. First snapshot is principal, not gain. No groups, no per-asset zoom |
| Chart | Principal × trailing annualized return, monthly axis, January year labels |
| Table | Month, gain, annualized gain; skip empty $0 months |
| Projection | Chart only, 5 years, C = 0, toggle off; join = last chart point; 4-quarter gate (any flagged snapshot’s **assigned month-end** counts for the quarter) |
| Name | **Investment gain over time** — not income |

#### Cross-references

| Topic | Section |
|-------|---------|
| Investment performance | Section 14 |
| Net-worth sketch | Section 15 |
| Value over time | Section 13 |
| Implementation plan | [`INVESTMENT_GAIN.md`](INVESTMENT_GAIN.md) |

## Product requirements

- Application running in Apache Tomcat written in the Java programming language
- Application operates on both server side and client side
- Client side consists of HTML and JavaScript delivered to a web browser which serves as the front end
- Server side consists of REST based API resources running on the Tomcat server
- The application's primary purpose is **personal financial management**: envelope budgeting (ledger accounts as savings categories such as christmas fund, vacation fund, health fund), snapshot asset and liability tracking, transaction and balance reporting, a household net worth history (live Assets Net plus saved observations, including past year-end totals; piggyback stamp and optional 5-year sketch), value-over-time charts of snapshot items and groups, investment performance on opted-in assets (monthly value plus net contribution; trailing 12-month annualized return), and a household investment-gain report (principal × trailing annualized return, optional sketch)
- The application will be integrated with auth.home.bradandmarsha.com for authentication of users of the application
- The application will store data in a cloud native postgres database instance
- The data stored by the application will be encrypted using client side encryption.  The web server will only receive data in encrypted form and store it in the database encrypted.
- The application will contain features to assist the user in creating their encryption key and storing it safely on their client device
- The encryption process will make use of envelope encryption, such that a user can easily rotate their encryption key and still access the data stored in the database without having to re-encrypt all of the data on key rotation.
- The application may be implemented as multiple web service to make code organization simpler
- The application will support different personas
  - The main persona will be users who manage their ledger accounts
  - An administrative persona will manage users
    - sign up approvals
    - usage and abuse monitoring
    - user offboarding
    - assignment of administrative users
- The application may implement different sub-domains for users vs administrators
- The application will support the following user workflows:
  - sign up
    - apply to use a-cruet
    - User to supply basic identifying information, and an email account for verification
    - Queues up a request to a-cruet product administrators to approve the application and create a user account for the users
  - sign in
    - authenticate with auth.home.bradandmarsha.com to use the a-cruet application
    - on successful authentication, user is directed to an a-cruet landing page
  - create or rotate encryption key
  - create ledger account
    - a user may have 1 to N ledger accounts
    - we may limit to 100 ledger accounts per envelope bundle to prevent abuse
    - a household may have up to 10 active envelope bundles (isolated ledgers; no cross-bundle transfer)
  - deposit funds
    - page will allow user to credit portions of the deposit to 1 or more ledger accounts
  - withdraw funds
    - page will allow user to debit portions of the withdraw to 1 or more ledger accounts
  - transfer funds
    - page will allow user to transfer funds from 1 ledger account to 1 or more other ledger accounts
  - create transaction report
    - user will specify date range
    - user will specify 1 or more or all ledger accounts for scope of report (within the selected bundle)
    - report will be CSV like
  - create balance over time report
    - user will specify date range
    - user will specify 1 or more or all ledger accounts for scope of report (within the selected bundle)
    - report will be a stacked area graph
  - rotate encryption key
  - update user credentials
  - invite a household member (existing member, unlocked session; email-only UI)
  - join a household on first login after invite (passphrase + recovery file; shared ledger)
  - track snapshot assets and liabilities (household-wide; infrequent value updates; history of snapshots; no envelope linkage)
    - assets page shows read-only envelope-bundle totals plus snapshot assets
    - liabilities are positive amounts owed
    - page may show current Assets − Liabilities (live); net-worth **history** is a separate register (Section 11)
    - limit 50 active snapshot items per household
    - optional household **asset groups** (ciphertext names such as Investments or Autos; assets and/or liabilities; not envelope bundles)
    - optional **investment** flag on a snapshot asset (plaintext; monthly net contribution in the snapshot ciphertext; not an envelope ledger)
  - quarterly reminder to update snapshot assets and liabilities (home modal on the last 7 days of Mar / Jun / Sep / Dec; Not now / Done)
  - net worth register (household; manual historical totals; save current from live Net; sign-in reminder when latest as-of is ≥ 1 month old)
  - value-over-time report for a snapshot asset, asset group, liability, or liability group (monthly axis; carry last value forward)
  - investment performance for opted-in snapshot assets (monthly value + net contribution; trailing 12-month annualized return; not envelope transactions)
  - net-worth piggyback: today-as-of position snapshot appends COMPUTED; net-worth chart/table latest per assigned month (7-day month-end grace); optional 5-year dashed sketch from live Net (4-quarter gate)
  - investment gain over time (all flagged assets summed; principal × trailing annualized return; optional 5-year sketch with C = 0)
- The application will support the following administrative workflows:
  - approve new user applications
  - assign administrators
  - reset Keycloak sign-in passwords (temporary; admin transfer)
  - suspend and unsuspend users (including manual early unsuspend)
  - monitor usage by user

Ask me questions to clarify the product requirements, the technical requirements, engineering principals, and hard constraints.
