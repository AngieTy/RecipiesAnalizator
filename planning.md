# Planning

Wszystkie pomysły, otwarte pytania i decyzje projektu. Architektura (stos, model danych) → `architektura.md`. Dziennik prac → `historia-zmian.md`.

Każdy pomysł zaczyna w **🗂️ Backlog**, przechodzi do **💬 Do przedyskutowania** gdy temat wraca w rozmowie, ląduje w **✅ Omówione i zatwierdzone** po podjęciu decyzji. Pomysłów odrzuconych nie usuwamy — przenosimy do "Omówione" z adnotacją „odrzucone, bo …".

---

## 🗂️ Backlog pomysłów

_(póki co puste — przenoś tu nowe pomysły gdy się pojawią)_

---

## 💬 Do przedyskutowania

_(póki co puste)_

---

## ✅ Omówione i zatwierdzone

### 2026-05-24 — pierwszy slice end-to-end

- **Node 25 zamiast 22 LTS** — użytkownik ma już zainstalowany Node 25.2.0. Decyzja: zostajemy na 25, wracamy na najnowszy LTS przed publikacją w App Store / Play Store.
- **Model Claude do ekstrakcji: `claude-haiku-4-5`** — ~5× tańszy niż Sonnet, dla strukturalnej ekstrakcji z tool use wystarcza. Stała w `backend/src/extractor.ts`, podmiana na Sonnet to jedna linia.
- **Hand-rolled scaffolding** — bez `fastify-cli` ani `npm init quasar`. Mniej ukrytych konfiguracji, czysty start, łatwiejsza nauka tego co naprawdę musi w plikach być.
- **Dev proxy w Quasarze zamiast CORS** w lokalnym dev (Vite proxy `/api` → `http://localhost:3000`). CORS w Fastify konfigurujemy też, na potrzeby produkcji.
- **Bez Pinii w pierwszym slice** — jedna strona, lokalny `ref()` wystarczy. Pinia wejdzie razem z drugą stroną aplikacji.
- **Tool use z `input_schema` + prompt caching** w wywołaniu Claude API — zamiast prosić o JSON jako tekst. Defense in depth: po stronie backendu re-walidacja zwrotki Zodem o tej samej strukturze.
- **Repo na GitHubie: `recipies-analizator`, prywatne** — utworzenie odroczone do czasu zalogowania `gh` CLI w osobnym terminalu. Póki co commity lokalne, push nadrobimy później jednym `git push -u`.
- **Organizacja dokumentacji**: trzy pliki w root repo (`architektura.md` / `planning.md` / `historia-zmian.md`) aktualizowane w tym samym commicie co kod, nie osobno.
