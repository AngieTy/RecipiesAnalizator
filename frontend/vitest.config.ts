import { defineConfig } from "vitest/config";

// Osobny plik, bo testy nie potrzebują konfiguracji Quasara.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
