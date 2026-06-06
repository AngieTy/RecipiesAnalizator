import type { FastifyPluginAsync } from "fastify";
import { saveRecipeBodySchema } from "../schemas/recipe.js";
import { CURRENT_USER_ID } from "../auth.js";

export const recipesRoute: FastifyPluginAsync = async (fastify) => {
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
