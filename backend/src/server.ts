import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "./app.js";
import { env } from "./env.js";
import { extractRecipe } from "./extractor.js";
import { fetchInstagramCaption } from "./services/instagram.js";

if (!env.DATABASE_URL) throw new Error("Brak DATABASE_URL.");
if (!env.APP_PASSWORD) throw new Error("Brak APP_PASSWORD.");

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
const app = buildApp(
  {
    prisma,
    password: env.APP_PASSWORD,
    extract: extractRecipe,
    fetchCaption: fetchInstagramCaption,
  },
  true,
);
app.addHook("onClose", () => prisma.$disconnect());
await app.listen({ port: env.PORT, host: env.HOST });
