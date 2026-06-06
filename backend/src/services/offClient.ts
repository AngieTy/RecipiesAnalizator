// Klient Open Food Facts (legacy v1 cgi/search.pl, READ bez klucza).
// UWAGA: /api/v2/search NIE robi wyszukiwania pełnotekstowego — `search_terms` jest
// tam ignorowane (zwraca całą bazę). Pełnotekstowe wyszukiwanie po nazwie składnika
// daje dopiero legacy `cgi/search.pl`. Wymóg OFF: User-Agent obowiązkowy; limit ~10
// req/min/IP dla search. Bierzemy tylko makra per 100g (nutrition_data_per === "100g").

const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const OFF_USER_AGENT = "RecipeAnalyzer/0.1 (angelikatyburska@gmail.com)";
const TIMEOUT_MS = 12000;

export interface OffPer100g {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface OffProduct {
  offProductId: string;
  productName: string;
  brand?: string;
  per100g: OffPer100g;
}

export class OffRequestError extends Error {
  constructor(public readonly status: number) {
    super(`OFF request failed with status ${status}`);
  }
}

interface OffRawProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  nutrition_data_per?: string;
  nutriments?: Record<string, number | string | undefined>;
}

function parsePer100g(
  nutriments: OffRawProduct["nutriments"],
  per: string | undefined,
): OffPer100g | null {
  if (!nutriments) return null;
  if (per && per !== "100g") return null; // produkt podany tylko per porcja — pomijamy
  const calories = Number(nutriments["energy-kcal_100g"]);
  const protein = Number(nutriments["proteins_100g"]);
  const carbs = Number(nutriments["carbohydrates_100g"]);
  const fat = Number(nutriments["fat_100g"]);
  if ([calories, protein, carbs, fat].some((v) => !Number.isFinite(v))) {
    return null;
  }
  return { calories, protein, carbs, fat };
}

const MAX_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function searchOffProducts(
  searchTerms: string,
): Promise<OffProduct[]> {
  const params = new URLSearchParams({
    search_terms: searchTerms,
    search_simple: "1",
    action: "process",
    json: "1",
    fields: "code,product_name,brands,nutriments,nutrition_data_per",
    page_size: "10",
    sort_by: "unique_scans_n", // popularność (liczba skanów) — sensowny domyślny ranking
  });
  const url = `${OFF_SEARCH_URL}?${params.toString()}`;

  // cgi/search.pl bywa flaky (przejściowe 503 pod obciążeniem) — retry z backoffem.
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": OFF_USER_AGENT, Accept: "application/json" },
        signal: controller.signal,
      });

      if (res.ok) {
        const data = (await res.json()) as { products?: OffRawProduct[] };
        const out: OffProduct[] = [];
        for (const p of data.products ?? []) {
          if (!p.code || !p.product_name) continue;
          const per100g = parsePer100g(p.nutriments, p.nutrition_data_per);
          if (!per100g) continue;
          out.push({
            offProductId: p.code,
            productName: p.product_name,
            brand: p.brands,
            per100g,
          });
        }
        return out;
      }

      // 5xx/429 — przejściowe, ponów; inne 4xx — błąd trwały.
      if ((res.status >= 500 || res.status === 429) && attempt < MAX_ATTEMPTS) {
        await sleep(600 * attempt);
        continue;
      }
      throw new OffRequestError(res.status);
    } catch (err) {
      if (err instanceof OffRequestError) throw err;
      // timeout (AbortError) lub błąd sieci — ponów, chyba że to ostatnia próba.
      if (attempt < MAX_ATTEMPTS) {
        await sleep(600 * attempt);
        continue;
      }
      throw new OffRequestError(0);
    } finally {
      clearTimeout(timer);
    }
  }

  return [];
}
