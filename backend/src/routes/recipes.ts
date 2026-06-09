import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { saveRecipeBodySchema } from "../schemas/recipe.js";
import { CURRENT_USER_ID } from "../auth.js";

const idParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: "Nieprawidłowy identyfikator przepisu." })
    .int("Nieprawidłowy identyfikator przepisu.")
    .positive("Nieprawidłowy identyfikator przepisu."),
});

export const recipesRoute: FastifyPluginAsync = async (fastify) => {
  // Lista przepisów użytkownika: tylko nieusunięte (soft delete), najnowsze na górze.
  fastify.get("/recipes", async (request, reply) => {
    try {
      const recipes = await fastify.prisma.recipe.findMany({
        where: { userId: CURRENT_USER_ID, deletedAt: null },
        orderBy: { createdAt: "desc" },
      });
      return reply.send(recipes);
    } catch (err) {
      request.log.error({ err }, "Failed to list recipes");
      return reply.status(500).send({
        error: "list_failed",
        message: "Nie udało się pobrać listy przepisów.",
      });
    }
  });

  // Szczegół przepisu ze składnikami. 404 gdy brak / cudzy / soft-deleted.
  fastify.get("/recipes/:id", async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "validation_failed",
        message:
          parsed.error.issues[0]?.message ?? "Nieprawidłowe dane wejściowe.",
        issues: parsed.error.issues,
      });
    }

    try {
      const recipe = await fastify.prisma.recipe.findFirst({
        where: {
          id: parsed.data.id,
          userId: CURRENT_USER_ID,
          deletedAt: null,
        },
        include: { ingredients: { orderBy: { order: "asc" } } },
      });

      if (!recipe) {
        return reply.status(404).send({
          error: "not_found",
          message: "Nie znaleziono przepisu.",
        });
      }

      return reply.send(recipe);
    } catch (err) {
      request.log.error({ err }, "Failed to fetch recipe");
      return reply.status(500).send({
        error: "fetch_failed",
        message: "Nie udało się pobrać przepisu.",
      });
    }
  });

  fastify.post("/recipes", async (request, reply) => {
    const parsed = saveRecipeBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "validation_failed",
        message:
          parsed.error.issues[0]?.message ?? "Nieprawidłowe dane wejściowe.",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;

    try {
      const recipe = await fastify.prisma.recipe.create({
        data: {
          title: data.title,
          servings: data.servings,
          sourceType: data.sourceType,
          sourceUrl: data.sourceUrl,
          rawText: data.rawText, // niezmiennik: oryginalny tekst zawsze trzymany
          userId: CURRENT_USER_ID,
          ingredients: {
            create: data.ingredients.map((ing) => ({
              name: ing.name,
              brand: ing.brand,
              amount: ing.amount,
              unit: ing.unit,
              amountInGrams: ing.amountInGrams,
              order: ing.order,
            })),
          },
        },
        include: { ingredients: true },
      });

      return reply.status(201).send(recipe);
    } catch (err) {
      request.log.error({ err }, "Failed to save recipe");
      return reply.status(500).send({
        error: "save_failed",
        message: "Nie udało się zapisać przepisu.",
      });
    }
  });
};
