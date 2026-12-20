import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTargets, compareVersions, TargetParseError } from "../src/targets.js";
import { decide } from "../src/decide.js";
import { shouldInject, applyInject } from "../src/transform.js";
import { formatReport } from "../src/report.js";
import { shimCode } from "../src/shim.js";
import { createTemporalPluginFactory } from "../src/index.js";

// 0.1.2 hardening audit: every test here failed against 0.1.1.

test("array-of-objects targets validate version and channel like strings", () => {
  assert.throws(() => parseTargets([{ browser: "chrome", minVersion: "" }]), TargetParseError);
  assert.throws(() => parseTargets([{ browser: "chrome", minVersion: "abc" }]), TargetParseError);
  assert.throws(() => parseTargets([{ browser: "safari", minVersion: "27.3", channel: "banana" }]), TargetParseError);
  assert.equal(parseTargets([{ browser: "safari", minVersion: "27.3", channel: "TP" }])[0].channel, "preview");
  assert.equal(parseTargets({ safari: "27.3 tp" })[0].channel, "preview");
  assert.equal(parseTargets([{ browser: "chrome", minVersion: 144 }])[0].minVersion, "144");
});

test("compareVersions rejects non-version segments", () => {
  for (const bad of ["", "1e3", "-1", "1..2", "1.a", " 1"]) {
    assert.throws(() => compareVersions(bad, "1"), TargetParseError, bad);
  }
  assert.equal(compareVersions("27.3", "27.10"), -1);
});

test("decide validates polyfill name and polyfillBytes", () => {
  assert.throws(() => decide({ targets: "chrome 144", polyfill: "" }), /polyfill/);
  assert.throws(() => decide({ targets: "chrome 144", polyfillBytes: -5 }), /polyfillBytes/);
  assert.throws(() => decide({ targets: "chrome 144", polyfillBytes: NaN }), /polyfillBytes/);
  assert.equal(decide({ targets: "chrome 144", polyfillBytes: 0 }).estimatedBytesSaved, 0);
});

test("shimCode rejects an unknown strategy instead of silently going static", () => {
  assert.throws(() => shimCode({ inject: true, strategy: "banana" }), /strategy/);
});

test("report decision line does not lie under mode never/always", () => {
  const never = formatReport(decide({ targets: "safari 17", mode: "never" }));
  assert.match(never, /Decision: NO polyfill \(mode "never"\)/);
  assert.doesNotMatch(never, /every target supports Temporal natively/);
  const always = formatReport(decide({ targets: "chrome 144", mode: "always" }));
  assert.match(always, /Decision: INJECT temporal-polyfill \(mode "always"\)/);
  assert.doesNotMatch(always, /at least one target lacks/);
  // Auto mode wording is unchanged.
  assert.match(formatReport(decide({ targets: "safari 17" })), /at least one target lacks native Temporal/);
  assert.match(formatReport(decide({ targets: "chrome 144" })), /every target supports Temporal natively/);
});

test("transformInclude accepts bundler query-string ids", () => {
  const p = createTemporalPluginFactory({ targets: "safari 17", report: false });
  assert.equal(p.transformInclude("/src/App.tsx?vue&type=script"), true);
  assert.equal(p.transformInclude("/src/main.ts?v=abc123"), true);
  assert.equal(p.transformInclude("/src/main.ts"), true);
  assert.equal(p.transformInclude("/src/styles.css"), false);
  assert.equal(p.transformInclude("/x/node_modules/pkg/i.js"), false);
  assert.equal(p.transformInclude("/x/node_modules/pkg/i.js?v=1"), false);
});

test("node_modules exclusion is a path segment, not a substring", () => {
  assert.equal(shouldInject("Temporal.now()", "/src/node_modules-utils/x.js").inject, true);
  assert.equal(shouldInject("Temporal.now()", "/src/node_modules/pkg/x.js").inject, false);
  assert.equal(shouldInject("Temporal.now()", "C:\\proj\\node_modules\\pkg\\x.js").inject, false);
});

test("entry matching is path-boundary aware and separator-insensitive", () => {
  assert.equal(shouldInject("x", "/src/domain.js", { mode: "entry", entry: ["main.js"] }).inject, false);
  assert.equal(shouldInject("x", "/src/main.js", { mode: "entry", entry: ["main.js"] }).inject, true);
  assert.equal(shouldInject("x", "C:\\proj\\src\\main.js", { mode: "entry", entry: ["src/main.js"] }).inject, true);
  assert.equal(shouldInject("x", "/proj/src/main.js?vue", { mode: "entry", entry: ["src/main.js"] }).inject, true);
});

test("already-polyfilled detection needs a real import, not a mention", () => {
  assert.equal(shouldInject('// see from "temporal-polyfill" docs\nTemporal.now()', "/src/a.js").inject, true);
  assert.equal(shouldInject('const s = "unplugin-temporal/polyfill"; Temporal.now()', "/src/a.js").inject, true);
  assert.equal(shouldInject('import "temporal-polyfill/global";\nTemporal.now()', "/src/a.js").reason, "already-polyfilled");
  assert.equal(shouldInject('import {\n  Temporal\n} from "@js-temporal/polyfill";', "/src/a.js").reason, "already-polyfilled");
  assert.equal(shouldInject("import 'unplugin-temporal/polyfill';\nTemporal.now()", "/src/a.js").reason, "already-polyfilled");
});

test("applyInject preserves the directive prologue (use client/server/strict)", () => {
  const out = applyInject('"use client";\nTemporal.now()', "/src/a.js").code.split("\n");
  assert.equal(out[0], '"use client";');
  assert.match(out[1], /unplugin-temporal\/polyfill/);
  const out2 = applyInject('"use strict";\n"use client";\nTemporal.now()', "/src/a.js").code.split("\n");
  assert.deepEqual(out2.slice(0, 2), ['"use strict";', '"use client";']);
  assert.match(out2[2], /unplugin-temporal\/polyfill/);
});
