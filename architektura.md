# Architektura — Recipe Analyzer

## Kontekst projektu

Aplikacja do wyciągania i porównywania przepisów kulinarnych z Instagrama i stron www. Użytkownik zbiera przepisy (głównie serniki) z wielu źródeł i chce porównywać proporcje składników. Docelowo publiczna aplikacja (~50 użytkowników na start, z planem skalowania). Dostępna w App Store, Google Play oraz na stronie www.

---

## Decyzje architektoniczne

- **Architektura**: Quasar (frontend + mobile) + Fastify (backend osobno) — Opcja A
- **App Store**: Quasar → Capacitor → iOS/Android (natywne wsparcie, nie hack)
- **Backend**: Fastify zamiast Express — 2–3x szybszy, TypeScript-native, dojrzały ekosystem
- **Nie Nuxt**: odpada — brak natywnego wsparcia Capacitor, framework web-first
- **Nie H3**: świetny w Nuxt/edge, ale nie daje przewagi przy standalone REST API na Node.js

---

## Stack technologiczny

### Frontend / Mobile

| Technologia | Rola |
|---|---|
| Vue 3 | Framework UI |
| Quasar Framework | Komponenty mobilne, responsywność, build system |
| Capacitor | Natywna apka iOS + Android (App Store / Play Store) |
| Pinia | State management |

```bash
quasar build -m pwa                  # strona www (instalowalna)
quasar build -m capacitor -T ios     # App Store
quasar build -m capacitor -T android # Play Store
```

### Backend

| Technologia | Rola |
|---|---|
| Node.js 25 | Runtime — wracamy na najnowszy LTS (Node 26 LTS od kwietnia 2026) przed publikacją w sklepach |
| Fastify | Framework HTTP |
| Prisma 7.x | ORM + automatyczne migracje bazy danych |
| Zod | Walidacja danych wejściowych na granicach API |
| BullMQ + Redis | Async job queue dla scrapowania i AI (Faza 2) |

### Baza danych i autoryzacja

| Technologia | Rola |
|---|---|
| PostgreSQL | Relacyjna baza danych |
| Supabase | Managed PostgreSQL + Auth + File Storage (free tier) |
| JWT | Bezstanowa autoryzacja (łatwe skalowanie poziome) |

### AI i scraping

| Technologia | Rola |
|---|---|
| Claude API (Anthropic) | Ekstrakcja struktury przepisu z tekstu, normalizacja jednostek |
| Open Food Facts API | Kaloryczność i makroskładniki (Faza 2) |
| Cheerio + axios | Scraping statycznych stron www (Faza 2) |
| Puppeteer | Scraping dynamicznych stron JS (Faza 2) |
| Tesseract.js | OCR ze screenshotów w wideo (Faza 3) |
| OpenAI Whisper | Transkrypcja mówionego przepisu z wideo (Faza 3) |

---

## Architektura systemu

```
[Quasar SPA / PWA / Capacitor iOS+Android]
              |
        HTTP REST API
              |
       [Fastify — Node.js]
              |
   ┌──────────┴──────────┐
[Supabase Auth]     [Prisma ORM]
  (JWT tokens)           |
                 [PostgreSQL — Supabase]
              |
        [BullMQ — Faza 2]
              |
   ┌──────────┴──────────┐
[Scraper Worker]    [AI Worker]
(Cheerio/Puppeteer) (Claude API)
```

### Flow dodawania przepisu

1. Użytkownik wkleja tekst lub URL posta
2. `POST /api/recipes` — Fastify przyjmuje request
3. **Faza 1** (synchronicznie): Claude API ekstrahuje tytuł + składniki + instrukcje → zapis do DB → response
4. **Faza 2** (asynchronicznie): job w BullMQ → odpowiedź z jobId → polling/WebSocket → wynik
5. Zapis do PostgreSQL przez Prisma

---

## Model danych

```prisma
model User {
  id         Int        @id @default(autoincrement())
  email      String     @unique
  name       String?
  recipes    Recipe[]
  categories Category[]
  createdAt  DateTime   @default(now())
}

model Category {
  id       Int        @id @default(autoincrement())
  name     String                          // np. "Ciasta"
  parentId Int?                            // null = kategoria główna
  parent   Category?  @relation("SubCategories", fields: [parentId], references: [id])
  children Category[] @relation("SubCategories")
  userId   Int
  user     User       @relation(fields: [userId], references: [id])
  recipes  Recipe[]
}

model Recipe {
  id             Int          @id @default(autoincrement())
  title          String
  sourceUrl      String?
  sourceType     String       // "instagram" | "website" | "manual"
  rawText        String?      // oryginalny tekst — do ponownej ekstrakcji
  photoUrl       String?      // Supabase Storage URL
  categoryId     Int?
  category       Category?    @relation(fields: [categoryId], references: [id])
  userId         Int
  user           User         @relation(fields: [userId], references: [id])
  ingredients    Ingredient[]
  nutrition      Nutrition?
  ingredientHash String?      // hash nazwa+ilość+jednostka (wykrywanie duplikatów, Faza 3)
  deletedAt      DateTime?    // soft delete — przepis trafia do kosza
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt
}

model Ingredient {
  id       Int     @id @default(autoincrement())
  name     String
  amount   Float?
  unit     String?
  order    Int
  recipeId Int
  recipe   Recipe  @relation(fields: [recipeId], references: [id])
}

model Nutrition {
  id       Int    @id @default(autoincrement())
  calories Float?
  protein  Float?
  carbs    Float?
  fat      Float?
  per      String @default("100g")  // "100g" | "serving"
  recipeId Int    @unique
  recipe   Recipe @relation(fields: [recipeId], references: [id])
}
```

---

## Funkcjonalności

### Faza 1 — MVP

- Zapis przepisu — ręczny tekst lub ekstrakcja z URL
- Lista przepisów z wyszukiwarką i filtrowaniem po kategorii
- Widok szczegółowy przepisu
- Edycja przepisu (tytuł, składniki, instrukcje, kategoria)
- Usunięcie przepisu — soft delete (przepis trafia do kosza, można przywrócić)
- Dodanie zdjęcia do przepisu (upload do Supabase Storage)
- Hierarchiczne kategorie własne użytkownika (max 2 poziomy, self-reference)
- Porównanie 2–5 przepisów — tabela składnik × przepis z wizualnym zaznaczeniem różnic, normalizacja jednostek przez Claude API

### Faza 2

- Scraping URL stron www (Cheerio + Puppeteer)
- Share Sheet z Instagrama → ekstrakcja opisu posta + komentarzy
- BullMQ job queue — async processing
- Normalizacja jednostek przez Claude API
- Upload zdjęcia (Supabase Storage)
- Kaloryczność i makroskładniki (Open Food Facts API + Claude fallback)
- Capacitor build → testowanie na fizycznym urządzeniu iOS/Android

### Faza 3

- OCR ze screenshotów w wideo (Tesseract.js)
- Transkrypcja mówionego przepisu z wideo (OpenAI Whisper)
- Podmiana składników + wykrywanie duplikatów (ingredientHash)
- Przeliczanie przepisu na wybraną liczbę porcji
- Publikacja w App Store i Google Play Store

---

## Obsługa Instagrama

| Faza | Podejście | Niezawodność |
|---|---|---|
| Faza 1 | Użytkownik wkleja tekst opisu posta ręcznie | 100% |
| Faza 1+ | Share Sheet (iOS/Android) → app odbiera URL → oEmbed API | Dobra |
| Faza 2 | Scraper URL — nieoficjalny | Ryzykowne (Instagram aktywnie walczy) |
| Faza 3 | Komercyjny scraper (Apify) | Stabilne, ~$20–50/mies. |

---

## Deployment

| Komponent | Serwis | Koszt |
|---|---|---|
| Backend Fastify | Railway lub Render | Free tier |
| PostgreSQL + Auth + Storage | Supabase | Free tier |
| Redis (BullMQ, Faza 2) | Upstash (serverless) | Free tier |
| Frontend web | Vercel lub Netlify | Free tier |
| Mobile build | Xcode + Android Studio | Jednorazowe (Mac wymagany dla iOS) |

### Wpływ liczby użytkowników

| Skala | Co się zmienia |
|---|---|
| 1–50 użytkowników | Jeden serwer, Supabase free tier — wystarczy |
| 50–500 | Rate limiting, cache scraped URLs w Redis, monitoring kosztów Claude API |
| 500–5000+ | Horizontal scaling (Fastify jest stateless), DB read replicas, CDN |

---

## Struktura projektu (monorepo)

```
RecipiesAnalizator/
├── frontend/                # Quasar + Vue 3
│   ├── src/
│   │   ├── pages/           # widoki (lista, szczegół, porównanie, auth)
│   │   ├── components/      # reużywalne komponenty
│   │   ├── stores/          # Pinia (recipes, auth, categories)
│   │   └── composables/     # logika wielokrotnego użytku
│   └── quasar.config.js
├── backend/                 # Fastify + Prisma
│   ├── src/
│   │   ├── routes/          # recipes, categories, auth, users
│   │   ├── services/        # scraper.ts, ai-extractor.ts, nutrition.ts
│   │   └── plugins/         # auth.ts (JWT), db.ts (Prisma)
│   └── prisma/
│       └── schema.prisma
└── package.json             # workspace root (npm workspaces)
```

---

## Weryfikacja Fazy 1

1. `npm run dev` (backend) + `quasar dev` (frontend) — oba działają lokalnie
2. Rejestracja konta → logowanie
3. Wklejenie tekstu przepisu sernika → Claude wyciąga składniki poprawnie
4. Dodanie drugiego przepisu → porównanie → tabela ze składnikami
5. Wylogowanie → logowanie na innym urządzeniu → dane dostępne (synchronizacja przez chmurę)
6. `quasar build -m pwa` → instalacja na telefonie jako PWA → test podstawowych funkcji

---

## Living document

Backlog pomysłów, otwarte pytania i decyzje → `planning.md`. Dziennik prac (co i kiedy zmienione) → `historia-zmian.md`. Ten plik trzymamy wąsko: stos, model danych, decyzje architektoniczne.
