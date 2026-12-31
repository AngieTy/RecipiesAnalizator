// Kontrakt backendu: backend/src/routes/recipes.ts i backend/src/recipeSchema.ts.

export type RecipeStatus = "reading" | "review" | "ready" | "failed";

export interface Tag {
  id: number;
  name: string;
}

export interface Ingredient {
  section: string | null;
  name: string;
  brand: string | null;
  amount: number | null;
  unit: string | null;
  grams: number | null;
}

interface RecipeBase {
  id: number;
  status: RecipeStatus;
  readError: string | null;
  title: string | null;
  sourceType: "instagram" | "website" | "manual";
  sourceUrl: string | null;
  servings: number | null;
  pan: string | null;
  ovenTempC: number | null;
  ovenMode: string | null;
  bakeMinutes: number | null;
  notes: string | null;
  deletedAt: string | null;
  createdAt: string;
  tags: Tag[];
}

export interface RecipeListItem extends RecipeBase {
  ingredients: { name: string }[];
}

export interface Recipe extends RecipeBase {
  rawText: string | null;
  steps: string[];
  ingredients: Ingredient[];
}

/** To, co zapisuje formularz. Link i oryginalny tekst zostają bez zmian. */
export interface RecipeInput {
  title: string;
  servings: number | null;
  pan: string | null;
  ovenTempC: number | null;
  ovenMode: string | null;
  bakeMinutes: number | null;
  notes: string | null;
  steps: string[];
  tags: string[];
  ingredients: Ingredient[];
}

/** Błąd z komunikatem gotowym do pokazania. */
export class ApiError extends Error {}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError
    ? err.message
    : "Coś poszło nie tak. Spróbuj ponownie.";
}

let onUnauthorized = () => {};

/** Router podpina tu przejście do logowania. */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

async function request<T>(
  method: string,
  path: string,
  body?: object
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      })
    });
  } catch {
    throw new ApiError("Brak połączenia z serwerem.");
  }
  if (res.status === 401) onUnauthorized();
  if (res.status === 204) return undefined as T;

  const data = (await res.json().catch(() => null)) as
    | (T & { message?: string })
    | null;
  if (!res.ok || data === null) {
    throw new ApiError(data?.message ?? `Błąd serwera (${res.status}).`);
  }
  return data;
}

export const api = {
  login: (password: string) => request<void>("POST", "/login", { password }),
  list: (trash = false) =>
    request<RecipeListItem[]>("GET", trash ? "/recipes?trash=1" : "/recipes"),
  get: (id: number) => request<Recipe>("GET", `/recipes/${id}`),
  create: (source: { url?: string; text?: string }) =>
    request<Recipe>("POST", "/recipes", source),
  read: (id: number, text?: string) =>
    request<Recipe>("POST", `/recipes/${id}/read`, text ? { text } : undefined),
  save: (id: number, input: RecipeInput) =>
    request<Recipe>("PUT", `/recipes/${id}`, input),
  remove: (id: number) => request<void>("DELETE", `/recipes/${id}`),
  restore: (id: number) => request<Recipe>("POST", `/recipes/${id}/restore`),
  tags: () => request<Tag[]>("GET", "/tags")
};
