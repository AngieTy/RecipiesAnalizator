import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7: connection URL żyje tutaj (nie w schema.prisma). Ten URL używa CLI
// do migracji — musi być połączeniem bezpośrednim/sesyjnym (nie transaction pooler).
// Runtime aplikacji łączy się osobno przez driver adapter (patrz src/server.ts).
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DIRECT_URL"),
  },
});
