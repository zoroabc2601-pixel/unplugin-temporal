import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const CLI = new URL("../src/cli.js", import.meta.url).pathname;

async function cli(args) {
  try {
    const { stdout, stderr } = await run(process.execPath, [CLI, ...args]);
    return { code: 0, stdout, stderr };
  } catch (e) {
    return { code: e.code, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

test("cli check prints the decision and exits 0", async () => {
  const r = await cli(["check", "--targets", "chrome 144, safari 17"]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /INJECT temporal-polyfill/);
});

test("cli --json emits parseable JSON", async () => {
  const r = await cli(["check", "--targets", "chrome 144", "--json"]);
  const json = JSON.parse(r.stdout);
  assert.equal(json.inject, false);
  assert.equal(json.removable, true);
});

test("cli --strict exits 1 when a polyfill is needed", async () => {
  const r = await cli(["check", "--targets", "safari 17", "--strict"]);
  assert.equal(r.code, 1);
  const ok = await cli(["check", "--targets", "chrome 144", "--strict"]);
  assert.equal(ok.code, 0);
});

test("cli usage errors exit 2", async () => {
  assert.equal((await cli([])).code, 2);
  assert.equal((await cli(["check"])).code, 2);
  assert.equal((await cli(["check", "--targets", "last 2 versions"])).code, 2);
});
