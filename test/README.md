# Testsviten

`sh test/kor.sh` är den enda ingången. Den kör publiceringskontrollen och
proven i `docs/poc/` och slutar med felkod om något avviker.

| Kommando | Vad som körs | Tid | Kräver |
|---|---|---|---|
| `sh test/kor.sh` | Filkontrollerna (`--lokalt`), enhetsprov och fuzzning av mejlförberedaren, kodkvalitet, innehållspåståenden och prov av själva publiceringskontrollen | Sekunder | git, Node 22+, Python 3 |
| `sh test/kor.sh --installera` | Installerar `playwright-core` exakt enligt låsfilen och Chromium i `test/` | En gång per miljö | npm och nätverk |
| `sh test/kor.sh --allt` | Allt ovan, och dessutom: spärrarna mot en lokal Apache i tre varianter, fuzzning av sökvägar, mutationsprov av `.htaccess`, webbläsarprov över HTTPS (angrepp, NIS2-guiden, skissen), stilavtryck och `--url` mot den lokala servern | 10–20 min | Dessutom `apache2`, `curl`, `openssl` och `sudo` utan lösenord |
| `sh test/kor.sh --allt --snabb` | Som `--allt`, utan mutationsprovet och med färre slumpfall | Några min | Som `--allt` |

Kör `sh test/kor.sh` före varje incheckning (eller slå på kroken, se README)
och `--allt` när `.htaccess`, `js/` eller sidornas struktur ändras.

Inget prov ansluter till den riktiga portalcs.se. Allt lyssnar på
127.0.0.1, och nätvakten (`docs/poc/natvakt.mjs`) stoppar annan trafik.

## Filer

| Fil | Innehåll |
|---|---|
| `kor.sh` | Ingången. Startar `docs/poc/kor_alla.sh` med rätt sökvägar. |
| `package.json`, `package-lock.json` | `playwright-core` med exakt version och kontrollsumma |
| `.npmrc` | Installationsskript körs aldrig; versioner sparas exakt |
| `node_modules/`, `webblasare/` | Skapas av `--installera`. Ignoreras av git. |

Vad varje prov gör och vilka fynd det täcker står i
`docs/infor-nasta-granskning.md` (avsnitt 2.1) och i säkerhetsrapportens
bilaga. Hur versionen av `playwright-core` byts står i `docs/beroenden.md`.

`test/` laddas aldrig upp till webbservern. `.htaccess` ger 404 för mappen
om den ändå skulle följa med.

## Ersätter

Den här sviten ersätter den tidigare lokala `test/` (`site_test.py` och
`browser_check.mjs`), som låg i ett eget förråd utanför GitHub. Dess
filkontroller finns nu i `--lokalt` och dess webbläsarprov i `docs/poc/`.
