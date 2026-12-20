// Decides, per module, whether the shim import is prepended.
// Default "usage" mode injects into modules that reference the
// Temporal identifier: the prepended import is hoisted by the
// bundler, so the polyfill executes before that module's body.
// "entry" mode injects only into explicitly listed entry files.

export const VIRTUAL_ID = "\0unplugin-temporal/polyfill";
export const IMPORT_LINE = `import "unplugin-temporal/polyfill";`;

const TEMPORAL_USE_RE = /\bTemporal\b/;
// A real import/export-from statement at the start of a line (the
// clause may span lines). A mere mention in a comment or string must
// not suppress injection — that was a silent false negative.
const ALREADY_POLYFILLED_RE =
  /^\s*(?:import|export)\s+(?:[^"';]*?\sfrom\s+)?["'](?:temporal-polyfill|@js-temporal\/polyfill|unplugin-temporal\/polyfill)(?:\/global)?["']/m;
const NODE_MODULES_RE = /(^|[\\/])node_modules([\\/]|$)/;

function normalizeId(id) {
  return String(id).split("?")[0].replaceAll("\\", "/");
}

export function shouldInject(code, id, { mode = "usage", entry = [] } = {}) {
  if (!id || NODE_MODULES_RE.test(id) || id.startsWith("\0")) return { inject: false, reason: "excluded-path" };
  if (ALREADY_POLYFILLED_RE.test(code)) return { inject: false, reason: "already-polyfilled" };
  if (mode === "entry") {
    const cleanId = normalizeId(id);
    const hit = entry.some((e) => {
      const cleanEntry = normalizeId(e).replace(/^\.\//, "");
      return cleanId === cleanEntry || cleanId.endsWith(`/${cleanEntry}`);
    });
    return hit ? { inject: true, reason: "entry" } : { inject: false, reason: "not-entry" };
  }
  if (mode === "usage") {
    return TEMPORAL_USE_RE.test(code)
      ? { inject: true, reason: "uses-temporal" }
      : { inject: false, reason: "no-temporal-usage" };
  }
  throw new Error(`unplugin-temporal: inject mode must be "usage" or "entry", got "${mode}"`);
}

export function applyInject(code, id, options = {}) {
  const decision = shouldInject(code, id, options);
  if (!decision.inject) return { code, changed: false, reason: decision.reason };
  // Keep the shebang and the directive prologue ("use strict",
  // "use client", "use server", ...) intact: insert after them, or
  // frameworks that scan the prologue stop recognising the directives.
  const lines = code.split("\n");
  let at = 0;
  if (lines[0]?.startsWith("#!")) at = 1;
  while (/^\s*(["'])use [a-z][a-z ]*\1;?\s*$/.test(lines[at] ?? "")) at += 1;
  lines.splice(at, 0, IMPORT_LINE);
  return { code: lines.join("\n"), changed: true, reason: decision.reason };
}
