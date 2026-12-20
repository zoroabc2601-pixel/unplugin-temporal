// Bundled Temporal support data. This is a versioned snapshot, not a
// live lookup: builds must be reproducible offline, so the decision
// engine never fetches caniuse/BCD at build time. Data releases bump
// DATA_VERSION and add a CHANGELOG entry citing the source read.
//
// Snapshot originally read 2026-12-04 from caniuse/MDN-derived
// trackers and vendor release notes; Safari rows updated from
// Apple's stable 27.3 notes read 2026-12-15 (see `source` per row). "since" is the first
// *stable, unflagged* release exposing the Temporal global.
// `since: null` means no stable release supports it yet; a preview
// channel does not count as stable support for shipping decisions.

export const DATA_VERSION = "2026-12-15";
export const DATA_READ_AT = "2026-12-15";

export const TEMPORAL_SUPPORT = {
  chrome: {
    since: "144",
    sinceDate: "2026-01-13",
    source: "web-features explorer / caniuse (read 2026-12-04)",
  },
  chrome_android: {
    since: "144",
    sinceDate: "2026-01-13",
    source: "web-features explorer / caniuse (read 2026-12-04)",
  },
  edge: {
    since: "144",
    sinceDate: "2026-01-21",
    source: "web-features explorer / caniuse (read 2026-12-04)",
  },
  firefox: {
    since: "139",
    sinceDate: "2025-05-27",
    source: "web-features explorer / caniuse (read 2026-12-04)",
  },
  firefox_android: {
    since: "139",
    sinceDate: "2025-05-27",
    source: "web-features explorer / caniuse (read 2026-12-04)",
  },
  opera: {
    since: "131",
    sinceDate: null,
    source: "caniuse feature data as reported 2026-11-13 (read 2026-12-04)",
  },
  safari: {
    since: "27.3",
    sinceDate: "2026-12-14",
    source:
      "Apple Safari 27.3 Release Notes, released 2026-12-14, build 20626.1.29: Added support for Temporal (read 2026-12-15)",
  },
  ios_saf: {
    since: "27.3",
    sinceDate: "2026-12-14",
    source:
      "Apple Safari 27.3 Release Notes (available for iOS 27.3, build 24C69), released 2026-12-14: Added support for Temporal (read 2026-12-15)",
  },
  samsung: {
    since: null,
    sinceDate: null,
    source: "Samsung Internet 31 listed unsupported (caniuse as reported 2026-11-13)",
  },
  node: {
    since: "26",
    sinceDate: "2026-05-05",
    source: "Node.js 26 release: Temporal enabled by default (read 2026-12-04)",
  },
};

// The four engines Baseline tracks. Temporal is "limited" while any
// of these lacks stable support.
export const BASELINE_CORE = ["chrome", "edge", "firefox", "safari"];

// Estimated min+gzip size of the default polyfill, used only for the
// report's "bytes saved when no-op" line. Overridable per project;
// it is an estimate from the package page, not a measurement of any
// particular bundle.
export const POLYFILL_SIZE_ESTIMATES = {
  "temporal-polyfill": { bytes: 19200, label: "~19.2 kB min+gzip (npm package page, read 2026-12-04)" },
  "@js-temporal/polyfill": { bytes: 44000, label: "~44 kB min+gzip (secondary comparisons, read 2026-12-04)" },
};

export const ALIASES = {
  ff: "firefox",
  fx: "firefox",
  chromeandroid: "chrome_android",
  "chrome-android": "chrome_android",
  and_chr: "chrome_android",
  ff_android: "firefox_android",
  and_ff: "firefox_android",
  ios: "ios_saf",
  ios_safari: "ios_saf",
  safari_ios: "ios_saf",
  samsunginternet: "samsung",
  nodejs: "node",
};
