import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["tools/pob-check/check.test.ts"] } });
