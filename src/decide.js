import { TEMPORAL_SUPPORT, BASELINE_CORE, DATA_VERSION, POLYFILL_SIZE_ESTIMATES } from "./data.js";
import { parseTargets, compareVersions } from "./targets.js";

// The deterministic core: targets + bundled support data -> decision.
// No I/O, no bundler APIs, fully unit-testable. Every verdict carries
// its reason and the data row's source so the build report can show
// its work.

export function verdictFor(target, support = TEMPORAL_SUPPORT, { allowPreview = false } = {}) {
  const row = support[target.browser];
  if (!row) {
    return {
      ...target,
      verdict: "unknown",
      reason: `no Temporal support data for "${target.browser}" in snapshot ${DATA_VERSION}; treated as unsupported (conservative)`,
      since: undefined,
      source: null,
    };
  }
  if (row.since != null) {
    const ok = compareVersions(target.minVersion, row.since) >= 0;
    return {
      ...target,
      verdict: ok ? "supported" : "unsupported",
      reason: ok
        ? `${target.browser} ${target.minVersion} >= ${row.since} (first stable with Temporal)`
        : `${target.browser} ${target.minVersion} < ${row.since} (first stable with Temporal)`,
      since: row.since,
      source: row.source,
    };
  }
  // No stable support in the snapshot.
  if (row.preview && target.channel) {
    const previewOk = compareVersions(target.minVersion, row.preview.version) >= 0;
    if (previewOk && allowPreview) {
      return {
        ...target,
        verdict: "supported-preview",
        reason: `${target.browser} ${target.minVersion} ${target.channel} has Temporal in preview (${row.preview.version} ${row.preview.channel}); allowed only because allowPreview is set — stable users below ${row.preview.version} still lack it`,
        since: null,
        source: row.source,
      };
    }
    return {
      ...target,
      verdict: "unsupported",
      reason: previewOk
        ? `${target.browser} has Temporal only in ${row.preview.version} ${row.preview.channel}; preview support does not cover stable users (set allowPreview only for preview-only audiences)`
        : `${target.browser} ${target.minVersion} ${target.channel} predates the ${row.preview.version} ${row.preview.channel} preview that adds Temporal`,
      since: null,
      source: row.source,
    };
  }
  return {
    ...target,
    verdict: "unsupported",
    reason: row.preview
      ? `no stable ${target.browser} release supports Temporal yet (only ${row.preview.version} ${row.preview.channel})`
      : `no stable ${target.browser} release supports Temporal in snapshot ${DATA_VERSION}`,
    since: null,
    source: row.source,
  };
}

export function baselineStatus(support = TEMPORAL_SUPPORT) {
  const blockedBy = BASELINE_CORE.filter((b) => support[b]?.since == null);
  if (blockedBy.length > 0) {
    return { status: "limited", blockedBy, newlyAvailableDate: null, widelyAvailableDate: null };
  }
  const dates = BASELINE_CORE.map((b) => support[b].sinceDate).filter(Boolean).sort();
  const newly = dates[dates.length - 1] ?? null;
  let widely = null;
  if (newly) {
    const d = new Date(`${newly}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + 30); // Baseline widely = newly + 30 months
    widely = d.toISOString().slice(0, 10);
  }
  return { status: "newly-available", blockedBy: [], newlyAvailableDate: newly, widelyAvailableDate: widely };
}

export function decide(options = {}) {
  const {
    targets,
    mode = "auto", // "auto" | "always" | "never"
    allowPreview = false,
    polyfill = "temporal-polyfill",
    polyfillBytes,
    support = TEMPORAL_SUPPORT,
  } = options;
  if (!["auto", "always", "never"].includes(mode)) {
    throw new Error(`unplugin-temporal: mode must be "auto", "always" or "never", got "${mode}"`);
  }
  if (typeof polyfill !== "string" || polyfill.trim() === "") {
    throw new Error(`unplugin-temporal: polyfill must be a non-empty module id, got ${JSON.stringify(polyfill)}`);
  }
  if (polyfillBytes !== undefined && !(Number.isFinite(polyfillBytes) && polyfillBytes >= 0)) {
    throw new Error(`unplugin-temporal: polyfillBytes must be a finite number >= 0, got ${polyfillBytes}`);
  }
  const parsed = parseTargets(targets);
  if (parsed.length === 0) throw new Error("unplugin-temporal: targets must not be empty");
  const verdicts = parsed.map((t) => verdictFor(t, support, { allowPreview }));
  const needsPolyfill = verdicts.some((v) => v.verdict === "unsupported" || v.verdict === "unknown");
  const warnings = [];
  let inject;
  if (mode === "always") {
    inject = true;
    if (!needsPolyfill) warnings.push('mode "always": polyfill injected even though every target supports Temporal natively');
  } else if (mode === "never") {
    inject = false;
    if (needsPolyfill) {
      const bad = verdicts.filter((v) => v.verdict !== "supported" && v.verdict !== "supported-preview").map((v) => v.raw);
      warnings.push(`mode "never": polyfill NOT injected, but these targets lack native Temporal and will throw at runtime: ${bad.join(", ")}`);
    }
  } else {
    inject = needsPolyfill;
  }
  for (const v of verdicts) {
    if (v.verdict === "unknown") warnings.push(v.reason);
    if (v.verdict === "supported-preview") warnings.push(v.reason);
  }
  const size = POLYFILL_SIZE_ESTIMATES[polyfill];
  const bytes = polyfillBytes ?? size?.bytes ?? null;
  return {
    inject,
    mode,
    needsPolyfill,
    verdicts,
    warnings,
    baseline: baselineStatus(support),
    dataVersion: DATA_VERSION,
    polyfill,
    estimatedBytesSaved: inject ? 0 : bytes,
    polyfillSizeLabel: size?.label ?? (bytes != null ? "project-supplied polyfillBytes" : null),
    removable: !inject && mode === "auto" && !needsPolyfill,
  };
}
