# Warden frontend maintenance

See [architecture, original inventory, regression checklist and recovery](WARDEN_ARCHITECTURE.md).

## Implemented

- [x] Serve one static Warden shell with deferred modules and shared styles. Retire the base fetch, document replacement and duplicate patch loads from production.
- [x] Keep the original pinned base and patch sources for historical comparison.
- [x] Use one workspace controller, readiness state and session lifecycle. Keep refresh and lock available during connection failure.
- [x] Move payload and response handling to explicit operations on the shared POST transport.
- [x] Check desktop and mobile layout and transaction safeguards against isolated fixtures in Actions.
- [x] Verify the ordered dependency graph and published asset hashes.

## Follow-up

- [ ] Confirm authenticated display and preview cancellation with the Warden after release. Use genuine authorized work for any live transaction checks.
- [ ] Replace remaining presentation observers as status and list rendering changes. Avoid changes to transaction behavior.
- [ ] Measure actual load times before considering a bundle or diagnostic readout. Keep the current build-free deployment unless measurements justify a change.

Backend aggregation, caching, authentication changes and dashboard redesign require separate work.
