import type { Prisma } from "@prisma/client";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { AppDeps } from "../app.js";
import { ReadError } from "../readError.js";
import { saveRecipeSchema, type RecipeContent } from "../recipeSchema.js";
import { instagramPostId, normalizeSourceUrl } from "../source.js";

const rawTextSchema = z
  .string()
  .trim()
  .min(10, "Tekst przepisu musi mieć co najmniej 10 znaków.")
  .max(20_000, "Tekst przepisu może mieć najwyżej 20 000 znaków.");

const createSchema = z
  .object({
    url: z
      .url({ protocol: /^https?$/, error: "Podaj poprawny link." })
      .optional(),
    text: rawTextSchema.optional(),
  })
  .refine((b) => b.url || b.text, "Podaj link albo tekst przepisu.");

const readSchema = z.object({ text: rawTextSchema.optional() });
const idSchema = z.object({
  id: z.coerce.number("Nieprawidłowy numer przepisu.").int().positive(),
});
const listSchema = z.object({ trash: z.literal("1").optional() });

const full = {
  ingredients: { orderBy: { position: "asc" } },
  tags: { orderBy: { name: "asc" } },
} satisfies Prisma.RecipeInclude;

const notFound = (reply: FastifyReply) =>
  reply
    .status(404)
    .send({ error: "not_found", message: "Nie znaleziono przepisu." });

export function recipeRoutes(app: FastifyInstance, deps: AppDeps): void {
  const { prisma } = deps;

  const findRecipe = (id: number) =>
    prisma.recipe.findUnique({ where: { id }, include: full });

  /** Podmienia składniki i tagi razem z resztą pól, w jednej transakcji. */
  function writeContent(
    id: number,
    { ingredients, tags, ...fields }: RecipeContent,
    extra: Prisma.RecipeUpdateInput,
  ) {
    return prisma.recipe.update({
      where: { id },
      data: {
        ...fields,
        ...extra,
        readError: null,
        ingredients: {
          deleteMany: {},
          create: ingredients.map((ing, i) => ({ ...ing, position: i + 1 })),
        },
        tags: {
          set: [],
          connectOrCreate: tags.map((name) => ({
            where: { name },
            create: { name },
          })),
        },
      },
      include: full,
    });
  }

  // Wszystko, czego potrzebuje szukanie po nazwie, składniku i tagu.
  app.get("/recipes", async (request) => {
    const { trash } = listSchema.parse(request.query);
    return prisma.recipe.findMany({
      where: { deletedAt: trash ? { not: null } : null },
      orderBy: { createdAt: "desc" },
      omit: { rawText: true, steps: true },
      include: {
        ingredients: { select: { name: true }, orderBy: { position: "asc" } },
        tags: { orderBy: { name: "asc" } },
      },
    });
  });

  // Zapisuje sam link lub tekst. Treść odczytuje osobne żądanie /read,
  // dzięki czemu link przetrwa każdy błąd odczytu.
  app.post("/recipes", async (request, reply) => {
    const { url, text } = createSchema.parse(request.body);
    if (!url) {
      const recipe = await prisma.recipe.create({
        data: { sourceType: "manual", rawText: text },
        include: full,
      });
      return reply.status(201).send(recipe);
    }

    const source = normalizeSourceUrl(url);
    const existing = await prisma.recipe.findUnique({
      where: { sourceUrl: source.sourceUrl },
    });
    if (existing) {
      // Ponowny zapis linku z kosza przywraca przepis.
      return prisma.recipe.update({
        where: { id: existing.id },
        data: { deletedAt: null },
        include: full,
      });
    }
    const recipe = await prisma.recipe.create({
      data: { ...source, rawText: text },
      include: full,
    });
    return reply.status(201).send(recipe);
  });

  // Nieudany odczyt też kończy się kodem 200: przepis ma status "failed"
  // i powód w readError.
  app.post("/recipes/:id/read", async (request, reply) => {
    const { id } = idSchema.parse(request.params);
    const { text } = readSchema.parse(request.body ?? {});
    const recipe = await prisma.recipe.findUnique({ where: { id } });
    if (!recipe) return notFound(reply);
    if (recipe.status === "ready") {
      return reply.status(409).send({
        error: "already_saved",
        message: "Ten przepis jest już sprawdzony i zapisany.",
      });
    }

    await prisma.recipe.update({
      where: { id },
      data: { status: "reading", readError: null, rawText: text },
    });
    try {
      let rawText = text ?? recipe.rawText;
      if (!rawText) {
        const url = recipe.sourceUrl;
        if (!url || !instagramPostId(url)) {
          throw new ReadError(
            "Z tej strony nie umiem jeszcze pobrać przepisu. Wklej jego tekst.",
          );
        }
        rawText = await deps.fetchCaption(url);
        await prisma.recipe.update({ where: { id }, data: { rawText } });
      }
      const tags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
      const content = await deps.extract(
        rawText,
        tags.map((t) => t.name),
      );
      // Drugi odczyt tego samego przepisu mógł się skończyć wcześniej,
      // a jego wynik może być już poprawiony ręcznie.
      const current = await findRecipe(id);
      if (current?.status !== "reading") return current ?? notFound(reply);
      return await writeContent(id, content, { status: "review" });
    } catch (err) {
      request.log.warn({ err, id }, "recipe read failed");
      await prisma.recipe.updateMany({
        where: { id, status: "reading" },
        data: {
          status: "failed",
          readError:
            err instanceof ReadError
              ? err.message
              : "Odczyt się nie udał. Spróbuj ponownie.",
        },
      });
      return findRecipe(id);
    }
  });

  app.get("/recipes/:id", async (request, reply) => {
    const { id } = idSchema.parse(request.params);
    return (await findRecipe(id)) ?? notFound(reply);
  });

  app.put("/recipes/:id", async (request, reply) => {
    const { id } = idSchema.parse(request.params);
    const { notes, ...content } = saveRecipeSchema.parse(request.body);
    if (!(await findRecipe(id))) return notFound(reply);
    return writeContent(id, content, { notes, status: "ready" });
  });

  app.delete("/recipes/:id", async (request, reply) => {
    const { id } = idSchema.parse(request.params);
    if (!(await findRecipe(id))) return notFound(reply);
    await prisma.recipe.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return reply.status(204).send();
  });

  app.post("/recipes/:id/restore", async (request, reply) => {
    const { id } = idSchema.parse(request.params);
    if (!(await findRecipe(id))) return notFound(reply);
    return prisma.recipe.update({
      where: { id },
      data: { deletedAt: null },
      include: full,
    });
  });

  app.get("/tags", () =>
    prisma.tag.findMany({
      where: { recipes: { some: { deletedAt: null } } },
      orderBy: { name: "asc" },
    }),
  );
}
