# Recipe Analyzer

Aplikacja do wyciągania i porównywania przepisów kulinarnych (głównie serników) z Instagrama i stron www. Docelowo publiczna, dystrybuowana przez App Store / Google Play / web.

## Pliki dokumentacyjne

| Plik | Rola |
|---|---|
| [`architektura.md`](architektura.md) | Stos technologiczny, model danych, decyzje architektoniczne |
| [`planning.md`](planning.md) | Backlog pomysłów, otwarte pytania, decyzje (Backlog → Do przedyskutowania → Omówione) |
| [`historia-zmian.md`](historia-zmian.md) | Dziennik prac (Zmiany / Decyzje / Podsumowanie dnia, w odwrotnej kolejności chronologicznej) |
| [`CLAUDE.md`](CLAUDE.md) | Kontekst dla Claude Code |

## Uruchamianie

Wymagania: Node 22+ (rozwijane na Node 25).

```powershell
npm install
Copy-Item backend\.env.example backend\.env
# wklej ANTHROPIC_API_KEY w backend/.env
npm run dev
```

Backend (Fastify) uruchamia się na `http://localhost:3000`, frontend (Quasar SPA) na `http://localhost:9000`.
