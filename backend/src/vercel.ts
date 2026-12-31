import type { IncomingMessage, ServerResponse } from "node:http";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import { buildApp } from "./app.js";
import { env } from "./env.js";
import { extractRecipe } from "./extractor.js";
import { fetchInstagramCaption } from "./services/instagram.js";

if (!env.DATABASE_URL) throw new Error("Brak DATABASE_URL.");
if (!env.APP_PASSWORD) throw new Error("Brak APP_PASSWORD.");

const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
// Zamyka bezczynne połączenia, zanim Vercel uśpi funkcję.
attachDatabasePool(pool);

const app = buildApp(
  {
    prisma: new PrismaClient({ adapter: new PrismaPg(pool) }),
    password: env.APP_PASSWORD,
    extract: extractRecipe,
    fetchCaption: fetchInstagramCaption,
  },
  true,
);

/** Vercel sam przyjmuje połączenia, więc Fastify dostaje gotowe żądania bez listen(). */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await app.ready();
  app.server.emit("request", req, res);
}
