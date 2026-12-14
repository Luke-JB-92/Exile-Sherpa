// Builds main + preload with esbuild and the renderer with Vite.
import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import react from "@vitejs/plugin-react";
import { rmSync, mkdirSync, copyFileSync, cpSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
rmSync(join(here, "dist"), { recursive: true, force: true });

const common = { bundle: true, platform: "node", target: "node22", format: "cjs", external: ["electron"], sourcemap: false, loader: { ".txt": "text" }, logLevel: "warning" };
await esbuild({ ...common, entryPoints: [join(here, "src/main/main.ts")], outfile: join(here, "dist/main/main.cjs") });
await esbuild({ ...common, entryPoints: [join(here, "src/preload/preload.ts")], outfile: join(here, "dist/preload/preload.cjs") });
await esbuild({ ...common, entryPoints: [join(here, "src/main/keys.ts")], outfile: join(here, "dist/main/keys.cjs") });

await viteBuild({
  root: join(here, "src/renderer"),
  base: "./",
  plugins: [react()],
  logLevel: "warn",
  build: {
    outDir: join(here, "dist/renderer"),
    emptyOutDir: true,
    target: "chrome130",
    rollupOptions: { input: { index: join(here, "src/renderer/index.html"), overlay: join(here, "src/renderer/overlay.html"), frames: join(here, "src/renderer/frames.html") } },
  },
});
mkdirSync(join(here, "dist/icons"), { recursive: true });
for (const f of ["icon.ico", "icon-256.png", "icon-64.png"]) copyFileSync(join(here, "build-resources", f), join(here, "dist/icons", f));
// uiohook-napi (key listener) loads its native binary from <bundle dir>/../prebuilds.
const hook = dirname(createRequire(import.meta.url).resolve("uiohook-napi/package.json"));
cpSync(join(hook, "prebuilds", "win32-x64"), join(here, "dist/prebuilds/win32-x64"), { recursive: true });
console.log("build ok");
