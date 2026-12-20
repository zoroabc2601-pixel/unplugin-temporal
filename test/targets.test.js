import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTargets, compareVersions, TargetParseError } from "../src/targets.js";

test("parses comma string targets", () => {
  const t = parseTargets("chrome 144, firefox 139, safari 17");
  assert.deepEqual(t.map((x) => x.browser), ["chrome", "firefox", "safari"]);
  assert.equal(t[0].minVersion, "144");
});

test("parses >= form", () => {
  const [t] = parseTargets("safari >= 17");
  assert.equal(t.minVersion, "17");
});

test("parses preview channel", () => {
  const [t] = parseTargets("safari 27.3 beta");
  assert.equal(t.channel, "beta");
  assert.equal(t.minVersion, "27.3");
});

test("parses array of strings", () => {
  const t = parseTargets(["edge 144", "node 26"]);
  assert.equal(t.length, 2);
  assert.equal(t[1].browser, "node");
});

test("parses object map with aliases", () => {
  const t = parseTargets({ ff: 139, ios_saf: ">= 17", chrome: 144 });
  assert.deepEqual(t.map((x) => x.browser), ["firefox", "ios_saf", "chrome"]);
  assert.equal(t[1].minVersion, "17");
});

test("parses array of objects", () => {
  const [t] = parseTargets([{ browser: "safari", minVersion: "27.3", channel: "beta" }]);
  assert.equal(t.channel, "beta");
});

test("normalizes browser aliases and case", () => {
  const t = parseTargets("Chrome 144, AND_CHR 144, ios 17");
  assert.deepEqual(t.map((x) => x.browser), ["chrome", "chrome_android", "ios_saf"]);
});

test("rejects dynamic browserslist queries with the token named", () => {
  assert.throws(() => parseTargets("last 2 versions"), (e) => e instanceof TargetParseError && /last 2 versions/.test(e.message));
  assert.throws(() => parseTargets("> 0.5%"), TargetParseError);
  assert.throws(() => parseTargets("defaults"), TargetParseError);
});

test("rejects garbage and missing targets", () => {
  assert.throws(() => parseTargets("chrome"), TargetParseError);
  assert.throws(() => parseTargets(null), TargetParseError);
  assert.throws(() => parseTargets("safari 17 banana"), TargetParseError);
});

test("version comparison is segment-wise numeric", () => {
  assert.equal(compareVersions("27.3", "27.2"), 1);
  assert.equal(compareVersions("144", "144"), 0);
  assert.equal(compareVersions("139", "144"), -1);
  assert.equal(compareVersions("17.10", "17.9"), 1); // numeric, not lexicographic
  assert.equal(compareVersions("26.0.1", "26"), 1);
});
