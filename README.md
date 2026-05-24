# Recipe Analyzer

Aplikacja do wyciągania i porównywania przepisów kulinarnych (głównie serników) z Instagrama i stron www. Docelowo publiczna, dystrybuowana przez App Store / Google Play / web.

## Pliki dokumentacyjne

W tym repo: `CLAUDE.md` (kontekst dla Claude Code) i ten `README.md`.

Dokumentacja narracyjna (architektura, backlog, dziennik) żyje w **osobnym Obsidian Vault** użytkownika:

```
OneDrive\Dokumenty\Obsidian Vault\Recipe Analizator\
├── architektura.md     — stos, model danych, decyzje techniczne
├── planning.md         — backlog pomysłów, otwarte pytania, decyzje
└── historia-zmian.md   — dziennik prac
```

## Uruchamianie

Wymagania: Node 22+ (rozwijane na Node 25).

```powershell
npm install
Copy-Item backend\.env.example backend\.env
# wklej ANTHROPIC_API_KEY w backend/.env
npm run dev
```

Backend (Fastify) uruchamia się na `http://localhost:3000`, frontend (Quasar SPA) na `http://localhost:9000`.
