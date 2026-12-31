// Migruje bazę tylko przy wdrożeniu produkcyjnym, żeby podgląd gałęzi
// nie zmieniał schematu działającej aplikacji.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("Brak DATABASE_URL_UNPOOLED.");
  }
  execSync("npm -w backend run db:deploy", { stdio: "inherit" });
}
