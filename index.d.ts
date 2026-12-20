export interface Target {
  browser: string;
  minVersion: string;
  channel: string | null;
  raw: string;
}

export interface Verdict extends Target {
  verdict: "supported" | "unsupported" | "unknown" | "supported-preview";
  reason: string;
  since: string | null | undefined;
  source: string | null;
}

export interface BaselineStatus {
  status: "limited" | "newly-available";
  blockedBy: string[];
  newlyAvailableDate: string | null;
  widelyAvailableDate: string | null;
}

export interface Decision {
  inject: boolean;
  mode: "auto" | "always" | "never";
  needsPolyfill: boolean;
  verdicts: Verdict[];
  warnings: string[];
  baseline: BaselineStatus;
  dataVersion: string;
  polyfill: string;
  estimatedBytesSaved: number | null;
  polyfillSizeLabel: string | null;
  removable: boolean;
}

export interface UnpluginTemporalOptions {
  /** Explicit minimum versions: "chrome 144, safari 17", an array, or an object map. Dynamic browserslist queries are rejected. */
  targets: string | string[] | Target[] | Record<string, string | number>;
  /** "auto" (default) decides from targets; "always"/"never" override with warnings. */
  mode?: "auto" | "always" | "never";
  /** Treat preview-channel support (e.g. Safari beta) as covering the target. Default false. */
  allowPreview?: boolean;
  /** Polyfill package to inject. Default "temporal-polyfill". */
  polyfill?: string;
  /** Override the estimated min+gzip polyfill size used in the report. */
  polyfillBytes?: number;
  /** "static" injects at build time; "runtime" lazy-loads only when Temporal is missing. Default "static". */
  strategy?: "static" | "runtime";
  /** "usage" injects into modules referencing Temporal; "entry" only into listed entries. Default "usage". */
  inject?: "usage" | "entry";
  entry?: string[];
  /** Print the build report. Default true. */
  report?: boolean;
  /** Also write the report to this path (.json writes JSON). */
  reportFile?: string | null;
  onReport?: ((json: unknown, text: string) => void) | null;
}

export declare function decide(options: UnpluginTemporalOptions): Decision;
export declare function parseTargets(input: UnpluginTemporalOptions["targets"]): Target[];
export declare function compareVersions(a: string, b: string): -1 | 0 | 1;
export declare function baselineStatus(support?: unknown): BaselineStatus;
export declare function formatReport(decision: Decision, buildStats?: Record<string, unknown>): string;
export declare function reportJson(decision: Decision, buildStats?: Record<string, unknown>): unknown;
export declare const TEMPORAL_SUPPORT: Record<string, { since: string | null; sinceDate: string | null; source: string; preview?: { version: string; channel: string; date: string } }>;
export declare const DATA_VERSION: string;
export declare class TargetParseError extends Error { token: string }

declare const unpluginTemporal: {
  vite: (options: UnpluginTemporalOptions) => unknown;
  rollup: (options: UnpluginTemporalOptions) => unknown;
  webpack: (options: UnpluginTemporalOptions) => unknown;
  esbuild: (options: UnpluginTemporalOptions) => unknown;
  rspack: (options: UnpluginTemporalOptions) => unknown;
  rolldown: (options: UnpluginTemporalOptions) => unknown;
};
export { unpluginTemporal };
export default unpluginTemporal;
