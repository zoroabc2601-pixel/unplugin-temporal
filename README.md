# unplugin-temporal

Inject the Temporal polyfill **only when your browser targets lack native Temporal** — decided at build time from bundled, sourced support data, with a build report explaining the decision.

Temporal ships natively in Chrome 144+, Edge 144+, Firefox 139+, Safari / iOS Safari 27.3+ (released 2026-12-14) and Node 26+. Shipping a ~19 kB polyfill to everyone wastes bytes; shipping none breaks older Safari targets. This plugin makes the call from your declared targets and shows its work.

## Install

```bash
npm install -D unplugin-temporal temporal-polyfill
```

## Usage (Vite)

```js
import { defineConfig } from "vite";
import TemporalPlugin from "unplugin-temporal/vite";

export default defineConfig({
  plugins: [
    TemporalPlugin({ targets: "chrome 144, firefox 139, safari 17" }),
  ],
});
```

Same plugin for Rollup, Webpack, esbuild, Rspack and Rolldown via `unplugin-temporal/rollup`, `/webpack`, `/esbuild`, `/rspack`, `/rolldown` — or `import plugin from "unplugin-temporal"` and use `plugin.vite(...)` etc.

Write app code against the global, as native Temporal code looks:

```js
const due = Temporal.PlainDate.from("2026-03-12").add({ days: 30 });
```

## What the build prints

```
unplugin-temporal — Temporal polyfill decision (data snapshot 2026-12-15)

Decision: INJECT temporal-polyfill — at least one target lacks native Temporal.

Targets:
  [supported] chrome 144 — chrome 144 >= 144 (first stable with Temporal)
  [supported] firefox 139 — firefox 139 >= 139 (first stable with Temporal)
  [unsupported] safari 17 — safari 17 < 27.3 (first stable with Temporal)

Baseline: newly available since 2026-12-14; widely available 2029-06-14.
Modules injected this build: 1.
```

Target Safari 27.3 or newer (or drop Safari) and the same build reports `NO polyfill`, estimates the saving, and tells you the plugin is removable. In the bundled example that is the difference between a 58.4 kB bundle (19.9 kB gzip) and a 0.8 kB one (0.5 kB gzip).

## Options

| Option | Default | Meaning |
|---|---|---|
| `targets` | required | Explicit minimum versions: `"chrome 144, safari 17"`, an array, or `{ chrome: 144 }`. Dynamic browserslist queries (`last 2 versions`, `> 0.5%`) are rejected with a named-token error — resolve them to explicit versions so builds stay reproducible. Unknown browsers are treated conservatively (inject + warn). |
| `mode` | `"auto"` | `"always"` / `"never"` override the decision, with warnings naming the consequences. |
| `allowPreview` | `false` | Count preview-channel support (e.g. `safari 27.3 beta`) as covering the target. Only for preview-only audiences. |
| `polyfill` | `"temporal-polyfill"` | `"@js-temporal/polyfill"` (the shim installs the global only when missing, since that package deliberately does not) or any module id imported for side effects. |
| `strategy` | `"static"` | `"runtime"` lazy-loads the polyfill chunk only when `Temporal` is missing at runtime. |
| `inject` | `"usage"` | Inject into modules referencing `Temporal`; `"entry"` injects only into `entry` files (use when Temporal arrives via a dependency). |
| `reportFile` | `null` | Also write the report to a path (`.json` writes JSON). |
| `polyfillBytes` | per-polyfill estimate | Override the report's estimated saving figure. |

## CLI

```bash
npx unplugin-temporal check --targets "chrome 144, safari 17"
npx unplugin-temporal check --targets "chrome 144" --json
npx unplugin-temporal check --targets "safari 17" --strict   # exit 1: CI gate
```

## How it works

1. **Bundled data, not live lookups.** `src/data.js` is a versioned snapshot of first-stable Temporal support per browser, every row carrying its source. Builds are reproducible offline; data releases cite the caniuse/MDN/vendor source they were read from.
2. **Deterministic decision.** Targets + data → per-target verdicts (`supported` / `unsupported` / `unknown` / `supported-preview`) → inject or not. Unknown browsers inject: a wrong "supported" breaks users, a wrong "inject" only costs bytes.
3. **Injection.** A virtual shim module (`unplugin-temporal/polyfill`) imports the polyfill; the plugin prepends that import to modules that use `Temporal` (bundler hoisting runs it first), skipping `node_modules` and files that already import a polyfill.
4. **Graceful end-of-life.** This plugin exists for the Safari gap. Now that Safari 27.3 ships Temporal in stable, when your targets clear it, the report says so and the plugin becomes a removable no-op. That is the design, not a failure mode.

## Support snapshot (2026-12-15)

| Browser | First stable with Temporal |
|---|---|
| Chrome / Chrome Android | 144 (2026-01-13) |
| Edge | 144 (2026-01-21) |
| Firefox / Firefox Android | 139 (2025-05-27) |
| Opera | 131 |
| Safari / iOS Safari | 27.3 (2026-12-14) |
| Samsung Internet | none yet (31 unsupported) |
| Node.js | 26 |

Baseline status: **newly available** since 2026-12-14 (widely available 2029-06-14).

## Contributing

New browser rows and data updates are the main contribution path: add the row with its source URL and read date, add a verdict test, and bump `DATA_VERSION`. See CONTRIBUTING.md.

## License

MIT
