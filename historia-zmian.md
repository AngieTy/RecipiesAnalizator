# Historia zmian

Dziennik prac w odwrotnej kolejności chronologicznej (najnowsze u góry). Per dzień: **Zmiany** (co zrobione), **Decyzje** (co postanowione i dlaczego), **Podsumowanie dnia** (2–3 zdania).

---

## 2026-05-24

### Zmiany
- Utworzono strukturę dokumentacji projektu: `planning.md` (pomysły/backlog/decyzje) i `historia-zmian.md` (dziennik). Architektura zostaje osobno w `architektura.md`.
- Z `architektura.md` przeniesiono sekcję "Ficzery do omówienia" do `planning.md`; w tabeli Backend zaktualizowano Node 22 LTS → Node 25.
- W `CLAUDE.md` dodano sekcję "Pliki dokumentacyjne" i zaktualizowano "Current state" (pierwszy slice end-to-end w trakcie).
- Skonfigurowano monorepo npm workspaces (placeholder `frontend/` i `backend/` powstaną w kolejnych krokach).
- Dodano root `package.json` (z `npm-run-all2`), `.gitignore`, `.nvmrc` (25), `README.md`.
- Zainstalowano GitHub CLI (`gh` 2.92.0) przez winget.

### Decyzje
- **Node 25 zamiast 22 LTS** — bo Node 25.2.0 już zainstalowany. Wracamy na LTS przed publikacją w sklepach.
- **Claude Haiku 4.5** jako model ekstrakcji — ~5× tańszy od Sonneta, dla strukturalnej ekstrakcji z tool use wystarcza.
- **Hand-rolled scaffolding** bez `fastify-cli` ani `npm init quasar` — mniej ukrytych konfiguracji.
- **Dev proxy w Quasarze zamiast CORS** dla lokalnego developmentu (Vite proxy `/api` → `:3000`).
- **Bez Pinii w pierwszym slice** — jedna strona, lokalny `ref()`.
- **Tool use + prompt caching** w wywołaniu Claude API, defense in depth: Zod re-walidacja.
- **GitHub repo odroczone** — `gh auth login` wymaga interaktywnego logowania w osobnym terminalu PowerShell. Pominięte w tej sesji, commity lokalne, push na GitHub jednym `git push -u` jak user się zaloguje.
- **Trzy pliki dokumentacyjne** (`architektura.md` / `planning.md` / `historia-zmian.md`) w root repo, aktualizowane w tym samym commicie co kod.

### Podsumowanie dnia
_(uzupełniane na koniec sesji)_
