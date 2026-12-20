// Generates the virtual shim module the plugin injects. The shim is
// the only place polyfill specifics live:
// - "temporal-polyfill" installs the global itself via its /global
//   entrypoint (and defers to native Temporal when present).
// - "@js-temporal/polyfill" deliberately does NOT install a global,
//   so the shim assigns globalThis.Temporal only when missing —
//   native implementations always win.
// - A custom module id can be supplied for other polyfills; it is
//   imported for side effects and assumed to install the global.

export function shimCode({ inject, polyfill = "temporal-polyfill", strategy = "static" } = {}) {
  if (!["static", "runtime"].includes(strategy)) {
    throw new Error(`unplugin-temporal: strategy must be "static" or "runtime", got "${strategy}"`);
  }
  if (!inject) {
    return "// unplugin-temporal: every target supports Temporal natively; no polyfill injected.\nexport {};\n";
  }
  const install =
    polyfill === "temporal-polyfill"
      ? `import "temporal-polyfill/global";`
      : polyfill === "@js-temporal/polyfill"
        ? [
            `import { Temporal as __TemporalPolyfill } from "@js-temporal/polyfill";`,
            `if (typeof globalThis.Temporal === "undefined") { globalThis.Temporal = __TemporalPolyfill; }`,
          ].join("\n")
        : `import ${JSON.stringify(polyfill)};`;
  if (strategy === "runtime") {
    // Ship the polyfill as a lazy chunk, loaded only when the global
    // is missing. The top-level await keeps module execution order:
    // importers of this shim run after Temporal exists.
    const lazy =
      polyfill === "temporal-polyfill"
        ? `await import("temporal-polyfill/global");`
        : polyfill === "@js-temporal/polyfill"
          ? [
              `const { Temporal: __TemporalPolyfill } = await import("@js-temporal/polyfill");`,
              `globalThis.Temporal = __TemporalPolyfill;`,
            ].join("\n")
          : `await import(${JSON.stringify(polyfill)});`;
    return [
      "// unplugin-temporal: runtime strategy — polyfill loads only when Temporal is missing.",
      `if (typeof globalThis.Temporal === "undefined") {`,
      ...lazy.split("\n").map((l) => `  ${l}`),
      `}`,
      `export {};`,
      "",
    ].join("\n");
  }
  return ["// unplugin-temporal: static strategy — build-time decision says a target needs the polyfill.", install, "export {};", ""].join("\n");
}
