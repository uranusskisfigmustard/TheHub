# Player console page checklist

See [player export sources, synchronization and recovery](PLAYER_DATA_SYNC.md).

For console ownership, tests and recovery see [Warden maintenance](WARDEN_ARCHITECTURE.md).

All player-facing pages in TheHub must expose the unobtrusive bottom-right
"//" link to warden.html. This is a standing site rule.

The link is owned by **player-shell.js** and styled in **player-shell.css** and **hub-access.css**.
Do not manually copy it to new pages: the shared shell adds it automatically
and avoids duplicates from the older Contracts and Classifieds markup.

When adding a player page:

1. Put its HTML in the repository root.
2. Register its page ID, URL, and navigation group in player-routes.js.
3. Give its <body> the matching data-page attribute and include
   <div id="playerShell"></div>.
4. Load player-shell.css, player-routes.js, and player-shell.js;
   player-routes.js must load before player-shell.js.
5. Include the skip link and target from index.html. Load hub-access.css after page styles.
6. Run `python3 tools/player_assets.py --write` and check mobile layout.
7. Run `python3 tools/check-player-pages.py`.

GitHub Actions runs this check on changes to player pages or shared navigation
assets and flags missing or broken shortcut wiring. It also ensures that newly
added root HTML pages cannot silently be omitted from the player navigation.
Only the listed legacy Warden, template, and test HTML files are exempt.

GitHub Actions detects problems but does not, by itself, prevent direct pushes
or deployment unless repository protections require its check to pass.

## Mobile and keyboard checks

- `hub-access.css` owns shared focus, touch, reduced-motion and narrow-screen overrides. Keep layout fixes local to the overflowing controls. Preserve horizontal scrolling within wide tables and statements, with a named focusable container. Keep the Warden shortcut accessible.
- Use the browser's built-in behavior for native dialogs. For custom overlays load `hub-dialog.js` before the controller. After showing an overlay call `HubDialog.open(root, cancelButton)`. After successful dismissal call `HubDialog.close(root)`. Pass the actual disabled-aware cancel or close button. The owner still handles busy state, locks, preview invalidation and commit. Keep a visible title or accessible name.
- Run `python3 tools/player_assets.py --write` to refresh player and Warden cache keys together. Use the same command without `--write` to verify them. Check the ordered graph with `python3 tools/check-production.py`.
- GitHub Actions runs `tools/access-ui.cjs` using local fixtures, Chrome, Playwright and axe-core. Exercise all production entry points, including both Warden pages, at 320 × 640, 640 × 360 and 1280 × 850. Check the SCREEN and AXE output, skip navigation, Tab in both directions, Escape, return focus, field sizing and overflow. Keep the request allowlist, fixture transport, blocked service workers and content security policy. Never supply live credentials.
- During ordinary use, check visible keyboard focus, zoom, scrolling with the phone keyboard open and screen reader announcements. Do not perform campaign transactions for a test. Automated scans cover specific fixture states and cannot certify accessibility.
- Task 9 rollback starts at `2b201497bd1add414db1c42ffa923b8f5744aefd`. On a recovery branch from current main, inspect the range through the recorded Task 9 release. Revert only Task 9 commits newest first. Preserve later work. Rerun checks, promote and verify the resulting Pages revision and hashes.

## Home and buyer isolation

`index.html` serves Home. Board opens `board.html` for Contracts. The older `#classifieds` entry still works. `contracts.html` is Contract Logs. The shared player header owns navigation only.

Keep the route order in `player-routes.js`. Home, Board, Market, Crew, Projects and Reference use one row on desktop and two rows of three on phones. Each section opens its first page. The Projects group contains Ship Repairs and Research & Development.
Home reads the public research and ship repair feeds without a character or session. Use `project-status.js` for both summaries and their detail pages. Keep research activity separate from proposals. Show an unavailable message for a failed feed and leave the other summary usable.

- Keep the Home dropdown in surname order. The first-visit buttons use the same list. Match illustrations by character ID across scene changes. Greymore uses life support, Sobieski a decorative sidearm and Wright a microscope. These illustrations convey no inventory or campaign state.
- Only `home.js` writes `thehub.home.character.v1`. A valid value is `john`, `prue` or `cassidy`. Selecting the blank entry clears it. Home tabs in the same browser profile share the choice. Blocked storage leaves an in-memory choice for the current page.
- The preference personalizes already public material. It grants no access. On a shared device clear it before leaving. Only `research.js` may also read the choice. Show the requesting character and send the ID only on an explicit, Board-authenticated research request. Recheck the selection before sending. Keep the choice out of URLs, authentication, buyer defaults and all other controls. In particular, keep GSC and John separate. Purchase Board starts with no buyer, uses its own live catalog and preserves the existing approval and receipt workflow.
- Read scenes and the selected dated statement inside Home. The full Statements page owns refresh and account switching. For a new interval, include only the last approved scene bundle from `between-sessions.html` in Home. Verify the character names and visibility. The last scene for that character is featured. Optional teasers must describe published material. Refresh both pages' asset versions with `python3 tools/player_assets.py --write`.
- The station feed uses the same public clock, comment checks and ordering as News. Crew commitments use one unfiltered, read-only contract feed. No Warden records or private training data belong here. The advancement link opens published Player Reference rules.
- Run the player page, release graph and API checks. GitHub Actions runs `tools/home-ui.cjs` through the existing isolated player test. Check restoration, storage denial, malformed exports, separate John and GSC previews and cross-tab isolation. Cancel both previews. All responses are synthetic and submission routes are blocked.
- Rollback baseline for Task 7 is `62197f7ea6f0e35f920fb71b81bff0c44a0ff6a6`. On a recovery branch from current main, review the range ending at the Task 7 revision in the release audit. Revert only those commits newest first. Preserve later publications, regenerate player cache keys and run branch tests. Promote with an expected-head check and verify the exact Pages release. No data or backend reversal is needed.

## NPCs & Factions notebook

`contacts.html` is the player directory under Reference. Its only content source
is the curated `data/player-contacts.json`; it must never fetch or fall back to
Warden NPC/faction endpoints or export private records and hide them in the UI.
The entire JSON file, all rendered text, and all source code are public.

Add someone after an actual encounter or established player-facing introduction,
not when a future mission is generated. Use completed play and already-published
between-session scenes. Keep unplayed mission casts and unrevealed affiliations,
motives, statistics and future plans out of this file.

For every note, record the characters who know it and a short public source
label. Use `known` for established experience, `reported` for an attributed claim,
`suspected` only for an actual recorded player theory, and `unconfirmed` for an
unresolved question. Never invent a theory or turn an NPC's claim into truth.
Personal notes remain attributed; the default view collects published notes and
does not claim that every character knows everything. Connections include care,
work and contact; they are not an assertion of employment or secret membership.

Do not link Warden-only source documents from this page or its public data.
Review both names and prose for spoilers before publishing. Then run:

```
python3 tools/check-player-pages.py
python3 tools/check-player-contacts.py
node --check contacts.js
```

Keep the page responsive, keyboard accessible, and test search, character/note
filters, group links, empty results and unavailable/malformed data. Shared shell
navigation supplies the Warden shortcut here too.

Portraits are optional `portrait` paths in the public JSON, restricted to local
`assets/portraits/` images. Use an established matching NPC portrait; review the
image itself for unrevealed information. Keep original artwork and attribution
intact. Missing portraits use initials, and failed images fall back gracefully.
The directory opens one profile at a time; anchors still link directly to people
and groups. Check profile selection and browser history when changing its layout.


## Shared equipment

`equipment.html` is the Shared Equipment page under Crew.
`data/shared-equipment.json` is a curated player-facing snapshot of the
Progression Ledger shared inventory. Update the ledger first, then republish
the approved item names, quantities, unit prices and public notes in this JSON.
The page calculates market totals and 50% resale totals from quantity × unit price.
This is a published snapshot, not a live connection to the private ledger.

Keep one row per item/profile, combine shared issue and salvage counts, and
exclude personal purchases. Quantities can represent kits, sets or full reload
equivalents; explain these in the public notes. Loaded ammunition is included
in weapon value, and spare ammunition has separate entries. Preserve zero-count
expended entries in the data for recordkeeping; the page always hides them. Never publish private spreadsheet
URLs, Warden notes or price-development conversations.

Use the [equipment exporter](PLAYER_EQUIPMENT_EXPORTS.md) for the approved data and real export date. Refresh script cache keys when generated scripts change.
Run `python3 tools/check-player-pages.py` and `node --check equipment.js`.

## Pharmaceuticals

The Purchase Board builds retail categories from the live Hub Purchase Catalog. Pharmaceuticals contains actual medications, including both Stimpak profiles; non-drug medical gear remains Medical. Existing access gates remain in force.

Ordinary Recovery Aid (75cr per recovery period) and Borrowed Peace (150cr per dose) are catalog retail products. Hard Reset is a 1,000cr clinic appointment including supervised care, excluded from automatic equipment purchases by the existing backend service policy. `pharmaceuticals.js` publishes its clinic listing and the shared recovery/dependence rules; keep that listing synchronized with the catalog. Never label it as an instant retail purchase or treat booking/purchase as automatically completing recovery.

SUSTAIN-9 (250cr/dose), Cold Gospel (250cr/dose), Needlepoint (300cr/dose) and Stillwater (50cr/dose) are approved retail catalog products. Their Player Mechanics fields contain BENEFIT, DOWNSIDE and LIMITS blocks, including onset, duration, rebound and redose limits. Preserve these line breaks: cards and purchase confirmations display the entire text with pre-line whitespace. Keep their rules separate from Borrowed Peace/Hard Reset dependence. Do not add hidden interaction or overdose penalties after a player chooses to use a drug. Catalog retail prices and profiles remain in the live ledger; do not duplicate retail products as static service listings.
