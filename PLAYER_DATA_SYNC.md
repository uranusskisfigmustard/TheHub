# Player data synchronization

## Publication map

| Player view | Authority and delivery | Update and fallback |
|---|---|---|
| [Home](PLAYER_SITE_MAINTENANCE.md#home-and-buyer-isolation) | Latest approved scene bundle, dated personal statement snapshot, public clock and news, read-only contractfeed, researchfeed and shiprepairsfeed | Home stores a local choice for display and explicit R&D request attribution. No buyer, login or transaction state. Missing data stays unavailable. |
| Contracts and classifieds | Approved board exports through jobsfeed and classifiedsfeed | Read on open and refresh. Validate rows before replacing saved lists. Empty live lists are valid. Cached lists cannot establish permission. Keep existing approved posting edits in board.js under review when a prior ID returns. |
| Contract logs and submissions | Accepted work and history through contractfeed. Authenticated submissions have separate access checks. | Cache only a valid public portfolio. Label stale results. Never put corporate records or private submissions into this cache. |
| Player statements | Verified three-character web export through statements POST and data/player-statements.json | Existing player-statements-refreshed event or manual dispatch. Require all three identities and matching headers for each account. Dates may differ. Reject the entire update if any account predates its own saved statement. |
| Business account | Separate approved export through the same POST and data/business-statement.json | Existing business-statement-refreshed event or manual dispatch with the verified date and text SHA-256. Independent of personal balances. |
| Shared equipment and clinic | Approved inventory view, shared rules and catalog through [the equipment exporter](PLAYER_EQUIPMENT_EXPORTS.md) | Connected export of data/shared-equipment.json and pharmaceuticals.js after relevant edits. Review both before committing. |
| Purchase Board | Live catalog, access, buyer and balances through authenticated bundle or catalog requests | A saved catalog cannot authorize a transaction. Keep approved Special Request disclosures in special-requests.js and test with the separate purchase guards. |
| Research | researchfeed POST on open and refresh | Only joint lab codes, no-fee flags, node IDs, stages, credited days and revision. Reject unknown fields and inconsistent graphs. Clearly dated opening snapshot on first failure. Show request actions only on a successful live refresh advertising inbox support. Requests require Board authentication. Only the signed-in Warden desk reads the inbox. Never put request fields or decisions into player exports. No player writes. |
| Ship repairs | Approved repair status through shiprepairsfeed | Read-only player view. The smoke check compares the published date and all five public rows by stable ID against the embedded fallback. A difference calls for review against Ship Status & Damage. It does not authorize changing either copy. Never infer progress from estimates or apply repairs on refresh. |
| News and campaign clock | [Editorial gate](NEWS_EDITORIAL.md), data/hub-news.json and data/campaign-date.json | Keep the existing date-approved publisher. Require the clock before displaying due posts. Do not advance either file during reconciliation. |
| Contacts | Curated data/player-contacts.json and referenced public portraits and logos | Manual disclosure review plus schema and file checks. No fallback to private records. |
| Between sessions and Player Reference | Approved scene files and player-reference.js | Review character visibility and publication separately. A Warden draft is never a release. |

## Cache and release checks

After local script, style, Home illustration or portrait changes run `python3 tools/player_assets.py --write`. Review the affected HTML together with the assets. CI runs the same check without writing. Each active player and Warden page pins local scripts and styles to a digest of the bytes. The directory pins one digest of its referenced artwork. The release verifier walks the public image paths as well as the HTML dependencies.

The six JSON files use the common HubData reader with an explicit allowlist, no-store, a fresh request URL and a timeout. Each view owns its validation. Statements display source status and date for the selected account, including failed refreshes. An older response cannot roll back a newer personal or business date. Same-day live corrections are allowed. On a same-day conflict a previous validated live copy takes priority over a snapshot until a fresh live read succeeds. A campaign date alone cannot order two revisions within one day.

## Reconcile approved exports

Run the read-only POST smoke check and retain its two public fingerprint lines. Obtain complete current range responses through connected maintenance. Keep all raw inputs and logs outside the repository. Save the structured range objects with these names. Check the current sheet bounds first and start at A1.

| Input names | Ranges and render mode |
|---|---|
| pc.json, corp.json | Statements Web Export and Business Statements Web Export, A:D unformatted |
| board.json, fmt.json | Web Export A:M and Classifieds Web Export A:F, formatted as served |
| inv.json, rules.json, catalog.json | M5 Shared Inventory A:L, Pharmaceutical Rules A:C and Hub Purchase Catalog A:N, unformatted |
| posts.json, comments.json | Posts A:N and Comments A:G, unformatted, including the approved date strings |

Run `python3 tools/export_audit.py /private/inputs --run-log /private/smoke.txt`. The comparison uses the published news cutoff and existing equipment export date. It performs no writes. Without a log the two board comparisons remain unverified. Check for subsequent source edits before acting. Never import an unsanitized workbook into GitHub. Review differences against the owner before updating an approved public mirror. An Actions check cannot independently inspect private Drive owners.

## Statement events and recovery

The two existing workflow entry points call publish-statement.yml on main. Workflow edits alone do not publish. No polling or new credentials are required. Use the existing Actions token with repository contents and Pages write access only in the publication workflow. The service read is the public statements POST. A changed candidate must pass validation twice with identical content. The exporter retains the approved text and never recalculates financial values. It ignores only the leading spreadsheet formatting markers when comparing bodies.

The job validates the checkout, stages only its designated JSON file and pushes without force. A token-authored push does not trigger normal Pages publication. The job compares the published snapshot, requests a [Pages build](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build) if behind and verifies the release hashes against main. Matching content needs no new commit or rebuild. Ordinary main pushes still use the separate exact-revision verifier.

If a run fails, check the generator and web export first, then the dispatch, POST comparison, GitHub revision and Pages build. Rerun the appropriate manual workflow on current main after resolving stale input, a concurrent push or missing deployment. For GSC use the verified export date and SHA-256 of UTF-8 statement text excluding leading spreadsheet markers. Never bypass the receipt check, replay a purchase or repost a ledger transaction to repair a mirror.

## Rollback

The last pre-Task 5 revision is [66caaa3](https://github.com/uranusskisfigmustard/TheHub/tree/66caaa3b1b7485da0fbbf812933eb9ea98977acb). Revert only the Task 5 code and workflow commits on a recovery branch. Retain subsequent approved exports and the corrected inventory note and clinic pointer. Restore matching page references, rerun the applicable checks and verify the new main revision through Pages. Do not reset main or roll back source records.
