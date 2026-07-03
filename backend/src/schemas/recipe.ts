import { z } from "zod";
import { ingredientSchema } from "../extractor.js";

// Body zapisu szkicu po przeglądzie na froncie. Reużywa ingredientSchema z extractora.
// Pola wzbogacenia (nutritionPer100g, nutritionSource, matchConfidence, custom) dojdą
// w Slice 3 razem z pipeline'em OFF/makr.
export const saveRecipeBodySchema = z.object({
  title: z.string().min(1),
  servings: z.number().int().positive().default(1),
  sourceType: z.enum(["instagram", "website", "manual"]).default("manual"),
  sourceUrl: z.string().url().optional(),
  rawText: z
    .string()
    .min(1, "rawText jest wymagany — trzymamy oryginalny tekst."),
  ingredients: z
    .array(ingredientSchema)
    .min(1, "Przepis musi mieć co najmniej jeden składnik."),
});

export type SaveRecipeBody = z.infer<typeof saveRecipeBodySchema>;
