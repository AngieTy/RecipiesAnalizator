import { z } from "zod";

// Tagi porównujemy po nazwie, więc "#Sernik" i "sernik " to ten sam tag.
export function normalizeTag(tag: string): string {
  return tag
    .trim()
    .replace(/^#+/, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function uniqueTags(tags: string[]): string[] {
  return [...new Set(tags.map(normalizeTag).filter(Boolean))];
}

const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null);

const amount = z
  .number("Podaj liczbę.")
  .positive("Liczba musi być większa od zera.");

const optionalAmount = amount.nullish().transform((v) => v ?? null);
const optionalInt = amount
  .int("Podaj liczbę całkowitą.")
  .nullish()
  .transform((v) => v ?? null);

/** Pełna treść przepisu po sprawdzeniu. Link i oryginalny tekst nie są edytowalne. */
export const saveRecipeSchema = z.object({
  title: z.string("Tytuł jest wymagany.").trim().min(1, "Tytuł jest wymagany."),
  servings: optionalInt,
  pan: optionalText,
  ovenTempC: optionalInt,
  ovenMode: optionalText,
  bakeMinutes: optionalInt,
  notes: optionalText,
  steps: z.array(z.string().trim()).transform((steps) => steps.filter(Boolean)),
  tags: z.array(z.string()).transform(uniqueTags),
  ingredients: z
    .array(
      z.object({
        section: optionalText,
        name: z.string().trim().min(1, "Każdy składnik musi mieć nazwę."),
        brand: optionalText,
        amount: optionalAmount,
        unit: optionalText,
        grams: optionalAmount,
      }),
    )
    .min(1, "Przepis musi mieć co najmniej jeden składnik."),
});

/** Notatki należą do użytkowniczki, więc odczyt z tekstu ich nie zwraca. */
export type RecipeContent = Omit<z.output<typeof saveRecipeSchema>, "notes">;
