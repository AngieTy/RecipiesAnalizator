import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./env.js";
import { dbPlugin } from "./plugins/db.js";
import { extractRoute } from "./routes/extract.js";
import { recipesRoute } from "./routes/recipes.js";
import { importRoute } from "./routes/import.js";

const fastify = Fastify({
  logger: {
    transport: {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:HH:MM:ss" },
    },
  },
});

await fastify.register(cors, { origin: env.CORS_ORIGIN });
await fastify.register(dbPlugin);

fastify.get("/health", async () => ({ ok: true }));

await fastify.register(extractRoute, { prefix: "/api" });
await fastify.register(recipesRoute, { prefix: "/api" });
await fastify.register(importRoute, { prefix: "/api" });

const shutdown = async (signal: string) => {
  fastify.log.info({ signal }, "shutting down");
  await fastify.close();
  process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

try {
  await fastify.listen({ port: env.PORT, host: "0.0.0.0" });
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}
