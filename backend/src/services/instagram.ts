// Opis posta z Instagrama przez aktora Apify. Adres posta trafia do pola `username`,
// bo ten aktor nie ma `directUrls`. Import bywa zawodny, dlatego każdy błąd
// podpowiada ręczne wklejenie opisu.

import { env } from "../env.js";
import { ReadError } from "../readError.js";

const APIFY_URL =
  "https://api.apify.com/v2/acts/apify~instagram-post-scraper/run-sync-get-dataset-items";
const TIMEOUT_MS = 90_000;

interface ApifyPostItem {
  caption?: string;
  error?: string;
}

export async function fetchInstagramCaption(postUrl: string): Promise<string> {
  if (!env.APIFY_TOKEN) {
    throw new ReadError("Brak APIFY_TOKEN w backend/.env. Wklej opis ręcznie.");
  }

  let res: Response;
  let items: ApifyPostItem[];
  try {
    res = await fetch(APIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.APIFY_TOKEN}`,
      },
      body: JSON.stringify({ username: [postUrl], resultsLimit: 1 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    items = res.ok ? ((await res.json()) as ApifyPostItem[]) : [];
  } catch (err) {
    throw new ReadError(
      "Apify nie odpowiedziało na czas. Spróbuj ponownie albo wklej opis ręcznie.",
      { cause: err },
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new ReadError(
      "Token Apify jest nieprawidłowy lub wygasł. Wklej opis ręcznie.",
    );
  }
  if (!res.ok) {
    throw new ReadError(
      `Apify zwróciło błąd ${res.status}. Spróbuj ponownie albo wklej opis ręcznie.`,
    );
  }

  const post = items[0];
  if (!post || post.error) {
    throw new ReadError(
      "Nie udało się pobrać posta, może być prywatny lub usunięty. Wklej opis ręcznie.",
    );
  }
  const caption = post.caption?.trim();
  if (!caption) {
    throw new ReadError(
      "Post nie ma opisu, przepis może być tylko w filmie. Wklej go ręcznie.",
    );
  }
  return caption;
}
