# Contributing

## Data updates (the common case)

Temporal support moves. To update the snapshot:

1. Read the primary source (vendor release notes, MDN browser-compat-data, or caniuse) and note the read date.
2. Edit `src/data.js`: update the row's `since`/`sinceDate`/`preview`, and put the source + read date in the row's `source` field. A row without a source fails the test suite.
3. Bump `DATA_VERSION` to the read date and add a CHANGELOG entry naming the source.
4. Add or update a verdict test in `test/decide.test.js` pinning the new behaviour (e.g. the day Safari ships stable, `safari 27.3` must flip to `supported` and Baseline to `newly-available`).

## Code changes

- The decision core (`src/decide.js`, `src/targets.js`) must stay I/O-free and deterministic: same targets + same data snapshot = same decision, forever. Bundler specifics live in `src/index.js` and `src/transform.js`.
- New target syntax needs a parser test including the rejection cases. Dynamic browserslist queries stay rejected unless they can be resolved reproducibly offline.
- Every behaviour change needs a test. `npm test` must pass on Node 18+.

## AI assistance policy

AI assistance is welcome and must be disclosed in the PR description. Every change is human-reviewed line by line before merge, and the test suite — not the author, human or AI — is the arbiter of correctness.
