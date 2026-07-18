import { build } from "esbuild";
import { rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });

const shared = {
  bundle: true,
  sourcemap: true,
  logLevel: "info",
};

// Main runs in Electron's Node context. Keep ESM so the bundled Codex SDK
// (which uses import.meta.url) works, and mark electron external.
await build({
  ...shared,
  entryPoints: { main: "src/main.ts" },
  outdir: "dist",
  platform: "node",
  format: "esm",
  target: "node20",
  external: ["electron"],
  banner: {
    js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);",
  },
});

// Preload must be CommonJS. Since package.json is "type": "module", a .js file
// would be treated as ESM, so emit .cjs explicitly.
await build({
  ...shared,
  entryPoints: { preload: "src/preload.ts" },
  outdir: "dist",
  platform: "node",
  format: "cjs",
  target: "node20",
  external: ["electron"],
  outExtension: { ".js": ".cjs" },
});

// Renderer runs in the Chromium context; bundle React in.
await build({
  ...shared,
  entryPoints: { renderer: "src/renderer/index.tsx" },
  outdir: "dist",
  platform: "browser",
  format: "iife",
  target: "chrome120",
  loader: { ".tsx": "tsx", ".ts": "tsx" },
  jsx: "automatic",
});
