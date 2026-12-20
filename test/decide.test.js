import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, verdictFor, baselineStatus } from "../src/decide.js";
import { TEMPORAL_SUPPORT } from "../src/data.js";
import { parseTargets } from "../src/targets.js";

test("chrome 144 + firefox 139 needs no polyfill and is removable", () => {
  const d = decide({ targets: "chrome 144, firefox 139" });
  assert.equal(d.inject, false);
  assert.equal(d.removable, true);
  assert.equal(d.estimatedBytesSaved, 19200);
});

test("adding safari 17 forces injection", () => {
  const d = decide({ targets: "chrome 144, firefox 139, safari 17" });
  assert.equal(d.inject, true);
  assert.equal(d.removable, false);
  const safari = d.verdicts.find((v) => v.browser === "safari");
  assert.equal(safari.verdict, "unsupported");
  assert.match(safari.reason, /first stable with Temporal/);
});

test("older chrome below 144 is unsupported with the threshold named", () => {
  const [t] = parseTargets("chrome 120");
  const v = verdictFor(t);
  assert.equal(v.verdict, "unsupported");
  assert.match(v.reason, /< 144/);
});

test("exact threshold versions are supported", () => {
  const d = decide({ targets: "chrome 144, edge 144, firefox 139, node 26" });
  assert.equal(d.inject, false);
  assert.ok(d.verdicts.every((v) => v.verdict === "supported"));
});

test("safari 27.3 beta target is supported now that 27.3 is stable", () => {
  const d = decide({ targets: "chrome 144, safari 27.3 beta" });
  assert.equal(d.inject, false);
  assert.equal(d.verdicts[1].verdict, "supported");
  assert.match(d.verdicts[1].reason, /first stable with Temporal/);
});

test("allowPreview is a no-op once the previewed version is stable", () => {
  const d = decide({ targets: "chrome 144, safari 27.3 beta", allowPreview: true });
  assert.equal(d.inject, false);
  assert.equal(d.verdicts[1].verdict, "supported");
});

test("unknown browsers inject conservatively and warn", () => {
  const d = decide({ targets: "chrome 144, kaios 3" });
  assert.equal(d.inject, true);
  assert.equal(d.verdicts[1].verdict, "unknown");
  assert.ok(d.warnings.some((w) => /kaios/.test(w)));
});

test("mode always injects even when unsupported is false, with warning", () => {
  const d = decide({ targets: "chrome 144", mode: "always" });
  assert.equal(d.inject, true);
  assert.ok(d.warnings.some((w) => /always/.test(w)));
});

test("mode never skips injection but names the targets that will break", () => {
  const d = decide({ targets: "safari 17", mode: "never" });
  assert.equal(d.inject, false);
  assert.ok(d.warnings.some((w) => /will throw at runtime/.test(w) && /safari 17/.test(w)));
});

test("invalid mode and empty targets throw", () => {
  assert.throws(() => decide({ targets: "chrome 144", mode: "sometimes" }), /mode must be/);
  assert.throws(() => decide({ targets: [] }), /empty|parse/i);
});

test("baseline is newly-available in the current snapshot (safari 27.3 shipped)", () => {
  const b = baselineStatus();
  assert.equal(b.status, "newly-available");
  assert.deepEqual(b.blockedBy, []);
  assert.equal(b.newlyAvailableDate, "2026-12-14"); // safari 27.3, the last core engine to ship
  assert.equal(b.widelyAvailableDate, "2029-06-14"); // +30 months
});

test("baseline flips to newly-available when safari ships (fixture data)", () => {
  const future = structuredClone(TEMPORAL_SUPPORT);
  future.safari = { since: "27.3", sinceDate: "2027-02-01", source: "test fixture" };
  const b = baselineStatus(future);
  assert.equal(b.status, "newly-available");
  assert.equal(b.newlyAvailableDate, "2027-02-01"); // max of core since-dates
  assert.equal(b.widelyAvailableDate, "2029-08-01"); // +30 months
  const d = decide({ targets: "safari 27.3, chrome 144", support: future });
  assert.equal(d.inject, false);
  assert.equal(d.removable, true);
});

test("polyfill size estimate follows the chosen polyfill and is overridable", () => {
  const a = decide({ targets: "chrome 144", polyfill: "@js-temporal/polyfill" });
  assert.equal(a.estimatedBytesSaved, 44000);
  const b = decide({ targets: "chrome 144", polyfillBytes: 12345 });
  assert.equal(b.estimatedBytesSaved, 12345);
  const c = decide({ targets: "safari 17" });
  assert.equal(c.estimatedBytesSaved, 0); // injecting: nothing saved
});

test("every verdict carries a source or an explicit unknown", () => {
  const d = decide({ targets: "chrome 144, safari 17, kaios 3" });
  for (const v of d.verdicts) {
    assert.ok(v.source || v.verdict === "unknown", `${v.browser} missing source`);
    assert.ok(v.reason.length > 10);
  }
});
