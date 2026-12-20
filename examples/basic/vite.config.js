import { defineConfig } from "vite";
import TemporalPlugin from "unplugin-temporal/vite";

// Targets come from the environment so the build-check script can
// prove both decisions against the same app code.
export default defineConfig({
  plugins: [
    TemporalPlugin({
      targets: process.env.TEMPORAL_TARGETS ?? "chrome 144, firefox 139, safari 17",
    }),
  ],
  build: { outDir: process.env.TEMPORAL_OUT ?? "dist" },
});
