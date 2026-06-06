import type { PrismaClient } from "@prisma/client";
import {
  searchOffProducts,
  OffRequestError,
  type OffPer100g,
} from "./offClient.js";

export type NutritionSource = "openfoodfacts_exact" | "openfoodfacts_fuzzy";
export type MatchConfidence = "exact" | "high" | "medium" | "low";

export interface NutritionLookupResult {
  found: boolean;
  per100g?: OffPer100g;
  source?: NutritionSource;
  matchConfidence?: MatchConfidence;
  offProductId?: string;
  productName?: string;
  brand?: string;
}

// Normalizacja do porównań: lower, bez akcentów, ł→l, tylko alfanumeryczne.
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Pokrycie: udział tokenów nazwy składnika obecnych w nazwie produktu OFF (0..1).
function tokenCoverage(ingredientName: string, productName: string): number {
  const a = new Set(normalize(ingredientName).split(" ").filter(Boolean));
  const b = new Set(normalize(productName).split(" ").filter(Boolean));
  if (a.size === 0) return 0;
  let hit = 0;
  for (const t of a) if (b.has(t)) hit++;
  return hit / a.size;
}

// Wyszukiwanie po samej nazwie składnika. Marka jest świadomie POMIJANA w zapytaniu —
// dorzucenie jej do search_terms psuje recall (np. "twaróg półtłusty Piątnica" = 0
// wyników, samo "twaróg półtłusty" = kilka). Dopasowanie exact po marce/barcodzie to
// późniejsza refinacja (B1/B3). Stąd source zawsze "openfoodfacts_fuzzy", a confidence
// maksymalnie "medium" — bez weryfikacji marki nie udajemy pewności "exact".
export async function lookupNutrition(
  prisma: PrismaClient,
  name: string,
): Promise<NutritionLookupResult> {
  try {
    const products = await searchOffProducts(name);
    if (products.length === 0) return { found: false };

    // OFF zwraca w kolejności popularności (unique_scans_n); searchOffProducts już
    // odfiltrował produkty bez kompletnych makr per 100g — bierzemy pierwszy.
    const best = products[0]!;
    const coverage = tokenCoverage(name, best.productName);

    const source: NutritionSource = "openfoodfacts_fuzzy";
    const matchConfidence: MatchConfidence = coverage >= 0.5 ? "medium" : "low";

    // Cache produktu (źródło prawdy makr, TTL 30 dni — odświeżamy fetchedAt).
    await prisma.offProductCache.upsert({
      where: { offProductId: best.offProductId },
      update: {
        name: best.productName,
        brand: best.brand ?? null,
        caloriesPer100g: best.per100g.calories,
        protein: best.per100g.protein,
        carbs: best.per100g.carbs,
        fat: best.per100g.fat,
        fetchedAt: new Date(),
      },
      create: {
        offProductId: best.offProductId,
        name: best.productName,
        brand: best.brand ?? null,
        caloriesPer100g: best.per100g.calories,
        protein: best.per100g.protein,
        carbs: best.per100g.carbs,
        fat: best.per100g.fat,
      },
    });

    return {
      found: true,
      per100g: best.per100g,
      source,
      matchConfidence,
      offProductId: best.offProductId,
      productName: best.productName,
      brand: best.brand,
    };
  } catch (err) {
    // 429/timeout/HTTP błąd OFF — nie wywalamy całego enrich, sygnalizujemy brak.
    if (err instanceof OffRequestError) return { found: false };
    throw err;
  }
}
