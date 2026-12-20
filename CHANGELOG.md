# Changelog

## 0.1.2 — unreleased

Hardening audit (10 new tests, each failing against 0.1.1):

- Report decision line no longer claims "every target supports
  Temporal natively" under `mode: "never"` with unsupported targets,
  nor "at least one target lacks" under `mode: "always"` when all
  targets support it.
- `transformInclude` accepts bundler query-string ids (Vite `?v=`
  hashes, Vue SFC `?vue&type=script`), which previously skipped
  transformation entirely.
- Already-polyfilled detection requires a real import/export-from
  statement; a mention in a comment or string no longer suppresses
  injection. Multi-line import clauses still count.
- Injection preserves the whole directive prologue (`"use client"`,
  `"use server"`, `"use strict"`), not just `"use strict"`.
- `node_modules` exclusion is a path segment (a `node_modules-utils`
  folder is no longer excluded; Windows separators handled); entry
  matching is path-boundary aware (`main.js` no longer matches
  `domain.js`), separator- and query-insensitive.
- Array-of-objects targets validate version and channel exactly like
  the string/object forms (`tp` normalizes to `preview` everywhere);
  `compareVersions` rejects empty/exponent/negative segments.
- `decide` validates a non-empty `polyfill` id and finite
  non-negative `polyfillBytes`; `shimCode` rejects unknown strategies
  instead of silently using static.

## 0.1.1 — 2026-12-15

- Data release: Safari and iOS Safari 27.3 ship Temporal in stable, so `safari`/`ios_saf` now record `since: "27.3"` (source: Apple Safari 27.3 Release Notes, released 2026-12-14, build 20626.1.29, read 2026-12-15). Baseline flips from limited to newly available; targets at or above Safari 27.3 no longer inject, and the report tells those teams the plugin can be removed. Older Safari targets still inject. No engine changes.

## 0.1.0 — 2026-12-04

- Initial release. Build-time Temporal polyfill decision from bundled support data (snapshot 2026-12-04: Chrome/Edge 144+, Firefox 139+, Node 26+, Safari stable none yet, 27.3 beta preview).
- Closed target grammar with structured parse errors; unknown browsers inject conservatively.
- Static and runtime injection strategies; usage and entry injection modes.
- `temporal-polyfill` (default) and `@js-temporal/polyfill` shims; custom polyfill module support.
- Text + JSON build report with per-target verdicts, Baseline status, estimated saving, and a removability notice when targets clear native support.
- CLI: `unplugin-temporal check` with `--json` and `--strict` CI gate.
- Vite/Rollup/Webpack/esbuild/Rspack/Rolldown via unplugin.
