import Fastify, { type FastifyServerOptions } from "fastify";
import type { PrismaClient } from "@prisma/client";
import { ZodError } from "zod";
import { createAuth } from "./auth.js";
import type { extractRecipe } from "./extractor.js";
import { recipeRoutes } from "./routes/recipes.js";
import type { fetchInstagramCaption } from "./services/instagram.js";

/** Usługi zewnętrzne są wstrzykiwane, żeby testy działały bez sieci i kosztów. */
export interface AppDeps {
  prisma: PrismaClient;
  /** Null wyłącza logowanie, tylko do pracy lokalnej. */
  password: string | null;
  fetchCaption: typeof fetchInstagramCaption;
  extract: typeof extractRecipe;
}

export function buildApp(
  deps: AppDeps,
  logger: FastifyServerOptions["logger"] = false,
) {
  const app = Fastify({ logger });

  app.setErrorHandler((err, request, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: "validation_failed",
        message: err.issues[0]?.message ?? "Nieprawidłowe dane.",
        issues: err.issues,
      });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status < 500) {
      return reply
        .status(status)
        .send({ error: "bad_request", message: "Nieprawidłowe żądanie." });
    }
    request.log.error({ err }, "unhandled error");
    return reply
      .status(500)
      .send({ error: "server_error", message: "Błąd serwera." });
  });

  // Sprawdza też bazę, bo bez niej aplikacja nie działa.
  app.get("/health", async () => {
    await deps.prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  });

  const auth = deps.password === null ? null : createAuth(deps.password);
  if (auth) {
    app.register(async (api) => auth.loginRoute(api), { prefix: "/api" });
  }
  app.register(
    async (api) => {
      if (auth) api.addHook("onRequest", auth.requireLogin);
      recipeRoutes(api, deps);
    },
    { prefix: "/api" },
  );
  return app;
}
