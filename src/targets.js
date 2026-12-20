import { ALIASES } from "./data.js";

// Closed target grammar (v0.1). Supported forms:
//   "chrome 144"            minimum version 144
//   "chrome >= 144"         same, explicit
//   "safari 27.3 beta"      preview-channel target (see decide.js)
//   "ios_saf 17"            browserslist-style ids and aliases
//   { chrome: 144, safari: ">= 17" }   object map
// Anything else ("> 0.5%", "last 2 versions", "defaults") is a
// structured parse error naming the offending token: silently
// guessing a target set is how Safari users get broken builds.
// Unknown *browsers* parse fine and get an "unknown" verdict, which
// decide.js treats conservatively (inject).

export class TargetParseError extends Error {
  constructor(token, input) {
    super(
      `unplugin-temporal: cannot parse target "${token}" in "${input}". ` +
        `Supported forms: "chrome 144", "safari >= 17", "safari 27.3 beta", ` +
        `or an object map like { chrome: 144 }. Dynamic browserslist queries ` +
        `("last 2 versions", "> 0.5%") are not supported in v0.1 — resolve ` +
        `them to explicit minimum versions so builds stay reproducible.`,
    );
    this.name = "TargetParseError";
    this.token = token;
  }
}

export function normalizeBrowser(raw) {
  const key = String(raw).trim().toLowerCase().replace(/\s+/g, "_");
  return ALIASES[key] ?? key;
}

export function compareVersions(a, b) {
  const parse = (v) => String(v).split(".").map((s) => {
    // Strict digit segments: Number("") is 0 and Number("1e3") is 1000,
    // neither of which is a browser version.
    if (!/^\d+$/.test(s)) throw new TargetParseError(String(v), `${a} vs ${b}`);
    return Number(s);
  });
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

const VERSION_RE = /^\d+(?:\.\d+)*$/;
const CHANNELS = new Set(["beta", "preview", "tp", "technology preview", "nightly", "canary", "dev"]);

function normalizeChannel(raw, token, wholeInput) {
  if (raw == null || String(raw).trim() === "") return null;
  const text = String(raw).trim().toLowerCase();
  if (!CHANNELS.has(text)) throw new TargetParseError(token, wholeInput);
  return text === "tp" || text === "technology preview" ? "preview" : text;
}

function parseOne(raw, wholeInput) {
  const text = String(raw).trim();
  if (!text) throw new TargetParseError(raw, wholeInput);
  // "chrome >= 144" | "chrome 144" | "safari 27.3 beta"
  const m = text.match(/^([a-zA-Z][a-zA-Z0-9_-]*)\s*(?:>=\s*)?(\d+(?:\.\d+)*)\s*(.*)$/);
  if (!m) throw new TargetParseError(text, wholeInput);
  const [, browserRaw, version, rest] = m;
  const channel = normalizeChannel(rest, text, wholeInput);
  if (!VERSION_RE.test(version)) throw new TargetParseError(text, wholeInput);
  return { browser: normalizeBrowser(browserRaw), minVersion: version, channel, raw: text };
}

export function parseTargets(input) {
  if (input == null) {
    throw new TargetParseError("(missing)", "(missing targets)");
  }
  if (typeof input === "string") {
    return input.split(",").map((part) => parseOne(part, input));
  }
  if (Array.isArray(input)) {
    return input.map((item) => {
      if (typeof item === "string") return parseOne(item, input.join(", "));
      if (item && typeof item === "object" && "browser" in item) {
        const version = String(item.minVersion ?? item.version ?? "").trim();
        if (!VERSION_RE.test(version)) {
          throw new TargetParseError(`${item.browser} ${version}`.trim(), "targets array");
        }
        const channel = normalizeChannel(item.channel, `${item.browser} ${version}`, "targets array");
        return {
          browser: normalizeBrowser(item.browser),
          minVersion: version,
          channel,
          raw: `${item.browser} ${version}${channel ? ` ${channel}` : ""}`,
        };
      }
      throw new TargetParseError(JSON.stringify(item), "targets array");
    });
  }
  if (typeof input === "object") {
    return Object.entries(input).map(([browser, v]) => {
      const text = String(v).replace(/^>=\s*/, "").trim();
      const m = text.match(/^(\d+(?:\.\d+)*)\s*(.*)$/);
      if (!m) throw new TargetParseError(`${browser}: ${v}`, "targets object");
      const channel = normalizeChannel(m[2], `${browser}: ${v}`, "targets object");
      return { browser: normalizeBrowser(browser), minVersion: m[1], channel, raw: `${browser} ${v}` };
    });
  }
  throw new TargetParseError(String(input), String(input));
}
