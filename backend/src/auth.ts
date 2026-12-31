import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

const COOKIE = /(?:^|;\s*)session=(\d+)\.([\w-]{43})(?:;|$)/;
const YEAR_SECONDS = 365 * 24 * 60 * 60;
const MIN_LENGTH = 12;

const loginSchema = z.object({
  password: z.string("Podaj hasło.").min(1, "Podaj hasło.").max(200),
});

/**
 * Logowanie jednym hasłem. Sesja to podpisana data ważności w ciasteczku,
 * a klucz podpisu pochodzi z hasła, więc jego zmiana wylogowuje wszędzie.
 */
export function createAuth(password: string) {
  // Prób logowania nie liczymy, więc przed zgadywaniem chroni długość hasła.
  if (password.length < MIN_LENGTH) {
    throw new Error(`APP_PASSWORD musi mieć co najmniej ${MIN_LENGTH} znaków.`);
  }
  const derive = (text: string) => scryptSync(text, "recipe-analyzer", 32);
  const key = derive(password);
  const sign = (expires: string) =>
    createHmac("sha256", key).update(expires).digest();

  function isLoggedIn(request: FastifyRequest): boolean {
    const [, expires, signature] = request.headers.cookie?.match(COOKIE) ?? [];
    if (!expires || !signature) return false;
    return (
      timingSafeEqual(Buffer.from(signature, "base64url"), sign(expires)) &&
      Number(expires) > Date.now()
    );
  }

  return {
    requireLogin: async (request: FastifyRequest, reply: FastifyReply) => {
      if (isLoggedIn(request)) return;
      return reply
        .status(401)
        .send({ error: "unauthorized", message: "Zaloguj się." });
    },

    loginRoute(app: FastifyInstance): void {
      app.post("/login", async (request, reply) => {
        const body = loginSchema.parse(request.body);
        if (!timingSafeEqual(derive(body.password), key)) {
          return reply
            .status(401)
            .send({ error: "wrong_password", message: "Nieprawidłowe hasło." });
        }
        const expires = String(Date.now() + YEAR_SECONDS * 1000);
        const value = `${expires}.${sign(expires).toString("base64url")}`;
        // Lax, bo „Udostępnij" otwiera aplikację z zewnątrz.
        return reply
          .header(
            "Set-Cookie",
            `session=${value}; Max-Age=${YEAR_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Lax`,
          )
          .status(204)
          .send();
      });
    },
  };
}
