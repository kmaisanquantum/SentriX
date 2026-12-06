import path from "node:path";
import { defineConfig } from "vitest/config";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://sentrix:sentrix@127.0.0.1:5432/sentrix_test?schema=public";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    pool: "forks",
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    server: {
      deps: {
        // next-auth v5 ships ESM that imports subpaths Vitest must transform for the alias to apply.
        inline: ["next-auth", "@auth/core"],
      },
    },
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      AUTH_SECRET: "vitest-only-secret-please-change-000000000000",
      AUTH_TRUST_HOST: "true",
      AUTH_URL: "http://localhost:3000",
      APP_URL: "http://localhost:3000",
      UPLOAD_DIR: "./.tmp-uploads",
      NODE_ENV: "test",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // next-auth v5 imports the ESM-only "next/server" subpath; map it so Vitest can resolve it.
      "next/server": "next/server.js",
    },
  },
});
