import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7: adres bazy dla CLI (migracje) żyje tutaj, nie w schema.prisma.
// Musi być połączeniem bezpośrednim, bez poolera. Aplikacja łączy się osobno,
// przez driver adapter (src/vercel.ts). Bez env(), bo `prisma generate`
// ma działać także bez adresu bazy.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? "",
  },
});
