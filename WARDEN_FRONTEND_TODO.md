# Warden frontend maintenance

See [architecture, original inventory, regression checklist and recovery](WARDEN_ARCHITECTURE.md).

## Implemented

- [x] Serve one static Warden shell with deferred modules and shared styles. Retire the base fetch, document replacement and duplicate patch loads from production.
- [x] Keep the original pinned base and patch sources for historical comparison.
- [x] Use one workspace controller, readiness state and session lifecycle. Keep refresh and lock available during connection failure.
- [x] Move payload and response handling to explicit operations on the shared POST transport.
- [x] Check desktop and mobile layout and transaction safeguards against isolated fixtures in Actions.
- [x] Verify the ordered dependency graph and published asset hashes.
- [x] Build the briefing from existing reads and link to request, contract, session and audit workflows.
- [x] Scope decisions to Contracts. Show session effects, follow-up warnings and the returned receipt.
- [x] Test refused previews, missing sources, empty results, feed recovery and small-screen navigation with isolated records.
- [x] Validate local script and style cache versions in both Warden entry points with the same check used on player pages.
- [x] Check skip navigation, small screens, keyboard and pointer dismissal, and focus recovery across the shared dialogs.

## Follow-up

- [ ] Confirm authenticated display and preview cancellation with the Warden after release. Use genuine authorized work for any live transaction checks.
- [ ] Replace remaining presentation observers as status and list rendering changes. Avoid changes to transaction behavior.
- [ ] Measure actual load times before considering a bundle or diagnostic readout. Keep the current build-free deployment unless measurements justify a change.

Keep backend aggregation, service caching and authentication changes separate from these frontend checks. [Home and buyer isolation](PLAYER_SITE_MAINTENANCE.md#home-and-buyer-isolation) documents the released homepage. Keep GSC and ship administration separate.
