import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { buildApp } from "./app.js";
import { env } from "./env.js";
import { extractRecipe } from "./extractor.js";
import { openLocalDb } from "./localDb.js";
import { fetchInstagramCaption } from "./services/instagram.js";

// Poza repo, bo OneDrive synchronizowałby pliki działającej bazy.
const dataDir = join(homedir(), ".recipe-analyzer", "db");
mkdirSync(dataDir, { recursive: true });

const { prisma, close } = await openLocalDb(dataDir);
const app = buildApp(
  {
    prisma,
    password: env.APP_PASSWORD || null,
    extract: extractRecipe,
    fetchCaption: fetchInstagramCaption,
  },
  { transport: { target: "pino-pretty" } },
);
app.addHook("onClose", close);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)));
}
await app.listen({ port: env.PORT, host: env.HOST });
