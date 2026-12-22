# Våra resor

Resesidor för familj och vänner: egna konton, Mina resor, Följer, delning via länk och en chatt som ändrar resan.

- `index.html` inloggning och resor, `resa.html` filmen, planeraren, planen och chatten.
- `js/route.js` räknar ut rutten, `js/ops.js` är datamodellen och alla tillåtna ändringar (kopia i `supabase/functions/chat/`), `js/film.js` är kartfilmen, `js/store.js` läser och sparar.
- `live.html` hälsningar och bilder under resan, `js/photos.js` hittar bilder automatiskt.
- `index.html?hamta=australien` eller `thailand` lägger in en färdig resa i det egna kontot.
- `js/config.js` är tom: då körs provläget, där allt sparas i webbläsaren.

## Koppla på konton och chatt
1. Skapa ett Supabase-projekt i EU och kör filerna i `supabase/migrations` i ordning.
2. Authentication → Sign In / Providers → Email: slå av "Confirm email", minst 8 tecken i lösenord. Supabase egen mejlserver skickar bara till projektets team. Lägg till egen SMTP när ni vill ha bekräftelse och glömt lösenord.
3. Driftsätt funktionen `supabase/functions/chat` (`index.ts`, `core.js`, `ops.js`).
4. Lägg in hemligheten `ANTHROPIC_API_KEY` under Edge Functions → Secrets. Sätt en månadsgräns i Claude Console. Valfritt: `CHAT_MODEL`, `CHAT_PER_USER_DAY` (60), `CHAT_TOTAL_DAY` (250), `CHAT_FAST_MODEL`, `SITE_ORIGIN`.
5. Fyll i projektets adress och publika nyckel i `js/config.js`.

Önskemål som chatten inte kan göra hamnar i tabellen `wishes`.

## Test
`node test/unit.mjs`, `node test/sql.mjs`, `node test/chat.mjs`, `node test/ui.mjs`, `node test/konton.mjs`

Kör `node test/version.mjs` före varje commit, så att webbläsare hämtar de nya filerna.
