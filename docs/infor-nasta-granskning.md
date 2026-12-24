# Inför nästa säkerhetsgranskning

Läs det här före nästa granskning. [Rapporten](sakerhetsrapport.md) beskriver fynden. Det här dokumentet beskriver hur arbetet gjordes: vilka prov som inte behöver göras om, vilka verktyg och metoder som ska och inte ska användas, vad som togs bort efteråt och var nästa granskning dokumenteras.

Där rapporten redan beskriver något hänvisas dit i stället för att det upprepas.

---

## 1. Redan gjort: kör om bara om filen har ändrats

| Område | Fynd | Avgörs av | Prov | Kör om när |
|---|---|---|---|---|
| Spärrar, metoder, felsidor, headrar | F01–F24 | `.htaccess` | `server.sh`, `fuzz_sokvag.py` och `wstg.py` mot alla tre lager, `mutation.py` | `.htaccess` ändras |
| Tvetydiga anrop, Content-Type och CORS för varje publik fil, tillåtna ändelser | F25, F26, W7–W9 | `.htaccess`, planterade filer i `forbered.sh` | `wstg.py`, `mutation.py` (anrop med kropp till alla tre lagren) | `.htaccess` eller filtyperna ändras |
| Alla ramverk punkt för punkt | – | Hela sajten | `docs/ramverkskarta.md`; uppdatera vid varje granskning | Vid varje granskning |
| Host-header, öppen omdirigering, headerinjektion, sökvägsförväxling, cacheförgiftning, katalogvandring (WSTG, CAPEC) | F24, W1–W6 | `.htaccess` och riggens `AcceptPathInfo On` | `wstg.py`; varje grupp har en mutation som ska ge larm (rapport 10.3) | `.htaccess` ändras |
| DNS och e-post: DNSSEC, SPF, DKIM, DMARC, CAA, MTA-STS | Ö5–Ö7 | Loopias DNS | Passiv uppslagning via publik resolver, inga anrop mot servern (rapport 10.2) | DNS ändras, och minst en gång per granskning |
| CSP och referrer i alla sidor | F07, F10, K01 | `.htaccess` + meta i varje sida | `verktyg/kontrollera_publicering.py --lokalt` | Före varje uppladdning (tar en sekund) |
| Ramskydd, fältrensning, felisolering | K02–K08, K13 | `js/main.js` | `klientkod.mjs`, `enhet.mjs`, `fuzz_ren.mjs` | `main.js` ändras |
| NIS2-guidens svar | K14 (kontroll) | `js/nis2-regler.js`, `js/main.js` | `policy_och_guide.mjs` | Reglerna eller guiden ändras |
| Utseende efter ändring av CSS eller markup | K15, K16, K17 | `css/style.css`, alla HTML-filer | `stilavtryck.mjs`: grundavtryck före, jämförelse efter. Kör också med en negativ kontroll (en färg ändrad en enhet) så att "0 skillnader" betyder något. | Före varje omstrukturering |
| Det som står på flera ställen | R07–R10 | Spärrlistorna, paletten, panelernas text, prioriteringsexemplen, åtagandena under Underlag, sidhuvud och sidfot, metadata | `--lokalt` (sju kontroller) | Automatiskt vid varje körning |

| Prioriteringsskissen (`tjanster/sakerhetsgenomgang.html`): val av exempel, trasig datafil, förfalskad händelse, snabba byten, utan JavaScript | K18–K22 | `js/prioriteringar.js`, skissen och guiden i `js/main.js` | `prioriteringar.mjs`, `prioriteringar_tillstand.mjs` (både `före` och `efter`, egenskapsprovet med minst två frön) | Exemplen, skissen eller guiden ändras |
| `id` och `name` mot de namn skripten läser | K23 | Alla HTML-filer, alla skript | `--lokalt` (`dom_clobbering`) | Automatiskt vid varje körning |
| Regeldata och lagtext | K07, K09 | `js/nis2-regler.js`, `js/situationer.js`, `js/prioriteringar.js` | `klientkod.mjs` | Datafilerna ändras |
| Påståenden i text | R03, R04 | `integritetspolicy.html`, `README.md` | `innehall.sh` och läsning | Texterna ändras eller en funktion läggs till |
| Kommentarer, externa länkar | K11, K12 | Alla sidor | `innehall.sh`, `--lokalt` | Ny sida eller artikel |
| SVG, CSS, dolda tecken, sitemap, `security.txt` | Rapport 5.1 | `bilder/`, `css/`, alla spårade filer | `--lokalt` | Automatiskt vid varje körning |
| PNG-metadata | Rapport 5.1 | `bilder/*.png`, `favicon.ico` | Ingen färdig; se rapport 5.1 för vad som kontrollerades | Ny bild |
| Hemligheter i git-historiken | Rapport 5.1 | Historiken | `git log -p --all` och sök | Före ändrad synlighet på GitHub |
| Publicerat mot git | R05 | Servern | `--katalog`, `--url` | Efter varje uppladdning; `--katalog` även månadsvis |

Det som `--lokalt` kontrollerar behöver aldrig göras för hand. Slå på kroken så att det sker vid varje incheckning:

```sh
git config core.hooksPath .githooks
```

---

## 2. Verktyg och metoder

### 2.1 Använd

Allt körs med ett kommando, som slutar med felkod om något prov avviker:

```sh
sh test/kor.sh --installera   # en gång per miljö (låst playwright-core och Chromium i test/)
sh test/kor.sh --allt         # 10–20 minuter; --snabb hoppar över mutationsprovet
sh test/kor.sh                # bara proven utan server och webbläsare, sekunder
```

`test/kor.sh` sätter `PLAYWRIGHT_CORE` och `PLAYWRIGHT_BROWSERS_PATH` och
startar `docs/poc/kor_alla.sh`. Se `test/README.md`.

Varje prov kontrollerar själv att utfallet efter åtgärd är det väntade.
Ett prov som bara skriver ut, utan att kunna misslyckas, är inget prov.

| Skript | Gör |
|---|---|
| `docs/poc/kor_alla.sh [--snabb] [BAS-REF]` | Kör alla prov nedan i rätt ordning, startar och stoppar servrarna och städar efter sig. Stilavtrycket jämförs mot `BAS-REF` (standard `HEAD`), med en negativ kontroll. |
| `docs/poc/referenser.env` | Incheckningarna som proven jämför mot ("före"). Ändra här, inte i skripten. |
| `docs/poc/gemensamt.mjs` | Delas av alla Node-skript: aktiverar nätvakten, startar webbläsaren, `git()`, `lokal()` och incheckningarna |
| `docs/poc/forbered.sh RIGG [FÖRE] [EFTER]` | Bygger före/efter-rötter med planterade provfiler utanför förrådet |
| `docs/poc/rigg.sh start\|stop RIGG` | Åtta Apache-instanser på 127.0.0.1, med och utan mod_rewrite |
| `sudo docs/poc/tls.sh start\|stop RIGG [DOKUMENTROT]` | Apache med TLS för portalcs.se på 127.0.0.1:443. Dokumentroten är förrådet, eller en utexporterad äldre version (`git archive REF \| tar -x -C KATALOG`) när något ska jämföras mot den. |
| `docs/poc/wstg.py` | Prov ur OWASP WSTG, ASVS och CAPEC (W1–W9): Host-header, öppen omdirigering, headerinjektion, sökvägsförväxling, cacheförgiftning, katalogvandring, tvetydiga anrop, Content-Type och CORS för varje publik fil, tillåtna ändelser. Råa anrop över socket, bara 127.0.0.1. Kör även mot 8790 (före) som kontroll. |
| `docs/poc/server.sh` | Serverproven F01–F22. Med `VANTA=efter` jämförs varje rad med det som ska gälla och skriptet ger felkod vid avvikelse. Vägrar andra mål än 127.0.0.1. |
| `docs/poc/klientkod.mjs` | Webbläsarproven, före och efter |
| `docs/poc/enhet.mjs` | `ren()` och uppslagsobjekt utan webbläsare |
| `docs/poc/innehall.sh` | Markup, text och förråd |
| `docs/poc/verktyg.sh` | Visar att publiceringskontrollen larmar |
| `docs/poc/natvakt.mjs` | Stoppar varje TCP- och TLS-anslutning från Node till annat än den egna datorn. Laddas av `gemensamt.mjs`, så den behöver inte anges på kommandoraden. |
| `docs/poc/url_lokalt.py` | Kör `--url` mot den lokala TLS-servern; stoppar alla andra värdnamn |
| `docs/poc/fuzz_sokvag.py VÄRD:PORT ROT` | Begär varje planterad hemlig fil i drygt tusen varianter; kör mot alla tre lager (879x, 889x, 899x) |
| `docs/poc/fuzz_ren.mjs [REF] [ANTAL] [FRÖ]` | Egenskapsprov av `ren()`; `RESERV=1` provar reservgrenen |
| `docs/poc/mutation.py RIGG` | Tar bort varje direktiv i `.htaccess` och ser om proven märker det |
| `docs/poc/policy_och_guide.mjs` | Webbläsarprov för andra omgången, bland annat guidens alla kombinationer |
| `docs/poc/stilavtryck.mjs spara\|jämför FIL` | Beräknad stil för varje element på alla sidor, ljust och mörkt, två bredder. Ta ett avtryck före en omstrukturering av CSS eller markup och jämför efteråt: 0 skillnader betyder att inget som ritas har ändrats. |
| `docs/poc/kvalitet.py [FÖRE] [EFTER]` | Räknar block, färgvärden, attribut, deklarationer och påståenden ur två incheckningar (standard `FORE_STADNING` i `referenser.env` och `HEAD`). Ändrar ingenting och ansluter inte till något. |
| `docs/poc/prioriteringar_tillstand.mjs VARIANT [ANTAL] [FRÖ]` | Prioriteringsskissen: hela tillståndsrummet, förfalskad händelse, saknad markup, luckor och fel typer i alla tre datafilerna, egenskapsprov med förvanskad datafil, snabba byten och sidan utan JavaScript. `VARIANT` är `före` (`main.js` ur `FORE_SKISS` i `referenser.env`) eller `efter`. |

Ordningen för en fullständig körning står i rapportens [Bilaga A](sakerhetsrapport.md#bilaga-a-reproducera).

Nya prov läggs i `docs/poc/`, får namn efter vad de provar, och läggs till i `kor_alla.sh`. Node-skript importerar `gemensamt.mjs` (som aktiverar nätvakten); Python-skript som gör nätverksanrop byggs som `url_lokalt.py`. Varje nytt prov ska sluta med felkod när utfallet efter åtgärd inte stämmer, och ska ha visats misslyckas mot koden före åtgärd.

### 2.2 Använd inte

| # | Gör inte | Varför | Gör i stället | I rapporten |
|---|---|---|---|---|
| 1 | Playwrights `route.fetch()`, `context.request` eller `page.request` | Hämtar från Node och följer inte webbläsarens `--host-resolver-rules`. Når den riktiga portalcs.se. | `route.continue()`, eller `lokal()` i `gemensamt.mjs`. Nätvakten stoppar nu sådana hämtningar, men ett prov som använder dem fungerar då inte. | Avsnitt 6 |
| 2 | Prov mot den riktiga portalcs.se utan att ägaren har beslutat det | Delat webbhotell; avtalet med värden gäller | Lokal rigg. `--url` mot produktion bara efter beslut. | 2.3 (produktion ingår inte) |
| 3 | Prova `eval` med `page.evaluate` | Playwright kör det utanför sidans CSP; provet blir falskt TILLÅTET | Kör provet i `setTimeout` inne i sidan | 5.2 |
| 4 | Lita på returvärdet från `navigator.sendBeacon` | Returnerar `true` även när CSP blockerar | Lyssna på `securitypolicyviolation` och nätverket | 5.2 |
| 5 | Plantera provfiler i förrådets arbetskopia | De kan följa med vid incheckning eller uppladdning. Tidiga prov lade tillfälligt `index.php` och `.well-known/acme-challenge/` där. | `forbered.sh`, som vägrar skriva i förrådet | – |
| 6 | Skriva osynliga tecken direkt i filer | Skrivverktyget gjorde om `\u202e` och liknande till riktiga tecken i rapportens kodexempel och i `verktyg.sh`. Kroken stoppade incheckningen. | Skriv `\uXXXX` i kod och kör `--lokalt` före incheckning | – |
| 7 | En egen attrappserver (t.ex. Pythons `http.server`) som efterliknar `.htaccess` | Provar bara att verktyget larmar, inte att reglerna fungerar i Apache | `rigg.sh` och `tls.sh` | – |
| 8 | `git worktree` för före-versioner | Skriver metadata i `.git` | `git archive`, som i `forbered.sh` | – |
| 9 | `curl` utan `Host: portalcs.se` och `X-Forwarded-Proto: https` | Reglerna omdirigerar då allt med 301, så varje prov ser likadant ut | `server.sh`, som sätter båda | – |
| 10 | Webbläsarprov över http | `upgrade-insecure-requests` skriver om underresurser till https och de laddas inte | `tls.sh` | – |
| 11 | Filtrera bort alla konsolvarningar | Döljer verkliga fel | Filtrera bara Permissions-Policy-varningarna för de sju kända namnen | F11 |
| 12 | Tolka visad PHP-källkod som läckage i produktion | Provmiljön har inte PHP; i produktion körs filen | Bedöm som kodkörning | 2.3 |
| 13 | Återanvända fynd-ID | Nummer i tidigare utkast och borttagna ID:n förväxlas | Nästa lediga: **F27, K24, R13, Ö9**. K10 och R01 är uttagna (ingår i F15 och F10). Flera brister under ett ID numreras som delar (K17.1, K17.2 …) med en motivering, enligt "Fynd med flera delar" i rapportens Fyndtyper. | 1 |
| 14 | Dra slutsatsen "åtgärdat" av utvalda exempel | F04, F06 och K03 rapporterades som åtgärdade och hade ändå luckor. Proven begärde bara det åtgärden var skriven för. | Fuzzning och egenskapsprov efter varje ändring av spärrar eller `ren()` | 7 |
| 15 | Prova två skyddslager i samma instans | mod_rewrite och mod_alias gör samma sak och döljer varandras luckor | Instanserna 889x (bara mod_alias) och 899x (bara mod_rewrite) | 7 |
| 16 | Lägga till en skyddsrad utan att visa att den gör något | Tre `ErrorDocument`-rader från första omgången kunde aldrig ge effekt (F23) | `mutation.py`: en ny rad ska märkas av proven eller få ett skäl i listan `KANDA` | 7 |
| 17 | Slumptal med `fro * 1103515245` i JavaScript | Produkten överskrider 2^53 och urvalet blir snävt; första fuzzkörningen missade därför hela teckenområden | Generatorn i `fuzz_ren.mjs`, som räknar med `Math.imul` | – |
| 18 | `response.headers()` i Playwright när en header förekommer flera gånger | Värdena slås ihop med radbrytning; skickas de vidare till `route.fulfill` hänger sidan | `response.headerValues(namn)` | – |
| 19 | Räkna med att webbläsaren i den tillfälliga mappen finns kvar | Den försvann mellan två körningar samma dag | Installera om enligt avsnitt 3 | – |
| 20 | Jämföra `getComputedStyle` som sträng utan att sortera | Chromium räknar upp CSS-variablerna i varierande ordning; två körningar av samma sida gav 5 885 skillnader | Sortera egenskaperna, som i `stilavtryck.mjs` | – |
| 21 | Prova `--lokalt` i en klon av senaste incheckningen | Klonen har den gamla versionen av både filerna och verktyget, så en omstrukturering av verktyget provas inte alls | Kopiera arbetskopian över klonen, som i `verktyg.sh` | – |
| 22 | Ändra en text som står på flera ställen på bara ett av dem | Panelernas text, spärrlistorna, färgerna och sidhuvud och sidfot finns i flera kopior | Ändra alla; `--lokalt` larmar om de skiljer (README, avsnittet om publiceringskontrollen) | – |
| 23 | Provskript som plockar ut en funktion ur en fil med ett reguljärt uttryck | Beroenden som definieras utanför funktionen följer inte med. `enhet.mjs` kastade `ReferenceError` i läget efter åtgärd sedan K13, och ingen märkte det förrän provet kördes om | Ta med det funktionen behöver, som `fuzz_ren.mjs` och `enhet.mjs` nu gör, och kontrollera att provet kan ge både rätt och fel utfall | 6 |
| 24 | `sudo` på ett skript som skapar kataloger | Katalogen ägs av root och andra skript kan inte skriva i den | `tls.sh` ändrar ägare till den som körde `sudo` | 6 |
| 25 | Räkna en negativ kontroll som överflödig | Ett prov som aldrig kan slå larm ger "0 skillnader" oavsett kod | Planta ett känt fel först, som `verktyg.sh` och stilavtrycket gör | 8 |
| 26 | Ta grundavtrycket av en fil i den tillfälliga mappen | Mappen försvann två gånger under samma dag, och med den grunden | Ta grundavtrycket direkt ur git med `git archive` och `tls.sh` med dokumentrot | 8 |
| 27 | Läsa av sidan direkt efter en ändring som går genom `flytta()` | View Transitions kör ändringen i nästa ruta. Egenskapsprovet gav 50 falska fel av 120. | Reducerad rörelse i prov som läser av läget, och ett eget prov för övergångarna | 9 |
| 28 | Läsa av direkt efter ett klick på `<summary>` | `toggle` skickas i en senare uppgift; panelernas byte provades inte | En kort väntan efter varje panelklick | 9 |
| 29 | `every()`, `forEach()`, `map()` och `filter()` för att kontrollera en lista | De hoppar över luckor. Samma brist fanns både i sidans kod (K19) och i provets egen kontroll | En slinga över alla index (`varje()` i `main.js`) eller `Array.from()` först | 9 |
| 30 | Ange ett kravnummer ur ett ramverk ur minnet | Numren har ändrats mellan utgåvor (ASVS 4.0.3 till 5.0) | Läs kravet ur källan och ange utgåva; annars kapitel | 9 |
| 31 | Lita på att nätvakten täcker allt för att den täcker `net.connect` | Den första vakten släppte igenom `net.createConnection`, `new net.Socket().connect` och vanlig `http`. Provat mot dokumentationsadressen 192.0.2.1. | Vakten sitter nu på `net.Socket.prototype.connect`, som all TCP passerar | 6 |
| 32 | Starta Apache direkt efter `apache2 -k stop` | `stop` återvänder innan porten är släppt; nästa start misslyckas tyst och alla webbläsarprov ger följdfel | `tls.sh` och `rigg.sh` väntar tills processen är borta, och `tls.sh start` tills servern svarar | – |
| 33 | Räkna ett prov som godkänt för att det körde klart | Fem av proven skrev bara ut och kunde inte misslyckas | Krav i varje prov; `kor_alla.sh` läser felkoden | – |
| 34 | Lita på crt.sh ensam för Certificate Transparency | Svaret 2026-11-30 saknade alla certifikat efter augusti, så ett giltigt certifikat såg ut att ha gått ut tre veckor tidigare | Cert Spotter (`api.certspotter.com/v1/issuances`), och jämför två källor innan slutsatsen dras. Båda är passiva och når inte servern. | 10.2 |

---

## 3. Borttaget efter granskningen 2026-11-16

| Vad | Var | Varför |
|---|---|---|
| 8 provskript (`prov.mjs`–`prov4.mjs`, `tt.mjs`–`tt3.mjs`, `felsok.mjs`) | Tillfällig arbetsmapp | Ersatta av `docs/poc/`. Flera hämtade via `route.fetch()` utan nätvakt (2.2 punkt 1). |
| `attrapp.py` | Tillfällig arbetsmapp | Attrappserver (2.2 punkt 7) |
| `lokal.py` | Tillfällig arbetsmapp | Ersatt av `docs/poc/url_lokalt.py`, som även stoppar andra värdnamn |
| Riggkopior och kopior med planterade fel (`rig/`, `k4/`, `kopia/`) | Tillfällig arbetsmapp | Återskapas av `forbered.sh` och `verktyg.sh` |
| Självsignerat certifikat och nyckel för portalcs.se (`ap/`) | Tillfällig arbetsmapp | Återskapas av `tls.sh` |
| `docs/sakerhetsrapport-2026-11-16.md` | `docs/` | Tidigare utkast med annan fyndnumrering (bl.a. F17 och Ö09, som inte gäller) |
| `docs/poc/ren.mjs` | `docs/poc/` | Föregångare till `enhet.mjs` |
| `verktyg/__pycache__/` | Förrådet | Skapas av Python; ignoreras av git |
| Riggkatalog med självsignerat certifikat, grundavtryck på 113 MB och utdata från körningarna (`rigg/`, `bas/`, `rapport/`) | Tillfällig arbetsmapp | Återskapas av `forbered.sh`, `tls.sh` och `stilavtryck.mjs spara`; utdata i rapporten är kopierad ur körningarna |
| Fjärde omgångens riggkatalog med certifikat, utexporterade kopior av `a712134` (en med ändrad färg för den negativa kontrollen), grundavtryck, nedladdade ASVS-kapitel och utdata (`rigg/`, `omg4/`, `asvs/`) | Tillfällig arbetsmapp | Återskapas av `tls.sh`, `git archive` och proven; utdata i rapporten är kopierad ur körningarna |

Kvar med avsikt:

- **Paketet `apache2` i Codespace-miljön.** Det krävs av `rigg.sh` och `tls.sh` och körs inte. Standardplatsen `000-default` är aktiverad men nås bara om tjänsten startas. Ta bort med `sudo apt-get remove --purge apache2`; proven kräver då ny installation.
- **`playwright-core` och Chromium i `test/node_modules/` och `test/webblasare/`.** Ignoreras av git och laddas aldrig upp. Sedan 2026-11-30 är versionen låst i `test/package-lock.json` med kontrollsumma; installera inte längre med `npm i playwright-core`, som tar senaste versionen utan kontroll. Installera på nytt:

  ```sh
  sh test/kor.sh --installera
  ```

---

## 4. Öppet att följa upp

| Punkt | Var |
|---|---|
| F03 (TRACE), Ö1 (signering av `security.txt`), Ö2 (PGP-nyckelns utgångsdatum), Ö4 (utkastmarkering av prioriteringsexemplen), Ö5 (DMARC `p=none`), Ö6 (CAA saknas; posterna står i rapporten 10.4), Ö7 (MTA-STS, avvaktar). Ö3 (HSTS ett år) är åtgärdad 2026-11-30. | Rapport avsnitt 4 och 10.4 |
| Inte gjort: TLS-skanning och `--url` mot produktion (ägaren avböjde 2026-11-30), request smuggling genom Loopias proxy | Rapport 10.6 och 11 |
| Ö8 (`portalcs.com` registrerad av annan), larm när innehållet på servern ändras (Top 10 A09) | Ramverkskarta avsnitt 8 |
| Frågorna i `docs/beroenden.md` avsnitt 2.3 (certifikat, tvåfaktorsinloggning, DNS, e-post, `TraceEnable`, loggar) är obesvarade | Ägaren och Loopia |
| Den gamla lokala `test/` (`site_test.py`, `browser_check.mjs`) är ersatt av `test/kor.sh` i förrådet sedan 2026-11-30 och kan tas bort hos ägaren | `test/README.md` |
| Pre-commit-kroken är påslagen i Codespace-miljön sedan 2026-11-30 (`core.hooksPath`), men måste slås på i varje ny arbetskopia. GitHub Actions kör snabbsviten vid varje push. Grenskydd och signerade incheckningar är inte inställda. | README, Drift |
| Webbläsarproven är bara körda i Chromium | Rapport 2.3 |

---

## 5. Logg över granskningar

| Datum | Version (före → efter) | Omfattning | Miljö och verktyg | Fynd | Avvikelser |
|---|---|---|---|---|---|
| 2026-11-16 | `814de48` → `b851352` | `.htaccess`, all HTML, CSS och JavaScript, innehållspåståenden, förråd | `docs/poc/`; lokal Apache 2.4.58, headless Chromium, Node 24, Python 3 | F01–F16, K01–K12, R02–R05, Ö1–Ö3 | Oavsiktliga GET-anrop mot produktion (rapport avsnitt 6) |
| 2026-11-16 | `214a46e` → arbetskopian efter andra omgången | `.htaccess`, `ren()` i `main.js`, publiceringskontrollen | Som ovan, plus `fuzz_sokvag.py`, `fuzz_ren.mjs`, `mutation.py`, `policy_och_guide.mjs`; rigg med tre lager | F17–F23, K13, R06 | Inga. 0 nätvaktsträffar. |
| 2026-11-16 | `5b90882` → `c2327bd` | Struktur, dubbletter och död kod i `main.js`, `style.css`, publiceringskontrollen, metadata och README | `kvalitet.py`, `stilavtryck.mjs` (0 skillnader i 9 644 element; negativ kontroll 1 300), `verktyg.sh` med både gamla och nya verktygsversionen, hela provsviten igen | K15–K17, R07–R11 | Inga anrop mot produktion. Fyra fel i proven (rapport avsnitt 6). |
| 2026-11-17 | `a712134` → incheckningen med rapportens avsnitt 9 | Prioriteringsskissen och dess datafil, formkontroll i alla tre datafilerna, ramverkskartläggning mot ASVS 5.0 (V2, V3, V16) och Top 10:2025 | `prioriteringar_tillstand.mjs` (198 lägen, 370 förvanskade datafiler med två frön, riktade fel, utan JavaScript), `stilavtryck.mjs` (0 skillnader mot `a712134`; negativ kontroll 1 300), hela tidigare sviten | K18–K20, K22, K23, R12, Ö4 | Inga anrop mot produktion. Fyra fel i proven (rapport avsnitt 6). |
| 2026-11-30 | `7a80bb4` → incheckningen efter | Kartläggning mot OWASP Top 10:2025, ASVS 5.0.0, NIST SSDF 1.1 (1.2 är fortfarande utkast), SP 800-218A och CRA. HSTS ett år, beroendeförteckning, testsvit i förrådet, låst `playwright-core` | `sh test/kor.sh` och `sh test/kor.sh --allt` | Inga nya fynd-ID; Ö3 åtgärdad | Inga anrop mot produktion. `prioriteringar_tillstand.mjs` hade inte följt med ändringen av skissen i `5ea9e7b`; rättat (rapport avsnitt 6) |
| 2026-11-30 | `98d51e2` → incheckningen efter | Femte omgången: sjutton angrepps- och testramverk (WSTG, CAPEC, ATT&CK 20.1, ATLAS, kill chain-modellerna, Diamond, PTES, OSSTMM, SP 800-115 m.fl.), passiv DNS, hotmodell | `wstg.py` (291 fall, fyra mutationer som negativ kontroll), hela sviten | F24, Ö5–Ö7 | Inga anrop mot webbservern. DNS lästes via Cloudflares publika resolver. Ett första utkast hade ATT&CK T1656, som är återkallad i 20.1; ersatt med T1684.002 efter kontroll mot källan. |
| 2026-11-30 | arbetskopian efter femte omgången → incheckningen efter | Sjätte omgången: alla ramverk punkt för punkt, med Top 10:2025, alla kapitel i ASVS 5.0.0, SSDF 1.1 (läst ur NIST:s PDF), SP 800-218A, CRA och alla 109 prov i WSTG 4.2; liknande domäner; `npm audit`; PGP-nyckeln | `wstg.py` W7–W9, `mutation.py` med anrop med kropp, hela sviten | F25, F26, Ö8 | Inga anrop mot produktion (ägarens beslut). Första mutationskörningen visade att reserven i `<If>` dolde regeln i `mod_rewrite`; anrop till lagret med bara `mod_rewrite` lades till (2.2 punkt 15). |
| 2026-12-24 | `a8a09ea` → incheckningen efter | Startsidan kortad: skissen till Säkerhetsgenomgång, NIS2-guiden till NIS2-sidan, incidentstegen till `pagaende-incident.html`, rullberättelsen borttagen. Meddelandena mellan guide, paneler och skiss är borttagna | `sh test/kor.sh --allt` | Inga nya fynd-ID; K06 utgår | Inga anrop mot produktion. `klientkod.mjs`, `policy_och_guide.mjs`, `prioriteringar.mjs` och `prioriteringar_tillstand.mjs` provar delarna på deras nya sidor |
| | | | | | |

### Mall

Kopiera blocket, fyll i och lägg det under loggen. Lägg nya fallgropar i avsnitt 2.2 och nya borttagningar i avsnitt 3.

```markdown
## Granskning ÅÅÅÅ-MM-DD

- Version: <före-ref> → <efter-ref>
- Utförd av:
- Omfattning, och varför just den:
- Prov ur avsnitt 1 som kördes om:
- Prov som inte kördes om, och varför:
- Nya skript (läggs i docs/poc/):
- Nya fynd (från nästa lediga ID i 2.2 punkt 13; flera brister under ett ID får delar och en motivering):
- Avvikelser (anrop mot produktion, ändringar utöver uppdraget):
- Nya fallgropar för avsnitt 2.2:
- Borttaget efteråt, för avsnitt 3:
```
