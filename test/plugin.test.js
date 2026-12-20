import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shimCode } from "../src/shim.js";
import { applyInject, shouldInject, VIRTUAL_ID } from "../src/transform.js";
import { formatReport, reportJson } from "../src/report.js";
import { decide } from "../src/decide.js";
import { createTemporalPluginFactory } from "../src/index.js";
import { TEMPORAL_SUPPORT, DATA_VERSION } from "../src/data.js";

test("data snapshot integrity: every row sourced, versions sane", () => {
  assert.match(DATA_VERSION, /^\d{4}-\d{2}-\d{2}$/);
  for (const [name, row] of Object.entries(TEMPORAL_SUPPORT)) {
    assert.ok(row.source && row.source.length > 10, `${name} needs a source`);
    assert.ok(row.since === null || /^\d+(\.\d+)*$/.test(row.since), `${name} since`);
    if (row.sinceDate) assert.match(row.sinceDate, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.equal(TEMPORAL_SUPPORT.safari.since, "27.3");
  assert.equal(TEMPORAL_SUPPORT.safari.preview, undefined);
});

test("shim: temporal-polyfill uses its global entrypoint", () => {
  const code = shimCode({ inject: true, polyfill: "temporal-polyfill" });
  assert.match(code, /import "temporal-polyfill\/global";/);
});

test("shim: @js-temporal/polyfill installs the global only when missing", () => {
  const code = shimCode({ inject: true, polyfill: "@js-temporal/polyfill" });
  assert.match(code, /typeof globalThis\.Temporal === "undefined"/);
  assert.match(code, /globalThis\.Temporal = __TemporalPolyfill/);
});

test("shim: no-inject shim is an empty module with the reason", () => {
  const code = shimCode({ inject: false });
  assert.match(code, /no polyfill injected/);
  assert.doesNotMatch(code, /temporal-polyfill/);
});

test("shim: runtime strategy lazy-loads behind a feature check", () => {
  const code = shimCode({ inject: true, polyfill: "temporal-polyfill", strategy: "runtime" });
  assert.match(code, /await import\("temporal-polyfill\/global"\)/);
  assert.match(code, /typeof globalThis\.Temporal === "undefined"/);
});

test("transform injects into Temporal-using modules only", () => {
  const uses = applyInject("const d = Temporal.PlainDate.from('2026-01-01');", "/src/main.js");
  assert.equal(uses.changed, true);
  assert.match(uses.code, /^import "unplugin-temporal\/polyfill";/);
  const plain = applyInject("console.log(1);", "/src/main.js");
  assert.equal(plain.changed, false);
  assert.equal(plain.reason, "no-temporal-usage");
});

test("transform skips node_modules and already-polyfilled files", () => {
  assert.equal(shouldInject("Temporal.Now", "/x/node_modules/pkg/i.js").inject, false);
  const already = applyInject('import "temporal-polyfill/global";\nTemporal.Now;', "/src/main.js");
  assert.equal(already.changed, false);
  assert.equal(already.reason, "already-polyfilled");
});

test("transform is idempotent", () => {
  const once = applyInject("Temporal.Now.plainDateISO();", "/src/a.js");
  const twice = applyInject(once.code, "/src/a.js");
  assert.equal(twice.changed, false);
  assert.equal(once.code.match(/unplugin-temporal\/polyfill/g).length, 1);
});

test("entry mode injects only listed entries", () => {
  const opts = { mode: "entry", entry: ["src/main.js"] };
  assert.equal(applyInject("boot();", "/app/src/main.js", opts).changed, true);
  assert.equal(applyInject("Temporal.Now;", "/app/src/other.js", opts).changed, false);
});

test("transform preserves shebang and use-strict prologue", () => {
  const out = applyInject("#!/usr/bin/env node\n'use strict';\nTemporal.Now;", "/src/cli.js");
  const lines = out.code.split("\n");
  assert.equal(lines[0], "#!/usr/bin/env node");
  assert.equal(lines[1], "'use strict';");
  assert.match(lines[2], /unplugin-temporal\/polyfill/);
});

test("report explains injection and names the blocking target", () => {
  const text = formatReport(decide({ targets: "chrome 144, safari 17" }), { filesInjected: 2, mode: "usage" });
  assert.match(text, /INJECT temporal-polyfill/);
  assert.match(text, /\[unsupported\] safari 17/);
  assert.match(text, /Baseline: newly available since/);
  assert.match(text, /Modules injected this build: 2/);
});

test("report announces removability and estimated saving when no-op", () => {
  const text = formatReport(decide({ targets: "chrome 144, firefox 139" }));
  assert.match(text, /NO polyfill/);
  assert.match(text, /can remove unplugin-temporal/);
  assert.match(text, /19200 bytes/);
});

test("report JSON is machine-readable and complete", () => {
  const json = reportJson(decide({ targets: "safari 17" }), { filesInjected: 1 });
  assert.equal(json.inject, true);
  assert.equal(json.verdicts[0].verdict, "unsupported");
  assert.equal(json.build.filesInjected, 1);
  assert.equal(json.dataVersion, DATA_VERSION);
});

test("plugin factory: resolve/load/transform hooks behave", () => {
  const plugin = createTemporalPluginFactory({ targets: "safari 17", report: false });
  assert.equal(plugin.resolveId("unplugin-temporal/polyfill"), VIRTUAL_ID);
  assert.match(plugin.load(VIRTUAL_ID), /temporal-polyfill\/global/);
  const out = plugin.transform("Temporal.Now.plainDateISO();", "/src/main.js");
  assert.match(out.code, /unplugin-temporal\/polyfill/);
  assert.equal(plugin.stats.filesInjected, 1);
  assert.equal(plugin.transform("console.log(1)", "/src/x.js"), null);
});

test("plugin factory: no-inject decision never transforms", () => {
  const plugin = createTemporalPluginFactory({ targets: "chrome 144", report: false });
  assert.equal(plugin.decision.inject, false);
  assert.equal(plugin.transform("Temporal.Now;", "/src/main.js"), null);
  assert.match(plugin.load(VIRTUAL_ID), /no polyfill injected/);
});

test("plugin factory: buildEnd writes the report file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "unplugin-temporal-"));
  const file = join(dir, "reports", "temporal.json");
  const plugin = createTemporalPluginFactory({ targets: "safari 17", report: false, reportFile: file });
  await plugin.buildEnd();
  const json = JSON.parse(await readFile(file, "utf8"));
  assert.equal(json.inject, true);
  assert.equal(json.tool, "unplugin-temporal");
});

test("plugin factory rejects unknown strategy", () => {
  assert.throws(() => createTemporalPluginFactory({ targets: "chrome 144", strategy: "magic" }), /strategy must be/);
});
