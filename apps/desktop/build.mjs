// Builds main + preload with esbuild and the renderer with Vite.
import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import react from "@vitejs/plugin-react";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
rmSync(join(here, "dist"), { recursive: true, force: true });

const common = { bundle: true, platform: "node", target: "node22", format: "cjs", external: ["electron"], sourcemap: false, loader: { ".txt": "text" }, logLevel: "warning" };
await esbuild({ ...common, entryPoints: [join(here, "src/main/main.ts")], outfile: join(here, "dist/main/main.cjs") });
await esbuild({ ...common, entryPoints: [join(here, "src/preload/preload.ts")], outfile: join(here, "dist/preload/preload.cjs") });

await viteBuild({
  root: join(here, "src/renderer"),
  base: "./",
  plugins: [react()],
  logLevel: "warn",
  build: { outDir: join(here, "dist/renderer"), emptyOutDir: true, target: "chrome130" },
});
console.log("build ok");
