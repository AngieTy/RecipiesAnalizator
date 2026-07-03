import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import {
  fetchInstagramCaption,
  ApifyConfigError,
  InstagramFetchError,
} from "../services/instagram.js";

const requestBodySchema = z.object({
  url: z.string().url("Podaj poprawny link do posta na Instagramie."),
});

// Status HTTP wg rodzaju błędu importu. 502 = problem po stronie Apify/IG (przejściowy,
// front pokazuje fallback wklejenia). 400 = zły URL. 500 = brak/niepoprawny token (config).
function statusFor(code: string): number {
  switch (code) {
    case "invalid_url":
      return 400;
    case "apify_auth":
      return 500;
    default:
      return 502; // apify_error | apify_unreachable | empty_caption | post_unavailable
  }
}

export const importRoute: FastifyPluginAsync = async (fastify) => {
  // Z linku do posta IG pobiera opis (caption). Opis idzie potem do /recipes/extract.
  // Każdy błąd = sygnał dla frontu, by pokazać pole „wklej opis ręcznie".
  fastify.post("/recipes/import-preview", async (request, reply) => {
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
      const result = await fetchInstagramCaption(parsed.data.url);
      return reply.send(result); // { caption, sourceUrl }
    } catch (err) {
      if (err instanceof ApifyConfigError) {
        request.log.error({ err }, "Apify token not configured");
        return reply
          .status(500)
          .send({ error: err.code, message: err.message });
      }
      if (err instanceof InstagramFetchError) {
        request.log.warn({ err }, "Instagram import failed");
        return reply
          .status(statusFor(err.code))
          .send({ error: err.code, message: err.message });
      }
      request.log.error({ err }, "Unexpected error during Instagram import");
      return reply.status(502).send({
        error: "import_failed",
        message: "Import opisu nie powiódł się. Wklej opis ręcznie.",
      });
    }
  });
};
