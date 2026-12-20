#!/usr/bin/env node
import { decide } from "./decide.js";
import { formatReport, reportJson } from "./report.js";

// unplugin-temporal check --targets "chrome 144, safari 17" [--json] [--strict]
// Exit codes: 0 = report printed; 1 = --strict and a polyfill is
// needed (for CI gates that want to fail when targets regress);
// 2 = usage/parse error.

const args = process.argv.slice(2);
const cmd = args[0];
if (cmd !== "check") {
  console.error('Usage: unplugin-temporal check --targets "chrome 144, safari 17" [--json] [--strict] [--allow-preview] [--polyfill temporal-polyfill]');
  process.exit(2);
}
const opts = { json: false, strict: false, allowPreview: false };
for (let i = 1; i < args.length; i++) {
  const a = args[i];
  if (a === "--targets") opts.targets = args[++i];
  else if (a === "--polyfill") opts.polyfill = args[++i];
  else if (a === "--json") opts.json = true;
  else if (a === "--strict") opts.strict = true;
  else if (a === "--allow-preview") opts.allowPreview = true;
  else {
    console.error(`Unknown argument: ${a}`);
    process.exit(2);
  }
}
if (!opts.targets) {
  console.error('--targets is required, e.g. --targets "chrome 144, safari 17"');
  process.exit(2);
}
try {
  const decision = decide(opts);
  console.log(opts.json ? JSON.stringify(reportJson(decision), null, 2) : formatReport(decision));
  process.exit(opts.strict && decision.inject ? 1 : 0);
} catch (err) {
  console.error(err.message);
  process.exit(2);
}
