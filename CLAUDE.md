# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current state (zaktualizowane 2026-07-03)

> [!important] Na początku KAŻDEJ sesji
> Przeczytaj najnowszy wpis w Vault `historia-zmian.md` — tam zawsze jest „gdzie skończyliśmy" + „na następny krok". To źródło prawdy o stanie. (Plan `C:\Users\Angela\.claude\plans\musimy-przegada-fazy-naszego-zany-flamingo.md` to pierwotny podział S0–S4 — **częściowo nieaktualny** po przedefiniowaniu MVP 2026-06-06; trzymaj się Vault.)

**MVP przedefiniowane (2026-06-06)** + fazy przepriorytetyzowane (pełen zapis w Vault `planning.md`/`roadmap.md`). Aktualny **MVP rdzeń**: wklejony **link IG** → opis (Apify, fallback ręczne wklejenie) → ekstrakcja Claude → składniki + gramatura (już działa) → zapis → lista przepisów. Web/PWA, bez Capacitora. **Makra (Open Food Facts) zeszły do Fazy 2** (serwis gotowy, czeka); **auth + natywny Share Sheet** do późniejszych faz; OCR/Whisper z wideo = Faza 4.

**Roadmapa — Faza 1 = MVP ✅ DOMKNIĘTA (2026-07-03):** 1.1 ekstrakcja ✅ · 1.2 baza+zapis ✅ · 1.3 import IG ✅ · 1.4 lista+szczegół ✅ · **1.5 front Quasar ✅**. Cały rdzeń MVP działa w UI (backend + front).

**Zrobione i zweryfikowane na żywej infrze:**
- **1.1** — `POST /api/recipes/extract` (Claude Haiku 4.5, tool use, prompt caching, Zod re-walidacja). Claude wyciąga w jednym strzale `brand`, `amountInGrams`, `servings` + konwersję °F→°C.
- **1.2** — baza: Prisma 7 + driver adapter `@prisma/adapter-pg` + Supabase (migracja `init` + seed usera `id=1`) + `POST /api/recipes` (zapis Recipe + Ingredient[], `userId=1`).
- **1.3** — import opisu z linku IG: `services/instagram.ts` (Apify `instagram-post-scraper`, run-sync) + `POST /api/recipes/import-preview` → `{ caption, sourceUrl }`. Commit `243be19`.
- **2.1** (poza MVP, gotowy) — Open Food Facts: serwis `lookupNutrition` (v1 `cgi/search.pl` + retry + cache `OffProductCache`). Jeszcze bez trasy HTTP.

- **1.4** — `GET /api/recipes` (lista, `deletedAt=null`, sort `createdAt desc`) + `GET /api/recipes/:id` (`findFirst` po `id+userId+deletedAt`, składniki po `order`, 404/400). Zweryfikowane na żywej bazie. Tym samym **backend MVP domknięty**.
- **1.5** — front Quasar (`frontend/`, app-vite v3 RC, Vue 3.5 + TS + Pinia, file-based routing): cały przepływ MVP w UI — `services/api.ts` (typy DTO 1:1 + `ApiError`), store Pinia na listę, kreator `pages/index/import.vue` (link IG → import → ekstrakcja → przegląd → zapis, z fallbackiem ręcznym), lista, szczegół `recipe/[id].vue`, edytowalny `IngredientsTable`. Dev proxy `/api → 127.0.0.1:3000` (port 9000). Zweryfikowane w przeglądarce (typecheck/lint/kompilacja/render). Commity `32e3369` (scaffold) + `ac0a40f` (przepływ + fix ikon).

**Następne:** żywy test end-to-end MVP (backend z kluczami + checklist Vault `jak-testowac.md`) — jedyny niezweryfikowany fragment. Potem decyzja: **Faza 2** (makra/OFF — serwis 2.1 gotowy) albo dopieszczenie frontu (np. ikony SVG). Backlog/decyzje → Vault `planning.md`.

**Realia techniczne, które gryzą (nie powtarzaj tych błędów):**
- **Prisma 7**: connection URL w `backend/prisma.config.ts` (NIE w `schema.prisma`); `PrismaClient` wymaga driver adaptera; seed konfigurowany w `prisma.config.ts` → `migrations.seed` (nie w `package.json`).
- **Supabase**: `DATABASE_URL` i `DIRECT_URL` na **Session pooler (port 5432)**; transaction pooler (6543) psuje driver adapter `pg`.
- **Apify (import IG)**: aktor `apify/instagram-post-scraper`, URL posta wrzucamy do pola **`username`** (ten aktor NIE ma `directUrls` — to ma `apify/instagram-scraper`); endpoint **`run-sync-get-dataset-items`** (bez własnego pollingu). `APIFY_TOKEN` opcjonalny; każdy błąd importu = sygnał fallbacku ręcznego wklejenia opisu.
- **Open Food Facts** (Faza 2): `/api/v2/search` **ignoruje `search_terms`** → używaj legacy v1 `cgi/search.pl`. OFF bywa wolny i flaky → retry.
- **Brak auth**: `backend/src/auth.ts` → `CURRENT_USER_ID = 1` (jedno miejsce do podmiany, gdy wejdzie JWT).
- **Testy lokalne**: uderzaj w `http://127.0.0.1:3000`, nie `localhost` (na Windows `localhost` idzie najpierw na IPv6 `::1`, a serwer słucha na IPv4). Standalone skrypty Prismy odpalaj z cwd `backend/` albo `dotenv.config({ path: "backend/.env" })` — inaczej `DATABASE_URL` się nie załaduje (ECONNREFUSED).
- **Front (Quasar app-vite v3 RC + monorepo)**: dev proxy w `frontend/quasar.config.ts` → `/api` na **`127.0.0.1:3000`** (nie `localhost`). Ikony: `@quasar/extras` v2 **nie wstrzykuje webfontu**, a hoistowany do root `node_modules` font dostaje **403 z Vite `/@fs`** — dlatego self-host pakietem `material-icons` (`boot/icons.ts`) + `server.fs.allow` na root monorepo w `extendViteConf`. Cokolwiek hoistowanego do root `node_modules` wymaga `fs.allow`. Pełna diagnoza + lekcje → Vault `hard-parts.md`.

## Pliki dokumentacyjne — w Obsidian Vault, nie w repo

Cała dokumentacja narracyjna żyje w **Obsidian Vault** użytkownika, dostępnym dla Claude Code przez `additionalDirectories` w `.claude/settings.json`:

```
C:\Users\Angela\OneDrive\Dokumenty\Obsidian Vault\Recipe Analizator\
├── architektura.md       — technologie/narzędzia: co, dlaczego, jaki impakt + deployment + monorepo
├── model-danych.md       — struktura obiektów (schema Prismy) + niezmienniki domenowe
├── roadmap.md            — 4 fazy → etapy (krótki opis + status + link do szczegółów)
│   └── etapy/            — osobny plik szczegółów na etap (Faza 1: faza-1-1…faza-1-5)
├── zadania.md            — uporządkowana lista: do zrobienia / zrobione / dług
├── planning.md           — lejek pomysłów i decyzji (🗂️ Backlog → 💬 Do przedyskutowania → ✅ Omówione)
├── stan-implementacji.md — techniczny stan kodu: mapa modułów + Flow 1–4
├── historia-zmian.md     — dziennik zmian w odwrotnej kolejności (Zmiany / Decyzje / Podsumowanie dnia)
└── jak-testowac.md       — instrukcje testowania + checklist Fazy 1
```

> [!note] Podział wg rodzaju treści (reorg 2026-06-06)
> Design (architektura, model-danych) zmienia się rzadko; `stan-implementacji.md` dryfuje co etap; `roadmap.md` to plan (co/kiedy); `planning.md` to decyzje (dlaczego/czy); `zadania.md` to tracker; `historia-zmian.md` to chronologia. Po akceptacji w planning ficzer schodzi do roadmap + zadania.

W tym repo zostają tylko `CLAUDE.md`, `README.md` i kod aplikacji. Dokumentacja jest poza gitem **świadomie** — Vault jest na OneDrive (backup), a użytkownik woli pracować w Obsidian.

**Workflow utrzymywania dokumentacji** (ważne, użytkownik to wyraźnie wskazał):
- Każda decyzja w sesji → dopisz do dzisiejszego wpisu w **Vault** `historia-zmian.md` (sekcja Decyzje).
- Każdy nowy pomysł z rozmowy → wpis w **Vault** `planning.md`; po akceptacji → etap w `roadmap.md` + pozycja w `zadania.md`.
- Postęp prac → odhacz w `zadania.md` (przenieś do „Zrobione") i zaktualizuj status etapu w `roadmap.md`.
- Zmiana technologii/narzędzia → `architektura.md`; zmiana schematu/obiektów → `model-danych.md`; nowy/zmieniony moduł lub flow backendu → `stan-implementacji.md`.
- Aktualizacje dokumentacji lecą równocześnie ze zmianami kodu, mimo że są w różnych lokalizacjach.
- Na koniec sesji pracy → zamknij dzień w `historia-zmian.md` 2–3-zdaniowym podsumowaniem.

## Working language

The user works in Polish — Vault docs and notes are in Polish. Mirror the user's language: respond in Polish when the user writes in Polish, and keep code identifiers in English (per Vue/Fastify ecosystem conventions).

## Architecture summary (target — see Vault `architektura.md` for the full picture)

Aplikacja do wyciągania i porównywania przepisów kulinarnych (głównie serniki) z Instagrama i stron www. Docelowo publiczna, dystrybuowana przez App Store / Google Play / web.

- **Monorepo** (npm workspaces): `frontend/` (Quasar + Vue 3 + Pinia + Capacitor) and `backend/` (Fastify + Prisma + Zod on najnowszym LTS — Node 25 zainstalowany).
- **Mobile**: Quasar → Capacitor → iOS/Android — native, not a hack. Web ships as a PWA via `quasar build -m pwa`.
- **Data + auth**: Supabase (managed PostgreSQL + Auth + Storage, free tier) accessed via Prisma. JWT-based auth so the backend stays stateless and horizontally scalable.
- **AI**: Claude API extracts structured recipes (title, ingredients, instructions) from pasted text, and normalizes units. This is the core differentiator — protect it from rot.
- **Async work (Phase 2)**: BullMQ on Redis (Upstash) for scraping + AI extraction jobs. Phase 1 runs everything synchronously inside the HTTP request.

### Why these choices (don't re-litigate without reason)

- **Quasar over Nuxt**: Nuxt has no native Capacitor support and is web-first. The App Store goal forces Quasar.
- **Fastify over Express**: 2–3× faster, TypeScript-native, mature plugin ecosystem.
- **Not H3**: shines inside Nuxt/edge runtimes; no advantage for a standalone REST API on Node.

### Phased delivery (drives scope decisions)

> [!note] Uwaga: fazy przepriorytetyzowane 2026-05-31 — patrz „Current state" wyżej i Vault `planning.md`. Poniższy pierwotny podział nadal opisuje docelowy zakres, ale KOLEJNOŚĆ jest inna: OFF + makra weszły do rdzenia, a auth zeszło później.

- **Phase 1 (MVP)**: manual text paste → Claude extraction → CRUD → hierarchical categories (2 levels, self-referencing) → 2–5 recipe comparison table → soft delete (recipes go to a "trash"). Everything synchronous. No scraping, no BullMQ, no photo upload.
- **Phase 2**: URL scraping (Cheerio + Puppeteer), Instagram share sheet + oEmbed, BullMQ async pipeline, unit normalization, photo upload, nutrition (Open Food Facts + Claude fallback), Capacitor builds.
- **Phase 3**: OCR (Tesseract.js), Whisper transcription, duplicate detection via `ingredientHash` (name+amount+unit after normalization), serving-size rescaling, store publication.

When a request would pull work forward from a later phase, surface that — phasing is intentional, not arbitrary.

## Data model anchors

Zaimplementowany schemat (podzbiór) żyje w **`backend/prisma/schema.prisma`**; Vault `architektura.md` trzyma pełen docelowy model + narrację. Obecnie zaimplementowane modele: `User`, `Recipe`, `Ingredient`, `Nutrition`, `CustomIngredient`, `OffProductCache`. **`Category` świadomie pominięta** w rdzeniu (`categoryId` nullable, bez relacji) — wchodzi z wyszukiwaniem/kategoriami. Kluczowe niezmienniki:

- `Recipe.sourceType` ∈ `"instagram" | "website" | "manual"` — these strings are load-bearing for later scraping flows.
- `Recipe.rawText` keeps the original text so re-extraction is possible if the AI prompt improves.
- `Recipe.deletedAt` drives soft delete (trash bin UX) — never hard-delete recipes in normal flows.
- `Recipe.ingredientHash` is reserved for Phase 3 duplicate detection — don't compute it yet, but don't repurpose the field.
- `Category` is self-referencing (`parentId`), capped at 2 levels (e.g., "Ciasta" → "Serniki"). The 2-level cap is enforced in application code, not the schema.
- `Nutrition.per` ∈ `"100g" | "serving"` — both values must be supported when nutrition lands in Phase 2.

## Phase 1 verification checklist (from Vault `architektura.md`)

When Phase 1 work feels "done," walk through this before declaring it (uwaga: kroki 2 i 5 — rejestracja/logowanie i sync między urządzeniami — odłożone w bieżącej przepriorytetyzacji, bo auth wchodzi później):

1. `npm run dev` (backend) + `quasar dev` (frontend) both run locally.
2. Register → log in.
3. Paste a cheesecake recipe → Claude extracts ingredients correctly.
4. Add a second recipe → comparison view shows the ingredient × recipe table.
5. Log out → log in on another device → data syncs through Supabase.
6. `quasar build -m pwa` → installs on phone as a PWA → core flows work.

## Living document

Backlog/discussion items live in Vault `planning.md`. When the user proposes a new feature or open question, that's where it lands — not in scattered TODOs or new doc files in the repo.
