## 2026-12-09 — Authenticated hiring proposal submission (normal chat)

- Starting PR #14 HEAD `347545a751be37d58ad0bd0ead0b70e20cdb46d8` confirmed identical to supplied reference, no later commits at initial check. Historical PR CI run 47246902749 completed successfully. Git direct access failed: `Could not resolve host: github.com`; used GitHub connector, rechecked HEAD before each write.
- Functional commits `12e3316327f005fbb4ce31a5a0a1e5267cdb9abf` (server transaction), `3d9281d0b39a94c23c83946ca8d5fc310ade5e69` (unit regression), `81144e72fa1dc4e3bb7e1383027508ff7ad5159d` (gated HTTP route). Confirmed all three remote and ahead by 3 without divergence.
- New POST staff-hiring-request authenticates through existing Firebase bearer-token handler, validates active TEAM ownership, active verified staff binding, free staff (all four roles), current club funds, match lock, exact-cent salary/clause and 1–3 season duration. Private receipt binds terms and both identity revisions. Same request replays without creating duplicate offers. Submission changes neither employment nor balances. This is distinct from salary-increase approval.
- Isolated Node 22 test executed locally using reconstructed in-memory transaction harness and exact extracted document-ID validator: 4/4 tests passed. Both new source/test Git blob hashes match remote. Full repository, emulator and HTTP integration tests not run locally; PR workflow not yet returned for route commit at check. No production or gate changes.
- NEXT: implement secure acceptance/rejection and counteroffers using private hiring receipt, current identity revisions, live role/club state, exact-cent financial settlement and atomic idempotency. Add emulator and HTTP tests, wire client submission and decisions together; do not route live hiring through old direct writes in secure mode. Preserve original default-mode mechanics, including existing role replacement semantics, and mobile money input. Free-agent-only restriction on this new submission path requires explicit review of any legacy employed-staff recruitment flows before rollout.
- Public legacy Firestore write rules, source migration, secure hosted backend/credentials and full staging still block release. Estimate remains prior unverified ~75%; do not raise. Deadline 2026-12-15 remains high risk. No paid resources enabled, no deployment or version bump.

## 2026-12-03 — Real code delivery: verified director staff-request decisions (normal chat)

- Rechecked PR #14 initial HEAD `2431661`, latest source docs and workflow statuses before writing. Previous push/PR validation for that original HEAD both succeeded. There was no observed in-progress run on the starting HEAD; every subsequent file write rechecked the branch HEAD. The container still cannot resolve github.com to clone, so all changes were committed through the GitHub connector and the new emulator suite was added to GitHub Actions.
- Implemented in 13 sequential GitHub commits: `8581212` source UID/request ID in proposals; `9699c27` team/current salary in private receipt; `468f01b` authenticated director accept/reject transaction; `6564464` API route and recent-auth requirement; `af667c3` emulator regression file; `fd60c72` register integration suite; `517736b` secure match client; `6c9b2a2` App API/retry refs; `37575c3` route inbox accept/reject and retain unknown-retry keys; `d10c8f1` hide unsupported counteroffer UI in secure mode; `ec5db59` propagate secure inbox flag; `15da75e` server README; `ecb4194` migration inventory. This checkpoint is a further documentation commit.
- The server never executes client-provided salary or team IDs: it verifies an active TEAM binding, entity owner, private original staff proposal receipt, staff role and club, salary snapshot, active match lock and binding-revision-bound decision receipt. Raise changes current salary only; no-fine resignation releases the staff member; rejection changes only proposal status; retries are atomic/idempotent. A user-editable `serverCreated` flag is explicitly NOT proof. Legacy proposals without private provenance fail closed and require fresh authenticated submission.
- Test additions cover forged offers, outsider/staff attempts, tampered proposed salaries, stale salaries, club match locks, concurrent duplicate approvals, rejection without monetary effects, account-rebinding replay denial and no-fine release. The new integration suite is wired to `server/tests/firebase-integration.mjs`; no local emulator test was executed in this environment. GitHub Actions on prior test commit `fd60c72` was still in progress at the latest check (PR run 47246224380); the latest HEAD's push workflow was queued (run 47246526840). Do not claim passing until the latest workflow finishes; investigate failures and repair.
- **Unresolved critical blockers:** actual public Firestore legacy write rules and credentials, account/source-data migration and negative real-rule tests, secure Edge `match-api` deployment/keys, indexes/scheduler, staff hiring/counteroffers, weekly/season routines, national selections and hosted E2E. NEVER enable XP/economy or flip the production gate while these remain. Production not changed or reverified on this round; last documented version remains 2.9.11.
- Prior estimate remains approximately 75% implemented / 25% remaining, **not a measured publication readiness score**. Risk to the 2026-12-15 deadline remains high; next run must prioritize finishing/validating the new CI first, then secure hiring and legacy-source migration, not further status-only reporting.

## 2026-12-03 — Deadline 15 December, authenticated contract receipt replay protections

- Natan requests completion and verified publication by **2026-12-15**. Hourly normal-chat automation updated to prioritize real tested patches, secure deployment preparation and concrete blockers, with no Work dependency.
- Source commits: `1e41b99` binds TEAM dismissal receipt replay to current verified `authAccounts.revision`; `ad6ea26` binds staff-paid buyout receipt replay to the current verified staff account revision. Both store revision in private receipts and fail closed for legacy receipts lacking a revision; current identity/ownership checks remain in force. No contract or financial effects changed.
- Regression commits: `5b0f8e2` adds dismissal replay tests and `e3d7e44` adds staff buyout replay tests, checking changed binding revision and legacy receipt rejection without extra payments or mutations. Existing same-binding retries remain covered by the prior tests.
- Committed through GitHub connector directly because this execution container has no checkout and cannot resolve `github.com`. GitHub Actions validation started for `e3d7e44` (run 47104494572); it was **in progress at first check**, not yet proof of passing. Local unit/emulator/mobile/build tests were not run. Recheck CI after this checkpoint commit and fix any failures; do not merge on partial evidence.
- Supabase project `pyqmrzpgjepazitrjwpc` returned `ACTIVE_HEALTHY` on 2026-12-03; this does not mean `match-api` is deployed or production credentials/rules exist.
- Critical path before 15 Dec: (1) finish authenticated contract decisions and hiring plus all remaining protected economy/progression write paths, (2) migrate legacy access and source-data rules with negative authorization tests, (3) close weekly/season/national and end-to-end integration gaps, (4) deploy Firestore indexes and secure Edge backend/scheduler on free infrastructure, then frontend, only after staging validation. Preserve existing mechanics. Never enable XP or money writes under public legacy permissions.
- Release risk is **high** until source data protection, credentials and hosted E2E are demonstrably resolved; avoid promising a release without verification. Production version remains last documented 2.9.11, not newly verified on this run. No production deployment in this run.
- Estimate remains roughly **75% complete / 25% remaining**, unchanged by these narrow hardening commits. Review milestone feasibility at every hourly execution.

## 2026-11-15 — Staff proposal receipt bound to account revision (chat-normal automation)

- Commits `be0d8d2` and `407f0af`: staff-contract-request now records the verified authAccounts binding revision in its private receipt and requires the same revision for replay. This prevents an old request ID from being accepted after an account binding is reissued, while unchanged bindings still replay without duplicating an offer.
- Added a unit regression that creates an offer, increments the account revision and verifies the old receipt is rejected without creating another offer or changing stored data. Legacy receipts without a revision fail closed on replay; a new request ID can be submitted under a valid active binding.
- Changes were committed through the GitHub connector. Tests have not been executed in this run; verify GitHub Actions and the unit/emulator/mobile/build suites before merging. No production rules, secrets, economy, XP, gates, or deployment were changed.
- Authenticated director decisions and hiring, public legacy write restrictions, weekly/season/national jobs, source/account migration and secure deployment remain blockers. Approximate progress stays 75% / 25%.

## 2026-11-15 — CI browser smoke setup resilience (chat-normal automation)

- Commit `ef1508f` changes `.github/workflows/validate.yml`: gives `npm ci` a step ID and installs Chromium with `always() && steps.npm_dependencies.outcome == 'success'`. Previously a failing `npm test` skipped browser installation, while two `if: always()` smoke scripts still ran and failed due to missing Chromium, masking the root failure.
- The fix preserves unit/build/e2e gating and existing browser smoke coverage. It does not suppress unit test failures or mark a failing run green. Dependency installation must succeed before Chromium is provisioned.
- GitHub connector confirmed the workflow commit; CI results for this new commit must still be checked. Direct local clone was unavailable due to GitHub DNS resolution, so no local tests or hosted deployment were performed in this run.
- No gameplay, XP, Firestore rules, credentials, production data, feature gates or version changed. Prior CI success was reported for run 43730131897; the new workflow change needs its own verification. Public legacy writes, account migration, authenticated contract decisions/hiring, weekly/season/national jobs and hosted staging remain blockers. Estimate remains approximately 75% / 25%, not a measured release metric.

## 2026-11-15 — GitHub Actions regression triage (chat-normal automation)

- Inspected actual GitHub Actions run 43724491815 (commit b68786a): **288/289 unit tests passed**. The sole failure was an incorrectly double-escaped regex in the new salary display test; the displayed production string was correct. Fixed the assertion in commit `d350d9b` without changing server behavior.
- The same run's two browser smoke scripts failed because the prior `npm test` step stopped the workflow before `npx playwright install --with-deps chromium`; both browser steps use `if: always()` and consequently ran without Chromium installed. This is a downstream CI setup failure, not evidence of a UI regression. A green unit step should allow browser installation; confirm on the next Actions run.
- This is a tested-CI diagnosis and test-only correction, **not** a published feature or proof that the full suite now passes. Verify next run, including browser smoke and build, before implementing higher-risk contract decisions.
- No Firebase rules, Supabase secrets, production data, XP activation or release changed. Public legacy write vulnerabilities, account migration, contract decisions/hiring, weekly/season/national jobs and staging remain blockers. Keep approximate 75%/25% estimate unchanged.

## 2026-11-15 — Canonical persisted salary in staff raise proposals (chat-normal automation)

- Commit `96542cc` canonicalizes a validated existing staff salary to exact cents before writing `currentSalary`, comparing against the requested raise and rendering the proposal. Monetary descriptions now consistently show two decimal places. It does not change the staff salary document or settle contracts.
- Commit `ec7dc44` adds tests for a representational floating-point artifact in the stored salary, two-decimal display, no mutation of the source salary, and rejecting a raise that equals the current canonical cents.
- GitHub connector confirmed both commits in the feature branch. Tests were added but **not executed in this run**; run `node --test tests/unit/staff-contract-request.test.mjs`, full unit/emulator/mobile/build suites before merging. No production data/rules, credentials, backend gate or release changed.
- Public legacy writes, authenticated contract decisions/hiring, weekly/season jobs, national fixtures, secure hosted credentials and final staging remain blockers. Production remains unactivated; estimated completion unchanged at approximately 75% / 25%.

## 2026-11-15 — Canonical exact-cent staff proposal values (chat-normal automation)

- Commits `9061643` and `30a9f98` normalize accepted RAISE amounts to canonical two-decimal values before writing both the offer and the replay receipt. This avoids persisting floating-point sub-cent artifacts; RESIGN_REQ continues to store a null requested salary.
- Commit `f383e19` adds regression coverage for canonical persisted amounts, idempotent retries with equivalent exact-cent values, and null amicable-release receipts.
- The existing request validation, verified identity, ownership, transaction and disabled production gates remain in place. This does not migrate director decisions or protect legacy public offer writes.
- GitHub connector confirmed commits; tests are **not executed** in this run because this container cannot resolve github.com to clone the repository. Run `node --test tests/unit/staff-contract-request.test.mjs` and the full unit/emulator/mobile/build suites before merging.
- No backend activation, database migration or release. Production remains gated at the last confirmed 2.9.11; estimated completion remains 75% / 25% pending.
- Next: authenticated contract decisions/hiring and public legacy write protections, then weekly/season jobs and national fixtures.

## 2026-11-15 — Staff contract proposal role labels (chat-normal automation)

- Commit `f25ab6d` fixes the proposal description to identify COACH/DOCTOR/SCOUT/ASSISTANT as técnico/médico/olheiro/auxiliar, instead of incorrectly describing every profession as técnico. Both RAISE and RESIGN_REQ keep their existing offer types, fields, authorization, receipt/idempotency and financial behavior.
- Commit `9198443` adds a role-by-kind regression matrix (four roles × two request kinds). No change to production gates or database rules.
- GitHub connector wrote both files successfully. Tests **not executed** in this run: the container cannot resolve github.com to clone the repository; run `node --test tests/unit/staff-contract-request.test.mjs`, the full unit suite, Firebase emulator suite and secure client build in a connected runner before merge.
- This is a small correctness fix, not a release-blocker resolution. Production remains gated at 2.9.11; estimate remains roughly 75% done / 25% outstanding. Next prioritize authenticated contract decisions and hiring, public legacy write protections, weekly/season jobs and national matches.

## 2026-11-15 — Contract request replay after employment changes (chat-normal automation)

- Commits `1da3bc4` and `9c2b85a`: authenticated, same-owner retries now recover the original staff-contract request receipt even if the staff member has since been dismissed, their salary changed, or their staff type changed. Previously the staff ACTIVE/type guard ran before receipt lookup, so a successfully committed proposal could appear failed on a later network retry.
- Existing account activation, binding revision, ownership and receipt payload checks remain before replay. New regression tests cover post-request dismissal, salary/type changes, revoked accounts and ownership transfers; no second offer or financial mutation should occur.
- The regression tests were committed but **not executed in this run** (the connector exposes no checkout/runner, and direct GitHub network access from the local container failed DNS resolution). Next: execute `node --test tests/unit/staff-contract-request.test.mjs`, the full suite, emulator and mobile integration in a connected runner.
- No backend/frontend deployment, production credential/rules migration, or XP activation. Production remains gated and should not be published based on this patch.

## 2026-11-15 — Staff raise persisted-salary validation (chat-normal automation)

- Commits `211cd1e` and `f445d1f` reject corrupt persisted salary values (NaN, Infinity, negative, fractional-cent or unsafe integer cents) before creating a staff raise proposal, and add focused regression cases. This prevents malformed salary descriptions/offers from entering the contract workflow.
- Source and regression test committed to `feature/automatic-match-records`, PR #14. GitHub Actions returned no pull-request workflow runs for `f445d1f`; tests have **not** been executed in this automation run. Run `node --test tests/unit/staff-contract-request.test.mjs` and the full suite in a checkout before merging.
- This change does **not** complete staff contract decision/hiring migration, source-field rules, or deployment. Production remains gated; do not enable automatic XP or publish based on this patch.

# Automatic matches — implementation checkpoint

Status: development only; not released. Production remains 2.9.11.
Base production commit: c1bf3866a99011be0a34e76db19343666ed2fb02.

## Authenticated staff contract proposal submission — 2026-11-14

- Verified clean workspace and unchanged remote 7e69614; no competing process.
  Previous GitHub checks 43540060480 and 43540054974 passed.
- Migrated RAISE and RESIGN_REQ submission to staff-contract-request. Verified
  staff binding/ownership, current active club/profile and match lock determine
  authoritative sender/recipient/names/current salary. Raises require positive
  exact-cent amount above current salary; resignation requires null salary.
- Proposal and private replay receipt commit atomically; concurrent same-request
  submissions create one offer. No contract, salary or balance changes at submission.
  Existing offer shapes are preserved. Separate request IDs remain separate offers.
- Secure action bypasses legacy writes and stale browser club lookup. Lost-response
  retry retains the same request; explicit validation 409 clears it for correction.
  Generic internal failures retain the request because their outcome may be unknown.
- 281 unit tests, full Auth/Firestore emulator suite, mobile browser lost-response
  retry/rejected-request renewal and secure build pass; diff whitespace clean.
- Not deployed. Director decisions, hiring, wider economy, weekly/season/national,
  account/source/rules migration and secure deployment remain release blockers.
  serverCreated is metadata, never authorization under the current public rules.
  Production data, rules, gates and version unchanged. Estimate remains approximate
  75% complete / 25% remaining. Check this commit's GitHub CI after push.

## Authenticated staff-paid buyout — 2026-11-14

- Resumed local work against unchanged remote 84be907; prior GitHub checks
  43534181965 and 43534005796 succeeded. No competing writer found.
- Added staff-buyout-review/staff-buyout for verified COACH/DOCTOR/SCOUT/ASSISTANT.
  Server derives current club and fine (explicit clause, otherwise ten salaries),
  checks ownership, active profiles, match lock and exact-cent balances. Client
  cannot select another staff member or supply financial amounts.
- Quote binds current contract and balances. Changed conditions return 409 with
  no writes; staff debit, club credit, contract release and private audit receipt
  commit atomically. Concurrent requests pay once; retry after release replays.
- Secure client retains the same request after uncertain network errors and
  requires fresh review after explicit 409. Legacy mode remains unchanged.
- Validation: 278 unit tests, full Auth/Firestore emulator suite, browser retry
  and stale-review renewal checks, secure build and diff whitespace check pass.
- Still development only: public legacy source writes are not protected by these
  endpoints. No production data, rules, gates or version changed. Next: hiring,
  raises/negotiated departure, wider economy, weekly/season/national operations,
  account/source/rules migration, secure configuration and deployment.
- Estimate remains approximately 75% complete / 25% remaining; not a measured
  release metric. Check GitHub CI for this commit after push.

## Reviewed atomic staff dismissal — 2026-11-13

- Verified remote b1e559f and clean workspace; no competing process. Prior GitHub
  checks 43526536693 and 43526525992 passed.
- Added staff-dismiss-review/staff-dismiss for verified TEAM owner and current
  same-club COACH/DOCTOR/SCOUT/ASSISTANT. Server derives four-salary fine, checks
  current funds and team match lock; review returns fine/name/affordability with
  quote bound to current salary, contract and balances, not raw financial data.
- Execute takes IDs/quote only. Changed state returns 409 with no writes. Team
  debit, staff credit, FREE assignment, zero contract, salary reset to 2500 and
  private audited receipt commit atomically. Retry after release replays the same
  result without payment; a new request cannot dismiss an already freed staff.
- Secure handleFireCoach confirms server-reviewed terms, retains uncertain request
  and quote after network errors, clears review only on explicit stale-state 409.
  Legacy mode unchanged. This is not protection against public source mutations.
- 274 unit tests, full Auth/Firestore emulator, mobile browser retry/stale-review
  renewal and secure build pass. Covers all staff roles, exact-cent payments,
  ownership/locks/forged fine, concurrent requests, changed financial conditions.
- Estimate remains about 75% complete / 25% remaining. Next contract paths: buyout,
  hiring, raise and negotiated departure; then wider economy, weekly/season/national,
  source/account/rules migration and deployment. No live rules/data/gates changed.
  Update NOT published. Check new GitHub CI after push.

## Authenticated product deletion — 2026-11-13

- Resumed preserved uncommitted deletion work and confirmed completed logs. Remote
  5655552 unchanged; no competing process. Prior GitHub checks 43482539864 and
  43482527778 succeeded.
- Added product-delete for verified active COMPANY owner and admin-product-delete
  for owner ADM or active companies-permission ADM. Administrative route requires
  recent authentication. Request accepts only requestId/productId; company/role
  payload injection is rejected and authorization is checked even on replay.
- Product deletion and private audit receipt commit atomically, retaining actor,
  timestamp and removed product company/name/stock. No refund or purchased inventory
  removal. Replays are safe; another product cannot reuse the request. Deleted
  catalog cannot be restored by a stale restock or bought by stale checkout.
- Both company and shopping deletion entry points use the authenticated action in
  secure mode, preserving uncertain request IDs. Legacy behavior remains available
  only in default mode; this routing does not protect publicly writable source data.
- 270 unit tests, full real Auth/Firestore integration, browser lost-response retry
  and secure build pass. Covers ownership, ADM permission/revocation/recent login,
  repeated deletion, existing inventory, no refunds and rejected stale operations.
- Estimate remains approximately 75% / 25%. Next: remaining legacy catalog/profile
  writes and source rules, employment/contracts and economy, weekly/season/national
  integration, account/inventory migration and secure backend/frontend deployment.
  No live data/rules/gates changed. Update NOT published; check new CI after push.

## Atomic COMPANY manufacturing — 2026-11-13

- Verified remote fc2a1e3 and clean workspace; prior GitHub checks 43472379505 and
  43472365871 passed. No competing local process detected.
- Added manufacture with verified COMPANY binding/entity ownership and current
  active company. Server derives getProdCost, enforces existing power 0–100,
  quantity 1–200, price floor, exact-cent funds and product ownership. Current
  stock increments atomically; browser cannot supply final stock, cost or company.
- Debit, product, launch/promotion news and private replay receipt commit together.
  Category/power cannot change while existing stock remains: sell it out or create
  another product, preventing unpaid upgrades to cheaply manufactured units.
- Secure CompanyDashboard sends quantity, waits for confirmed result and retains
  identical requests/forms after network uncertainty; skips legacy separate debit
  and save calls. Default behavior unchanged. Compressed photos supported with
  bounded 600KB route body / 500K-character image; other routes retain 8KB limit.
- 264 unit tests, real Auth/Firestore full integration, browser company-form retry
  and secure build pass. After image-limit adjustment, HTTP unit checks and targeted
  real emulator manufacturing with >8KB image and oversized-body rejection pass.
- Estimate remains approximately 75% / 25%. Next: product deletion and remaining
  legacy product actions/source rules, employment/economy, weekly/season/national
  integration, account/inventory migration, credentials/indexes/scheduler/deployment.
  No production gates/data/rules/deployments changed. Update NOT published; check
  new GitHub CI after push.

## Purchase TEAM binding regression fixed — 2026-11-13

- Resumed preserved uncommitted fix; remote 0c64fdd unchanged and no concurrent
  process. Previous GitHub runs 43452151368/43452140912 succeeded.
- Found and corrected backend purchase using legacy UI role USER instead of the
  actual authAccounts TEAM role. resolveGameAccount maps TEAM to USER only for the
  client. Purchase now accepts verified TEAM and rejects fabricated USER bindings.
- Strengthened integration test to create a club binding through actual account-bind
  using owner authentication, then sign in as that club and purchase concurrently.
  Checks team match lock, exact cents, once-only debit/stock and TEAM inventory type.
  Unit fixtures corrected to match the real schema; 260 unit tests pass and full
  Auth/Firestore emulator completes successfully. No frontend changes in this fix.
- Product audit found CompanyDashboard debits production directly before calling
  onSaveProd without awaiting, while saveProduct separately writes absolute stock
  and emits news. Next: authenticated atomic COMPANY manufacturing using getProdCost,
  enforce existing 0–100 power and price floor, examine upgrading existing stock
  effects, migrate deletion/product ownership and protect catalog source fields.
- Estimate remains about 75% / 25%. Employment/economy, weekly/season/national,
  account/source rules and secure deployment still pending. No live gates/data/rules
  changed. Update NOT published. Check new CI after push.

## Authenticated atomic purchases and gifts — 2026-11-13

- Remote 98370e1 and clean workspace verified before edits; prior GitHub checks
  43443795399/43443785037 succeeded. No competing local process detected.
- Added purchase endpoint with verified USER/PLAYER/staff binding and ownership.
  Current account, product/seller, recipient, exact-cent balances/expected price,
  stock and applicable match locks are checked transactionally. No client-provided
  rewards, buyer role or product effects accepted. Changed price refuses purchase.
- Debit, seller credit, stock, canonical sale, gift fame/tracker/news and private
  receipt are atomic. Same receipt returns the original sale; different details
  cannot reuse a key. Preserves seven gifts/day with Brazil server day and legacy
  date compatibility, gift immediate fame and ordinary luxury-use behavior.
- New items include buyerType; equip/consume reject incompatible typed ownership
  even if different collections share an entity ID. Old untyped inventory still
  needs source migration. Secure buy action keeps uncertain request IDs and sends
  only IDs/expected price; default production flow unchanged.
- 259 unit tests pass, including exact cents, all six buyer roles, gifts/self-gifts,
  daily limit, concurrent stock/payment, typed-item collision and no-write denial.
  Full real Auth/Firestore emulator, browser retry harness and secure build pass.
- Estimate stays about 75% complete / 25% remaining. Next: protect product editing
  and legacy inventory/source fields, employment/finance, weekly/season/national
  paths, account/rules migration, secure credentials/indexes/scheduler/deployment.
  Purchase validation alone cannot trust publicly editable product data. No live
  data/rules/gates/deployment changed. Update NOT published; check new CI after push.

## Atomic coach training and study — 2026-11-13

- Remote c9b42ba and clean workspace verified before edits; no competing process.
  Previous GitHub checks 43432533243/43432524796 passed.
- Added coach-training with verified COACH binding/ownership, current profile and
  club, same-club 1–5 unique players, server catalog focus, and team/player locks.
  STUDY requires no players and preserves free coach access. Client cannot supply
  rewards, attributes, energy or perk values. Server resolves learned perk IDs
  against catalog, deduplicating IDs instead of trusting stored effect payloads.
- Preserves CT/affinity/equipment, synergy/youth/critical bonuses, attribute cap,
  1% injury (15 energy, equipment retained), ordinary 25 player energy with perk,
  20 coach energy per session, skipped injured/exhausted players, 30-energy study,
  coach XP/level/perk/affinity progression and position learning/deferred boosts.
- One transaction commits coach/players, consumed equipped snapshots, ten-entry
  club log and private receipt. Random draws stable across DB retries; same request
  replays, changed selection/focus denied. Training does not delete arbitrary sales
  using embedded equipped IDs. Secure UI retains uncertain request and selection.
- 252 unit tests pass, including combined bonuses/critical, injury, learned/partial
  positions, cap, study, concurrent retries/energy and no-write rejection. Full
  Auth/Firestore emulator, browser lost-response harness and secure build pass.
- Estimate revised to about 75% complete / 25% remaining, effort estimate only.
  Next blockers: purchases/provenance and employment/economy, weekly/season and
  national result integration, source/account migration and restrictive rules,
  credentials/indexes/scheduler and deployment. Existing public source writes mean
  this is NOT ready to activate. No production data/rules/gates/deployments changed.
  Check new GitHub CI after push. Production update NOT published.

## Authenticated staff consumables — 2026-11-13

- Remote 21d37f5 and clean workspace checked before edits; no competing process.
  Prior GitHub checks 43423644770/43423634491 succeeded.
- Added staff-consume with server-derived COACH/DOCTOR/SCOUT/ASSISTANT identity,
  matching active users profile and ownership, active club/match lock checks,
  canonical owned inventory and separate role-bound retry receipts. Payload only
  requestId/itemId; role/power/energy cannot be supplied by the browser.
- Reuses the tested daily toxicity transaction while preserving distinct staff
  rules: absent energy defaults to 100, full energy blocks before risk effects,
  sickness and vomiting zero energy without player injury/mood changes. Existing
  energy/SAUDE/CONSUMIVEL categories and free staff access retained.
- Secure handleCoachUseItem uses API and preserves uncertain request IDs; it only
  removes inventory after confirmation. Default production flow unchanged.
- 245 unit tests, browser lost-response retry harness, secure build and full real
  Auth/Firestore emulator pass. Includes all four staff roles, changed-role receipt
  rejection, foreign items, forged values, locks and concurrent once-only use.
- Approximate estimate remains 74% / 26%. Next: coach training and secure purchase
  provenance, then employment/economy, weekly/season/national paths, account/source
  migration and restrictive rules, credentials/indexes/scheduler/deployment.
  Source writes remain insecure: no production gates/rules/data/deployment changed.
  Check new GitHub CI after push. Update is NOT published.

## Authenticated player consumables — 2026-11-13

- Recovered uncommitted consumable work and verified remote 1b581ee unchanged;
  no concurrent process. Prior GitHub runs 43393420408/43393414081 passed.
- Added consume-item: verified PLAYER identity/ownership, active player/club,
  match locks, owned sale, SAUDE/CONSUMIVEL category and valid canonical power.
  Request carries only requestId/itemId. Inventory deletion, energy/toxicity,
  injury/mood and private receipt commit atomically. Replays never reroll effects.
- Preserves existing 40% sickness on third daily use, 95% vomiting on fourth+,
  energy cap, full-energy refusal on ordinary success, intoxication consumption
  block and injury shape. RNG is fixed across transaction retries. Brazil day
  comes from server time; legacy Date.toDateString dates are recognized during
  migration. Does not change injury recovery/season processing yet.
- Secure client retains ambiguous request IDs, uses canonical response messages
  and removes inventory only after confirmation. Default production path unchanged.
- 241 unit tests pass, including probabilities, midnight boundary, legacy dates,
  no-write rejection and competing different items sharing daily toxicity count.
  Full Auth/Firestore integration passes real-token concurrent consumption and
  forged/foreign-item/lock rejection. Browser retry harness and secure build pass.
- Estimate stays 74% / 26% (approximate). Purchase provenance, staff consumables,
  coach training, employment/finance, weekly/season/national flows, source/account
  migration, restrictive rules and deployment remain. No live rules, data or gates
  changed; production update NOT published. Next CI check after this commit push.

## Atomic owned equipment — 2026-11-13

- Remote HEAD 8812ef0 and clean local tree checked before changes. Prior GitHub
  runs 43384924489 and 43384916726 succeeded. No concurrent process detected.
- Added equip-item accepting only requestId/itemId. Verified PLAYER binding and
  entity owner resolve the subject; active profile, current club/player locks,
  owned sale, CHUTEIRA/LUVAS category and canonical integer power are required.
- Stored sale supplies the equipped snapshot. Delete sale, replace equipment and
  save private receipt atomically; preserves existing replacement without refund.
  Repeated requests cannot duplicate equipment, and replay after training does
  not restore the already-consumed snapshot. Different simultaneous requests
  cannot consume the same inventory entry twice. Foreign sales remain untouched.
- Secure action sends no player/reward/item metadata, retains uncertain requests,
  and removes the inventory entry only after API confirmation. Normal mode unchanged.
- 235 unit tests pass, including equip-to-training lifecycle and concurrency.
  Full Auth/Firestore emulator passes with real-token route, forged/foreign item
  rejection, match lock and simultaneous retry. Browser harness validates lost
  response retry with identical ID, canonical name and no direct DB access.
  Secure build and diff checks pass. Check new GitHub CI after push.
- Important boundary: stored sale ownership is verified, but source sales/products
  and equippedItem remain publicly mutable in legacy rules. Secure purchase and
  source-field/account migration are still required; no production gates enabled.
- Estimate remains 74% complete / 26% remaining (approximate). Next: coach training,
  consumables, purchases/employment/economy, weekly/season/national integration,
  account/source rules, secure server configuration, indexes/scheduler/deployment.
  No live data/rules/deployment modified; update is NOT published.

## Authenticated individual training — 2026-11-13

- Verified remote c630b39 and clean workspace; main remains c1bf386 / 2.9.11.
  Prior full GitHub runs 43378541135 and 43378532975 succeeded. No concurrent
  branch update or production activation.
- Added solo-training accepting requestId/type only. Verified PLAYER binding and
  ownership resolve the subject; client player IDs/rewards/attributes are denied.
  Current active profile, energy, injury, team and player match locks are checked
  transactionally. Free players retain individual training access.
- Preserves ten training focuses, 2% light-injury risk (20 energy, no XP/equipment
  consumption), otherwise 35 energy, 8–15 base XP plus equipped percentage bonus,
  15% growth per unique focused attribute capped at 99 and shared overall formula.
  XP/energy/attributes/equipment/log and private receipt commit together; retries
  cannot reroll or repeat rewards, concurrent requests cannot overspend energy.
- Equipping already removes a sales item. Training now consumes only the equipped
  snapshot and never deletes a sales record using its embedded ID. Tests preserve
  an unrelated sale with that ID. Equipped power is validated from the current
  player document, not input, but equipment provenance/source-field protection
  still depends on the pending equip/inventory migration and restrictive rules.
- Secure player action uses API and retains uncertain request/type, no client
  player identity. Default mode is unchanged. 231 unit tests, browser action
  failure/retry test and secure build pass. Full Auth/Firestore emulator passes,
  including real-token training, forged rewards/locks and simultaneous retry with
  one energy/XP/equipment effect. Check the new GitHub CI after push.
- Estimate stays 74% / 26%, approximate. Next: coach training, equip/consume and
  marketplace inventory provenance, employment/economy, weekly/season/national
  integration, account/source migration, credentials/indexes/scheduler/deployment.
  No live rules/data/gates changed; not ready for publication.

## Server surgery review and atomic execution — 2026-11-13

- Resumed preserved uncommitted surgery code after interruption. Remote cf50d4a
  remained unchanged; no competing process or branch update. Prior full GitHub
  runs 43358669916 and 43358663435 passed. Main remains c1bf386 / 2.9.11.
- Added surgery-review/surgery-execute with verified DOCTOR binding, ownership,
  employment, active club, same-club injured patient and team/player match locks.
  Review returns canonical procedures, cost, chance, fee and affordability with
  a quote hash tied to sporting/financial source state. Execute accepts IDs,
  requestId and quote only. Changed quote/affordability yields 409 with no writes.
- One transaction debits hospitalFund before player balance, charges 40 energy,
  applies injury/progression/donors/mood, pays success-only fee, appends bounded
  team log, emits failure news when appropriate and saves a private receipt.
  Existing +50 success XP / -20 failure XP floor, level/perks, cold-blood behavior
  and catalog procedure effects are preserved. Currency mutations use cents.
  Same receipt returns original outcome; competing distinct requests cannot
  reuse a changed source state. Random draw remains stable across DB retries.
- Secure DoctorDashboard reviews server facts before procedure confirmation;
  unknown network failure retains request/quote and retries it. Explicit 409
  clears stale review and requires another review/confirmation on next attempt.
  Default mode retains legacy surgery. Source-field rules are still unprotected;
  this development flow is not safe for production activation yet.
- 227 unit tests pass (success/failure/cold blood/funds/fees/stale state/concurrency
  and adapter ambiguity). Full real Auth/Firestore emulator passes, including
  simultaneous surgery and 409 with no mutation. Mobile dashboard harness passes
  lost response reuse and explicit stale-review renewal with no direct DB writes.
  Secure build passes; new GitHub CI awaits pushed commit.
- Estimate now 74% complete / 26% remaining, approximate effort only. Next blockers:
  coach/solo training and inventory/equipment consumption, employment/economy,
  weekly/season/national paths, full source-data/account migration, production
  credentials, indexes and scheduler. No live rules/data/gates changed.

## Shared surgery policy and accurate displayed cost — 2026-11-13

- Verified clean workspace, remote bdb04ca and unchanged main c1bf386 (2.9.11).
  Full GitHub runs 43352100602 and 43352095299 succeeded for prior evaluation.
- Extracted the five existing procedures into src/medical/surgery-policy.js, with
  category matching, level/fatigue/golden-hands chance, discount, best team/player
  coverage, fees, healing bonus and cold-blood penalty. DoctorDashboard now uses
  this one policy instead of duplicated calculations. Existing outcomes/writes
  remain in the legacy action; surgery has NOT been moved to a trusted API yet.
- Procedure selection now shows actual cost after health-plan coverage. Previously
  its displayed amount omitted coverage even though the later charge applied it.
  Payable amount rounds once to cents using decimal rational arithmetic; a test
  exposed and fixed binary floating-point error at a half-cent boundary.
  Invalid coverage/energy/level and incompatible procedures fail before charging.
- 222 unit tests pass, covering all catalog categories/procedures, discount plus
  coverage, fee basis, fatigue/skill chance and cent rounding. Mobile harness
  confirms 270.000 quoted for discounted arthroscopy with 80% coverage and no DB
  write on cancellation. Secure build passes. No new emulator mutation test was
  required for this policy/UI-only change; server surgery remains outstanding.
- Estimate remains 73% / 27%. Next: server quote/review and receipt-backed surgery
  transaction, verifying doctor identity/club/patient/locks and source revisions;
  debit hospitalFund before balance, pay fees only on success, apply doctor XP,
  injury/mood/donors/logs and failure news atomically. Preserve surgery outcomes:
  success +50 XP/fee, failure -20 XP floor zero, both cost 40 energy and charge
  patient; COLD_BLOOD prevents extra injury and failure news. Public source-field
  rules and wider training/economy/season/auth/deployment blockers still apply.

## Transactional medical evaluation — 2026-11-12

- Verified remote 1cdb839 and clean workspace before editing; main remains
  c1bf386 / production 2.9.11. Prior full GitHub runs 43344557376 and
  43344552090 succeeded. No concurrent branch change, activation or deployment.
- Added medical-evaluate accepting only requestId/playerId. Verified active DOCTOR
  binding/ownership, current employment, active club, same-club injured player,
  team/player match locks and current staff progression are checked in one
  transaction. Invalid or already recovered patients cannot generate staff XP.
- Preserved cost 10 (FAST_DIAGNOSIS 5), +5 staff XP, level/perk progression and
  light-injury success probability 0.2 + level*0.02. Moderate/severe/extreme
  catalog injuries cannot heal through evaluation. Legacy noncatalog named
  injuries retain the existing light-category fallback. A successful evaluation
  removes only injury and resets recoveryLeft; other player fields are preserved.
- Receipt under serverConfig/evaluation_{uid}/operations prevents repeat charge,
  XP or reroll after lost response, and rejects reuse for another patient/club.
  Secure DoctorDashboard sends only IDs and retains uncertain request for retry.
  Default mode retains its prior flow. This does not protect public source fields.
- 218 unit tests pass and mobile real-dashboard harness passes with zero direct
  DB access and lost-response retry. Secure build passes. Full emulator integration
  passed, including concurrent real-token healing, field removal and exact
  one-time staff cost/XP. New GitHub CI must be checked after the push.
- Estimate stays 73% / 27%, approximate. Surgery/supplies remain unported, along
  with training/items/employment, weekly/season/national flows, identity/source
  migration and production credentials/indexes/scheduler. No live data changed.

## Medical study migration — 2026-11-12

- Confirmed clean workspace and remote cabb462, with no concurrent branch change.
  Full GitHub runs 43336953263 and 43336946380 succeeded for that commit.
  Main remains c1bf386 / production 2.9.11; no activation or deployment.
- Added doctor-study to the existing transactional study service. Only requestId
  is accepted; verified DOCTOR binding, ownership/profile, current energy and club
  lock are checked. Medical receipts have a separate namespace from assistant
  study. Role cannot be supplied or changed by a request.
- Preserved 20-energy cost, random 10–24 base XP, rounded 20% SPORTS_NUTRITION
  bonus, single level-up and one perk every third level. Bonus is derived from
  the current stored skill ID and fixed game rule, never client effect values.
- Secure DoctorDashboard uses confirmed server results and retains uncertain
  request IDs; default mode retains the legacy study flow. Evaluations, surgeries,
  supplies and employment remain direct paths and are not claimed migrated.
- 214 unit tests pass, including nutrition rounding, role separation and concurrent
  overspend prevention. Full Auth/Firestore emulator passes with concurrent
  medical research, one cost/reward/level/perk and forged-field rejection.
  Mobile real-dashboard harness verifies lost-response retry and no direct DB
  write; secure build passes. New remote CI remains to be checked after push.
- Estimate remains 73% / 27% (approximate). Next medical evaluation rule to port:
  cost 10 or FAST_DIAGNOSIS 5, staff +5 XP, light-injury healing probability
  0.2 + level*0.02, player injury removal; validate current club/ownership/injury,
  match locks and use an atomic receipt. Surgery has separate supplies/cost rules.
  Coach/solo training, inventory, weekly/season/national integration, source-data
  and identity migration, server credentials/indexes/scheduler remain blockers.

## Coach and doctor skill selection migration — 2026-11-12

- Verified remote 25f7948 and clean workspace before editing, no concurrent
  branch change. Full GitHub runs 43319632027 and 43319621499 succeeded for that
  commit. Main remains c1bf386 / production 2.9.11.
- Shared persisted-offer transaction now supports COACH and DOCTOR through
  staff-perks/staff-perk-choose. The current verified binding selects the catalog;
  no client role or effect values are accepted. Ownership and profile role must
  match. Offers/receipts are isolated by role and UID; existing assistant receipt
  paths and endpoints are preserved. Cross-profession skills are rejected.
- Secure coach/doctor dashboards now use the server offer component; the legacy
  generic perk writer is blocked for all three migrated roles in secure mode.
  Default mode retains its prior UI/behavior. This guard is not database security.
- 212 unit tests pass; full Auth/Firestore emulator suite passes, including real
  coach/doctor identity bindings, cross-role rejection, simultaneous choices and
  one-time point consumption. Mobile harness exercises both role API paths with
  zero database access; secure build passes. New GitHub CI awaits the pushed SHA.
- Estimate stays 73% complete / 27% remaining. Still not published/activated.
  Next: coach/solo training, item consumption, medical actions/studies and staff
  employment; weekly/season/national flows and public source-data/account migration
  remain blockers, as do server credentials, indexes and scheduler/deployment.
  No live rules, credentials, database data or activation gates changed.

## Authoritative assistant perk offers and choice — 2026-11-12

- Confirmed remote 5995310 and clean workspace, no concurrent branch change.
  Its full GitHub validations 43309569640 and 43309560914 succeeded after pinning
  Ubuntu 24.04. Main remains c1bf386 / 2.9.11; no deployment performed.
- Added authenticated assistant-perks and assistant-perk-choose. Active binding,
  ownership, assistant profile and valid pending points are checked transactionally.
  A server-generated subset of up to three unlearned canonical skills is persisted
  under serverConfig/assistantPerks_{uid}; reload does not reroll it. New offers
  follow completed choices. Empty pool/pending points consume nothing.
- Choice accepts only offer revision and perk ID. Unoffered/stale choices and
  injected effect values fail; concurrent different choices consume one point.
  Private revision receipts make same-choice retries idempotent even after a new
  offer is generated. Skill effects come from the canonical catalog, not payload.
- Secure AssistantDashboard uses AssistantPerks, showing server offers and
  retaining a failed choice for explicit retry. Generic legacy assistant skill
  writer is blocked in secure mode; default mode remains unchanged. This client
  guard is not database security. Other staff roles still use legacy perk flows.
- 210 unit tests pass. Full Auth/Firestore emulator passes including real-token
  persisted offers, concurrent choice and one-time point consumption. Mobile
  harness covers lost-response same-choice retry and zero database access.
  Secure frontend build passes. New GitHub CI is pending after this commit.
- Estimate: 73% complete / 27% remaining, approximate effort assessment after the
  recovery/study/perk paths; not a deployment-readiness metric. Credentials,
  legacy source writes, other training/items, employment, weekly/season/national
  integration, registration/account migration, indexes/scheduler still block
  release. Next: coach/solo training and inventory transactions, plus remaining
  staff-role perk migration. All production gates remain disabled.

## Assistant study migration and CI runner repair — 2026-11-12

- Confirmed remote c502ffb and clean local tree before work; no concurrent change.
  Its GitHub runs 43300875247/43300866754 failed at browser installation, not
  unit/build: ubuntu-latest became Ubuntu 26.04 unsupported by pinned Playwright
  1.51.1. Pinned validation runner to Ubuntu 24.04. New remote CI still must run;
  do not describe the prior runs as passing full browser validation.
- Gated staff-study accepts only requestId and verifies current ASSISTANT binding,
  ownership and active profile. It checks club match lock when employed, derives
  random 10–24 XP, charges 20 energy, updates level/perk and stores a private
  serverConfig/study_{uid}/operations receipt in one transaction. Retries return
  the same award; study and recovery compete for current staff energy atomically.
- Preserved existing study mechanics including unemployed assistants and study
  advancement beyond level 30. Fixed recovery's newly introduced rejection of
  assistants above 30: they can recover players without gaining another level
  from recovery, matching the legacy rule. Added regression coverage.
- Secure AssistantDashboard study calls API only, retains uncertain request ID,
  prevents concurrent clicks and reports confirmed server XP/level. Default mode
  retains legacy study. Perk selection, inventory, employment and other training
  remain unported; no source-field protection or production activation claimed.
- Validation: 205 unit tests pass; full real Auth/Firestore emulator suite passes,
  including concurrent study cost/XP/level/perk settlement. Mobile harness tests
  study failed-response retry with the same ID and zero database access, alongside
  recovery. Secure build passes. Main remains c1bf386 / version 2.9.11.
- Estimate remains 72% / 28%, approximate. Next: authoritative perk offers/choice
  (current random three-choice UI and generic direct writer are untrusted),
  training/items, weekly/season/national flows, source-data/account migration and
  backend credentials/index/scheduler/deployment. No live data/rules changed.

## Assistant recovery transaction validated — 2026-11-12

- Recovered the repository from remote 6ec92300d79548b203e2219ca75ea9630c678e86
  after scratch cleanup. The previous uncommitted recovery implementation was lost;
  reconstructed and tested it. Previous standings CI runs 41051535655 and
  41051526798 both completed successfully. Main remains c1bf386 (2.9.11).
- Added gated staff-recovery API. Current verified binding, ownership, assistant
  employment, active club, selected players and team/player match locks are checked
  in one transaction. Only requestId and 1–5 distinct player IDs are accepted.
  Server calculates coffee/ice/light-work/good-vibes perks, capped energy, XP,
  assistant cost/level/perk and the club's bounded activity log. Injured players
  are skipped; an all-injured selection causes no cost or staff XP.
- Private receipts under serverConfig/recovery_{uid}/operations deduplicate retries.
  Same receipt with changed participants/club is rejected. Randomness is sampled
  once before transaction retries. Concurrent distinct requests cannot overspend.
- Gated assistant action uses the API only. An uncertain response retains request
  ID and selected players, concurrent clicks are ignored, and confirmation clears
  the selection. Default build retains legacy recovery. Energy color now respects
  coffee's lower cost. Other assistant study/perk/item mutations are NOT migrated.
- Validation: 200 unit tests pass; full Auth/Firestore emulator suite passes,
  including real-token recovery, simultaneous retries and distinct requests,
  role/injection/lock/revoked-binding denial and exact one-time energy/XP changes.
  Mobile browser harness passes at 390px with throwing database stub, network
  failure/retry and double-click checks. Normal build passes. New harness is in CI.
- Not published or activated. Estimate remains 72% complete / 28% remaining:
  recovering lost work and closing one mutation path does not justify declaring
  the broad migration nearly complete. No live rules, credentials or data changed.
- Next: authoritative staff study/perk selection and coach/solo training/items;
  weekly/season jobs, national integration, remaining registration/account/source
  protection and deploy credentials/indexes/scheduler remain release blockers.
  Source XP/energy/perks are still publicly mutable under the old rules; this API
  cannot provide production integrity until those rules and paths are migrated.

## Authoritative league/state standings connected — 2026-10-30

- Added authenticated, bounded competition-standings projection from server-owned
  aggregates, isolated by competition/season. It never reads legacy team.stats and
  omits private fields. Counter consistency is checked; oversized tables fail
  rather than silently truncating. Index candidate added, not deployed.
- Optional competition.teamIds includes clubs with zero matches. Without it, UI
  explicitly shows clubs with registered results only. Points/wins/goal-difference
  ties share rank; ID ordering does not claim a sporting tie-breaker.
- Gated league/state tables use linked calendar competitions, separate state
  fixtures from national leagues and do not fall back to old totals when links are
  missing. Completed official broadcasts expose the same standings; correction
  revision remounts/refetches them. Custom knockout brackets still need integration.
- 194 unit tests pass; local browser harness verifies mobile rendering, corrected
  points with one played match, and clearing stale rows on network failure.
  Auth/Firestore emulator confirms authenticated standings after actual official
  settlement/correction with no duplicate appearances. Build passes. GitHub full
  validation will run on the pushed commit; no live deployment occurred.
- Estimated progress now 72% complete / 28% remaining. Security, account migration,
  server credentials/scheduler, weekly/season/training/recovery/item and national
  match integration remain blockers. Production remains 2.9.11.

## Legacy progression path inventory and rollout guard — 2026-10-30

- Verified GitHub run 41049873412 succeeded for 0f7705eef8a200747e2a0c15186a9aef8d00b204:
  all unit/E2E/build/smoke/mobile-harness checks passed for the prior summary fixes.
- Automatic mode now blocks legacy saveMatchStats/updateTeamStats action wrappers,
  including the owner. Legacy result/table modals show navigation to the recorded
  server correction flow. Ordinary production behavior stays unchanged.
- Audited direct progression mutation paths and recorded concrete remaining work
  in PROGRESSION_WRITE_MIGRATION.md. Client guards do NOT enforce database security;
  protected source-data rules, identity migration and server-side replacement of
  weekly/season/training/recovery/item/national mutations remain release blockers.
- Remaining-work estimate stays 32% / completion 68%: this closes an accidental
  double-accounting path in the gated client, not the underlying migration.

## Confirmed match summary and fatigue integration — 2026-10-30

- RecordedMatchSummary displays committed score/revision, player notes, goals,
  assists, cards, XP (including penalties) and actual energy deducted. Replay
  simulation ratings are no longer presented as the authoritative final report
  for server-owned games. Explicit refresh loads later ADM corrections.
- Energy display is the deduction from this match, not a fabricated current energy
  balance. Friendly XP explanation states the displayed values include daily caps.
- Verified existing engine behavior: settled energy carries into the next snapshot,
  affects play, and below 25 excludes selection. Replaying does not deduct energy.
  No engine-version or simulation formula changes were needed.
- 186 unit tests passed. GitHub run 40980146044 passed build/smoke and all 42 E2E
  cases but revealed mobile overflow in the extended harness. Fixed native range
  input margins (4px overflow) and result refresh discarding replay presentation
  state, including after ADM corrections. Full isolated mobile harness now passes
  locally with Chromium Headless Shell, including refreshed notes and replay seek.
- Latest small replay/layout fixes await their new GitHub run; do not label the
  earlier run green. No production deployment or backend activation occurred.
- Approximate progress: 68% complete / 32% remaining (effort estimate, not measured
  task completion). Security/migration/deployment and remaining gameplay blockers
  remain; production is still 2.9.11.

## ADM correction interface validated — 2026-10-29

- Added recent-auth ADM match-correction-review, returning only reviewed sporting
  facts, participant names, revision and eligibility. It does not expose audit
  actor/reason or credentials. Closed seasons are visible but correction disabled.
- Gated MatchCenter and finished Broadcast now offer the mobile correction panel
  to competition administrators. It clears the password after reauthentication,
  requires a reason, submits the reviewed revision and strips XP/minutes/identity
  fields. Errors/conflicts discard the form; reload is required before retry.
- 184 unit tests and real local Auth/Firestore integration pass. GitHub validation
  run 40970979790 for 018c45dd49d7fca54d66bc0180262a0d4405708c passes: build,
  compiled-app smoke, all 42 E2E cases and mobile transmission/correction harness.
  Harness checks 390px layout, password clearing, payload, refreshed revision and
  rejection/reload after a conflicting correction. All data is isolated fixtures.
- Approximate progress now 65% complete / 35% remaining, effort estimate only.
  Natan requests an updated percentage in future progress reports; change it only
  for meaningful completed work, and distinguish tests from live release readiness.
- Production remains 2.9.11. Manual new-match entry, changed participation/minutes,
  closed-season policy and the earlier security/migration/deployment/gameplay
  blockers are still outstanding. No production gates or data changed.

## ADM result correction server — 2026-10-29

- Added recent-auth competition-ADM-only match-correct route. It accepts sporting
  facts, revision and reason; rejects XP/minutes/side/identity injection and changed
  participants. Score must equal player goals plus explicit credited own goals.
- Authorization, active gate/current season, finished run, expected revision,
  ledger, career/XP aggregates, official standings, run score and audit share a
  single transaction. Fatigue and original participation are preserved. Concurrent
  corrections at the same revision apply once; stale callers must reload.
- 182 unit tests pass. Real local Auth/Firestore emulator integration passes,
  including club denial, concurrent ADM correction, preserved energy, updated
  career/fixture revision and audit identity. No production data was touched.
- UI, manual match entry, minutes/participant correction and closed-season policy
  remain pending. This completes the server path for correcting recorded sporting
  facts, not the entire ADM workflow. Existing release blockers below still apply.
- User-facing remaining-work estimate: approximately 40% (rough effort estimate,
  not a measured task count or a delivery date). Do not infer deployment readiness
  from green isolated tests. Production is still 2.9.11 with activation disabled.

## Release validation complete — 2026-10-29

- GitHub validation run 40969076362 succeeded for fa0949f21c8981893b5a2faba9ca714a9041f2ab:
  176 unit tests, build, compiled-app smoke test, all 42 E2E tests and the isolated
  transmission/fixture-approval browser harness passed.
- Press and journalist tests explicitly require the removal of LANÇAR SÚMULA (XP)
  and EDITAR TABELA while preserving ESCREVER NOTÍCIA. Only those two approved
  removals are applied to the pinned production visual reference; the 1% pixel
  threshold and all remaining screen comparisons are unchanged.
- Broadcast regression now seeks to the actual timeline maximum and plays through
  the final presentation before checking ratings. The obsolete fixed 90-minute
  seek and fixed 30-minute wall duration ignored added time. It still asserts
  player ratings fit the mobile screen, local preview performs no database writes,
  and legacy shared broadcast writes only its isolated expected collection.
- This validates isolated fixtures, NOT live authenticated backend deployment.
  Production remains 2.9.11. No gates, rules, credentials or live data changed.
  Legacy source-data security, hosted credentials/scheduler, account migration and
  remaining gameplay integration listed below still block activation/publication.

## Release validation repairs — 2026-10-28

- Inspected failed GitHub E2E run 40677698255: most visual comparisons used an
  obsolete monolithic pre-2.9.11 baseline; national tests demanded version 2.9.1;
  replay whistle test exposed a real seek/presentation pause defect.
- Local/replay clock now advances immediately after seeking past presentation;
  live shared match timing remains server/wall-clock anchored. Browser harness
  verifies seeking to 20:00 during intro and advancing within five seconds.
- Visual reference is pinned to published production commit c1bf386 (2.9.11),
  extracted into a separate source tree. Entry point explicitly targets that tree,
  not current source. Removed one-sided visual hiding; 1% threshold unchanged.
  National login version expectation matches published 2.9.11.
- Downloaded Chromium Headless Shell (not full Chrome): browser harness now PASSES
  locally at 390x844 for replay/result, API creation, absent non-ADM report action,
  approval panel and replay seek. Earlier full-Chrome socket failure is overcome.
  This is an isolated fixture test, not live backend end-to-end validation.
- 176 unit tests pass. Added harness to GitHub CI even when main E2E fails, so
  browser evidence is collected there too. Full updated E2E run remains pending.
- No production release or activation. Migration/credentials/remaining gameplay
  integration blockers remain as previously documented.

## ADM fixture review and approval panel — 2026-10-28

- Added recently authenticated, competitions-ADM-only POST fixture-review. It
  reads the current fixture, approval revision, competition, season, clubs and run
  in a transaction, returning names/identifiers, eligibility and specific blockers.
  It omits credentials, audit actor/reason and arbitrary legacy fields.
- Central de Jogos in the gated build now offers CONFERIR / APROVAR CALENDÁRIO.
  Panel reauthenticates the current ADM, clears the password, loads the server
  review and sends only reviewed sporting IDs, revision, decision and reason.
  Approval/revocation reloads the review; failures discard it. Server rejects
  changed pairing, stale revision and started games regardless of UI state.
- Both owner and active competitions sub-ADM use their own Firebase identity;
  no owner-only binding permission is reused or widened. Legacy invalid calendars
  display blockers and cannot be silently upgraded by this panel.
- 176 unit tests passed; real Auth/Firestore integration passed including owner
  review and ordinary-user denial. Default and enabled frontend builds passed.
  Browser harness extended for panel interaction but remains UNEXECUTED because
  Chromium cannot create its required socket in this environment.
- No live data, rules, identities or release changed. Full migration/security,
  credentials/deployment, remaining profile registration, ADM result corrections,
  national/financial/disciplinary integration and browser QA still block release.

## Server-backed broadcasts and match viewing — 2026-10-28

- Added authenticated POST match-view and match-list (fixed newest 10) under
  the existing off-by-default automation gate. Whitelisted sporting projections
  omit UIDs, account details, audit reasons, worker metadata and locks. Commands
  have stable hashed public IDs; snapshots whitelist players/attributes/appearance.
- Result is shown only when both the finished run and result ledger exist.
  Sporting simulation parity tested after projection; list omits rosters/seed.
- In secure-login builds Broadcast creates shared friendlies through start API,
  reads/replays server snapshots and polls the selected match every 15 seconds
  while visible, stopping after confirmed settlement. Recent list refresh is manual.
  Local previews remain nonpersistent. No client settlement or XP grant exists.
- LiveCoach uses the command API for server games; pending uncertain requests reuse
  their idempotency key. Server checks strict boolean active, valid binding revision
  and matching account ownership lock in addition to current employment.
- MatchCenter can start official matches or open existing runs in Broadcast.
  Approval remains required server-side. Non-ADM no longer see manual report action
  even in legacy mode. Secure mode still needs the ADM corrections UI/API.
- 171 unit tests passed; real Auth/Firestore emulator passed including private
  projection, bounded listing and official/friendly settlement. Both build modes
  compiled (latest enabled build after integration). No live services activated.
- Browser interaction harness tests/transmission-ui.mjs prepared with isolated API
  fixtures and blocked external traffic. Chromium launch is blocked in this runtime
  by socket() Operation not permitted; the browser test has NOT passed. Do not
  describe this as visually validated. Run it in a browser-enabled environment.
- Firebase CLI remains unauthenticated. Supabase credentials/API/cron, complete
  public/private data migration, source-data Rules, remaining signup types,
  national/financial/disciplinary integration and ADM correction/approval UI remain
  release blockers. Production is still 2.9.11; keep feature disabled.

## Protected official-fixture approval — 2026-10-28

- Added POST fixture-approve: recent Firebase authentication and strict active
  competitions ADM authorization; explicit fixture/clubs/competition/season,
  revision, approve/revoke and reason. Requires existing automation gate.
- Approval and revision audit live under serverConfig/fixture_{id}, already a
  server-only namespace in the candidate Rules. Transaction verifies current
  fixture, active clubs/competition and season. Started games cannot be altered.
- Official start now requires this protected approval and exact sporting identity;
  a forged legacy serverVerified flag alone is rejected. Changing participants,
  competition or season invalidates approval. Concurrent retries create one audit.
- Fixed ADM authorization to reject truthy nonboolean active and string permissions.
- 163 unit tests passed; Auth/Firestore emulator passed including forged marker,
  unauthorized approval, concurrent approval, changed fixture, and full official
  settlement. Existing friendly/account/registration checks also passed.
- No approval UI, live rules, migration or activation shipped in this step.
  Full source-data protection and remaining integration blockers above still apply.
- Publication inspection: Supabase connection works; only the two retired probe
  functions exist, no match-api. Firebase CLI failed authentication. Reauthentication
  and secure service credentials are required, but are NOT the only release blockers.

## Private player registration and atomic approval — 2026-10-27

- Added server/player-registration.js: verified/enabled non-admin identity submits
  strictly allowlisted name/nation/position/Instagram/appearance/revision. Private
  playerApplications keyed by UID; no public player or binding until approval.
  Both accountMigration and new playerRegistration server gates required (off).
- Main owner reviews and approves/rejects with recent authentication, revision
  and reason. Approval transaction creates the player, binding, ownership lock
  and audits together. Line OVR45/GK60, balance0, pendingXP0, energy100 and other
  existing initial defaults derived by server. No client money/XP/attributes.
  Instagram remains private; no email/password/UID copied to public player.
- Duplicate submission/approval cannot create extra players or reroll attributes.
  Comparison canonicalizes profile keys to tolerate Firestore map ordering.
  Rejection allows corrected resubmission at current revision. Binding/profile
  collisions and disabled/unverified identities abort without partial writes.
- Gated login offers SecurePlayerRegistration; own submission/status uses an
  isolated nonpersistent verified Auth session. Admin binding tab now includes
  PlayerApplicationManager. Existing-profile binding remains independent; new
  registration cannot take over existing accounts. Other profile types pending.
- API routes player-apply, player-application, player-application-review and
  player-application-decide added. Private subject lookup rejects client UID;
  owner review/decision require the existing five-minute auth_time check.
- 157 unit tests passed; real Auth/Firestore emulator tests passed including
  submission retry, unauthorized fields/reads, simultaneous approval and trusted
  resulting player session. Both build modes passed. No browser visual test or
  live registration/email/production data change was performed.
- Added playerApplications/playerApplicationAudit to the limited Rules prototype.
  392 namespace attacks denied on 14 namespaces; deliberate legacy balance
  forgery still succeeds. Audit stays CRITICAL. AST inventory now163 files/1353
  operation candidates. Rules remain undeployed and insufficient for activation.
- Next: secure remaining profile creation and migrate public/private legacy data
  and economics/calendar mutations, then full match UI/discipline/finance/national
  integration and hosted credentials/API/cron. Do not ship this draft yet.

## Partial Rules boundary and credential controls — 2026-10-27

- Ran AST inventory across 160 source/server files (1306 candidate operations,
  including non-Firestore methods). scripts/security-inventory.mjs reproduces it;
  detailed security-audit.local.json intentionally untracked. Reviewed collection
  names, dynamic mappings and all where/orderBy/limit candidates. See audit below.
- docs/SECURITY_AUDIT.json scores the existing transition policy CRITICAL (1/5).
  Public legacy profile/financial writes and credentials remain; client UI checks
  and secure Auth do not fix that. Do not activate automatic rewards yet.
- firebase/firestore-server-boundary.rules is a limited, undeployed prototype:
  excludes 12 new server-owned root namespaces at all depths from the legacy
  recursive grant, preserving existing adminProfiles constraints. It does NOT
  protect legacy teams/players/calendar/economy and must NOT be presented as a
  complete production policy. Original transition Rules file unchanged.
- Root firebase.boundary-emulator.json + server/tests/server-boundary.mjs compile
  and test that candidate in demo-mato-real only. 336 get/list/create/update/
  delete/descendant attacks denied across unauthenticated, ordinary/subADM,
  press-named and principal identities. SDK writes and existing admin boundary
  retained. Test deliberately demonstrates that legacy balance forgery still
  succeeds; this is a documented outstanding critical issue, not a hidden pass.
- Secure-login mode now replaces player password field updates with recovery
  to the current Firebase Auth email; admin password display/change is blocked
  in this mode. Legacy/default flow unchanged until migration. 147 unit tests
  passed; default and secure-enabled builds passed. No live emails/deployment.
- Next: migrate secure creation of game profiles, split public/private documents,
  move financial/XP/calendar mutations behind trusted APIs or strict validated
  rules, and test complete permissions before any activation. Hosted credentials
  and final match UI/national/disciplinary/financial flows remain outstanding.

## Main-owner binding manager — 2026-10-27

- Added gated admin/AccountBindingManager.jsx in AdminPanel, main owner only.
  Reauthentication, UID lookup, active profile selection, sanitized server review,
  explicit bind confirmation and revision-checked disable/reactivate with reason.
  Editing selection discards review; requests disable the form; passwords clear
  after use. No reassignment or identity transfer flow, no direct binding writes.
- New POST account-review requires verified main owner + auth_time <=5 minutes
  and account migration gate. Returns target Auth email/status, binding metadata,
  selected profile name/eligibility/availability only. No legacy credentials or
  other owner's identity. Unverified/disabled/inactive/claimed targets cannot bind.
- Reactivation now rechecks real Auth user verified/enabled/email and transaction
  checks current profile eligibility, owner lock and non-administrative identity.
  Missing/mismatched ownership never offers an available profile or enables it.
- account-client.js sends refreshed Firebase token, allowlisted payload, no
  redirects, timeout and no-store; rejects changed owner session and stale auth.
  API remains authoritative even if UI state is forged.
- 145 unit tests passed. Both default and secure-enabled builds passed. Real
  Firebase emulators passed full integration including owner review, non-owner
  denial without email disclosure, identity lifecycle, binding/revocation and
  match settlement/retries. Browser interaction/visual QA of new panel not run.
- No deployment, real migration, real messages or live credentials changed.
  Next: secure new-profile creation/password settings and comprehensive protected
  data access/rules, then remaining match integration. Still NOT production-ready.
- To avoid lost global caches, local CLI15.34.1 now exists at scratch/firebase-cli
  and FIREBASE_EMULATORS_PATH points to scratch/firebase-emulators. Java21 remains
  scratch/java21. These are temporary runtime tools, not repository artifacts.

## Identity lifecycle UI — 2026-10-27

- Added services/identity-access.js and SecureAccessForm.jsx to the disabled
  migration path: Auth-only register, verification resend/status and recovery.
  Uses isolated Firebase app with persistence NONE and cleanup, Portuguese
  language, 12..128-character new passwords. No Firestore writes, automatic
  binding, game account creation or legacy credential validation in this flow.
- Verification send failure preserves the new identity and offers resend rather
  than losing the account. Reset response does not reveal whether email exists.
  UID displayed for explicit Federation review; never a password/token.
- Secure migration mode hides old signup tabs and guards six legacy creation
  actions. Default production behavior unchanged. Secure creation of new game
  profiles and migration of legacy password controls remain pending.
- 137 unit tests passed. Real Auth emulator using Firebase client SDK passed
  registration -> confirmation action -> verified status -> reset action -> old
  password rejected/new accepted, with isolated apps disposed. Existing server
  integration (binding, sessions, settlement, retry, revocation) also passed.
  No real email was sent and no production identity was created. Build with
  secure flag enabled passed; default build also checked before commit.
- Next: owner binding UI, secured profile creation/settings, complete protected
  database access and rules before enabling the feature. Hosted secret/API/cron
  deployment and full match integration remain pending; not a release.

## Client identity integration — 2026-10-27

- Added services/trusted-session.js (injected SDK/network for testing) and
  game-auth.js (Firebase compat adapter). Non-admin login, App session restore
  and login form now have a build-time opt-in secure path. Default stays off.
- VITE_SECURE_GAME_LOGIN=true requires the exact planned Mato Real Supabase
  match-api URL; no URL/localStorage/public-document toggle. The API is NOT live.
  Firebase handles email/password; API receives only ID token + empty JSON.
  Trusted role/entity/revision resolve the profile with source:server, excluding
  its legacy password. No client role/ID claim or fallback to legacy credentials.
- Restore waits for Firebase Auth initialization, ignores localStorage identity,
  rejects an account switch/logout during the request. Token change and returning
  to the tab trigger revalidation. Network failure blocks access; denied binding
  returns to login. Existing ADM and visitor entry points remain separate.
- 131 unit tests passed including token use, no credential leakage to match API,
  rejected role/path/revision, revoked/disabled backend, and logout race. Builds
  validated with migration flag both on and off; no real user login or hosted
  end-to-end migration tested. Production remains unchanged at 2.9.11.
- NEXT: secure registration/verification/recovery + password settings, owner
  binding UI, compatible protected data access/rules, then full match flows.
  Legacy signup still exists. Do NOT enable migration build in production yet.

## Verified identity bindings — 2026-10-27

- Added server/account-bindings.js and authenticated HTTP routes account-bind,
  account-state, session. Main owner only can bind a verified, enabled Auth email
  identity to an active game entity; administrative identities and bots excluded.
  Account changes additionally require token auth_time within five minutes.
- Transactions enforce one identity per entity and one entity per identity,
  idempotent binding, revision-checked activation changes and append-only audit
  records. Disabled bindings reserve ownership; retrying bind cannot reactivate.
  Session resolves only the verified caller and cross-checks the ownership lock,
  active boolean, revision, current entity status and current staff role.
- No legacy password is proof of ownership. No passwords, emails or tokens are
  copied into bindings/audits or returned by session. Malformed roles, spoofed
  identity/role payloads and stale owner authentication are tested.
- All 125 unit tests passed. Real Firebase Auth + Firestore emulator integration
  passed again: verified identity binding, session resolution, immediate binding
  revocation, concurrent settlement, exact XP/energy, scheduler retry and disabled
  Auth token rejection. This does NOT verify deployed application rules.
- Default-disabled. Additional serverConfig/accountMigration enabled/schemaVersion
  gate is required. No real migration, server secret provisioning, rules/index
  deployment, live match endpoint, cron or client activation performed.
- Browser App.jsx still restores non-admin accounts from a localStorage hint and
  reads public legacy profiles. Next migration step: use Firebase identity and
  trusted session resolution for login/restore; add a reviewed owner binding UI;
  protect all affected collections and replace legacy writes before activation.
  Do not simply enable the gate or wire rewards while public writes remain.
- Supabase connection works; do not ask user to reconnect it. Its available tools
  lack server-secret provisioning. A prior browser authentication attempt timed
  out; no authenticated browser or deployed Firebase credential is confirmed.

## Official SDK, scheduler and emulator verification — 2026-10-27

- Added server/firebase-runtime.js using pinned firebase-admin 14.5.0 and official
  preferRest transport. Enforces Mato Real project and rejects emulator vars.
  server/package-lock.json pins the server dependency tree separately from client.
- server/supabase-entry.js wires Firebase-verified start/command and secret-protected
  finalize. Fail-closed until MATO_REAL_MATCHES_ENABLED=true plus Firestore gate.
  No real service-account secret provisioned and no live API/cron deployed.
- server/match-scheduler.js handles one due game/request with 180s lease, retry
  backoff 30s..1h, queue fairness. New runs include nextAttemptAt. Index candidate
  server/firestore.indexes.json not deployed. Three scheduler unit tests passed.
- Full root unit suite: 116 passed. Real Firebase Auth + Firestore emulators
  (CLI15.34.1, Firestore1.22.0, Java21) integration PASSED with official REST SDK:
  authenticated HTTP start, idempotent retry, simultaneous finalization without
  duplicate XP/energy, audit/locks, transient scheduler failure/recovery, and
  rejection after disabling the Auth user. Test uses demo-mato-real only.
- server/tests/deny-all.rules is ONLY a local test fixture, NOT application rules.
  It verifies that client REST calls cannot write test data even with an admin
  user token; server IAM/admin credentials are separate. Production legacy rules
  remain unchanged and insecure. Auth migration still required.
- Local Deno registry downloads failed due network connection refusal. Instead,
  hosted match-sdk-probe imported firebase-admin14.5.0 and initialized Firestore
  + Auth on Supabase successfully (HTTP200 authorized,401 without token). Zero
  database requests and no Firebase credentials used in that probe. Replaced it
  with disabled410 handler and verify_jwt=true (version2) afterwards.
- Hosted SDK INIT is verified; hosted Firestore RPC, credential exchange and
  combined simulation/SDK memory peak are NOT yet verified.
- See server/README.md for reproducible tests, required server-secret names and
  activation prerequisites. Never paste service-account private keys into chat.

## Server command and HTTP boundaries — 2026-10-26

- server/match-commands.js accepts only verified Firebase UID plus allowlisted
  payload. It reads server-owned authAccounts bindings, verifies active club or
  current coach employment, derives side/time from the run, deduplicates requests,
  restricts roster IDs, limits 120 commands/run and one command/side/second.
  Engine still resolves actual lineup/substitution eligibility and penalty windows.
- server/match-http.js is a default-disabled Fetch handler for start/command.
  Requires injected Firebase Admin Auth verifyIdToken(token,true) (revocation),
  allowlisted CORS, POST/JSON, bounded 8KiB streamed body, no request UID trust.
  Dependencies are injected; no actual Admin SDK credential deployment yet.
- 113 unit tests passed, including denied forged identities/timestamps, press,
  inactive accounts, coach transfer, opponent substitutions and revoked sessions.
  These do NOT replace a real Firebase Auth / Firestore emulator integration test.
- Neither module deployed/activated. authAccounts migration and rules protecting
  bindings/run/config/player data are prerequisites. Existing client passwords
  remain the critical blocker; do not silently bind identities from client claims.
- Supabase connector exposes no secret-management tool in this session. Need a
  supported secure server credential provisioning path before wiring Firebase
  Admin SDK in Supabase; never request service-account private keys in chat.

## Hosted Supabase feasibility verified — 2026-10-26

- Connected account: Mato real; organization ipanxehbabmyrzfilael (Mato Real),
  confirmed Free. Existing project pyqmrzpgjepazitrjwpc, ACTIVE_HEALTHY, us-east-1.
- Deployed isolated match-runtime-probe using a random 256-bit header credential,
  SHA-256 digest and one-hour expiry; no Firebase credentials or database access.
- Six hosted seeds (1,2,3,10,20,30), 40 players, 120 tactics commands each passed.
  Entire generated report exactly matched the local engine, including XP/fatigue.
  Hosted handler wall time 153–235ms. This is NOT CPU or peak memory measurement.
- Unauthenticated call rejected with 401. After tests replaced the probe with a
  disabled 410 handler and restored platform JWT verification (deployment v2).
- Evidence: docs/hosted-runtime-probe.json. No game data, schema, billing, Firebase
  rules or published frontend changed. Production still 2.9.11.
- Next: authenticated server integration and Firebase access adapter, then scheduling,
  safe auth/rules migration, remaining domain effects and end-to-end validation.
  The hosted simulation test alone does NOT establish production readiness.

## Free hosting direction — user approved 2026-10-26

Nathan declined enabling Blaze and approved testing Supabase Free for the server
while retaining GitHub Pages and existing Firebase data. Do NOT enable billing or
migrate game data based on the previous Firebase-only deployment plan.

- Previous checkpoint before connection is superseded by hosted verification above.
  Never enable billing; current scope remains the Free plan.
- Installed Deno 2.9.6 in the scratch npm cache and executed the existing JS engine.
- Added scripts/benchmark-match-runtime.mjs: 30 seeds, 40-player rosters, 120 tactics
  commands per match, summary report generation. Both Node and Deno passed locally.
- Reduced server memory by adding an optional summaryOnly mode to engine v10.
  It retains every 30th frame (exactly the samples already used by energy policy).
  The viewer default continues to keep all frames; old engine versions unchanged.
  Worker opts into this mode. Regression test compares scores, stats, events,
  ratings, possession, shootouts, XP and fatigue against full replay on 8 seeds.
- docs/free-runtime-benchmark.json records measurements and limitations. Deno
  observed max CPU ~441ms, sampled heap ~55MiB and RSS ~195MiB. This is LOCAL, not
  hosted Edge performance, and excludes auth/Firestore/network/retry overhead.
- Full unit suite now 103 passed. Frontend Vite build checked separately.
- Next: connect Supabase, verify a genuinely Free project, deploy an authenticated
  synthetic-only probe, examine hosted CPU/memory/logs before porting the Firestore
  adapter and scheduling. No Firebase secrets should be placed in source/client.
- Supabase docs checked: Free 500k function invocations/month; 2s CPU/request,
  256MB memory, 150s wall time. Cron can invoke Edge functions without viewers.
  Free projects can pause after inactivity. Keep reads within Firestore free quotas
  too. Do not promise unlimited free service or exact hosted completion timing.
- Original outstanding items below still apply: legacy auth migration, protected
  rules, commands, national teams, corrections, sanctions, finances, UI integration.

## Implemented and locally tested

- Shared match policy: official XP, 10% friendly XP capped at 10 positive XP per
  player/Brazil day; proportional energy (25 line/12 goalkeeper per 90 minutes),
  position-sensitive ratings using only existing engine stats; diminishing
  returns for tackles/saves. Formula is provisional pending simulation calibration.
- Server-only settlement transaction: result ledger, daily allowance, current
  player XP/energy, career categories, season/competition aggregates, revision
  audit. Duplicate settlement and concurrent allowance access are tested.
- Server-only worker adapter `server/match-worker.js`: derives report from the
  server-owned run snapshot/commands and settles after its end time without any
  browser. Worker has NO deployed scheduler or callable entry point yet.
- Official/Friendly/Total career UI, legacy known counts preservation without
  fabricated historic appearances or minutes.
- Both season routines call the same progression helper, preserving XP remainders,
  avoiding capped-attribute losses, using known attributes for overall.
- Training recalculates overall and deduplicates known training attribute targets.
- Press result/table controls removed; actions/modal guards limit them to admins
  with competition permission. THIS IS NOT YET A DATABASE SECURITY BOUNDARY.
- 88 unit tests passed, plus the worker integration test (89 total). Production
  build passed. No browser visual QA yet in this turn (browser executable absent).
- Existing simulation test expected exactly 90 minutes despite added time; updated
  to assert duration from snapshot added time without changing engine behavior.
- Legacy extraction contract test excludes the newly added progression module,
  whose behavior is covered by dedicated tests.

## Firebase inspection and follow-up (2026-10-25, Brazil)

- Firebase plugin installation confirmed. CLI authentication succeeded and project
  access verified. No further installation request is necessary.
- Inspected production through the official Firebase MCP server running via CLI.
  Active project is `gerenciador-de-times-matoreal`, matching src/services/firebase.js.
- Database `(default)` is STANDARD / FIRESTORE_NATIVE, location `nam5`.
- MCP environment reports billing disabled. Cloud Functions listing returned 403
  SERVICE_DISABLED for cloudfunctions.googleapis.com. No services or billing were
  enabled. Production Functions deployment requires Blaze; a billing decision is
  required before proceeding with that deployment architecture.
- Retrieved actual deployed Firestore rules: they match the transitional rules
  in this repository. Public read/write outside adminProfiles is CONFIRMED, not
  merely inferred from source. Do not deploy automatic settlement under these rules.
- Added defensive report validation (types, bounds, valid aggregate document IDs,
  correction reason and revision). This is not a substitute for trusted event
  derivation, authentication or fixture membership validation.
- Corrected fatigue revisions to track actual energy deducted at zero and refund
  only that amount, bounded by current capacity. Added regression tests for low
  starting energy, repeated corrections and intervening recovery.
- Added server-only `startMatch`: verified caller UID contract, active competition
  ADM checks, default-disabled activation gate, server-built snapshots/seed/time,
  official fixture + competition + current season validation, deterministic official
  run IDs, friendly idempotency keys and team/player participation locks.
  Existing public fixtures are deliberately NOT automatically trusted; they need
  serverVerified metadata from a protected ADM migration/API still to implement.
- Official settlement optionally commits fixture score/status and isolated
  competition standings in the SAME transaction as player rewards and the result
  ledger. Corrections reverse only the old match contribution. Legacy team table
  UI is not switched to this collection yet; disciplinary/financial effects remain.
- Worker releases only its own participant locks after successful settlement.
  Retry remains safe if a crash occurs between settlement and lock cleanup.
- Full unit suite: 102 passed. These are in-memory/unit tests, NOT Firestore security
  emulator verification. No production writes or feature activation performed.

## Critical deployment blocker

Only admins currently use Firebase Auth. Other accounts compare legacy credentials
in public Firestore documents. Deployed rules allow public writes except
adminProfiles, confirmed by the read-only inspection above.

Firebase inspection previously worked through the CLI/MCP. Do not ask for secret
keys in chat. Do not publish client-only automatic XP as though it were secure.
User rejected paid Firebase/Blaze: keep the Supabase Free approach. Hosted server
credential provisioning and legacy authentication migration remain unresolved.

## Next steps (not completed)

1. Inspect actual Firebase authentication, rules, billing/functions support and
   existing deployment. Plan compatible authenticated identities for clubs,
   players and staff; protect credentials and sensitive progression writes.
2. Deploy the tested server-owned match creation/classification adapter, snapshots/seed, commands
   with author/time validation and participant locks. Official creation must
   validate a real ADM fixture/competition and use a deterministic unique run ID.
   Never trust a client report, XP, kind, timestamp or supplied snapshot.
3. Add reliable scheduled/task finalization calling the worker. Protect matchRuns,
   results, audits and daily budgets. Include pending writes/retry handling.
4. Integrate Broadcast/MatchCenter: official fixture start, friendly start, preview
   with zero persistence, viewing existing run/result, server commands. The secure-login build now uses the server API for club broadcasts;
   default build remains legacy. National fixtures and complete ADM UI remain.
5. Integrate national fixtures and results into the same trusted pipeline.
6. Add ADM manual match entry/correction endpoint with strict report validation,
   revision checks, reason, minute limits, score consistency and position notes.
   Settlement helper is for trusted server callers only; not a public API.
7. Connect legacy table UI to the new atomic fixture/competition standings path.
   Add per-competition cards/suspensions, financial effects and trophies; these
   are not handled by the current settlement helper. Existing manual writes must
   be replaced. Add authenticated ADM fixture approval/correction endpoints.
8. Finalize fatigue integration with engine performance, prorrogação (the engine
   currently adds stoppage time and shootouts, not a new extra-time phase), avoid
   double spending and define correction policy after clamped depletion/recovery.
9. Calibrate ratings/XP on representative simulated matches. Existing engine lacks
   reliable shot difficulty/interception/error events: do not claim those metrics.
10. Validate correction after season conversion and subsequent matches; XP deltas
    currently enter pendingXP, so cross-season corrections need explicit policy.
11. Verify legacy career snapshot before ANY old stats reset. Old season routines
    still perform other financial/contract work; migrate carefully. No production
    database migration has run.
12. Complete UI details: match details, competition/season selectors, public player
    profile career, precise progress forecast, responsive visual/accessibility QA.
13. Test real Firestore emulator/rules/auth denial and retries, then stage, bump
    version, publish backend before frontend activation, verify live deployment.

## Authorization/preferences

Nathan authorizes implementation/testing/publication of requested updates without
repeated routine confirmation, preserve mechanics/data, increment release version,
return game URL. No need to ask again about the agreed design. If automatic review
blocks publishing, explain the actual blocker. Do not claim this checkpoint is a
finished feature or that the security rules are already deployed.

## 2026-12-12 — Original hiring client flow
- Wired the secure-mode hiring modal and staff accept/refuse surfaces to the existing authenticated HTTP routes. Retried requests reuse their IDs after uncertain failures; secure-mode errors never fall back to legacy writes. Unsupported counteroffers, renewals and bonuses stay gated. Legacy mode and money inputs are unchanged.
- Focused Node tests cover client payloads, retry IDs and no fallback. Prior exact-head emulator CI run 48880509835 passed the server hiring integration test. Validate the new head and authenticated mobile UI separately; next implement one revisioned counteroffer round. No changes to production gates, hosted backend, existing data or public release.

## 2026-12-13 — First secure staff counteroffer step
- Adds the transaction to register one staff-to-club counteroffer, with revision and private receipt. The original terms are preserved, retries return the original result, and submission does not change balances or employment. The initial offer cannot be decided once a counter owns it.
- Added focused unit coverage for both race orders, receipt replay, role/level rules and no settlement. No HTTP route or UI enabled. Next: trusted club accept/cancel on revision 1, then Auth/Firestore integration and gated client wiring. No hosted changes or release.

## 2026-12-14 — Club decision on a revised staff offer
- Added club accept/cancel on the private, canonical revision 1. Keeps one result per request; acceptance rechecks current funds, free staff and roster, while cancellation does not settle. Unit cases and a demo Firestore integration case cover repeat acceptance and accept/cancel competition.
- No HTTP or UI changes. Next: wire both visible counteroffer actions to authenticated routes and add HTTP/emulator and mobile verification before exposing controls. Backend deployment, legacy protections, migration, scheduler and hosted checks are independent release gates. No hosted changes or release.

## 2026-12-15 — Authenticated hiring counter endpoints

- Gated POST `staff-hiring-counter` and `staff-hiring-counter-decision` now dispatch through the verified Firebase identity to existing revisioned transactions. Rejected domain operations return a generic HTTP 409.
- Node handler tests cover authorization, stale revisions, retry and no debit on decline. The Firebase emulator fixture covers the complete authenticated handler flow with real emulator accounts and Firestore settlement.
- No UI controls or release toggles changed. Next: wire the secure mobile flow with stable retry IDs and refresh on a rejected revision; verify in isolated hosted staging. Account and source-data migration, deployed backend/scheduler and hosted verification still gate publication.

## 2026-12-17 — Revisioned hiring counteroffers in the inbox (development only)

- Staff level 2+ (coach, doctor, scout and assistant) can edit a counteroffer in the shared inbox using the existing money formatting and contract controls. The receiving club can accept or decline revision 1 there. The secure path uses the two authenticated match-client routes; no direct-write fallback.
- An uncertain response keeps the original operation ID and terms; a definitive 409 ends the interaction and asks the player to refresh the inbox. The recipient-scoped listener will replace or remove the old offer after server updates. The new controls require secure login and explicit build-time `VITE_SECURE_STAFF_COUNTERS=true`; leave this off for publication until hosted isolation and legacy rules are cleared.
- Local verification: 327 unit tests, Vite build, and isolated Chromium on the inbox at 360 px (all four roles, level/flag gates, Brazilian separators, retry, decline and conflict with mocked network). This is not a hosted Firebase/Edge or installed-device check. Previous HTTP and emulator verification is in the preceding checkpoint.

## 2026-12-19 — Two mobile inboxes with real Auth/Firestore emulators

- The test-only fixture runs the same inbox subscription, React controls, authenticated match client and HTTP handler in Chromium at 360 px. It uses local Auth/Firestore only, a separate demo config with recipient-only reads, and no browser writes through those rules. The production initializer and rules still do not participate. The deny-all transaction fixture is unchanged.
- Confirmed: the counter moves from staff to the club's inbox without reloading either page; a third demo account cannot read it; the revision and entered cent values survive; decline has no debit. Accepting after an intentionally lost HTTP response updates the inbox via the listener, and an authenticated replay with the original operation ID still debits only once.
- The standalone fixture passed locally, as did all 327 Node tests and the build. The new PR CI step runs the fixture after Chromium setup. This is not a hosted release: keep the feature off, and validate account migration, legacy protections, real deployment configuration and hosted isolation separately.
