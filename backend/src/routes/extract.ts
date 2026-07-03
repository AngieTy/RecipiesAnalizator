import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { extractRecipe, ExtractionError } from "../extractor.js";
import { ConfigError } from "../anthropic.js";

const requestBodySchema = z.object({
  rawText: z
    .string()
    .min(10, "Tekst przepisu musi mieć co najmniej 10 znaków.")
    .max(20_000, "Tekst przepisu jest za długi (maksymalnie 20 000 znaków)."),
});

export const extractRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post("/recipes/extract", async (request, reply) => {
    const parsed = requestBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "validation_failed",
        message:
          parsed.error.issues[0]?.message ?? "Nieprawidłowe dane wejściowe.",
        issues: parsed.error.issues,
      });
    }

    try {
      const recipe = await extractRecipe(parsed.data.rawText);
      return reply.send(recipe);
    } catch (err) {
      if (err instanceof ConfigError) {
        request.log.error({ err }, "Anthropic API key not configured");
        return reply.status(500).send({
          error: err.code,
          message: err.message,
        });
      }
      if (err instanceof Anthropic.AuthenticationError) {
        request.log.error({ err }, "Anthropic authentication failed");
        return reply.status(500).send({
          error: "auth_error",
          message: "Klucz API Anthropic jest nieprawidłowy.",
        });
      }
      if (err instanceof Anthropic.RateLimitError) {
        request.log.warn({ err }, "Anthropic rate limit");
        return reply.status(429).send({
          error: "rate_limited",
          message:
            "Przekroczono limit zapytań do Claude API. Spróbuj za chwilę.",
        });
      }
      if (
        err instanceof Anthropic.BadRequestError &&
        /credit balance|billing/i.test(err.message)
      ) {
        request.log.error({ err }, "Anthropic credit balance too low");
        return reply.status(500).send({
          error: "billing_error",
          message:
            "Konto Anthropic nie ma kredytów. Doładuj konto na console.anthropic.com → Settings → Billing.",
        });
      }
      if (err instanceof ExtractionError) {
        request.log.error({ err }, "Extraction failed");
        return reply.status(502).send({
          error: err.code,
          message: err.message,
        });
      }
      request.log.error({ err }, "Unexpected error during extraction");
      return reply.status(502).send({
        error: "extraction_failed",
        message: "Ekstrakcja nie powiodła się z nieoczekiwanego powodu.",
      });
    }
  });
};
