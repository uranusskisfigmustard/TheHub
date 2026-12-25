# Warden Console maintenance

## Current production path

See [shared keyboard, mobile and recovery checks](PLAYER_SITE_MAINTENANCE.md#mobile-and-keyboard-checks) for the player pages, Warden Console and separate repair editor.

Edit `warden.html` directly. It owns the locked shell, forms and modals. Styles load in cascade order from `warden/base.css`, the existing player visual and performance sheets, then `warden/components.css` and the shared `hub-access.css`. Keep layout rules out of request code. There is no build step. The separate ship page remains a second release root.

Deferred script order is pinned in `tools/check-production.py`. The shared `hub-dialog.js` manages focus and delegates Escape to the owning cancel control. It never sends a request. The existing `warden-api.js` supplies HubApi. All other files below live under `warden/`. Domain files register factories. `start.js` lists the complete initialization order. Update the shell, registry and graph test together when adding modules. Do not launch a second bootstrap.

| Owner | Responsibilities and integration points |
|---|---|
| research.js | Projects → Research & Development. Read the authenticated desk on refresh. Render proposals under Operations → Player Requests. Start research uses the shared research-catalog.js prices, signed-in access list and one generated reference per draft. Match the service quote before enabling confirmation. Other actions retain their supplied fields. Discard previews on edit, clear on lock, require reload and receipt checks after uncertain writes. Keep service implementation and data outside GitHub. |
| runtime.js and start.js | Registration, shared session and expiry, generation check, refresh and lock subscriptions, escaping, version checks, common manager preview tickets. Share identical allowlisted reads only during synchronous dispatch of one refresh. All service calls use HubApi.requestOnce. |
| console.js and connection.js | Sign-in, lock, authoritative feed, audit, modal and transaction lifecycle, readiness and recovery. Dispatch warden:contract-open after the contract is selected. |
| rewards.js and between.js | Structured amounts, conditional decisions, contractor, continuity, Contacts and Favors. Prepare reviewed fields before POST. Link Stress to confirmed closeouts and reverse confirmed steps on failure. On uncertain writes check audit before retrying. |
| corporate.js and contracts.js | GSC opens the selected active card in a PC-style modal, with separate authenticated prepare, expected state, settlement and reconcile. Shared closeout history owns all completed rows; GSC reconciliation is available from a row or exact-ID action. No duplicate corporate portfolio. Contracts retains rejection, participant correction and submission rendering. Classifieds use the shared request inbox. |
| session.js and progression.js | Context and session review, Stress and training edits, adjustments, progression, evidence and undo. Discard stale reviews. |
| npcs.js, factions.js and managers.js | Record selection, reviewed edits, portraits, labels, evidence, manager layout. Use warden:detail for rendered selections. |
| navigation.js and dashboard.js | One group and workspace controller, warden:workspace notifications, mission context, counts, health, search and recent activity. Presentation observers remain for dynamic status and list changes. |
| briefing.js | Read-only briefing, review list, shortcuts, filters, service details and session prep. Receives the feed through onRefresh, manager results from dashboard.js, request and submission updates from contracts.js and authenticated project and inbox updates from research.js. |
| reference.js and admin.js | Reference draft, seed guard, tables, rich text and chunked saves. Purchase test state, backup, review, rollback and diagnostics. |

The legacy root-level patch files, base HTML and POST bridge are retained for rollback and comparison only. The old bridge test is a historical regression. Production must never wrap script insertion, intercept callbacks or retry transactions through another transport.

## Dashboard and administrative workflows

- Six groups use one workspace registry in navigation.js. Dashboard links to active contracts, pending requests, open projects and priority review. Recent activity links to audit and closeouts. Crew groups progression, training, credentials and reputation. World includes player reference.
- Operations owns contracts, player requests and session management. Classified approval charges and awards. The service returns pending classifieds and up to 20 recent decisions. Research, lab and idea decisions use a separate preview and confirmation and only update the inbox. Filters never change badge totals. Contract submissions and GSC settlement retain their existing actions.
- Projects owns research, manufacturing and the link to the existing authenticated ship editor. Count each open job including holds and one unfinished ship restoration. The ship percentage uses the shared cost-weighted summary. The research and ship reads run once per refresh and read no public substitutes.
- Gold badges count pending requests, final-session training milestones and blocked or validation-ready projects. Admin contains audit, corrections, purchase testing and diagnostics. Its red badge flags failed or pending audit entries, debt discrepancies and uncertain operations reported in this session. Inspect receipts and sources before retrying. Counts cover the returned records. A question mark flags unavailable counts and a trailing plus marks incomplete review totals.
- Session prep shows returned weekly and interest checkpoints and active training requirements. Session Close loads fresh context. Changing a field cancels preview authorization. The service must explicitly allow commit. Selected state changes require the returned review and token. Review Stress, training, eligible interest and warnings before committing. Payroll is separate. If the receipt is missing, check the session log before any retry.
- Service details compare numeric versions to the dashboard baseline. Individual feature checks remain authoritative. An empty result and a missing source are distinct. Retry refresh reloads records and never replays a decision. A failed primary feed locks workspace controls until recovery. Lock clears the briefing, filters and session receipt.
- Keep `warden/briefing.js` ahead of `warden/dashboard.js` in the shell and factory order. Run `python3 tools/player_assets.py --write` after changing dependencies. The command updates both Warden pages and all player pages from the first 16 hex digits of each file’s SHA-256. Review the changed references before committing.

## Release checklist

1. Use a maintenance branch. Run the validation workflow including the offline negative tests, API guards, runtime, closeout and isolated Chrome tests. Keep mock responses and network denial in place. Run the protected-route smoke workflow using read-only and authentication-rejection checks only.
2. Check six navigation groups, search, modal gating, lock and page width at 1280 and 390 pixels. Desktop fixtures also exercise simulated mutations, failures and recovery. Compare the same post-ready two-second sample, including authentication. Baseline run [50655205395](https://github.com/uranusskisfigmustard/TheHub/actions/runs/50655205395) recorded 30 and 33 calls respectively. The consolidated fixture expects 13 each. This measures requests, not elapsed production time.
3. The console uses 23 external scripts and five stylesheets versus 36 scripts, two stylesheets and one fetched base page. The release graph covers 15 entry pages, 139 assets (including 41 directory images), 11 inline blocks and six snapshots. Review any changes to those counts. Require the explicit live verification result for the promoted SHA after Pages deploys. A superseded run is insufficient.
4. At both widths, exercise direct links, audit and closeout filters, service details, preview refusal, feed errors, empty results, partial reads, retry and lock. The first review row should begin within the initial viewport.
5. Have the Warden check authenticated display, preview cancellation and lock. Reserve live commits for actual approved work.

## Recovery

The pre-Task 10 release is [eb83b6f](https://github.com/uranusskisfigmustard/TheHub/tree/eb83b6fdf9723fe20f737962c835ab41d36fb372). To undo the final verification changes, revert only the Task 10 tooling and cache changes on a recovery branch from current main. Review the cache references in both Warden pages, preserve the approved repair snapshot and subsequent assets and campaign records, then validate and verify the promoted revision. Keep the deployment audit as the record of exact releases.

For Task 6, the verified preceding release is `481e68ac88917bf058cf8aedc35dc440096201ca`. Branch from current main. Set TASK6_TIP to the deployed SHA in the deployment audit. Review the commit list, then run `git revert --no-commit 481e68ac88917bf058cf8aedc35dc440096201ca..$TASK6_TIP` for the contiguous Task 6 range only. Inspect the diff including the graph and tests. Commit, validate the branch, promote with an expected-head check and verify Pages at the new SHA. Preserve later unrelated work and all campaign records.

### Historical Task 4 reversal

Create a recovery branch from current main. Identify the last Task 4 commit from deployment records. Review the range and revert just those commits, newest first, preserving later unrelated work. For a contiguous Task 4 range, set TASK4_TIP to that commit and run `git revert --no-commit 5a0358f5c685918a8f832f295306421d083cb9d0..$TASK4_TIP`. Resolve conflicts, inspect and commit the reversal. Restore the matching graph verifier and tests along with the shell. Run branch checks, fast-forward main with an expected head check, then verify the new Pages revision and live assets. Never force-reset main or reverse campaign records as part of a frontend rollback.

## Historical inventory and parity baseline

[5a0358f](https://github.com/uranusskisfigmustard/TheHub/tree/5a0358f5c685918a8f832f295306421d083cb9d0) is the pre-consolidation source. Pages run 50653537731 and exact-release run 50653539214 passed. Keep this commit and the original standalone files for recovery. The console at this revision replaced the document with warden-base-v1.html, injected player-visual and performance CSS after two inline style blocks, and deferred 36 scripts after three inline controllers. Original order below uses warden- prefixes and .js suffixes unless stated. Service names omit the warden prefix except GSC. Rows describe the original dependencies and the regression checks to preserve.

| Order and owner | Inputs, state and listeners | Routes and parity checks |
|---|---|---|
| Base inline 1 | Auth submit, saved token and expiry, lock, Refresh, card click, Escape, modal input, contract-open event | auth, feed, rewardoptions, preview, close, amend, undo. Preserve exact IDs, audit receipts, prior structured rewards, gross less contractor, explicit confirmation, edits invalidate preview. |
| Base inline 2 and 3 | Console visibility, ship link, corporate contracts, form input, generation, expected settlement | gscsetup, feed, gscsettlementprepare, gscsettlementcommit, gscreconcileboard. Pooled qualification, precheck, confirmation, receipt and board-only reconciliation. Keep corporate records out of personal closeout. |
| api, post-bridge | POST frame message, nonce, trusted origin and frame ancestry, timeout, detached script callback | One request per write, retain rejection and unknown outcome. No GET fallback. |
| v1-3 | Click and Escape, feed copy, rewardoptions and pending threads | Contractor name and continuity on preview, close, amend. Separate these from basic reward editor on restore. |
| v1-4, v1-5 | Session modal and input, context, state changes and token | sessionpreview context only, then actual preview, sessionclose. Bind reviewed state and token. |
| v1-6, closeout-prefill-v1, v1-7 | Contract-open, change, manual edits, history, version and contact exclusions | feed, preview, close, amend. Preserve decision basis, reason, conditional rewards, contractor defaults, Contacts and Favors. No invented canonical outcome. |
| v1-8, v1-9 | Adjustment and training forms, history, lock and Refresh | adjust and progression families, each feed/preview/commit/undo. Preserve target, preview token and audit transaction. |
| v2-0, v2-1, v2-2 | NPC and faction selection, details, forms, filters, restriction labels | npc and faction feed/preview/commit/undo. Preserve canonical names, history and version gates. |
| v2-3, v2-6, portrait-render-guard, evidence-labels | Session version, selected NPC, manifest queue, image load/error, evidence rows | version, npcfeed, npcportraitmanifest, npcportrait. Retain cache miss refresh, lock cleanup and error labels. |
| layout-v1, layout-v2, layout-v2-1, layout-v3 | Workspace click, counts, sessionStorage selection and context, keyboard search, status and detail observers | feed, version, npcfeed, factionfeed, progressionfeed, sessionpreview context, npcportraitmanifest. Verify dashboard, health, search, recent context, workspace recovery and clearing. |
| numbered-missions, classified-requests, reject-v1, participants-v1 | Mission panel, cards, decision, participant selection, explicit confirmation | classifiedrequests, classifiedresolve, reject, participants. Keep correction before closeout, refusal and reload paths. |
| player-reference-preview, grouping-seed, richtext-styles, richtext, editor-patch (all player-reference) | Seed protection, browser draft, edit, grade tables, reset, save and reload | referenceget, referencestart, referencechunk, referencecommit. Draft only. Retain chunk order and save ID. |
| contract-submissions-v1, between-session-v1 | Feed cards, submission IDs, contract-open, status, linked audit marker, undo | submissions, adjustfeed/preview/commit/undo, close, undo. Apply Stress only after successful eligible close, compensate in reverse, report incomplete recovery. |
| purchase-test-admin, purchase-test-diagnostic | Admin activation, busy, backup, timer, preview token, stale backend | purchaseteststate/start/touch/preview/rollback. Explicit confirmation and unavailable backend guard. |
| header-nav-v1, readiness-v1 | Five groups, eight workspaces, counts, status, pageshow | Locked, connecting, ready and error. Recovery controls remain reachable at desktop and mobile widths. |

Ship administration has its own entry, warden-ship-repairs.html. Keep authenticated read, draft fallback and verified commit separate. Player-side qualification stays with the board. The active reference preview is part of the editor. Other unlisted warden scripts including entry, shell, routes, session, dashboard, contracts, reference, alternate editor, glitch/display experiments, v2-5 and the v11 entry are outside this production graph. Do not import those as substitutes.

Baseline hazards include overlapping feed reads, a second dynamic between-session script load from reject, five appendChild patches plus the bridge, a separate head.append path in the reference editor, and independent submission and purchase transports. Compare the checkout graph and isolated request counts before promotion. Never test mutations against the live service.
