import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  ANTHROPIC_API_KEY: z.string().optional(),
  APIFY_TOKEN: z.string().optional(),
  APP_PASSWORD: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(3000),
  // Lokalnie hasło jest opcjonalne, więc backend ma być dostępny tylko z tego komputera.
  HOST: z.string().default("127.0.0.1"),
});

export const env = envSchema.parse(process.env);
