// Klient Apify Instagram Post Scraper — z linku do posta IG wyciąga opis (caption).
// Aktor: apify/instagram-post-scraper. Post-by-URL = URL posta wrzucony do pola
// `username` (ten aktor NIE ma osobnego `directUrls` — to ma apify/instagram-scraper).
// Używamy endpointu run-sync-get-dataset-items: jeden HTTP, aktor kończy synchronicznie,
// dostajemy od razu itemy datasetu (bez własnego pollingu).
//
// W MVP bierzemy TYLKO opis (caption). Przepisy ukryte w wideo (rolki) → OCR/Whisper,
// faza późniejsza. Każdy błąd jest sygnałem dla frontu, by pokazać fallback wklejenia opisu.

import { env } from "../env.js";

const APIFY_ACTOR = "apify~instagram-post-scraper";
const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${APIFY_ACTOR}/run-sync-get-dataset-items`;
// Scraping IG bywa wolny, a run-sync czeka na zakończenie aktora — dajemy duży zapas.
const TIMEOUT_MS = 60_000;

// Brak konfiguracji (tokenu) — odróżniamy od błędu samego importu (kod jak ConfigError).
export class ApifyConfigError extends Error {
  readonly code = "config_error";
}

// Import się nie udał — front ma pokazać ścieżkę „wklej opis ręcznie".
export class InstagramFetchError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// /p/ — post, /reel/ + /tv/ — rolki/IGTV (mają opis tak samo jak posty).
const IG_POST_URL =
  /^https?:\/\/(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/i;

export function isInstagramPostUrl(url: string): boolean {
  return IG_POST_URL.test(url.trim());
}

// Aktor zwraca tablicę itemów; dla pojedynczego posta interesuje nas pierwszy.
interface ApifyPostItem {
  caption?: string;
  url?: string;
  error?: string;
  errorDescription?: string;
}

export interface InstagramCaptionResult {
  caption: string;
  sourceUrl: string;
}

export async function fetchInstagramCaption(
  postUrl: string,
): Promise<InstagramCaptionResult> {
  if (!env.APIFY_TOKEN) {
    throw new ApifyConfigError(
      "APIFY_TOKEN nie jest skonfigurowany. Dodaj token do backend/.env i zrestartuj serwer — albo wklej opis ręcznie.",
    );
  }

  const url = postUrl.trim();
  if (!isInstagramPostUrl(url)) {
    throw new InstagramFetchError(
      "invalid_url",
      "To nie wygląda na link do posta na Instagramie (oczekuję /p/, /reel/ lub /tv/).",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(
      `${APIFY_SYNC_URL}?token=${encodeURIComponent(env.APIFY_TOKEN)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // resultsLimit:1 — przy URL posta i tak wraca jeden, ale ucina ewentualny fan-out.
        body: JSON.stringify({ username: [url], resultsLimit: 1 }),
        signal: controller.signal,
      },
    );

    if (res.status === 401 || res.status === 403) {
      throw new InstagramFetchError(
        "apify_auth",
        "Token Apify jest nieprawidłowy lub wygasł. Sprawdź APIFY_TOKEN w backend/.env.",
      );
    }
    if (!res.ok) {
      throw new InstagramFetchError(
        "apify_error",
        `Apify zwróciło błąd (status ${res.status}). Wklej opis ręcznie.`,
      );
    }

    const items = (await res.json()) as ApifyPostItem[];
    const first = Array.isArray(items) ? items[0] : undefined;

    // Aktor potrafi zwrócić item-błąd zamiast posta (prywatny/usunięty profil itd.).
    if (first?.error) {
      throw new InstagramFetchError(
        "post_unavailable",
        "Nie udało się pobrać posta (może być prywatny lub usunięty). Wklej opis ręcznie.",
      );
    }

    const caption = first?.caption?.trim();
    if (!caption) {
      throw new InstagramFetchError(
        "empty_caption",
        "Post nie ma opisu do wyciągnięcia (przepis może być tylko w wideo). Wklej opis ręcznie.",
      );
    }

    return { caption, sourceUrl: url };
  } catch (err) {
    if (err instanceof InstagramFetchError || err instanceof ApifyConfigError) {
      throw err;
    }
    // AbortError (timeout) lub błąd sieci — traktujemy jako nieosiągalność Apify.
    throw new InstagramFetchError(
      "apify_unreachable",
      "Nie udało się połączyć z Apify (przekroczono czas lub błąd sieci). Wklej opis ręcznie.",
    );
  } finally {
    clearTimeout(timer);
  }
}
