# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current state

**Phase 1 — pierwszy slice end-to-end w trakcie.** Cel: udowodnić że pipeline „tekst → Claude API (tool use) → ustrukturyzowany JSON → UI" działa, zanim dorzucimy bazę, Prismę, auth i resztę Fazy 1. Repo ma monorepo npm workspaces (`frontend/` Quasar v2, `backend/` Fastify v5 ESM), bez Prismy, bez Supabase, bez Pinii — to dochodzi w kolejnych slice'ach.

## Pliki dokumentacyjne — w Obsidian Vault, nie w repo

Cała dokumentacja narracyjna żyje w **Obsidian Vault** użytkownika, dostępnym dla Claude Code przez `additionalDirectories` w `.claude/settings.json`:

```
C:\Users\Angela\OneDrive\Dokumenty\Obsidian Vault\Recipe Analizator\
├── architektura.md     — stos, model danych Prismy, decyzje techniczne (source of truth)
├── planning.md         — pomysły, backlog, decyzje (🗂️ Backlog → 💬 Do przedyskutowania → ✅ Omówione)
└── historia-zmian.md   — dziennik prac w odwrotnej kolejności chronologicznej (Zmiany / Decyzje / Podsumowanie dnia)
```

W tym repo zostają tylko `CLAUDE.md`, `README.md` i kod aplikacji. Dokumentacja jest poza gitem **świadomie** — Vault jest na OneDrive (backup), a użytkownik woli pracować w Obsidian.

**Workflow utrzymywania dokumentacji** (ważne, użytkownik to wyraźnie wskazał):
- Każda decyzja w sesji → dopisz do dzisiejszego wpisu w **Vault** `historia-zmian.md` (sekcja Decyzje).
- Każdy nowy pomysł z rozmowy → wpis w **Vault** `planning.md` w odpowiedniej sekcji.
- Każda strategiczna zmiana architektoniczna → kopia do **Vault** `architektura.md`.
- Aktualizacje dokumentacji lecą równocześnie ze zmianami kodu, mimo że są w różnych lokalizacjach.
- Na koniec sesji pracy → zamknij dzień w `historia-zmian.md` 2–3-zdaniowym podsumowaniem.

## Working language

The user works in Polish — Vault docs and notes are in Polish. Mirror the user's language: respond in Polish when the user writes in Polish, and keep code identifiers in English (per Vue/Fastify ecosystem conventions).

## Architecture summary (target — see Vault `architektura.md` for the full picture)

Aplikacja do wyciągania i porównywania przepisów kulinarnych (głównie serniki) z Instagrama i stron www. Docelowo publiczna, dystrybuowana przez App Store / Google Play / web.

- **Monorepo** (npm workspaces): `frontend/` (Quasar + Vue 3 + Pinia + Capacitor) and `backend/` (Fastify + Prisma + Zod on Node.js 22 LTS).
- **Mobile**: Quasar → Capacitor → iOS/Android — native, not a hack. Web ships as a PWA via `quasar build -m pwa`.
- **Data + auth**: Supabase (managed PostgreSQL + Auth + Storage, free tier) accessed via Prisma. JWT-based auth so the backend stays stateless and horizontally scalable.
- **AI**: Claude API extracts structured recipes (title, ingredients, instructions) from pasted text, and normalizes units. This is the core differentiator — protect it from rot.
- **Async work (Phase 2)**: BullMQ on Redis (Upstash) for scraping + AI extraction jobs. Phase 1 runs everything synchronously inside the HTTP request.

### Why these choices (don't re-litigate without reason)

- **Quasar over Nuxt**: Nuxt has no native Capacitor support and is web-first. The App Store goal forces Quasar.
- **Fastify over Express**: 2–3× faster, TypeScript-native, mature plugin ecosystem.
- **Not H3**: shines inside Nuxt/edge runtimes; no advantage for a standalone REST API on Node.

### Phased delivery (drives scope decisions)

- **Phase 1 (MVP)**: manual text paste → Claude extraction → CRUD → hierarchical categories (2 levels, self-referencing) → 2–5 recipe comparison table → soft delete (recipes go to a "trash"). Everything synchronous. No scraping, no BullMQ, no photo upload.
- **Phase 2**: URL scraping (Cheerio + Puppeteer), Instagram share sheet + oEmbed, BullMQ async pipeline, unit normalization, photo upload, nutrition (Open Food Facts + Claude fallback), Capacitor builds.
- **Phase 3**: OCR (Tesseract.js), Whisper transcription, duplicate detection via `ingredientHash` (name+amount+unit after normalization), serving-size rescaling, store publication.

When a request would pull work forward from a later phase, surface that — phasing is intentional, not arbitrary.

## Data model anchors

The Prisma schema in Vault `architektura.md` (around line 100) is canonical. Key invariants:

- `Recipe.sourceType` ∈ `"instagram" | "website" | "manual"` — these strings are load-bearing for later scraping flows.
- `Recipe.rawText` keeps the original text so re-extraction is possible if the AI prompt improves.
- `Recipe.deletedAt` drives soft delete (trash bin UX) — never hard-delete recipes in normal flows.
- `Recipe.ingredientHash` is reserved for Phase 3 duplicate detection — don't compute it yet, but don't repurpose the field.
- `Category` is self-referencing (`parentId`), capped at 2 levels (e.g., "Ciasta" → "Serniki"). The 2-level cap is enforced in application code, not the schema.
- `Nutrition.per` ∈ `"100g" | "serving"` — both values must be supported when nutrition lands in Phase 2.

## Phase 1 verification checklist (from Vault `architektura.md`)

When Phase 1 work feels "done," walk through this before declaring it:

1. `npm run dev` (backend) + `quasar dev` (frontend) both run locally.
2. Register → log in.
3. Paste a cheesecake recipe → Claude extracts ingredients correctly.
4. Add a second recipe → comparison view shows the ingredient × recipe table.
5. Log out → log in on another device → data syncs through Supabase.
6. `quasar build -m pwa` → installs on phone as a PWA → core flows work.

## Living document

Backlog/discussion items live in Vault `planning.md`. When the user proposes a new feature or open question, that's where it lands — not in scattered TODOs or new doc files in the repo.
