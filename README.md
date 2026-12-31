# Recipe Analyzer

Osobisty zeszyt z wypiekami: zapis przepisu z Instagrama, odczyt składników i kroków, szybkie szukanie.

## Uruchamianie

Wymagany Node 22 lub nowszy.

```powershell
npm install
npm -w backend run db:generate
Copy-Item backend\.env.example backend\.env   # potem wpisz ANTHROPIC_API_KEY i APIFY_TOKEN
npm run dev
```

Backend działa na `http://127.0.0.1:3000`, front na `http://localhost:9000`. Lokalna baza tworzy się sama.

Logowanie włącza `APP_PASSWORD` w `backend/.env`. Lokalnie jest opcjonalne, przy wdrożeniu wymagane.

## Wdrożenie

Vercel według `vercel.json`: front jako pliki statyczne, backend jako jedna funkcja pod `/api`. Baza na Neon. Migracje uruchamia tylko wdrożenie produkcyjne.

Zmienne w panelu Vercel: `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (obie ustawia integracja Neon), `APP_PASSWORD`, `ANTHROPIC_API_KEY`, `APIFY_TOKEN`.

## Sprawdzenie backendu

```powershell
npm -w backend run test
npm -w frontend run test
npm -w backend run typecheck
npm -w backend run format:check
```
