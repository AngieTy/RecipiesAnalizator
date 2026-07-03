// Warstwa komunikacji z backendem Fastify. Wszystkie ścieżki idą przez proxy
// dev (/api → 127.0.0.1:3000, patrz quasar.config.ts). Typy DTO odwzorowują
// kontrakty backendu (backend/src/schemas + extractor + model Prismy).

// ─── Typy DTO ────────────────────────────────────────────────────────────

/** Składnik po ekstrakcji / do zapisu (backend: ingredientSchema). */
// `| undefined` na polach opcjonalnych świadomie — kod ustawia je na undefined
// przy edycji (exactOptionalPropertyTypes jest włączone w tsconfig Quasara).
export interface IngredientDraft {
  name: string;
  brand?: string | undefined;
  amount?: number | undefined;
  unit?: string | undefined;
  amountInGrams?: number | undefined;
  order: number;
}

/** Wynik POST /api/recipes/extract (backend: extractedRecipeSchema). */
export interface ExtractedRecipe {
  title: string;
  servings?: number | undefined;
  ingredients: IngredientDraft[];
  instructions: string;
}

export type SourceType = "instagram" | "website" | "manual";

/** Body POST /api/recipes (backend: saveRecipeBodySchema). Bez instructions —
 *  Recipe nie ma takiej kolumny, oryginał trzymamy w rawText. */
export interface SaveRecipeBody {
  title: string;
  servings?: number | undefined;
  sourceType: SourceType;
  sourceUrl?: string | undefined;
  rawText: string;
  ingredients: IngredientDraft[];
}

/** Wiersz Recipe z bazy (GET /api/recipes — lista, bez składników). */
export interface Recipe {
  id: number;
  title: string;
  sourceUrl: string | null;
  sourceType: string;
  rawText: string | null;
  photoUrl: string | null;
  servings: number;
  categoryId: number | null;
  userId: number;
  ingredientHash: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Składnik zapisany w bazie (część szczegółu). */
export interface SavedIngredient {
  id: number;
  name: string;
  brand: string | null;
  amount: number | null;
  unit: string | null;
  amountInGrams: number | null;
  order: number;
  recipeId: number;
}

/** GET /api/recipes/:id — Recipe + składniki. */
export interface RecipeDetail extends Recipe {
  ingredients: SavedIngredient[];
}

/** Wynik POST /api/recipes/import-preview. */
export interface ImportPreview {
  caption: string;
  sourceUrl: string;
}

// ─── Obsługa błędów ──────────────────────────────────────────────────────

/** Błąd HTTP z ustrukturyzowanym ciałem backendu ({ error, message }). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init
    });
  } catch {
    throw new ApiError(0, "network_error", "Brak połączenia z serwerem.");
  }

  if (!res.ok) {
    // Backend zwraca { error, message }; gdyby nie — sensowny fallback.
    const body = (await res.json().catch(() => null)) as {
      error?: string;
      message?: string;
    } | null;
    throw new ApiError(
      res.status,
      body?.error ?? "http_error",
      body?.message ?? `Błąd serwera (${res.status}).`
    );
  }

  return res.json() as Promise<T>;
}

// ─── Endpointy ───────────────────────────────────────────────────────────

export const api = {
  /** Pobiera opis posta IG z linku (może zwrócić błąd → fallback ręczny). */
  importPreview(url: string): Promise<ImportPreview> {
    return request<ImportPreview>("/recipes/import-preview", {
      method: "POST",
      body: JSON.stringify({ url })
    });
  },

  /** Ekstrahuje ustrukturyzowany przepis z surowego tekstu (Claude). */
  extract(rawText: string): Promise<ExtractedRecipe> {
    return request<ExtractedRecipe>("/recipes/extract", {
      method: "POST",
      body: JSON.stringify({ rawText })
    });
  },

  /** Zapisuje przepis (Recipe + Ingredient[]). */
  save(body: SaveRecipeBody): Promise<RecipeDetail> {
    return request<RecipeDetail>("/recipes", {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  /** Lista przepisów użytkownika (bez składników). */
  list(): Promise<Recipe[]> {
    return request<Recipe[]>("/recipes");
  },

  /** Szczegół przepisu ze składnikami. */
  get(id: number): Promise<RecipeDetail> {
    return request<RecipeDetail>(`/recipes/${id}`);
  }
};
