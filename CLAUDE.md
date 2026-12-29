# Recipe Analyzer

Osobisty zeszyt z wypiekami dla jednej osoby: zapis przepisu z Instagrama, szybkie szukanie, kaloryczność. Odpowiadaj po polsku, identyfikatory w kodzie po angielsku.

Kod powstał pod starszą koncepcję i jest przebudowywany. Gdy kod i koncepcja się różnią, obowiązuje koncepcja.

## Dokumentacja

Leży poza repo, w `C:\Users\Angela\OneDrive\Dokumenty\Obsidian Vault\Recipe Analizator\`:

- `koncepcja.md`: zakres wersji i decyzje. Przeczytaj przed planowaniem lub zmianą funkcji. Nowe decyzje i pomysły dopisuj tutaj.
- `zadania.md`: co jest następne. Odhaczaj po zrobieniu.
- `hard-parts.md`: rozwiązane trudne problemy. Zajrzyj, gdy coś nie działa bez widocznej przyczyny.

Pozostałe pliki opisują starą koncepcję i służą jako historia.

## Historia zmian

Po każdej skończonej i sprawdzonej zmianie zrób osobny lokalny commit, bo historia gita jest dziennikiem projektu. Push tylko na prośbę.

## Niezmienniki

- Przepis zawsze zachowuje link do źródła (`sourceUrl`), także gdy odczyt treści się nie uda. Wyjątek: przepis wklejony jako sam tekst.
- `rawText` przechowuje oryginalny tekst, żeby dało się powtórzyć ekstrakcję po poprawie promptu.
- Usunięcie przepisu ustawia `deletedAt` (kosz).
- Import z Instagrama bywa zawodny, więc każdy jego błąd prowadzi do ręcznego wklejenia opisu.
- Składniki są w osobnej tabeli, a nie w JSONB, bo opierają się na nich szukanie, porównywanie i kalorie.

## Pułapki

- **Prisma 7**: adres bazy jest w `backend/prisma.config.ts`, a `PrismaClient` wymaga driver adaptera.
- **Baza lokalna i testowa** to PGlite. Wersja `@electric-sql/pglite` musi być taka jak w `pglite-prisma-adapter`, inaczej typy się nie zgadzają. Dane z `npm run dev` leżą w `~/.recipe-analyzer/db`, poza OneDrive.
- **Apify**: aktor `instagram-post-scraper` przyjmuje URL posta w polu `username`.
- **Open Food Facts**: szukanie po nazwie działa tylko w `cgi/search.pl`, bo `/api/v2/search` ignoruje `search_terms`. Marka w zapytaniu pogarsza wyniki. Serwis bywa wolny, stąd ponowienia.
- **Adresy lokalne**: używaj `127.0.0.1`, bo `localhost` na Windows trafia najpierw na IPv6, a serwer słucha na IPv4.
- **Vite w monorepo**: pliki z głównego `node_modules` dają 403 bez wpisu w `server.fs.allow`.
