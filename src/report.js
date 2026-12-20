// The build report is a first-class output: a conditional-injection
// plugin that cannot explain itself will be removed at the first
// "why is this in my bundle?" question. The report answers it, and
// tells the team the day the plugin becomes removable.

export function formatReport(decision, buildStats = {}) {
  const lines = [];
  lines.push(`unplugin-temporal — Temporal polyfill decision (data snapshot ${decision.dataVersion})`);
  lines.push("");
  lines.push(
    decision.inject && decision.needsPolyfill
      ? `Decision: INJECT ${decision.polyfill} — at least one target lacks native Temporal.`
      : decision.inject
        ? `Decision: INJECT ${decision.polyfill} (mode "always") — every target supports Temporal natively, but the polyfill is forced.`
        : decision.needsPolyfill
          ? `Decision: NO polyfill (mode "never") — at least one target lacks native Temporal and will throw at runtime.`
          : `Decision: NO polyfill — every target supports Temporal natively.`,
  );
  lines.push("");
  lines.push("Targets:");
  for (const v of decision.verdicts) {
    lines.push(`  [${v.verdict}] ${v.raw} — ${v.reason}`);
  }
  lines.push("");
  const b = decision.baseline;
  lines.push(
    b.status === "limited"
      ? `Baseline: limited — blocked by ${b.blockedBy.join(", ")} (no stable Temporal yet).`
      : `Baseline: newly available since ${b.newlyAvailableDate}; widely available ${b.widelyAvailableDate}.`,
  );
  if (!decision.inject && decision.estimatedBytesSaved != null) {
    lines.push(
      `Estimated saving vs always shipping the polyfill: ~${decision.estimatedBytesSaved} bytes min+gzip (${decision.polyfillSizeLabel}). Estimate only — measure your bundle for the real number.`,
    );
  }
  if (buildStats.filesInjected != null) {
    lines.push(`Modules injected this build: ${buildStats.filesInjected}${buildStats.filesSkippedAlreadyPolyfilled ? ` (${buildStats.filesSkippedAlreadyPolyfilled} already imported a polyfill and were left alone)` : ""}.`);
    if (decision.inject && buildStats.filesInjected === 0 && buildStats.mode === "usage") {
      lines.push("Note: no module referenced Temporal, so nothing was injected this build. If Temporal arrives via a dependency, switch to inject: \"entry\".");
    }
  }
  if (decision.removable) {
    lines.push("");
    lines.push("This plugin is now a no-op for your targets. You can remove unplugin-temporal and the polyfill dependency; keep the report in your changelog as the receipt.");
  }
  for (const w of decision.warnings) lines.push(`Warning: ${w}`);
  return lines.join("\n") + "\n";
}

export function reportJson(decision, buildStats = {}) {
  return {
    tool: "unplugin-temporal",
    dataVersion: decision.dataVersion,
    inject: decision.inject,
    mode: decision.mode,
    polyfill: decision.polyfill,
    removable: decision.removable,
    estimatedBytesSaved: decision.estimatedBytesSaved,
    baseline: decision.baseline,
    verdicts: decision.verdicts.map((v) => ({
      target: v.raw,
      browser: v.browser,
      minVersion: v.minVersion,
      channel: v.channel,
      verdict: v.verdict,
      reason: v.reason,
      source: v.source,
    })),
    warnings: decision.warnings,
    build: buildStats,
  };
}
