import { createUnplugin } from "unplugin";
import { decide } from "./decide.js";
import { shimCode } from "./shim.js";
import { applyInject, VIRTUAL_ID } from "./transform.js";
import { formatReport, reportJson } from "./report.js";

export { decide, verdictFor, baselineStatus } from "./decide.js";
export { parseTargets, compareVersions, TargetParseError } from "./targets.js";
export { formatReport, reportJson } from "./report.js";
export { TEMPORAL_SUPPORT, DATA_VERSION } from "./data.js";

// Factory separated from the unplugin wiring so tests can drive the
// hooks with a mock createUnplugin and no bundler installed.
export function createTemporalPluginFactory(options = {}) {
  const {
    strategy = "static", // "static" | "runtime"
    inject: injectMode = "usage", // "usage" | "entry"
    entry = [],
    report = true,
    reportFile = null,
    onReport = null,
  } = options;
  if (!["static", "runtime"].includes(strategy)) {
    throw new Error(`unplugin-temporal: strategy must be "static" or "runtime", got "${strategy}"`);
  }
  const decision = decide(options);
  const stats = { filesInjected: 0, filesSkippedAlreadyPolyfilled: 0, mode: injectMode, injectedFiles: [] };

  return {
    name: "unplugin-temporal",
    enforce: "pre",
    decision,
    stats,
    resolveId(id) {
      if (id === "unplugin-temporal/polyfill") return VIRTUAL_ID;
      return null;
    },
    load(id) {
      if (id === VIRTUAL_ID) return shimCode({ inject: decision.inject, polyfill: decision.polyfill, strategy });
      return null;
    },
    transformInclude(id) {
      // Bundler ids carry query strings (Vite ?v= hashes, Vue SFC
      // ?vue&type=script); the extension test must ignore them.
      const clean = String(id).split("?")[0];
      return /\.[cm]?[jt]sx?$/.test(clean) && !/(^|[\\/])node_modules([\\/]|$)/.test(clean);
    },
    transform(code, id) {
      if (!decision.inject) return null;
      const result = applyInject(code, id, { mode: injectMode, entry });
      if (result.reason === "already-polyfilled") stats.filesSkippedAlreadyPolyfilled += 1;
      if (!result.changed) return null;
      stats.filesInjected += 1;
      stats.injectedFiles.push(id);
      return { code: result.code, map: null };
    },
    async buildEnd() {
      const text = formatReport(decision, stats);
      if (report) console.log(text);
      if (onReport) onReport(reportJson(decision, stats), text);
      if (reportFile) {
        const { writeFile, mkdir } = await import("node:fs/promises");
        const { dirname } = await import("node:path");
        await mkdir(dirname(reportFile), { recursive: true });
        await writeFile(reportFile, reportFile.endsWith(".json") ? JSON.stringify(reportJson(decision, stats), null, 2) + "\n" : text);
      }
    },
  };
}

export const unpluginTemporal = createUnplugin((options) => createTemporalPluginFactory(options));

export default unpluginTemporal;
