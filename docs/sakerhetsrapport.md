# Säkerhetsgranskning av portalcs.se

| | |
|---|---|
| Objekt | Statisk webbplats portalcs.se: HTML, CSS, JavaScript och `.htaccess` (Apache 2.4) |
| Granskad version | `b851352` (avsnitt 1–6) · `5b90882` (avsnitt 7) · `c2327bd` (avsnitt 8) · `a712134` och rättningarna i avsnitt 9 · förrådet 2026-11-30, åtgärder i `387a872` (avsnitt 10–11) |
| Jämförelsepunkter | `814de48` före härdning · `29c7be1` startsidan före sammanslagning · `b48f397` före kodhärdning · `214a46e` första rapportens läge (avsnitt 7) · `5b90882` före kodstädningen · `a712134` före fjärde omgången. Samma referenser står i `docs/poc/referenser.env`. |
| Datum | 2026-11-16 (omgång 1–4), 2026-11-30 (omgång 5–6) |
| Metod | Kodgranskning mot OWASP ASVS 4.0.3, OWASP Top 10 2021, OWASP Secure Headers Project, CWE, MITRE ATT&CK och MITRE D3FEND. Varje fynd verifierat med PoC mot koden före och efter åtgärd. |
| Provmiljö | Lokal Apache 2.4.58 (Ubuntu), headless Chromium via `playwright-core` (`chromium_headless_shell-1255`), Node 24, Python 3. Produktionsservern ingår inte. |
| PoC-skript | `docs/poc/` (se [Bilaga A](#bilaga-a-reproducera)) |

---

## 1. Sammanfattning

Webbplatsen saknar backend, formulärmottagning, kakor och tredjepartsresurser. Angreppsytan består av serverkonfigurationen, klientskripten och det som publiceras i dokumentroten. Inget fynd ger kodkörning eller dataläckage utan en förutsättning som angriparen inte styr. De allvarligaste fynden gällde filer som serverades trots att de inte skulle vara publika (F04, F06, F13), och ett ramskydd i JavaScript som inte fungerade (K02).

Granskningen gjordes i sex omgångar:

| Omgång | Metod | Fynd | Avsnitt |
|---|---|---|---|
| 1 | Kodgranskning mot ramverk, PoC före och efter | 31 | 3 |
| 2 | Sökvägsfuzzning, egenskapsprov och mutationsprov | 9 | [7](#7-tillägg-andra-omgången) |
| 3 | Kodkvalitet: dubbletter, motsägelser och död kod | 8 | [8](#8-tillägg-tredje-omgången-kodkvalitet) |
| 4 | Ny kod (prioriteringsskissen), hela tillståndsrummet, förvanskade datafiler, ASVS 5.0 och Top 10:2025 | 6 | [9](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) |
| 5 | Angrepps- och testramverk (WSTG, CAPEC, ATT&CK m.fl.), passiv DNS | 1 (och Ö5–Ö7) | [10](#10-tillägg-femte-omgången-angrepps--och-testramverk) |
| 6 | Alla ramverk punkt för punkt, tillåtna ändelser, tvetydiga anrop | 2 (och Ö8) | [11](#11-tillägg-sjätte-omgången-fullständig-genomgång) |

Andra omgången hittade luckor i åtgärder som första omgången rapporterat som klara (F18, F19, K13). Tredje omgången hittade framför allt sådant som står på flera ställen utan att något jämför det (R09), och en kontroll som byggde på en lista (R10), samma svaghet som i K13. Fjärde omgången granskade ny kod och fann en signal som annan kod kunde förfalska och avlyssna som händelse (K18), och formkontroller som släppte igenom luckor i listor (K19) och kunde lämna ett halvt utbytt exempel (K20).

57 fynd: 0 hög, 5 medel, 29 låg, 23 info. 56 är åtgärdade, och åtgärden är verifierad med PoC eller headerkontroll. F03 är öppet, liksom sju punkter utanför koden (Ö1, Ö2 och Ö4–Ö8; Ö3 är åtgärdad 2026-11-30). Den femte omgången (avsnitt 10) prövade sajten mot sjutton angrepps- och testramverk; det viktigaste öppna är att DMARC släpper igenom förfalskad e-post i sajtens namn (Ö5). Den sjätte omgången (avsnitt 11) gick igenom alla ramverk punkt för punkt; resultatet står i [Ramverkskarta](ramverkskarta.md). Punkterna utanför koden kräver åtgärd hos värden, med den hemliga PGP-nyckeln eller ett beslut av ägaren.

### Fyndöversikt

| ID | Fynd | Allvar | Omgång | Status |
|---|---|---|---|---|
| **F** | **Server och konfiguration** | | | |
| [F01](#f01-hsts-med-kort-giltighetstid) | HSTS med kort giltighetstid | Medel | [1](#3-fynd) | Åtgärdat |
| [F02](#f02-http-metoder-begränsas-inte) | HTTP-metoder begränsas inte | Låg | [1](#3-fynd) | Åtgärdat |
| [F03](#f03-trace-besvaras-och-ekar-anropets-headrar) | TRACE besvaras och ekar anropets headrar | Låg | [1](#3-fynd) | **Öppet** |
| [F04](#f04-säkerhetskopior-arkiv-nycklar-och-php-serveras) | Säkerhetskopior, arkiv, nycklar och PHP serveras | Medel | [1](#3-fynd) | Åtgärdat |
| [F05](#f05-felkoder-utan-egen-felsida) | Felkoder utan egen felsida | Låg | [1](#3-fynd) | Åtgärdat |
| [F06](#f06-spärrarna-faller-om-mod_rewrite-saknas) | Spärrarna faller om mod_rewrite saknas | Låg | [1](#3-fynd) | Åtgärdat |
| [F07](#f07-csp-med-tillåtande-standarddirektiv) | CSP med tillåtande standarddirektiv | Låg | [1](#3-fynd) | Åtgärdat |
| [F08](#f08-äldre-sökväg-för-securitytxt-saknas) | Äldre sökväg för security.txt saknas | Info | [1](#3-fynd) | Åtgärdat |
| [F09](#f09-dns-förhämtning-av-externa-länkar) | DNS-förhämtning av externa länkar | Info | [1](#3-fynd) | Åtgärdat |
| [F10](#f10-hänvisningsadress-skickas-till-externa-webbplatser) | Hänvisningsadress skickas till externa webbplatser | Låg | [1](#3-fynd) | Åtgärdat |
| [F11](#f11-permissions-policy-ofullständig) | Permissions-Policy ofullständig | Info | [1](#3-fynd) | Åtgärdat |
| [F12](#f12-origin-agent-cluster-saknas) | Origin-Agent-Cluster saknas | Info | [1](#3-fynd) | Åtgärdat |
| [F13](#f13-indexphp-kan-ta-över-roten) | `index.php` kan ta över roten | Medel | [1](#3-fynd) | Åtgärdat |
| [F14](#f14-säkerhetsfiler-kan-visas-ur-gammal-cache) | Säkerhetsfiler kan visas ur gammal cache | Info | [1](#3-fynd) | Åtgärdat |
| [F15](#f15-filer-som-öppnas-direkt-får-sidornas-csp) | Filer som öppnas direkt får sidornas CSP | Låg | [1](#3-fynd) | Åtgärdat |
| [F16](#f16-frågesträngar-tas-emot-och-behålls) | Frågesträngar tas emot och behålls | Info | [1](#3-fynd) | Åtgärdat |
| [F17](#f17-symboliska-länkar-i-webbroten-följs) | Symboliska länkar i webbroten följs | Låg | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F18](#f18-skriptspärren-kringgås-med-extra-sökväg-och-dubbla-ändelser) | Skriptspärren kringgås med extra sökväg och dubbla ändelser (2 delar) | Medel | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F19](#f19-reservskyddet-täckte-inte-ändelselistan) | Reservskyddet täckte inte ändelselistan | Låg | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F20](#f20-skript-kan-köras-från-vilken-katalog-som-helst) | Skript kan köras från vilken katalog som helst | Låg | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F21](#f21-kakor-från-värdlagret-når-besökaren) | Kakor från värdlagret når besökaren | Info | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F22](#f22-felsvar-kan-mellanlagras) | Felsvar kan mellanlagras | Info | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F23](#f23-verkningslösa-errordocument-rader) | Verkningslösa `ErrorDocument`-rader (3 delar) | Info | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [F24](#f24-extra-sökväg-efter-ett-filnamn-tas-emot-om-webbhotellet-tillåter-det) | Extra sökväg efter ett filnamn tas emot om webbhotellet tillåter det | Låg | [5](#10-tillägg-femte-omgången-angrepps--och-testramverk) | Åtgärdat |
| [F25](#f25-filer-med-ändelser-som-ingen-spärrlista-känner-till-serveras) | Filer med ändelser som ingen spärrlista känner till serveras | Medel | [6](#11-tillägg-sjätte-omgången-fullständig-genomgång) | Åtgärdat |
| [F26](#f26-apache-läser-ett-nytt-anrop-ur-kroppen-när-transfer-encoding-är-vikt) | Apache läser ett nytt anrop ur kroppen när Transfer-Encoding är vikt | Låg | [6](#11-tillägg-sjätte-omgången-fullständig-genomgång) | Åtgärdat |
| **K** | **Klientkod** | | | |
| [K01](#k01-ledigt-trusted-types-policynamn) | Ledigt Trusted Types-policynamn | Låg | [1](#3-fynd) | Åtgärdat |
| [K02](#k02-ramskyddet-i-javascript-fungerar-inte) | Ramskyddet i JavaScript fungerar inte | Låg | [1](#3-fynd) | Åtgärdat |
| [K03](#k03-fältrensningen-släpper-igenom-unicode-styrtecken) | Fältrensningen släpper igenom Unicode-styrtecken (2 delar) | Låg | [1](#3-fynd) | Åtgärdat |
| [K04](#k04-uppslagsobjekt-med-prototyp) | Uppslagsobjekt med prototyp | Info | [1](#3-fynd) | Åtgärdat |
| [K05](#k05-css-selektor-byggd-av-attributvärde) | CSS-selektor byggd av attributvärde | Låg | [1](#3-fynd) | Åtgärdat |
| [K06](#k06-ritytan-används-utan-null-kontroll) | Ritytan används utan null-kontroll | Låg | [1](#3-fynd) | Åtgärdat |
| [K07](#k07-regeldata-används-utan-formkontroll) | Regeldata används utan formkontroll | Låg | [1](#3-fynd) | Åtgärdat |
| [K08](#k08-ett-fel-i-en-del-stoppar-hela-skriptet) | Ett fel i en del stoppar hela skriptet | Låg | [1](#3-fynd) | Åtgärdat |
| [K09](#k09-regler-och-lagtext-kan-ändras-efter-laddning) | Regler och lagtext kan ändras efter laddning | Låg | [1](#3-fynd) | Åtgärdat |
| [K11](#k11-html-kommentar-avslöjar-opublicerad-sida) | HTML-kommentar avslöjar opublicerad sida | Info | [1](#3-fynd) | Åtgärdat |
| [K12](#k12-externa-länkar-utan-rel) | Externa länkar utan `rel` | Info | [1](#3-fynd) | Åtgärdat |
| [K13](#k13-fältrensningen-byggde-på-en-uppräknad-teckenlista) | Fältrensningen byggde på en uppräknad teckenlista | Låg | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [K15](#k15-färger-på-flera-ställen) | Färger på flera ställen | Info | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [K16](#k16-död-kod-efter-att-tjänstelistan-slutade-sorteras) | Död kod efter att tjänstelistan slutade sorteras (3 delar) | Info | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [K17](#k17-mainjs-skuggad-variabel-upprepad-mejlkod-och-inaktuella-kommentarer) | `main.js`: skuggad variabel, upprepad mejlkod och inaktuella kommentarer (4 delar) | Info | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [K18](#k18-signalen-mellan-guiden-och-skissen-kunde-förfalskas-och-avlyssnas) | Signalen mellan guiden och skissen kunde förfalskas och avlyssnas | Info | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| [K19](#k19-formkontrollen-av-datafilerna-släppte-igenom-luckor-dubbla-id-och-fel-typer) | Formkontrollen av datafilerna släppte igenom luckor, dubbla id och fel typer (4 delar) | Låg | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| [K20](#k20-ett-exempel-kunde-bli-halvt-utbytt-när-markup-saknade-en-rad) | Ett exempel kunde bli halvt utbytt när markup saknade en rad | Låg | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| [K22](#k22-avbrutna-övergångar-gav-ohanterade-fel) | Avbrutna övergångar gav ohanterade fel | Info | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| [K23](#k23-ingen-kontroll-mot-dom-clobbering) | Ingen kontroll mot DOM clobbering | Info | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| **R** | **Rutin, dokumentation och verktyg** | | | |
| [R02](#r02-inmatning-kan-skickas-till-molnbaserad-stavningskontroll) | Inmatning kan skickas till molnbaserad stavningskontroll | Info | [1](#3-fynd) | Åtgärdat |
| [R03](#r03-integritetspolicyn-beskriver-sajten-felaktigt) | Integritetspolicyn beskriver sajten felaktigt | Låg | [1](#3-fynd) | Åtgärdat |
| [R04](#r04-dokumentationen-beskriver-skydd-som-inte-finns) | Dokumentationen beskriver skydd som inte finns (3 delar) | Låg | [1](#3-fynd) | Åtgärdat |
| [R05](#r05-inget-sätt-att-verifiera-serverns-innehåll) | Inget sätt att verifiera serverns innehåll | Låg | [1](#3-fynd) | Åtgärdat |
| [R06](#r06-publiceringskontrollen-följde-symboliska-länkar) | Publiceringskontrollen följde symboliska länkar | Info | [2](#7-tillägg-andra-omgången) | Åtgärdat |
| [R07](#r07-delningsmetadata-saknas-på-sex-artiklar) | Delningsmetadata saknas på sex artiklar | Info | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [R08](#r08-readme-beskriver-koden-fel) | README beskriver koden fel (3 delar) | Låg | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [R09](#r09-inga-kontroller-av-det-som-står-på-flera-ställen) | Inga kontroller av det som står på flera ställen (5 delar) | Låg | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [R10](#r10-kontrollen-av-dolda-tecken-byggde-på-en-lista) | Kontrollen av dolda tecken byggde på en lista | Låg | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [R11](#r11-två-olika-formuleringar-i-mejlen) | Två olika formuleringar i mejlen | Info | [3](#8-tillägg-tredje-omgången-kodkvalitet) | Åtgärdat |
| [R12](#r12-dokumentation-som-asvs-50-kräver-saknades) | Dokumentation som ASVS 5.0 kräver saknades | Info | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | Åtgärdat |
| **Ö** | **Öppna punkter utanför koden** | | | |
| [Ö1](#ö1-securitytxt-är-inte-signerad) | `security.txt` är inte signerad | – | [1](#3-fynd) | **Öppet** |
| [Ö2](#ö2-pgp-nyckeln-saknar-utgångsdatum) | PGP-nyckeln saknar utgångsdatum | – | [1](#3-fynd) | **Öppet** |
| [Ö3](#4-öppna-punkter-utanför-koden) | HSTS 30 dagar i stället för ett år | – | [1](#3-fynd) | Åtgärdat |
| [Ö4](#ö4-prioriteringsexemplen-visas-utan-utkastmarkering) | Prioriteringsexemplen visas utan utkastmarkering | – | [4](#9-tillägg-fjärde-omgången-ny-kod-och-nyare-ramverk) | **Öppet** |
| [Ö5](#ö5-dmarc-policyn-släpper-igenom-förfalskad-e-post) | DMARC-policyn släpper igenom förfalskad e-post | – | [5](#10-tillägg-femte-omgången-angrepps--och-testramverk) | **Öppet** |
| [Ö6](#ö6-caa-post-saknas) | CAA-post saknas | – | [5](#10-tillägg-femte-omgången-angrepps--och-testramverk) | **Öppet** |
| [Ö7](#ö7-mta-sts-och-tls-rpt-saknas-info) | MTA-STS och TLS-RPT saknas (info) | – | [5](#10-tillägg-femte-omgången-angrepps--och-testramverk) | Avvaktar (ägarens beslut) |
| [Ö8](#ö8-portalcscom-är-registrerad-av-någon-annan) | `portalcs.com` är registrerad av någon annan | – | [6](#11-tillägg-sjätte-omgången-fullständig-genomgång) | **Öppet** (bevakning) |

Luckorna i numreringen (K10, K14, K21 och R01), fynd med delar och övriga beteckningar förklaras i [Fyndtyper och beteckningar](#fyndtyper-och-beteckningar).

### Allvarsgrad

| Grad | Kriterium |
|---|---|
| Hög | Utnyttjbart utifrån utan förutsättningar och med direkt påverkan på konfidentialitet, riktighet eller tillgänglighet. |
| Medel | Utnyttjbart utifrån om en vanlig driftsituation inträffar (kvarglömd fil, besök på öppet nät). |
| Låg | Kräver en förutsättning som angriparen inte styr (saknad modul, egen kodkörning i sidan) eller har begränsad påverkan. |
| Info | Härdning, hygien eller dokumentation utan känd utnyttjandeväg. |

Allvarsgraden sätts på F-, K- och R-fynd. Ö-punkter har ingen allvarsgrad; deras vikt beskrivs i texten och i hotmodellen (10.5).

### Fyndtyper och beteckningar

Rapporten har fyra slags fynd. Bokstaven anger var felet sitter, och därmed hur det provas och vem som kan åtgärda det.

| Typ | Gäller | Felet sitter i | Hur det provas | Åtgärdas av | Räknas bland de 57 |
|---|---|---|---|---|---|
| **F** Server och konfiguration | Hur webbservern svarar: headrar, spärrar, omdirigeringar, felsidor, vilka filer som serveras | `.htaccess` och dokumentroten | Rigg A: HTTP-anrop mot Apache före och efter, i tre lager (alla moduler, utan mod_rewrite, utan mod_alias). Fuzzning och mutationsprov. | Koden, utom när direktivet bara får stå i serverkonfigurationen (F03) | Ja |
| **K** Klientkod | Vad skripten och sidorna gör i webbläsaren: DOM, CSP inifrån sidan, felhantering, data som skripten läser | `js/`, HTML och CSS | Rigg B: Chromium mot Apache med TLS, med filer ur git före och efter. Enhetsprov och egenskapsprov utan webbläsare. | Koden | Ja |
| **R** Rutin, dokumentation och verktyg | Det som inte är ett tekniskt fel i sajten men får någon att fatta fel beslut: text som inte stämmer med koden, en kontroll som saknas eller har luckor, en publiceringsrutin som inte går att verifiera | README, integritetspolicyn, `verktyg/`, `docs/` och arbetssättet | Läser git och räknar före och efter (`innehall.sh`, `kvalitet.py`), eller planterar fel i en kopia och ser om kontrollen larmar (`verktyg.sh`) | Koden eller texten | Ja |
| **Ö** Öppen punkt utanför koden | Det som påverkar sajtens säkerhet men inte går att ändra i förrådet: DNS, nycklar, beslut | DNS hos Loopia, den hemliga PGP-nyckeln, ägarens beslut | Läsning av DNS eller av publicerade filer; inget prov mot webbservern | Ägaren, med åtkomst eller beslut som förrådet inte har | Nej |

**Så skiljer de sig.**

- **F eller K** avgörs av var felet sitter, inte av vad det leder till. Ett ramskydd i `main.js` som inte fungerar är K (K02), även om felet är inramning; frånvaron av `frame-ancestors` i headern hade varit F. Ett fynd som kräver både serversvar och webbläsare (F15, F20) står som F när rättningen görs i `.htaccess`.
- **R** har ingen utnyttjandeväg i sig. Felet är att en människa eller en kontroll litar på något som inte stämmer. R-fynden är satta till låg när följden är att ett skydd eller ett löfte tros gälla men inte gör det (R03, R04, R05, R08, R09, R10), och till info i övriga fall.
- **Ö** är inte fel i koden och kan inte stängas med en incheckning. De står kvar som öppna tills ägaren har gjort något. F03 är ett F-fynd som är öppet av samma skäl: TRACE går bara att stänga i serverkonfigurationen. Det står både bland fynden och i listan över öppna punkter (avsnitt 4).

**Beteckningar som inte är fynd.**

| Beteckning | Vad det är | Var |
|---|---|---|
| W1–W9 | Provgrupper i `wstg.py`, en per angreppsslag i OWASP WSTG. En grupp som slår larm ger ett fynd: W4 gav F24, W7 F26 och W9 F25. | 10.3, 11 |
| S1–S6 | Hotscenarier: vad en angripare vill åstadkomma och var kedjan bryts | 10.5 |
| KTRL | Kontrollrader i proven. De ska visa att något fungerar (legitima filer svarar 200, CSP stoppar `eval`), och fångar en härdning som går för långt. | 5.2, `server.sh`, `klientkod.mjs` |
| K14, K21 | Kontrollprov med fynd-ID, inga fynd: K14 är NIS2-guidens alla 171 svar (`policy_och_guide.mjs`), K21 sidan utan JavaScript (`prioriteringar_tillstand.mjs` del 6) | 7, 9 |
| K10, R01 | Uttagna. Deras webbläsarprov ingår i F15 respektive F10. | – |
| T…, AML…, CAPEC-…, CWE-… | Hänvisningar till ATT&CK, ATLAS, CAPEC och CWE, inte egna ID | Ramverksraden i varje fynd |

**Fynd med flera delar.** Ett fynd får delar (F18.1, F18.2 …) när flera brister hör ihop, genom samma orsak, samma skydd eller samma fil i samma genomgång, och dessutom rättas med samma åtgärd och visas av samma prov. Delarna räknas som ett fynd, och fyndets allvar är den allvarligaste delens. Varje sådant fynd har en tabell **Delar** och ett stycke **Varför ett fynd** som motiverar sammanslagningen. En brist med egen orsak, egen åtgärd, högre allvar eller som hittas i en senare omgång får ett eget ID; så blev K13 eget fynd i stället för en del av K03. Fynd med delar: F18, F23, K03, K16, K17, K19, R04, R08 och R09. Fynd som räknar upp flera filer eller länkar med en och samma brist (till exempel F04 och K12) har inga delar.

**Numrering.** Varje typ numreras för sig i den ordning fynden hittas, och ett nummer används aldrig igen, inte heller efter ett borttaget utkast. Nästa lediga står i [Inför nästa granskning](infor-nasta-granskning.md), punkt 13 i avsnitt 2.2.

**Fält i varje fynd.** Tabell med allvar, plats och ramverk; **Beskrivning** (vad felet är); **Scenario** (hur det utnyttjas, när det inte är självklart); **PoC** (provet och dess utfall före och efter); **Åtgärd** (vad som ändrades); **Återskapa** (hur felet framkallas i en testmiljö, avsnitt 2.4); vid behov **Begränsning** (vad åtgärden inte täcker).

---

## 2. Metod och provmiljö

### 2.1 Före och efter

Varje PoC körs mot två versioner. Serverproven använder två dokumentrötter som tas fram med `git archive`:

| Katalog | Innehåll | Port med mod_rewrite | Port utan mod_rewrite |
|---|---|---|---|
| `fore` | `814de48` | 8790 | 8890 |
| `nu` | `HEAD` | 8791 | 8891 |
| `fore-idx` | `814de48` utan `index.html`, med `index.php` | 8792 | 8892 |
| `nu-idx` | `HEAD` utan `index.html`, med `index.php` | 8793 | 8893 |

Samma filer planteras i båda rötterna innan proven körs: `.git/HEAD`, `.git/config`, `.env`, `index.html~`, `index.html.bak`, `index.html.old`, `backup.tar.gz`, `nyckel.asc`, `conf.yml`, `x.php` och `verktyg/kontrollera_publicering.py`. Instanserna använder `DirectoryIndex index.html index.cgi index.pl index.php index.xhtml index.htm`, som är standard i Debian/Ubuntu och vanligt på webbhotell.

Klientproven ersätter enskilda filer i svaret med versionen ur git, via Playwright-route. Ändringar av headrar och HTML anges per prov.

### 2.2 Isolering

- Alla Apache-instanser lyssnar på 127.0.0.1.
- Chromium startas med `--host-resolver-rules=MAP * 127.0.0.1`. Externa värdar (`ond.example`, `www.imy.se`) besvaras av Playwright.
- Node-processen körs med `docs/poc/natvakt.mjs`, som stoppar varje TCP- eller TLS-anslutning till annat än 127.0.0.1. (Fram till kodstädningen täckte vakten inte alla vägar; se avsnitt 6.) Den sista körningen av samtliga prov gav 0 nätvaktsträffar.

Se [avsnitt 6](#6-avvikelser-under-granskningen) för en avvikelse under utvecklingen av proven.

### 2.3 Begränsningar

- Provmiljön har inte PHP. En `.php`-fil som når hanteraren visas därför som källkod. På ett webbhotell med PHP hade filen körts.
- Webbläsarproven körs bara i Chromium.
- Reservbeteendet utan `IntersectionObserver` är beskrivet i README men inte provat.
- Stilavtrycket (avsnitt 8) jämför beräknad stil, inte pixlar. Innehållet i ritytan (`<canvas>`) på startsidan ingår inte, så en ändring av ritkoden upptäcks inte av det provet.
- Produktionsserverns modulsättning, `TraceEnable`, `ServerTokens` och eventuell proxy framför Apache är inte provade.

### 2.4 Återskapa ett fynd

Varje fynd har ett stycke **Återskapa**: hur felet framkallas i en testmiljö, vad som syns när det finns och vad som syns när härdningen fungerar. Stegen är skrivna så att de går att använda på en annan sajt med samma teknik (Apache 2.4 med `.htaccess`, statiska filer, skript i webbläsaren). Utfallen är uppmätta mot riggen 2026-12-01.

**Rigg A, Apache utan TLS (serverfynden).** Fyra dokumentrötter med planterade filer (2.1), var och en i tre lager.

```sh
RIGG=$(mktemp -d)                          # utanför förrådet
sh docs/poc/forbered.sh $RIGG              # fore = 814de48, nu = HEAD; "… 814de48 DISK" provar arbetskopian
sh docs/poc/rigg.sh start $RIGG
H='-H Host:portalcs.se -H X-Forwarded-Proto:https'
F=http://127.0.0.1:8790     # före, alla moduler        FU=…:8890 utan mod_rewrite   FA=…:8990 utan mod_alias
N=http://127.0.0.1:8791     # nu, alla moduler          NU=…:8891 utan mod_rewrite   NA=…:8991 utan mod_alias
#  8792 / 8793: före / nu utan index.html men med index.php (F13)
sh docs/poc/rigg.sh stop $RIGG
```

Riggen efterliknar ett tillåtande webbhotell: `Options Indexes FollowSymLinks`, `AcceptPathInfo On`, Debians `DirectoryIndex`-lista, och headrar och kakor som värden lägger till. Ska en annan sajt provas läggs dess filer och `.htaccess` i `$RIGG/nu`, och samma filer planteras som `forbered.sh` planterar.

**Rigg B, Apache med TLS och Chromium (klientfynden).** Webbläsaren pekar alla värdnamn till 127.0.0.1, och nätvakten stoppar annan trafik (2.2).

```sh
sh test/kor.sh --installera                # en gång: låst playwright-core och Chromium
export PLAYWRIGHT_CORE=$PWD/test/node_modules/playwright-core/index.mjs PLAYWRIGHT_BROWSERS_PATH=$PWD/test/webblasare
sudo sh docs/poc/tls.sh start $RIGG/tls    # portalcs.se på 127.0.0.1:443, arbetskopian som dokumentrot
node docs/poc/klientkod.mjs                # en rad per fynd, före och efter
sudo sh docs/poc/tls.sh stop $RIGG/tls
```

**Utan rigg.** `enhet.mjs`, `fuzz_ren.mjs`, `kvalitet.py`, `innehall.sh` och `verktyg.sh` läser bara git och arbetskopian.

Allt på en gång: `sh test/kor.sh --allt` (se [Bilaga A](#bilaga-a-reproducera)).

---

## 3. Fynd

### F01 HSTS med kort giltighetstid

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess`, avsnitt 5 (HSTS) |
| Ramverk | ASVS 9.1.1, 14.4.5 · OWASP Top 10 A02 · CWE-319 · ATT&CK T1557 · RFC 6797 §11.2 |
| Status | Åtgärdat: 1 dygn → 30 dagar (2026-11-16) → ett år (2026-11-30, Ö3). |

**Beskrivning.** `Strict-Transport-Security: max-age=86400` ger skydd i 24 timmar efter senaste besöket. En besökare som återkommer senare och skriver `portalcs.se` utan schema gör först ett okrypterat anrop.

**Scenario.** På ett öppet nät besvarar en angripare det okrypterade anropet (T1557) i stället för serverns 301 och visar en förfalskad sida, till exempel med ändrad kontaktadress eller PGP-nyckel. Med giltig HSTS hade webbläsaren gått direkt till https.

**PoC.** `docs/poc/server.sh`, rad F01.

```
före   F01  Strict-Transport-Security   max-age=86400
efter  F01  Strict-Transport-Security   max-age=2592000
```

Från 2026-11-30 är värdet `max-age=31536000`. Provet kräver nu exakt det värdet.

**Åtgärd.** `Header always set Strict-Transport-Security "max-age=31536000"` (först 30 dagar, ett år sedan 2026-11-30). `includeSubDomains` och `preload` är medvetet utelämnade eftersom subdomäner planeras.

**Återskapa.** `curl -sI $H $F/ | grep -i strict-transport` ger `max-age=86400` (sårbart). Mot `$N`: `max-age=31536000` (härdat). Under ett år (31 536 000 sekunder) räknas som fynd enligt ASVS 5.0 3.4.1. Prov: `server.sh` rad F01.

---

### F02 HTTP-metoder begränsas inte

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 7 (metodregeln) |
| Ramverk | ASVS 14.5.1 · OWASP Top 10 A05 · WSTG-CONF-06 · CWE-749 · ATT&CK T1595.002 · D3FEND D3-ITF |

**Beskrivning.** Apaches standardhanterare svarar på POST mot en statisk fil med filens innehåll och status 200, och besvarar OPTIONS. PUT, DELETE och PROPFIND gav 405 redan före åtgärd, eftersom ingen hanterare tar emot dem.

**Scenario.** Metoder som inte behövs når hanterare som kan aktiveras senare, till exempel WebDAV eller PHP för en sökväg. De ger också skannrar (T1595.002) information om serverns konfiguration.

**PoC.** `docs/poc/server.sh`, rad F02.

```
                före   efter
POST /          200    405
PUT /           405    405
DELETE /        405    405
OPTIONS /       200    405
PROPFIND /      405    405
```

405-svaret visar den egna felsidan och har alla säkerhetsheadrar (verifierat i 5.3).

**Åtgärd.**

```apache
RewriteCond %{REQUEST_METHOD} !^(GET|HEAD)$
RewriteCond %{ENV:REDIRECT_STATUS} ^$
RewriteRule ^ - [R=405,L]
```

Det andra villkoret hindrar att regeln slår till på den interna omdirigeringen till `ErrorDocument`.

**Återskapa.** `curl -s -o /dev/null -w '%{http_code}\n' -X POST $H $F/` och samma med `-X OPTIONS` ger 200 (sårbart). Mot `$N`: 405 med den egna felsidan och alla säkerhetsheadrar (härdat). Prov: `server.sh` rad F02.

---

### F03 TRACE besvaras och ekar anropets headrar

| | |
|---|---|
| Allvar | Låg |
| Plats | Serverkonfiguration utanför `.htaccess` |
| Ramverk | ASVS 14.5.1 · WSTG-CONF-06 · CWE-200 |
| Status | **Öppet** |

**Beskrivning.** TRACE besvaras av Apaches kärna innan `.htaccess` läses. Metodregeln i F02 når därför aldrig TRACE. Svaret innehåller anropets headrar.

**Scenario.** Cross-Site Tracing (XST) går inte att genomföra i moderna webbläsare, eftersom `fetch` och `XMLHttpRequest` vägrar metoden TRACE. Kvar blir informationsläckage: headrar som en proxy eller CDN lägger till på vägen syns i svaret. Fyndet är lågt men går inte att stänga i koden.

**PoC.** `docs/poc/server.sh`, rad F03. Anropet skickar `X-Prov: hemlig-kaka`; raden räknar om headern kommer tillbaka i svaret.

```
före   F03  TRACE / (ekar headern X-Prov?)   200 1 träff
efter  F03  TRACE / (ekar headern X-Prov?)   200 1 träff
```

Manuellt:

```sh
curl -si -X TRACE -H 'Host: portalcs.se' -H 'X-Prov: hemlig-kaka' https://portalcs.se/
```

**Åtgärd.** `TraceEnable Off` i serverkonfigurationen. Direktivet är inte tillåtet i `.htaccess` och ger HTTP 500 där. Publiceringskontrollen (`--url`) rapporterar fyndet så länge det kvarstår.

**Återskapa.** `curl -s -X TRACE $H -H 'X-Prov: hemlig-kaka' $N/ | grep -c hemlig-kaka` ger 1 i båda versionerna, eftersom regeln inte går att sätta i `.htaccess`. Härdat (`TraceEnable Off` i serverkonfigurationen): 405 och 0 träffar. Mot en riktig server rapporterar `--url` fyndet.

---

### F04 Säkerhetskopior, arkiv, nycklar och PHP serveras

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess`, avsnitt 7 (ändelsespärren) och reserven i avsnitt 3 |
| Ramverk | ASVS 12.5.1 · OWASP Top 10 A05 · WSTG-CONF-04 · CWE-530, CWE-538 · ATT&CK T1595.003, T1552.001 |

**Beskrivning.** Ändelsespärren täckte `md|py|pyc|mjs|sh|bak|orig|swp|zip|bundle|log|sql`. Editorkopior (`~`, `.old`), arkiv (`.tar.gz`), nyckelmaterial (`.asc`), konfiguration (`.yml`) och PHP serverades. Sajten laddas upp manuellt via SFTP och filhanterare, och båda kan lämna sådana filer kvar.

**Scenario.** En angripare kör en ordlista med säkerhetskopienamn (T1595.003) och hämtar en kvarglömd `index.html~`, `sajt.tar.gz` eller en exporterad hemlig PGP-nyckel (T1552.001). En planterad eller kvarglömd `.php`-fil körs på ett webbhotell med PHP.

**PoC.** `docs/poc/server.sh`, rad F04. Filerna är planterade i båda dokumentrötterna.

```
                                         före   efter
GET /index.html~                         200    404
GET /index.html.bak                      404    404
GET /index.html.old                      200    404
GET /backup.tar.gz                       200    404
GET /nyckel.asc                          200    404
GET /conf.yml                            200    404
GET /x.php                               200    404
GET /verktyg/kontrollera_publicering.py  404    404
GET /x.php: PHP-källkoden i svaret       1      0
```

`/verktyg/` fanns inte före åtgärd och gav 404 eftersom katalogregeln stoppar okända kataloger. `.bak` var spärrad redan före.

**Åtgärd.**

```apache
RewriteRule (\.(md|py|pyc|mjs|sh|bak|orig|old|save|tmp|temp|swp|swo|zip|tar|gz|tgz|bz2|xz|7z|rar|bundle|log|sql|sqlite|db|env|ini|conf|cfg|yml|yaml|toml|lock|pem|key|asc|gpg|kdbx|map|php|phps|phtml|phar)|~)$ - [NC,R=404,L]
```

Kontroll: ingen av de 33 publika filerna har någon av ändelserna. Alla svarar 200 (rad `KTRL` i server.sh). `--lokalt` i publiceringskontrollen larmar om en publik fil skulle få en spärrad ändelse.

**Återskapa.** `forbered.sh` planterar filerna. `for f in index.html~ index.html.old backup.tar.gz nyckel.asc conf.yml x.php; do curl -s -o /dev/null -w "$f %{http_code}\n" $H $F/$f; done` ger 200 för alla (sårbart), mot `$N` 404 (härdat). Bredare: `python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8791 $RIGG/nu` provar 1 099 varianter. Prov: `server.sh` rad F04.

---

### F05 Felkoder utan egen felsida

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 2 |
| Ramverk | ASVS 7.4.1, 14.3.3 · WSTG-ERRH-01 · CWE-209, CWE-756 · ATT&CK T1592.002 |

**Beskrivning.** `ErrorDocument` var satt för 400, 403, 404, 405, 410 och 500. 416 kan framkallas av vem som helst med en Range-header utanför filens storlek och gav Apaches standardsida. Standardsidan innehåller serversignaturen om värden har `ServerSignature On`.

**PoC.** `docs/poc/server.sh`, rad F05. Svaret söks efter felsidans rubrik "Sidan hittades inte".

```sh
curl -si -H 'Range: bytes=999999999-' https://portalcs.se/css/style.css
```

```
före   F05  Range utanför filen: status            416
före   F05  Range utanför filen: egen felsida?     0 träff
efter  F05  Range utanför filen: status            416
efter  F05  Range utanför filen: egen felsida?     2 träff
```

Statuskoden 416 bevaras; bara innehållet byts.

**Åtgärd.** `ErrorDocument 401|406|412|414|415|416|501|503 /404.html`. Raderna för 412, 414 och 501 togs senare bort, eftersom de aldrig kan ge den egna felsidan (F23).

**Återskapa.** `curl -s $H -H 'Range: bytes=999999999-' $F/css/style.css | grep -c 'Sidan hittades inte'` ger 0, och svaret är Apaches standardsida med status 416 (sårbart). Mot `$N`: 2 träffar och fortfarande 416 (härdat). Prov: `server.sh` rad F05.

---

### F06 Spärrarna faller om mod_rewrite saknas

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 3 (reservskyddet i mod_alias) |
| Ramverk | ASVS 14.1.3 · CWE-636, CWE-527 · ATT&CK T1595.003 |

**Beskrivning.** Alla spärrar mot dolda filer, utvecklingsfiler och kataloger låg i `<IfModule mod_rewrite.c>`. `.htaccess` är skriven för tyst degradering. För säkerhetsregler betyder det att skyddet försvinner utan att något syns (failing open).

**Scenario.** Värden ändrar modulerna eller sajten flyttas till en server utan mod_rewrite. Sidorna fungerar som vanligt, men `/.git/` och `/.env` blir läsbara.

**PoC.** `docs/poc/server.sh`, rad F06, mot instanserna utan mod_rewrite (port 889x).

```
                                                     före   efter
utan mod_rewrite: GET /.git/HEAD                      200    404
utan mod_rewrite: GET /.git/config                    200    404
utan mod_rewrite: GET /.env                           200    404
utan mod_rewrite: GET /README.md                      200    404
utan mod_rewrite: GET /verktyg/kontrollera_publicering.py  200    404
```

**Åtgärd.** Samma mönster som andra lager i `mod_alias`, som körs efter mod_rewrite och därför inte påverkar normalfallet:

```apache
RedirectMatch 404 "(^|/)\.(?!well-known(/|$))"
RedirectMatch 404 "(?i)(^|/)(_mall\.html|README\.md|SECURITY\.md|test|docs|verktyg|node_modules|__pycache__)(/|$)"
```

Reservskyddet täckte inte ändelselistan. Det kompletterades i F19, och dagens regler står i `.htaccess` avsnitt 3.

**Återskapa.** Samma anrop mot lagret utan mod_rewrite: `for f in .git/HEAD .env README.md; do curl -s -o /dev/null -w "$f %{http_code}\n" $H $FU/$f; done` ger 200 (sårbart), mot `$NU` 404 (härdat). Att `.htaccess` provas utan varje modul är det som avslöjar fail-open; `rigg.sh` startar de lagren. Prov: `server.sh` rad F06.

---

### F07 CSP med tillåtande standarddirektiv

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 5, och meta-CSP på alla sidor |
| Ramverk | ASVS 14.4.3 · OWASP Top 10 A05 · CWE-693 · D3FEND D3-EAL |

**Beskrivning.** Policyn hade `default-src 'self'` och `base-uri 'self'`. Alla resurstyper som sajten använder har egna direktiv, så `'self'` som standard gjorde ingen nytta. Det släppte däremot igenom resurstyper som inte räknats upp. Ingen sida har `<base>`. `trusted-types portal-html` behandlas i K01.

**PoC.** `docs/poc/server.sh`, rad F07, samt kontrollproven i `klientkod.mjs` (avsnitt 5.2).

```
före   F07  default-src 'self'  base-uri 'self'  trusted-types portal-html
efter  F07  default-src 'none'  base-uri 'none'  trusted-types 'none'
```

```
KTRL efter <base> till extern domän     stoppat
```

**Åtgärd.** `default-src 'none'`, `base-uri 'none'`, `trusted-types 'none'` i headern och identiskt i meta-taggen på alla sidor (`frame-ancestors` endast i headern). Alla 14 sidor laddar i ljust och mörkt läge utan CSP-brott (avsnitt 5.2).

**Återskapa.** `curl -sI $H $F/ | grep -io "default-src '[a-z]*'"` ger `'self'` (sårbart), mot `$N` `'none'` (härdat). Kontrollera även meta-taggen i varje sida: `--lokalt` larmar om den avviker från headern. I rigg B prövar `klientkod.mjs`, raderna KTRL, att `<base>` till en extern domän stoppas.

---

### F08 Äldre sökväg för security.txt saknas

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 3 |
| Ramverk | RFC 9116 §3 |

**Beskrivning.** RFC 9116 placerar `security.txt` i `/.well-known/`, men verktyg och rapportörer söker ofta även i roten. `/security.txt` gav 404. Den som vill rapportera en sårbarhet hittade då ingen kontaktväg.

**PoC.** `docs/poc/server.sh`, rad F08.

```
före   F08  GET /security.txt   404
efter  F08  GET /security.txt   301 https://portalcs.se/.well-known/security.txt
```

**Åtgärd.** `RedirectMatch 301 ^/security\.txt$ https://portalcs.se/.well-known/security.txt`.

**Återskapa.** `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $H $F/security.txt` ger 404 (sårbart). Mot `$N`: `301 https://portalcs.se/.well-known/security.txt` (härdat). Prov: `server.sh` rad F08.

---

### F09 DNS-förhämtning av externa länkar

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 5 |
| Ramverk | OWASP Secure Headers Project |

**Beskrivning.** Chromium och Firefox kan slå upp värdnamnen i en sidas externa länkar innan besökaren klickar. Uppslagningen når besökarens DNS-resolver, inte målservern. Det går ändå emot sajtens princip att ingenting kontaktas utan besökarens handling. CSP styr inte DNS-förhämtning.

**PoC.** `docs/poc/server.sh`, rad F09: headern saknades före och är `off` efter. Själva förhämtningen är inte mätt, eftersom provmiljön pekar alla namn till 127.0.0.1.

**Åtgärd.** `Header always set X-DNS-Prefetch-Control "off"`.

**Återskapa.** `curl -sI $H $F/ | grep -i x-dns-prefetch-control` ger ingenting (sårbart), mot `$N` `off` (härdat). Själva förhämtningen går inte att mäta i riggen, eftersom alla namn pekar på 127.0.0.1.

---

### F10 Hänvisningsadress skickas till externa webbplatser

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 5, och `<meta name="referrer">` på alla sidor |
| Ramverk | ASVS 14.4.6 · OWASP Secure Headers Project · CWE-200 |

**Beskrivning.** Med `strict-origin-when-cross-origin` får varje extern webbplats som besökaren går vidare till veta att besöket kom från portalcs.se. Sajten har ingen besöksstatistik och ingen användning för hänvisningsadressen.

**PoC.** `docs/poc/server.sh` rad F10 (headern) och `docs/poc/klientkod.mjs` rad F10 (webbläsaren). Webbläsarprovet klickar på en länk till `www.imy.se` i en artikel. Mottagaren besvaras av Playwright, som registrerar `Referer`-headern; mottagarsidan läser dessutom `document.referrer`. Varianten "bara rel" har den gamla policyn men länkarnas nya `rel="noopener noreferrer"` (K12).

```
F10  före     Referer / document.referrer hos imy.se   https://portalcs.se/ / https://portalcs.se/
F10  bara rel Referer / document.referrer hos imy.se   (ingen) / (ingen)
F10  efter    Referer / document.referrer hos imy.se   (ingen) / (ingen)
```

**Åtgärd.** `Referrer-Policy: no-referrer` i header och meta. `rel="noreferrer"` på länkarna ger samma effekt som ett andra lager.

**Återskapa.** `curl -sI $H $F/ | grep -i referrer-policy` ger `strict-origin-when-cross-origin` (sårbart), mot `$N` `no-referrer` (härdat). I rigg B klickar `klientkod.mjs`, rad F10, på en länk till `www.imy.se` och läser `Referer` och `document.referrer` hos mottagaren: `https://portalcs.se/` före, ingenting efter.

---

### F11 Permissions-Policy ofullständig

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 5 |
| Ramverk | OWASP Secure Headers Project |

**Beskrivning.** 26 funktioner var avstängda. Bland annat `clipboard-read`, `clipboard-write`, `publickey-credentials-get`, `fullscreen`, `autoplay`, `sync-xhr` och `storage-access` var tillåtna för sidan och för inbäddade ramar.

**PoC.** `docs/poc/server.sh`, rad F11: 26 funktioner före, 41 efter.

**Åtgärd.** `Permissions-Policy` stänger av 41 funktioner, däribland de sju ovan. Sajten använder ingen av dem.

**Anmärkning.** Chromium skriver varningar för sju namn den inte känner till: `interest-cohort`, `browsing-topics`, `attribution-reporting`, `join-ad-interest-group`, `run-ad-auction`, `bluetooth` och `web-share`. Okända namn ignoreras; resten av headern gäller. Fem av namnen fanns före åtgärd.

**Återskapa.** `curl -sI $H $F/ | grep -i permissions-policy | tr ',' '\n' | wc -l` ger 26 (sårbart), mot `$N` 41 (härdat). Kontrollera att `clipboard-read`, `publickey-credentials-get` och `storage-access` står med `=()`. Prov: `server.sh` rad F11.

---

### F12 Origin-Agent-Cluster saknas

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 5 |
| Ramverk | HTML Living Standard, origin-keyed agent clusters |

**Beskrivning.** Subdomäner planeras. Utan headern kan sidor på olika subdomäner under portalcs.se hamna i samma process och, via `document.domain`, i samma ursprung.

**PoC.** `docs/poc/server.sh`, rad F12: saknades före, `?1` efter.

**Åtgärd.** `Header always set Origin-Agent-Cluster "?1"`.

**Återskapa.** `curl -sI $H $F/ | grep -i origin-agent-cluster` ger ingenting (sårbart), mot `$N` `?1` (härdat). Prov: `server.sh` rad F12.

---

### F13 `index.php` kan ta över roten

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess`, avsnitt 1 (`DirectoryIndex`) |
| Ramverk | ASVS 12.5.1 · OWASP Top 10 A05 · CWE-552 · ATT&CK T1505.003 |

**Beskrivning.** Webbhotellets `DirectoryIndex` avgör vilken fil som visas för `/`. Standardlistan innehåller `index.php`. Saknas `index.html`, till exempel mitt under en uppladdning, visas `index.php`.

**Scenario.** En kvarglömd eller planterad `index.php` (T1505.003 Web Shell) körs som startsida medan `index.html` saknas, eller permanent om den raderas.

**PoC.** `docs/poc/server.sh`, rad F13, mot `fore-idx`/`nu-idx` där `index.html` är borttagen och `index.php` innehåller `<?php $losen = "hemligt"; ?>`.

```
före   F13  GET / utan index.html, med index.php   200 1 träff på PHP-källkod
efter  F13  GET / utan index.html, med index.php   403 0 träff på PHP-källkod
```

Med PHP installerat hade filen körts i stället för att visas.

**Åtgärd.** `DirectoryIndex index.html` i `<IfModule mod_dir.c>`.

**Återskapa.** Port 8792 och 8793 har en dokumentrot utan `index.html` men med `index.php`, och riggen har Debians `DirectoryIndex`-lista. `curl -s $H http://127.0.0.1:8792/ | grep -c losen` ger 1: PHP-källkoden visas, och med PHP installerat hade den körts (sårbart). Port 8793 ger 403 och 0 träffar (härdat). Prov: `server.sh` rad F13.

---

### F14 Säkerhetsfiler kan visas ur gammal cache

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 8 |

**Beskrivning.** `security.txt`, `pgp-key.txt` och `sitemap.xml` fick ingen cacheinstruktion. Webbläsare och mellanliggande cacher får då själva bestämma livslängden, och en ersatt PGP-nyckel eller kontaktadress kan fortsätta visas i gammal version.

**PoC.** `docs/poc/server.sh`, rad F14: ingen `Cache-Control` före, `max-age=0` efter för alla tre.

**Åtgärd.** `ExpiresByType` med `access plus 0 seconds` för `text/plain`, `application/xml`, `text/xml` och `application/manifest+json`. Webbläsaren frågar då servern vid varje besök och får 304 om filen är oförändrad.

**Återskapa.** `curl -sI $H $F/.well-known/security.txt | grep -i cache-control` ger ingenting (sårbart), mot `$N` `max-age=0` (härdat). Samma för `/pgp-key.txt` och `/sitemap.xml`. Prov: `server.sh` rad F14.

---

### F15 Filer som öppnas direkt får sidornas CSP

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 5b |
| Ramverk | ASVS 14.4.3 · CWE-79, CWE-693 · D3FEND D3-EAL |

**Beskrivning.** En SVG, textfil eller skriptfil som öppnas direkt i adressfältet är ett eget dokument i sajtens ursprung. Den fick sidornas policy, som tillåter skript från egen domän. Ett SVG-dokument kan ladda skript med `<script href>`.

**Scenario.** Förutsätter att angriparen kan placera en fil i dokumentroten. Den som kan det kan oftast även byta `index.html`, så åtgärden skyddar främst mot delvis skrivåtkomst, till exempel en uppladdningsväg som bara tar emot bilder. Allvaret är satt därefter.

**PoC.** `docs/poc/klientkod.mjs`, rad F15. En planterad `bilder/planterad.svg` med `<script href="/js/planterad.js"/>` öppnas direkt. Skriptet sätter ett attribut på SVG-roten. Headrarna hämtas från den lokala servern: före = headrarna för `index.html`, efter = headrarna för `bilder/logo.svg`.

```
F15  före   SVG med <script href="/js/…"> öppnad direkt   skriptet KÖRDES i portalcs.se:s ursprung
F15  efter  SVG med <script href="/js/…"> öppnad direkt   skriptet stoppades
```

`docs/poc/server.sh`, rad F15: `logo.svg` och `main.js` får den låsta policyn efter åtgärd.

**Åtgärd.**

```apache
<FilesMatch "\.(svg|png|ico|txt|xml|webmanifest|css|js)$">
  Header always set Content-Security-Policy "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; sandbox"
</FilesMatch>
```

Policyn gäller bara när filen är ett eget dokument. Bilder, stilmallar och skript som laddas från en sida styrs av sidans policy. Verifierat: alla bilder renderas och alla skript körs på alla 14 sidor (avsnitt 5.2).

**Återskapa.** `curl -sI $H $F/bilder/logo.svg | grep -i '^content-security-policy'` ger sidornas policy med `script-src 'self'` (sårbart), mot `$N` den låsta policyn med `sandbox` (härdat). I rigg B öppnar `klientkod.mjs`, rad F15, en planterad SVG med `<script href="/js/…"/>` direkt i adressfältet: skriptet körs före, stoppas efter.

---

### F16 Frågesträngar tas emot och behålls

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 7 (frågesträngar) |
| Ramverk | GDPR art. 5.1 c (dataminimering) |

**Beskrivning.** Sajten läser aldrig frågesträngar. Spårningsparametrar som `fbclid` och `utm_*` från länkar i sociala medier blev ändå kvar i adressfält, historik och bokmärken, och samma sida gick att begära under obegränsat många adresser.

**PoC.** `docs/poc/server.sh`, rad F16.

```
före   F16  GET /artiklar.html?fbclid=abc   200
efter  F16  GET /artiklar.html?fbclid=abc   301 https://portalcs.se/artiklar.html
```

**Åtgärd.**

```apache
RewriteCond %{QUERY_STRING} .
RewriteCond %{REQUEST_URI} !^/\.well-known/
RewriteRule ^ https://portalcs.se%{REQUEST_URI} [QSD,R=301,L]
```

**Återskapa.** `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $H "$F/artiklar.html?fbclid=abc"` ger 200 (sårbart), mot `$N` `301 https://portalcs.se/artiklar.html` (härdat). `/.well-known/` är undantaget. Prov: `server.sh` rad F16.

---

### K01 Ledigt Trusted Types-policynamn

| | |
|---|---|
| Allvar | Låg |
| Plats | CSP i `.htaccess`, avsnitt 5, och alla meta-taggar |
| Ramverk | OWASP Top 10 A03 · CWE-79 · W3C Trusted Types |

**Beskrivning.** CSP:n tillät policynamnet `portal-html`, men ingen kod skapade policyn. Filen `js/partials.js`, som enligt README skapade den, finns inte längre. Det första skript i sidan som anropar `trustedTypes.createPolicy('portal-html', …)` får därmed en policy som släpper igenom godtycklig HTML till `innerHTML`.

**Scenario.** Förutsätter kodkörning i sidan, till exempel en utbytt egen skriptfil eller en framtida egen fil med en sårbarhet. Trusted Types ska då fortfarande stoppa DOM-skrivning av HTML. Med ett ledigt policynamn gör det inte det.

**PoC.** `docs/poc/klientkod.mjs`, rad K01. Före-varianten återställer `trusted-types portal-html` i både header och meta.

```js
const p = trustedTypes.createPolicy('portal-html', { createHTML: s => s });
el.innerHTML = p.createHTML('<b id="injicerad">markup</b>');
```

```
K01  före   createPolicy('portal-html') + innerHTML   policy skapad, markup skriven till DOM: true
K01  efter  createPolicy('portal-html') + innerHTML   stoppat: TypeError
```

**Åtgärd.** `trusted-types 'none'`. Inga skript använder HTML-sinks, så ingen funktion påverkas.

**Återskapa.** I rigg B körs `klientkod.mjs`, rad K01. För hand: servera en sida med `require-trusted-types-for 'script'; trusted-types portal-html` och kör `trustedTypes.createPolicy('portal-html', {createHTML: s => s})` följt av `innerHTML` i konsolen. Markupen skrivs (sårbart). Med `trusted-types 'none'` kastar `createPolicy` `TypeError` (härdat). Gäller varje namn i `trusted-types` som ingen egen kod skapar.

---

### K02 Ramskyddet i JavaScript fungerar inte

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, ramskyddet överst i filen |
| Ramverk | ASVS 14.4.7 · OWASP Top 10 A05 · CWE-1021 |

**Beskrivning.** Ramskyddet i `main.js` var det enda skyddet mot inramning om headrarna `frame-ancestors` och `X-Frame-Options` saknas (mod_headers saknas, eller filerna serveras från en annan server). `frame-ancestors` kan inte sättas i en meta-tagg. Den gamla koden dolde sidan bara om omdirigeringen kastade ett fel:

```js
if (window.top !== window.self) {
  try { window.top.location = window.self.location; }
  catch (e) { document.documentElement.style.display = 'none'; }
}
```

Chromium blockerar navigering av toppfönstret från en ram från ett annat ursprung utan användaraktivering, och gör det utan att kasta ett fel. Utbrytningen misslyckas alltså, och `catch` körs aldrig.

**Scenario.** Clickjacking: `ond.example` ramar in portalcs.se osynligt och lägger egna element ovanpå.

**PoC.** `docs/poc/klientkod.mjs`, rad K02. `ond.example` ramar in startsidan. Serverns ramheadrar tas bort i svaret, så att bara skriptets skydd prövas. `main.js` byts mot versionen ur `814de48` respektive HEAD.

```
K02  före   inramad utan sandbox                          topp: kvar på ond.example, ram: SYNLIG och klickbar
K02  före   inramad i sandbox utan allow-top-navigation   topp: kvar på ond.example, ram: SYNLIG och klickbar
K02  efter  inramad utan sandbox                          topp: kvar på ond.example, ram: dold
K02  efter  inramad i sandbox utan allow-top-navigation   topp: kvar på ond.example, ram: dold
```

Med serverns headrar på plats blockeras inramningen helt i båda versionerna (kontrollprov, avsnitt 5.2).

**Åtgärd.** Sidan döljs alltid när den är inramad. Utbrytningen görs som ett försök, inte som en förutsättning. `[hidden]` har `display: none !important` i `style.css`, så ingen inline-stil behövs.

```js
if (window.top !== window.self) {
  document.documentElement.hidden = true;
  try { window.top.location = window.self.location; } catch (e) { /* förblir dold */ }
}
```

**Återskapa.** Ta bort `frame-ancestors` och `X-Frame-Options` i svaret, som när mod_headers saknas, och rama in sidan från ett annat ursprung, med och utan `sandbox`. Sårbart: ramen är synlig och klickbar. Härdat: ramen är tom och toppfönstret stannar kvar. `klientkod.mjs`, rad K02, gör det med `ond.example` och `main.js` ur `814de48` respektive HEAD.

---

### K03 Fältrensningen släpper igenom Unicode-styrtecken

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `ren()` i mejlförberedaren |
| Ramverk | ASVS 5.1.4 · CWE-176, CWE-451 |

**Beskrivning.** Mejlförberedaren bygger en `mailto:`-länk av namn, organisation och telefon. Den gamla `ren()` tog bort U+0000–001F och U+007F och kapade med `slice(0, 120)`.

- **Header-injektion var inte möjlig ens före åtgärd.** Allt kodas med `encodeURIComponent`, och CR/LF togs bort.
- **Riktningsstyrning och osynliga tecken passerade.** U+202E, U+200B, U+2028 och U+0085 hamnade i ämne och brödtext. U+202E i organisationsfältet vänder texten i ämnesraden; U+2028 och U+0085 visas som radbrytning i flera e-postprogram.
- **`slice` räknar UTF-16-enheter och kan klyva ett surrogatpar.** Ett ensamt surrogat får `encodeURIComponent` att kasta `URIError`. Indatahanteraren avbryts då, och länken behåller sitt tidigare värde, så att mejlet inte stämmer med fälten. `maxlength` hindrar inte detta för värden från autofyll eller tillägg.

**Delar.**

| Del | Brist | Visas av |
|---|---|---|
| K03.1 | Riktningsstyrning, osynliga tecken och radbrytare utanför ASCII (U+202E, U+200B, U+2028, U+0085) passerade in i ämne och brödtext | PoC-raderna med "KVAR" |
| K03.2 | `slice(0, 120)` kunde klyva ett surrogatpar, och `encodeURIComponent` kastade då `URIError`, så att länken behöll ett gammalt värde | PoC-raderna med "KASTAR" |

Header-injektion är ingen del av fyndet: den var inte möjlig före åtgärd heller (första punkten ovan).

**Varför ett fynd.** Båda delarna sitter i samma funktion, `ren()`, och rättades genom att den skrevs om. Samma enhetsprov visar båda. Uppräkningen av tecken i K03.1 visade sig sedan ofullständig; det är ett eget fynd (K13), eftersom det hittades i en senare omgång med en annan metod och fick en annan åtgärd.

**PoC.** `docs/poc/enhet.mjs`, rad K03. `ren()` läses ur `814de48:js/main.js` respektive `HEAD:js/main.js`, och länken byggs som i `main.js`. "KVAR" listar styrtecken i den avkodade länken.

```
K03  före   CR/LF och Bcc i namnet                    ?/&: 2 | "Anna Bcc: ond@x.se"
K03  före   &cc= och ?bcc= i organisationen           ?/&: 2 | "Anna"
K03  före   riktningsstyrning U+202E i ämnet          ?/&: 2 | KVAR: U+202E U+202E
K03  före   radbrytare U+2028 och NEL U+0085          ?/&: 2 | KVAR: U+0085 U+2028 U+0085
K03  före   nollbreddstecken U+200B                   ?/&: 2 | KVAR: U+200B
K03  före   ensamt surrogat                           KASTAR URIError: URI malformed
K03  före   119 tecken + emoji (kluvet par vid 120)   KASTAR URIError: URI malformed
K03  före   å, ä, ö och +46 ska vara kvar             ?/&: 2 | "Åsa Öberg"
K03  efter CR/LF och Bcc i namnet                         ?/&: 2 (2 väntat) | "Anna Bcc: ond@x.se"
K03  efter &cc= och ?bcc= i organisationen                ?/&: 2 (2 väntat) | "Anna"
K03  efter riktningsstyrning U+202E i ämnet               ?/&: 2 (2 väntat) | "Anna"
K03  efter radbrytare U+2028 och NEL U+0085               ?/&: 2 (2 väntat) | "Anna Bcc: ond@x.se"
K03  efter nollbreddstecken U+200B                        ?/&: 2 (2 väntat) | "Anna"
K03  efter ensamt surrogat                                ?/&: 2 (2 väntat) | "Anna"
K03  efter 119 tecken + emoji (kluvet par vid 120)        ?/&: 2 (2 väntat) | "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
K03  efter å, ä, ö och +46 ska vara kvar                  ?/&: 2 (2 väntat) | "\u00c5sa \u00d6berg"
```

`?/&: 2` betyder att länken bara har de två avsedda avgränsarna (`?subject=` och `&body=`). Webbläsarprovet i avsnitt 5.2 visar samma sak i den riktiga sidan.

**Åtgärd.**

```js
function ren(v) {
  var s = String(v || '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
    .replace(/[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g, '');
  var tecken = Array.from(s).filter(function (c) {
    return !(c.length === 1 && c >= '\ud800' && c <= '\udfff');
  });
  return Array.from(tecken.join('').trim()).slice(0, 120).join('');
}
```

U+200C och U+200D (ZWNJ, ZWJ) behålls, eftersom de behövs i vissa skriftsystem och i sammansatta emoji.

**Återskapa.** `node docs/poc/enhet.mjs` (rad K03) läser `ren()` ur `814de48` och HEAD och bygger mejllänken. För hand: sätt fältvärdet med U+202E, U+2028, U+200B eller ett ensamt surrogat (`\uD800`) från konsolen och läs knappens `href`. Sårbart: tecknen finns kvar i den avkodade länken, eller länken uppdateras inte (`URIError`). Härdat: bara `?subject=` och `&body=` som avgränsare, och inga styrtecken.

---

### K04 Uppslagsobjekt med prototyp

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js`, `lankar` i delen Aktuell sektion (och motsvarande i den tidigare tjänstelistan) |
| Ramverk | CWE-1321 |

**Beskrivning.** Objekt indexerade med värden från DOM-attribut (`tjanst[li.dataset.t]`, `lankar[href]`) var vanliga objektliteraler. Nyckeln `__proto__` byter objektets prototyp, och uppslag kan träffa ärvda egenskaper. Nycklarna kommer från sajtens egen markup, så det är inte utnyttjbart i dag.

**PoC.** `docs/poc/enhet.mjs`, rad K04.

```
K04  före   egna nycklar: []              | tjanst.constructor: Object (ärvd) | tjanst.falsk: från prototyp
K04  efter  egna nycklar: ["__proto__"]   | tjanst.constructor: undefined     | tjanst.falsk: undefined
```

**Åtgärd.** `Object.create(null)`.

**Återskapa.** `node docs/poc/enhet.mjs`, rad K04. Ett vanligt objekt `{}` slår upp `constructor` och `__proto__` ur prototypen (sårbart). `Object.create(null)` har inga ärvda nycklar (härdat). Sök efter `{}` som indexeras med värden från DOM: `grep -n "\[.*dataset\." js/*.js`.

---

### K05 CSS-selektor byggd av attributvärde

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `valText()` i delen Situationer |
| Ramverk | CWE-20 |

**Beskrivning.** I startsidan från `29c7be1` byggdes en selektor genom strängsammanfogning:

```js
var s = document.querySelector('#' + id + ' .panel-val');   // id = a.dataset.boka
```

Ett värde som inte är en giltig selektor ger `SyntaxError`. Skriptet saknade då felisolering (K08), så hela `main.js` stannade. Värdet kommer från sajtens egen markup; konsekvensen är avbrott, inte injektion.

**PoC.** `docs/poc/klientkod.mjs`, rad K05. En länk med `data-boka="saknas)"` läggs i sidan. `main.js` från `29c7be1` respektive HEAD.

```
K05  före   undantag: '#saknas) .panel-val' is not a valid selector | guide 0/3, mejl DÖD, årtal DÖTT
K05  efter  undantag: inget                                        | guide 3/3, mejl ok, årtal ok
```

**Åtgärd.**

```js
var panel = document.getElementById(id);
var s = panel && panel.querySelector('.panel-val');
```

**Återskapa.** I rigg B lägger `klientkod.mjs`, rad K05, till `<a data-boka="saknas)">` i startsidan och laddar `main.js` ur `29c7be1` respektive HEAD. Sårbart: `SyntaxError` i `querySelector`, och resten av skriptet stannar (årtalet i sidfoten sätts inte). Härdat: `getElementById` och inget fel.

---

### K06 Ritytan används utan null-kontroll

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `getContext` i rullberättelsen |
| Ramverk | CWE-476 |

**Beskrivning.** `getContext('2d')` returnerar `null` när ritytan inte kan skapas (spärrad av integritetstillägg eller policy, slut på minne). Kontrollen infördes i `js/poc.js` men försvann när rullberättelsen flyttades in i `main.js` vid sammanslagningen (regression).

**PoC.** `docs/poc/klientkod.mjs`, rad K06. `HTMLCanvasElement.prototype.getContext` returnerar `null`. Årtalet i sidfoten nollställs i HTML före provet, så att det bara kan bli rätt om skriptet sätter det.

```
K06  före   ofångat: Cannot read properties of null (reading 'clearRect') | guide 3/3, mejl ok, årtal DÖTT
K06  efter  inget                                                         | guide 3/3, mejl ok, årtal ok
```

**Åtgärd.** `if (!ctx) { return; }`.

**Efterhand.** Rullberättelsen och ritytan togs bort den 24 december 2026. Raden K06 finns därför inte längre i `klientkod.mjs`.

**Återskapa.** I rigg B låter `klientkod.mjs`, rad K06, `HTMLCanvasElement.prototype.getContext` returnera `null` före alla skript. Sårbart: `Cannot read properties of null`, och efterföljande delar dör. Härdat: rullberättelsen hoppar över ritningen och resten fungerar.

---

### K07 Regeldata används utan formkontroll

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, formkontrollen i NIS2-guiden |
| Ramverk | CWE-20, CWE-1287 |

**Beskrivning.** NIS2-guiden läste `NIS2_REGLER` utan att kontrollera formen. En regelfil med saknad eller felaktig lista kastade ett fel, eller kunde ge ett svar utan förbehållstext.

**PoC.** `docs/poc/klientkod.mjs`, rad K07. `js/nis2-regler.js` byts mot `const NIS2_REGLER = { verifierad: true, sektorer: null };`.

```
K07  före   ofångat: Cannot read properties of null (reading 'forEach') | guide 0/3, mejl DÖD, årtal DÖTT
K07  efter  inget                                                      | guide 0/3, mejl ok, årtal ok
```

**Åtgärd.** Guiden byggs bara om `sektorer`, `storlek` och `utfall` är icke-tomma listor och `förbehåll` är en icke-tom sträng. Annars visas ingen guide.

**Återskapa.** I rigg B byter `klientkod.mjs`, rad K07, `js/nis2-regler.js` mot `const NIS2_REGLER = { verifierad: true, sektorer: null };`. Sårbart: ofångat fel och död mejlförberedare. Härdat: guiden döljs och resten fungerar.

---

### K08 Ett fel i en del stoppar hela skriptet

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `modul()` |
| Ramverk | CWE-755 |

**Beskrivning.** `main.js` bestod av sju delar i en gemensam funktion. Ett ofångat fel i en del stoppade alla efterföljande. K05, K06 och K07 visar tre konkreta utlösare.

**PoC.** `docs/poc/klientkod.mjs`, rad K08. `document.querySelectorAll('details.panel')` kastar ett fel, så att den första delen fallerar.

```
K08  före   ofångat: injicerat         | guide 0/3, mejl DÖD, årtal DÖTT
K08  efter  fångat: Error: injicerat   | guide 3/3, mejl ok, årtal ok
```

**Åtgärd.** Varje del körs i `modul()`, som fångar och loggar felet:

```js
function modul(del) {
  try { del(); }
  catch (fel) { if (window.console && console.error) { console.error(fel); } }
}
```

**Återskapa.** I rigg B får `klientkod.mjs`, rad K08, `document.querySelectorAll('details.panel')` att kasta. Sårbart: alla delar efter den första dör (guide 0/3, mejl och årtal döda). Härdat: felet loggas och övriga delar fungerar.

---

### K09 Regler och lagtext kan ändras efter laddning

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/nis2-regler.js` och `js/situationer.js`, frysningen sist i filen |
| Ramverk | OWASP Top 10 A08 · CWE-471 |

**Beskrivning.** `NIS2_REGLER` och `SITUATIONER` innehåller lagtext, källhänvisningar och regler som avgör vad guiden svarar. De var vanliga, ändringsbara globala objekt.

**Scenario.** Förutsätter annan kod i sidan, till exempel ett webbläsartillägg eller en utbytt egen fil. Den koden kan få guiden att svara "Omfattas inte" och byta förbehållstexten, utan att något syns i källkoden.

**PoC.** `docs/poc/klientkod.mjs`, rad K09. Efter laddning:

```js
NIS2_REGLER.utfall.unshift({ om: {}, status: 'Omfattas inte' });
NIS2_REGLER.förbehåll = 'Ni omfattas inte. Inga åtgärder behövs.';
```

Därefter besvaras guiden med energi, stor och ingen koncern.

```
K09  före   "Omfattas inte"        | förbehåll: "Ni omfattas inte. Inga åtgärder behövs.…"
K09  efter  "Sannolikt väsentlig"  | förbehåll: "Det här är en fingervisning, inte ett be…"
```

**Åtgärd.** Djupfrysning direkt efter deklarationen:

```js
(function frys(o) {
  Object.getOwnPropertyNames(o).forEach(function (k) {
    if (o[k] && typeof o[k] === 'object') { frys(o[k]); }
  });
  return Object.freeze(o);
})(NIS2_REGLER);
```

Frysningen hindrar ändring av objekten. Den hindrar inte att variabeln skuggas av kod som körs före filen; mot det skyddar CSP:ns `script-src 'self'`.

**Återskapa.** I rigg B ändrar `klientkod.mjs`, rad K09, `NIS2_REGLER.utfall` och `förbehåll` efter laddning och besvarar guiden. För hand i konsolen: `NIS2_REGLER.förbehåll = 'x'; NIS2_REGLER.förbehåll`. Sårbart: `'x'`. Härdat: oförändrad text (frysta objekt ignorerar ändringen, eller kastar i strikt läge).

---

### K11 HTML-kommentar avslöjar opublicerad sida

| | |
|---|---|
| Allvar | Info |
| Plats | `index.html` (borttagen rad) |
| Ramverk | CWE-615 · ATT&CK T1594 |

**Beskrivning.** Startsidan innehöll en HTML-kommentar med en länk till `incident.html`, en sida som inte var publicerad. Kommentaren syns för den som läser källkoden och avslöjar planerat innehåll och en adress att bevaka (T1594 Search Victim-Owned Websites).

**PoC.** `docs/poc/innehall.sh`, rad K11.

```
K11  före   HTML-kommentarer med TODO eller länk   1
            <!-- TODO incidentsida: <p><a href="incident.html">Mer om vad ni gör vid en incident</a></p> -->
K11  efter  HTML-kommentarer med TODO eller länk   0
```

**Åtgärd.** Kommentaren är flyttad till README:s interna avsnitt. `--lokalt` larmar om kommentarer med TODO, FIXME, länkar eller lösenord.

**Återskapa.** `sh docs/poc/innehall.sh`, rad K11, räknar kommentarer med TODO eller länk i alla sidor i `b48f397` (1) och HEAD (0). För hand på vilken sajt som helst: `grep -rnE '<!--.*(TODO|FIXME|href=|src=)' --include='*.html' .`. Härdat: inga träffar, och `--lokalt` larmar om en sådan kommentar läggs till.

---

### K12 Externa länkar utan `rel`

| | |
|---|---|
| Allvar | Info |
| Plats | 20 länkar i fem artiklar |
| Ramverk | CWE-1022 |

**Beskrivning.** Sidfotens externa länkar hade `rel="noopener noreferrer"`, men 20 länkar i artiklarna saknade det. Ingen av dem har `target="_blank"`, så `window.opener` sätts inte och CWE-1022 gäller inte. Värdet är ett andra lager mot hänvisningsadressen (F10).

**PoC.** `docs/poc/innehall.sh`, rad K12 (20 före, 0 efter, ingen med `target`), och `klientkod.mjs` rad F10, varianten "bara rel".

**Åtgärd.** `rel="noopener noreferrer"` på alla externa länkar. Publiceringskontrollen larmar för `target="_blank"` utan `noopener`.

**Återskapa.** `sh docs/poc/innehall.sh`, rad K12, räknar externa `<a>` utan `rel` (20 i `b48f397`, 0 i HEAD) och hur många av dem som har `target="_blank"` (0). En extern länk med `target="_blank"` utan `noopener` är det fall där CWE-1022 gäller; `--lokalt` larmar för det.

---

### R02 Inmatning kan skickas till molnbaserad stavningskontroll

| | |
|---|---|
| Allvar | Info |
| Plats | `index.html`, fälten `k-namn`, `k-org`, `k-tel` |
| Ramverk | CWE-359 |

**Beskrivning.** Chromes förbättrade stavningskontroll och Edges redigeringsfunktion skickar text i redigerbara fält till leverantörens molntjänst. Fälten tar emot namn, organisation och telefonnummer, och integritetspolicyn säger att inmatningen stannar i webbläsaren.

**PoC.** Inte provbart lokalt: funktionen kräver inloggad webbläsarprofil och leverantörens tjänst. `docs/poc/innehall.sh`, rad R02, visar attributet: 0 av 3 fält före, 3 av 3 efter.

**Åtgärd.** `spellcheck="false"` på de tre fälten.

**Återskapa.** `sh docs/poc/innehall.sh`, rad R02, räknar `spellcheck="false"` på de tre fälten (0 av 3 före, 3 av 3 efter). Själva överföringen kräver en inloggad webbläsarprofil med förbättrad stavningskontroll och går inte att återskapa i riggen.

---

### R03 Integritetspolicyn beskriver sajten felaktigt

| | |
|---|---|
| Allvar | Låg |
| Plats | `integritetspolicy.html` |
| Ramverk | GDPR art. 12–13 (klar och korrekt information) |

**Beskrivning.** Policyn sa på två ställen att det "inte finns några formulär". Startsidan har tre inmatningsfält. Ingenting skickas till servern, men påståendet var fel.

**PoC.** `docs/poc/innehall.sh`, rad R03.

```
R03  före   policyn säger "inga formulär" utan förbehåll   2   (startsidan har inmatningsfält: 3)
R03  efter  policyn säger "inga formulär" utan förbehåll   0
```

**Åtgärd.** Texten säger nu att inga formulär skickar uppgifter, och att fälten bara fyller i ett mejl i besökarens eget e-postprogram. Datum uppdaterat i sidan och i `sitemap.xml`.

**Återskapa.** `sh docs/poc/innehall.sh`, rad R03, söker efter "inga formulär" utan förbehåll i integritetspolicyn och räknar inmatningsfält på startsidan. Metoden går att använda på andra sajter: jämför varje påstående i policyn om formulär, kakor och tredjeparter med det som faktiskt finns i HTML och i svarets headrar.

---

### R04 Dokumentationen beskriver skydd som inte finns

| | |
|---|---|
| Allvar | Låg |
| Plats | `README.md` |
| Ramverk | CWE-1059 |

**Beskrivning.** README beskrev en Trusted Types-policy i `js/partials.js`, artikeldata i `js/articles.js` och en mall i `artiklar/_mall.html`. Ingen av filerna finns. En förvaltare som litar på beskrivningen tror att ett skydd finns som inte gör det (jfr K01).

**Delar.**

| Del | Påstående i README | Visas av |
|---|---|---|
| R04.1 | En Trusted Types-policy i `js/partials.js` | `innehall.sh`, raden om Trusted Types |
| R04.2 | Artikeldata i `js/articles.js` | `innehall.sh`, raden om filer som saknas |
| R04.3 | En mall i `artiklar/_mall.html` | `innehall.sh`, raden om filer som saknas |

**Varför ett fynd.** Alla tre är samma slags fel i samma dokument, en hänvisning till en fil som inte finns, och rättades genom att README skrevs om efter koden. R04.1 är den allvarliga delen, eftersom den beskriver ett skydd (jfr K01); den sätter fyndets allvar.

**PoC.** `docs/poc/innehall.sh`, rad R04.

```
R04  före   README hänvisar till filer som saknas i förrådet   3
R04  före   README påstår Trusted Types-policy i partials.js   1
R04  efter  (båda)                                            0
```

**Åtgärd.** Säkerhetstabellen, strukturen och arbetsgångerna är omskrivna efter den faktiska koden.

**Återskapa.** `sh docs/poc/innehall.sh`, rad R04, letar upp filer som README hänvisar till och kontrollerar att de finns i förrådet. Före: 3 saknade filer och 1 påstådd Trusted Types-policy. Efter: 0.

---

### R05 Inget sätt att verifiera serverns innehåll

| | |
|---|---|
| Allvar | Låg |
| Plats | Publiceringsrutinen |
| Ramverk | OWASP Top 10 A08 · NIST SSDF PS.2 · ATT&CK T1565.001, T1491.002 · D3FEND D3-FH |

**Beskrivning.** Sajten laddas upp manuellt. Det fanns inget sätt att kontrollera att filerna på servern är de som ligger i git, eller att inga andra filer har tillkommit.

**Åtgärd.** `verktyg/kontrollera_publicering.py`, utan beroenden utöver Python 3 och git:

| Läge | Kontroll |
|---|---|
| `--lokalt` | CSP och referrer identiska på alla sidor och i `.htaccess`; ingen inbäddad kod, extern resurs eller farlig DOM-skrivning; inga dolda tecken; sitemap stämmer; `security.txt` giltig. Kan köras som pre-commit-krok (`.githooks/pre-commit`). |
| `--katalog` | SHA-256 per fil mellan en SFTP-kopia av dokumentroten och git: ändrade, saknade och oväntade filer. |
| `--url` | Samma jämförelse över HTTPS, plus headrar och ett femtontal ofarliga prov av spärrarna (404, 405, 301, låst CSP, TRACE, versionsuppgifter). |

**PoC.** `docs/poc/verktyg.sh`.

```
== --katalog: oförändrad kopia av publika filer
34 filer kontrollerade, 0 avvikelser.
== --katalog: inplanterad fil, ändrat skript, borttagen fil
ÄNDRAD    js/main.js
SAKNAS    robots.txt
OVÄNTAD   bilder/x.php
34 filer kontrollerade, 3 avvikelser.
== --lokalt: ren kopia av arbetskopian
34 filer kontrollerade, 0 avvikelser.
== --lokalt: nio planterade fel
REFERRER  404.html avviker från .htaccess
CSP       artiklar.html avviker från .htaccess
HTML      index.html:476 inbäddat skript
HTML      index.html:476 extern resurs
SVG       bilder/logo.svg <script
CSS       css/style.css url(
JS        js/main.js:459 innerHTML
TECKEN    leverantorsinfo.html:58 dolt tecken U+202E
SITEMAP   finns-inte.html finns inte
SITEMAP   artiklar.html saknas i sitemap.xml
SECURITY  security.txt löper ut om 4 dagar
34 filer kontrollerade, 11 avvikelser.
```

Alla nio planterade fel hittas. Ordet `innerHTML` i en kommentar ger inget falsklarm. `--url` är provat mot den lokala Apache-instansen över HTTPS, inte mot produktion. Utdata ovan är omkörd mot `c2327bd`; kontrollerna för dubbletter (R09) och dolda tecken efter kategori (R10) tillkom efter första körningen och beskrivs i avsnitt 8.

**Återskapa.** `sh docs/poc/verktyg.sh $(mktemp -d)` kopierar de publika filerna, ändrar `js/main.js`, tar bort `robots.txt`, planterar `bilder/x.php` och kör `--katalog` mot kopian. Härdat: tre rader `ÄNDRAD`, `SAKNAS` och `OVÄNTAD`. Mot en riktig server: ladda ned dokumentroten via SFTP och kör `python3 verktyg/kontrollera_publicering.py --katalog KOPIA`.

---

### Övrig konfigurationshygien (åtgärdat, utan körbar PoC)

| Punkt | Ändring | Ramverk |
|---|---|---|
| `.gitignore` saknade mönster för hemligheter | `.env*`, `*.pem`, `*.key`, `*.asc`, `*.gpg`, `*.kdbx`, `sftp.json`, `.ftpconfig`, editorkopior | CWE-312, CWE-540 |
| `AddType` utanför `<IfModule>` | Inkapslat i `<IfModule mod_mime.c>`, som filens egen regel kräver | – |
| Olika radslut ger olika kontrollsummor | `.gitattributes` med `* text=auto eol=lf` | NIST SSDF PS.2 |

---

## 4. Öppna punkter utanför koden

| ID | Punkt | Varför öppet | Åtgärd |
|---|---|---|---|
| F03 | TRACE besvaras | Kan bara stängas i serverkonfigurationen | `TraceEnable Off` hos värden |
| Ö1 | `security.txt` är inte signerad | Kräver den hemliga PGP-nyckeln | `gpg --clearsign` med nyckeln `E116 9327 18DC 50CE 1086 4F70 05A6 7A35 BB13 7563`; signera om vid varje ändring av `Expires` (RFC 9116 §2.3) |
| Ö2 | PGP-nyckeln saknar utgångsdatum | Kräver den hemliga nyckeln | `gpg --quick-set-expire … 2y` för primär- och undernyckel, exportera om |
| Ö3 | ~~HSTS 30 dagar i stället för ett år~~ | **Åtgärdad 2026-11-30:** `max-age=31536000`. ASVS 5.0 3.4.1 (L1) är uppfyllt för portalcs.se. | `includeSubDomains` först när varje subdomän har giltigt certifikat; krävs från L2 |
| Ö5 | DMARC `p=none`: förfalskad e-post från portalcs.se levereras | DNS hos Loopia, inte kod (avsnitt 10.4) | Läs `rua`-rapporterna, höj till `p=quarantine` och sedan `p=reject`; lägg till `sp=reject` |
| Ö6 | CAA-post saknas | DNS hos Loopia. Utfärdaren är bekräftad: Let's Encrypt. | `0 issue "letsencrypt.org"`, `0 issuewild ";"`, `0 iodef "mailto:info@portalcs.se"` (avsnitt 10.4) |
| Ö7 | MTA-STS och TLS-RPT saknas (info) | Ägaren avvaktar (2026-11-30). Kräver subdomän och stöd hos Proton. | Tas upp igen när subdomänerna finns |
| Ö8 | `portalcs.com` är registrerad av någon annan | Inte kod (avsnitt 11) | Bevaka DNS och Certificate Transparency; överväg att registrera närliggande lediga domäner |
| Ö4 | Prioriteringsexemplen visas utan utkastmarkering | Alla rader i `js/prioriteringar.js` har `verifierad: false`, och README säger att exemplen inte är godkända. NIS2-guiden visar en utkastrad när dess regler inte är verifierade; skissen gör det inte. Exemplet för cybersäkerhetslagen säger vad lagen kräver. | Ägarens beslut: gå igenom raderna och sätt `verifierad: true`, eller låt skissen visa en utkastrad på samma sätt som guiden |

### Ö1 `security.txt` är inte signerad

**Beskrivning.** RFC 9116 §2.3 rekommenderar att `security.txt` signeras med OpenPGP. Utan signatur kan den som byter filen på servern (scenario S2) också byta kontaktadress och PGP-nyckel, utan att en rapportör kan se det.

**PoC.** `head -1 .well-known/security.txt` ger `Contact: mailto:info@portalcs.se`. En signerad fil börjar med `-----BEGIN PGP SIGNED MESSAGE-----`.

**Åtgärd.** Se tabellen. Signera om vid varje ändring, och kontrollera med `gpg --verify .well-known/security.txt`.

**Återskapa.** Samma kontroll på vilken sajt som helst: hämta `/.well-known/security.txt` och se efter signaturhuvudet. Härdat: `gpg --verify` ger "Good signature" från den nyckel som `Encryption` pekar på.

### Ö2 PGP-nyckeln saknar utgångsdatum

**Beskrivning.** Nyckeln i `pgp-key.txt` gäller utan slutdatum. Kommer den hemliga nyckeln bort eller röjs, och ingen återkallelse publiceras, fortsätter rapportörer att kryptera till den.

**PoC.**

```
$ gpg --show-keys pgp-key.txt
pub   ed25519 2026-08-10 [SC]
sub   cv25519 2026-08-10 [E]
```

Inget `[expires: …]` på någon rad.

**Åtgärd.** Se tabellen. Exportera om och publicera den nya `pgp-key.txt`; fingeravtrycket är detsamma.

**Återskapa.** `gpg --show-keys` på den publicerade nyckeln. Härdat: `[expires: ÅÅÅÅ-MM-DD]` på både primärnyckel och undernyckel.

### Ö4 Prioriteringsexemplen visas utan utkastmarkering

**Beskrivning.** Se tabellen. Besökaren kan inte se att exemplen i "Det viktigaste först" är ogranskade, till skillnad från NIS2-guiden, som visar en utkastrad när reglerna inte är verifierade.

**PoC.** `grep -c 'verifierad: false' js/prioriteringar.js` ger 26 (alla rader). Sidan visar ingen utkastrad.

**Åtgärd.** Se tabellen.

**Återskapa.** Öppna startsidan och välj ett exempel i skissen: ingen text markerar det som utkast. Härdat: antingen 0 rader med `verifierad: false`, eller en utkastrad i skissen när någon rad har det.

---

## 5. Kontroller utan anmärkning

### 5.1 Kodgranskning

| Område | Resultat |
|---|---|
| DOM-skrivning | Skripten använder bara `createElement`, `textContent`, `setAttribute`, `classList`, `dataset`, `hidden`, `append`/`replaceChildren` och canvas. Inga HTML-sinks, ingen `eval`, inga nätverksanrop, ingen lagring. |
| Selektorinjektion | Utöver K05 sätts inga värden in i selektorer. |
| Inline-kod | Inga inbäddade skript eller stilar, inga `style`- eller `on*`-attribut, inga `javascript:`-länkar på någon sida. |
| Externa resurser | Inga. 21 externa länkvärdar, alla förväntade och med ASCII-adresser. |
| SVG-filer | Inga skript, stilar, `foreignObject`, externa referenser, entiteter eller metadata från ritprogram. |
| PNG och ICO | Inga `tEXt`/`iTXt`/`zTXt`/`eXIf`-block och ingen data efter `IEND`. |
| Källkod | Inga dolda tecken, riktningstecken eller blandade skriftsystem i någon spårad fil. |
| Reguljära uttryck | Inga nästlade kvantifierare (ReDoS, CWE-1333). |
| Git-historik | Inga hemligheter eller nycklar. Endast GitHubs noreply-adress som författare. |
| PGP-nyckel | Fingeravtrycket i `pgp-key.txt` stämmer med det som anges. |
| DOM clobbering | Inga `id`- eller `name`-värden som skuggar `document`- eller `window`-egenskaper; inga dubblerade id:n. |

### 5.2 Webbläsare (nuvarande kod, lokal Apache över HTTPS)

| Prov | Resultat |
|---|---|
| Alla 13 sidor och felsidan i ljust och mörkt läge (28 laddningar) | Inga CSP-brott, inga konsolfel utöver F11, inga trasiga bilder, inga utgående anrop |
| NIS2-guiden, situationspanelerna, mejlförberedaren, artikelfiltret | Fungerar |
| Inramning från annat ursprung med serverns headrar | Blockerad |

Angrepp inifrån sidan (`docs/poc/klientkod.mjs`, rad KTRL). Proven körs i en vanlig uppgift i sidan (`setTimeout`), eftersom Playwrights `page.evaluate` är undantaget från CSP för `eval`.

```
KTRL efter innerHTML                      stoppat (TypeError)       require-trusted-types-for
KTRL efter eval                           stoppat (EvalError)       script-src utan 'unsafe-eval'
KTRL efter new Function                   stoppat (EvalError)       script-src utan 'unsafe-eval'
KTRL efter fetch till egen domän          stoppat (TypeError)       connect-src 'none'
KTRL efter fetch till extern domän        stoppat (TypeError)       connect-src 'none'
KTRL efter WebSocket                      stoppat (Error)           connect-src 'none'
KTRL efter style-attribut                 stoppat                   style-src 'self'
KTRL efter <base> till extern domän       stoppat                   base-uri 'none'
KTRL efter sendBeacon till extern domän   stoppat (connect-src)     connect-src 'none'
```

`navigator.sendBeacon` returnerar `true` även när CSP blockerar. Utfallet är därför mätt med `securitypolicyviolation` och nätverksloggen, inte med returvärdet.

### 5.3 Server (nuvarande kod, lokal Apache)

| Prov | Resultat |
|---|---|
| Alla publika filer | 200 |
| 22 sökvägar som ska vara spärrade (dolda filer, utvecklingsfiler, kataloger, kopior) | 404 |
| Säkerhetsheadrar på 200, 301, 404, 405, 416 och spärrad fil | Alla närvarande, inga dubbletter |
| http → https, `www` → huvudnamn, `/artiklar/` → `artiklar.html` | 301 till rätt mål |
| Content-Type för `.js`, `.css`, `.svg`, `.txt`, `.xml`, `.webmanifest`, `.ico` | Korrekt; kompatibel med `nosniff` |

---

## 6. Avvikelser under granskningen

Under utvecklingen av klientproven användes Playwrights `route.fetch()`. Funktionen hämtar från Node-processen och följer inte webbläsarens `--host-resolver-rules`. De körningar som gjordes innan felet upptäcktes, bland dem en avbruten felsökningskörning, slog därför sannolikt upp den riktiga portalcs.se och hämtade sidor och filer därifrån med GET. Det exakta antalet anrop är inte känt; omfattningen motsvarar ett tiotal vanliga sidvisningar med tillhörande filer. Inga angreppsprov, inga POST-anrop och inga planterade filer nådde produktion.

Följder:

- Utfallen från de körningarna används inte i rapporten.
- `klientkod.mjs` hämtar nu allt från Node-sidan genom en egen funktion som bara ansluter till 127.0.0.1.
- Alla Node-körningar görs med `docs/poc/natvakt.mjs`, som stoppar anslutningar till annat än 127.0.0.1. Rapportens körning gav 0 träffar.

### Regression som proven stoppade, 2026-12-01

| Fel | Följd om det inte hade upptäckts | Rättat |
|---|---|---|
| Under SEO-arbetet lades en reserv för `/index.html` → `/` in i mod_alias, som `RedirectMatch 301` i ett `<If>`-block före reserven mot kropp i GET (F26). I lagret utan mod_rewrite gav ett anrop med vikt `Transfer-Encoding` då 301 i stället för 400, förbindelsen stängdes inte, och kroppen lästes som ett nytt anrop. W7 slog larm (`301 200`). | F26 hade öppnats igen i lagret utan mod_rewrite. | Reserven togs bort innan något checkades in; omdirigeringen finns bara i mod_rewrite, efter regeln mot kropp. Befintliga omdirigeringar i reservlagret (`/security.txt`, favicon, sidor utan `.html`) provades samtidigt med vikt `Transfer-Encoding`: alla ger 400. Lärdom: en ny `RedirectMatch` i reservlagret ska stå efter `<If>`-blocket mot kropp, och W7 ska köras. |

### Fel i proven, hittade 2026-12-02

| Fel | Följd | Rättat |
|---|---|---|
| Inte ett fel i provet utan i koden, som provet hittade: när guidens svar fick listor (`d23b123`) började formkontrollen i `main.js` kräva `punkter_text` även i en datafil utan listor. K09 i `klientkod.mjs` kör den nuvarande `main.js` mot en äldre datafil och väntade förgäves på guiden. Incheckningsmeddelandet antog felaktigt att felet låg i efter-varianten och skulle försvinna vid incheckning. | `klientkod` föll på main efter `d23b123`. En datafil utan listor hade dolt guiden. | `punkter_text` krävs bara när något svar har en lista. K09 visar åter felet i den gamla koden och rätt svar i den nuvarande. |
| När guidens svar fick en förklaring står varje utfall i `nis2-regler.js` på två rader. Del 3c i `prioriteringar_tillstand.mjs` tog bort den första posten med ett mönster som bara klarade en rad, och förvanskningen gav i stället ogiltig JavaScript. | Två K19-rader föll av fel skäl ("Unexpected token"), och provet prövade inte längre luckan i listan. | Mönstret matchar posten oberoende av radbrytningar. Före-varianten visar åter felen i den gamla koden (ofångat fel, tomt svar), efter-varianten att guiden döljs. |
| Tre rader i skissens exempel byttes på ägarens begäran, bland dem "Köpt övervakning dygnet runt", som nu heter "Övervakning dygnet runt" som i incidentexemplet. `prioriteringar.mjs` letade efter den gamla texten på tre ställen. `prioriteringar_tillstand.mjs` (K20) räknade varje incidentnamn i tabellen som tecken på ett halvt utbytt exempel; när ett namn finns i båda exemplen gav det falskt larm, trots att HTML stod kvar orörd. | Två webbläsarprov föll utan att sidan var fel. | `prioriteringar.mjs` letar efter den nya texten. K20 räknar bara namn som finns i incidentexemplet men inte i standardexemplet. |
| Samtidigt upptäckt: K20:s negativa kontroll (koden före åtgärd) visade "annat:" i stället för "HALVT UTBYTT" sedan `5ea9e7b`, eftersom den gamla koden sätter en bokstav före namnet ("A. Kontaktlista") och provet jämförde hela texten. | Före-raden visade inte längre felet. Provet slog ändå inte larm, eftersom före-varianten alltid godkänns. | Bokstaven tas bort innan namnen jämförs. Före-raden visar "HALVT UTBYTT" igen och efter-raden "HTML står kvar". |

### Fel i proven, hittade 2026-11-30

| Fel | Följd | Rättat |
|---|---|---|
| `prioriteringar_tillstand.mjs` följde inte med när skissen ändrades i `5ea9e7b`. Bokstäverna vid kartans punkter och bokstaven före varje radnamn ("A. …") togs bort, och statusraden för "Dyrast först" fick en ny formulering. Provet läste fortfarande bokstäverna och kastade `TypeError` på `getBBox`. | Steget föll i `kor_alla.sh` från och med `5ea9e7b`. Själva skissen var rätt: `--lokalt` (`prioriteringar_lika`) och `prioriteringar.mjs` gick igenom. | Provet läser namnen utan bokstav och ordningen ur `data-a`, och statusraden har samma regel som `main.js`. Bokstavskontrollen är ersatt av en kontroll av punkterna: fem stycken, inom kartan och inte på varandra. Alla 14 delar går igenom. |

### Fel i proven, hittade vid kodstädningen (nivå 1)

| Fel | Följd | Rättat |
|---|---|---|
| Nätvakten satt på `net.connect` och `tls.connect`. Ett prov mot dokumentationsadressen 192.0.2.1 visade att `net.createConnection`, `new net.Socket().connect` och vanlig `http` passerade. | Inga av rapportens prov använder de vägarna: Node-sidan hämtar bara via `https.request` till 127.0.0.1 (som vakten täckte) och via `git`. Det finns inget tecken på att något nådde nätet, men vakten skyddade mindre än rapporten påstod i avsnitt 2.2. | Vakten sitter på `net.Socket.prototype.connect`, som all TCP passerar; alla åtta vägar stoppas. Skripten laddar den själva. |
| Fem prov (`klientkod.mjs`, `enhet.mjs`, `server.sh`, `kvalitet.py`, `verktyg.sh`) skrev bara ut och kunde inte misslyckas. | En regression syntes bara för den som läste utdata rad för rad. | Varje prov har krav på utfallet efter åtgärd och slutar med felkod; kraven är visade att slå till mot koden före åtgärd. |
| `tls.sh stop` återvände innan Apache släppt porten. | En start direkt efteråt misslyckades, och alla webbläsarprov gav följdfel. | `stop` väntar på processen, `start` på att servern svarar. |

### Fel i proven under fjärde omgången

| Fel | Följd om det inte hade rättats | Rättat |
|---|---|---|
| Egenskapsprovet klickade och läste av direkt. View Transitions kör ändringen i nästa ruta. | 50 av 120 fall bröt invarianterna utan att koden var fel. | Egenskapsprovet körs med reducerad rörelse; övergångarna provas för sig (K22). Mätfelet avslöjade samtidigt K22. |
| `toggle` på `<details>` skickas i en senare uppgift. Provet läste av direkt efter klicket på en panel. | Panelernas byte av exempel provades inte i egenskapsprovet, bara bytet via listan. | En kort väntan efter varje panelklick. |
| Provets egen kontroll av ett giltigt exempel använde `every()`, som hoppar över luckor, samma brist som i koden (K19). | Ett fall kastade fel i provet i stället för att visa felet i koden. | Provet använder `Array.from()`. Felet i koden fick ett eget riktat prov. |
| Den tillfälliga mappen tömdes två gånger, med webbläsaren och grundavtrycket. | Jämförelsen före och efter hade inget att jämföra mot. | Grundavtrycket byggs om ur git (`a712134`) med `tls.sh` och en annan dokumentrot. |

### Fel i proven under tredje omgången

Inga anrop mot produktion gjordes i tredje omgången. Däremot hade proven själva fyra fel, som hittades och rättades innan resultaten användes:

| Fel | Följd om det inte hade rättats | Rättat |
|---|---|---|
| `stilavtryck.mjs` jämförde egenskaperna i den ordning Chromium räknade upp dem. CSS-variabler kommer i varierande ordning. | Två körningar av samma kod gav 5 885 skillnader. Ett "0 skillnader" hade aldrig gått att nå. | Egenskaperna sorteras. Två körningar ger 0. |
| `verktyg.sh` körde `--lokalt` i en klon av senaste incheckningen, med den incheckade versionen av både filerna och verktyget. | Den omstrukturerade versionen av verktyget provades inte alls; första jämförelsen före och efter var meningslös. | Klonen speglar arbetskopian. |
| `enhet.mjs` plockade bara ut funktionen `ren()` ur `main.js`. Sedan K13 använder funktionen två uttryck som definieras före den. | Provet kastade `ReferenceError` i läget efter åtgärd. Utfallen för K03 i avsnitt 3 mättes före K13 och gäller fortfarande, men provet gick inte att köra om. | Provet tar med uttrycken. K03-raderna är omkörda och återgivna i avsnitt 3. |
| `tls.sh` skapade riggkatalogen som root när det kördes med `sudo`. | Övriga skript kunde inte skriva i den. | Katalogen ägs av den som körde `sudo`. |

---

## 7. Tillägg: andra omgången

Efter den första rapporten prövades koden med tre metoder som inte användes där. De hittade luckor i härdning som redan var införd och rapporterad som åtgärdad.

| Metod | Skript | Vad den gör |
|---|---|---|
| Sökvägsfuzzning | `fuzz_sokvag.py` | Begär varje planterad hemlig fil i 1 099 varianter (kodning, skiftläge, prefix, suffix, extra sökväg, dubbla ändelser). Läcka = status 200 och filens innehåll i svaret. |
| Egenskapsprov | `fuzz_ren.mjs` | 300 000 slumpade strängar ur hela Unicode genom `ren()`. Fyra egenskaper ska alltid hålla; oraklet bygger på Unicode-kategorier och är oberoende av implementationen. |
| Mutationsprov | `mutation.py` | Tar bort varje direktiv i `.htaccess`, ett i taget, och kör proven. Ett direktiv som kan tas bort utan att något prov märker det är oprovat eller verkningslöst. |

Riggen byggdes ut för detta: en tredje instans utan mod_alias (port 899x), så att de två spärrlagren går att prova var för sig; `AcceptPathInfo On` för PHP-ändelser, som efterliknar hur en PHP-hanterare tar emot extra sökväg; headrar och kakor som ett webbhotell kan lägga till; planterade filer med dubbla ändelser, utvecklingsmappar och en symbolisk länk till en fil som ägs av root.

### Resultat i sammandrag

```
Sökvägsfuzzning, läckande varianter av 1 099          alla moduler   bara mod_alias   bara mod_rewrite
  814de48  (före härdning)                             275            –                –
  214a46e  (första rapportens läge)                    119            –                –
  efter andra omgången                                 0              0                0

Egenskapsprov av ren(), 300 000 strängar               kastar   otillåtna tecken (kodpunkter)   ej idempotent
  814de48                                              170 684  215 610 (174)                    0
  214a46e                                              0        868 039 (133)                    793
  efter andra omgången                                 0        0                                0
  efter, reservgrenen (endast BMP)                     0        0                                0

Mutationsprov, 88 direktiv                             70 märks av proven, 18 överlever, 0 oförklarade
```

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| F17 | Symboliska länkar i webbroten följs | Låg | Åtgärdat |
| F18 | Skriptspärren kringgås med extra sökväg och dubbla ändelser | Medel | Åtgärdat |
| F19 | Reservskyddet täckte inte ändelselistan | Låg | Åtgärdat |
| F20 | Skript kan köras från vilken katalog som helst | Låg | Åtgärdat |
| F21 | Kakor från värdlagret når besökaren | Info | Åtgärdat |
| F22 | Felsvar kan mellanlagras | Info | Åtgärdat |
| F23 | Verkningslösa `ErrorDocument`-rader | Info | Åtgärdat |
| K13 | Fältrensningen byggde på en uppräknad teckenlista | Låg | Åtgärdat |
| R06 | Publiceringskontrollen följde symboliska länkar | Info | Åtgärdat |

---

### F17 Symboliska länkar i webbroten följs

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 1 (`Options`) |
| Ramverk | ASVS 12.3.1 · CWE-59, CWE-61 · ATT&CK T1083 |

**Beskrivning.** Apache följer symboliska länkar. En länk med tillåten ändelse serverar det den pekar på, och ändelsespärrarna ser bara länkens namn. På delat webbhotell kan målet vara en systemfil eller en annan kunds fil.

**Scenario.** Förutsätter att någon kan lägga en länk i webbroten: via SFTP, eller i ett arkiv som packas upp där.

**PoC.** `server.sh`, rad F17. `bilder/lank.png` pekar på `/etc/hostname`, som ägs av root.

```
före   F17  symbolisk länk bilder/lank.png -> /etc/hostname   200 1 träff på målets innehåll
efter  F17  symbolisk länk bilder/lank.png -> /etc/hostname   403 0 träff på målets innehåll
```

Sökvägsfuzzningen gav 29 läckande varianter av länken före åtgärd och 0 efter.

**Åtgärd.** `Options -Indexes -FollowSymLinks +SymLinksIfOwnerMatch`. Länkar följs bara när länk och mål har samma ägare.

**Begränsning.** 403-svaret för en nekad länk avgörs innan `.htaccess` har lästs färdigt. Det får därför varken den egna felsidan eller säkerhetsheadrarna.

**Återskapa.** `forbered.sh` skapar `bilder/lank.png` som pekar på `/etc/hostname` (ägs av root). `curl -s $H $F/bilder/lank.png` ger målets innehåll och 200 (sårbart), mot `$N` 403 (härdat; svaret saknar egen felsida, se Begränsning). Prov: `server.sh` rad F17 och `fuzz_sokvag.py`.

---

### F18 Skriptspärren kringgås med extra sökväg och dubbla ändelser

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess`, avsnitt 7 (skriptändelser) och reserven i avsnitt 3 |
| Ramverk | ASVS 12.5.1 · OWASP Top 10 A05 · CWE-434, CWE-178 · ATT&CK T1505.003 |

**Beskrivning.** Spärren från F04 matchade bara hur adressen slutar (`\.php$`). Två vägar gick förbi den:

- **Extra sökväg.** `/x.php/a.html` slutar på `.html`. En PHP-hanterare kör ändå `x.php` och lämnar resten som `PATH_INFO`.
- **Dubbla ändelser.** `x.php.jpg` slutar på `.jpg`. Där PHP kopplats med `AddHandler` räcker det att `.php` finns någonstans i filnamnet.

F04 rapporterades som åtgärdat. Luckan fanns kvar tills fuzzningen hittade den.

**Delar.**

| Del | Brist | Visas av |
|---|---|---|
| F18.1 | Extra sökväg efter skriptfilen (`/x.php/a.html`, `/x.phtml/a.css`): PHP-hanteraren kör filen och lämnar resten som `PATH_INFO` | PoC-raderna med `/x.php/` och `/x.phtml/` |
| F18.2 | Dubbla ändelser (`x.php.jpg`, `bilder/bild.php.png`): med `AddHandler` räcker `.php` var som helst i namnet | PoC-raderna med `.php.jpg` och `.php.png` |

**Varför ett fynd.** Båda delarna har samma orsak, att spärren bara såg hur adressen slutar, och rättas av samma regel, som spärrar skriptändelser var de än står i sökvägen. Samma prov visar båda.

**PoC.** `server.sh`, rad F18, och `fuzz_sokvag.py`.

```
                                 före                        efter
GET /x.php/                      200 1 träff på PHP-källkod  404 0 träff
GET /x.php/a.html                200 1 träff                 404 0 träff
GET /x.phtml/a.css               200 1 träff                 404 0 träff
GET /x.php.jpg                   200 1 träff                 404 0 träff
GET /bilder/bild.php.png         200 1 träff                 404 0 träff
```

I läget `214a46e` läckte `x.php` i 8 varianter, `x.phtml` i 8, `x.php.jpg` i 30 och `bilder/bild.php.png` i 42.

**Åtgärd.** Skriptändelser spärras var de än står i sökvägen:

```apache
RewriteCond %{REQUEST_URI} \.(php[0-9]*|phtml|phar|phps|pht|cgi|pl|py|sh|rb|asp|aspx|jsp|shtml)(\.|/|$) [NC]
RewriteRule ^ - [R=404,L]
```

`--lokalt` larmar om en publik fil skulle träffas av regeln.

**Återskapa.** Riggen efterliknar en PHP-hanterare som tar emot extra sökväg (`AcceptPathInfo On` för `.php`, `.phtml` och `.phar`). `for u in x.php/a.html x.php.jpg bilder/bild.php.png; do curl -s -o /dev/null -w "$u %{http_code}\n" $H $F/$u; done` ger 200 (sårbart), mot `$N` 404 (härdat). Prov: `server.sh` rad F18 och `fuzz_sokvag.py`.

---

### F19 Reservskyddet täckte inte ändelselistan

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 3 |
| Ramverk | CWE-636 |

**Beskrivning.** Reservskyddet i mod_alias (F06) täckte dolda filer och utvecklingsmappar, men inte ändelselistan från F04 och inte `_headers` eller `_config.yml`. Utan mod_rewrite serverades kopior, arkiv och nycklar. De ordinarie proven för F06 begärde bara filer som reservskyddet råkade täcka.

**PoC.** `server.sh`, rad F19, mot instansen utan mod_rewrite.

```
                                        före   efter
utan mod_rewrite: GET /index.html~      200    404
utan mod_rewrite: GET /backup.tar.gz    200    404
utan mod_rewrite: GET /nyckel.asc       200    404
utan mod_rewrite: GET /conf.yml         200    404
utan mod_rewrite: GET /_headers         200    404
utan mod_rewrite: GET /x.php.jpg        200    404
```

Fuzzningen mot samma instans gav 118 läckande varianter av 5 filer innan reservskyddet kompletterades, och 0 efter.

**Åtgärd.** Samma ändelselista och samma skriptregel som i mod_rewrite finns nu som `RedirectMatch 404` i mod_alias.

**Återskapa.** Läget som fyndet gäller är `214a46e`: `sh docs/poc/forbered.sh $RIGG 214a46e` och starta om riggen. Därefter `for f in index.html~ backup.tar.gz nyckel.asc conf.yml _headers x.php.jpg; do curl -s -o /dev/null -w "$f %{http_code}\n" $H $FU/$f; done`: 200 (sårbart). Med standardläget ger `$NU` 404 (härdat). `--lokalt` (`lager_lika`) larmar om listorna i de två lagren glider isär.

---

### F20 Skript kan köras från vilken katalog som helst

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 5 (andra policyn) |
| Ramverk | ASVS 14.4.3 · CWE-829 · D3FEND D3-EAL |

**Beskrivning.** `script-src 'self'` tillåter skript från hela ursprunget. En skriptfil som hamnar bland bilderna eller i roten kan laddas av en sida.

**PoC.** `policy_och_guide.mjs`, rad F20. En provsida med sajtens riktiga CSP-headrar laddar samma skript från tre platser.

```
F20  före:  /bilder/planterad.js KÖRDES,  /planterad.js KÖRDES,  /js/planterad.js KÖRDES
F20  efter: /bilder/planterad.js stoppad, /planterad.js stoppad, /js/planterad.js KÖRDES
F20  14 sidor under två CSP-policyer: inga CSP-brott, alla bilder och stilmallar laddade
```

**Åtgärd.** En andra policy, som gäller utöver den första:

```apache
Header always add Content-Security-Policy "script-src https://portalcs.se/js/; style-src https://portalcs.se/css/; img-src https://portalcs.se/bilder/; manifest-src https://portalcs.se/site.webmanifest"
```

En resurs måste klara båda policyerna. Den andra står bara i headern och inte i sidornas meta-tagg, så att sidorna går att öppna lokalt under ett annat värdnamn. `--lokalt` larmar om en skriptfil, stilmall eller bild läggs utanför sin katalog.

**Återskapa.** I rigg B laddar `policy_och_guide.mjs`, rad F20, samma skript från `/bilder/`, roten och `/js/` från en provsida med sajtens CSP-headrar. Sårbart: alla tre körs. Härdat: bara `/js/` körs. För hand: lägg ett skript utanför `/js/`, referera det från en sida och se efter `securitypolicyviolation` i konsolen.

---

### F21 Kakor från värdlagret når besökaren

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 5 |
| Ramverk | GDPR art. 5.1 a · lagen om elektronisk kommunikation 9 kap. 28 § |

**Beskrivning.** Integritetspolicyn säger att inga kakor sätts. Sajten sätter inga, men ingenting hindrade en kaka som webbhotellet lägger till, till exempel för lastbalansering.

**PoC.** `server.sh`, rad F21. Riggen lägger till två kakor i serverkonfigurationen.

```
före   F21  Set-Cookie från värdlagret kvar i svaret   2 st
efter  F21  Set-Cookie från värdlagret kvar i svaret   0 st
```

`policy_och_guide.mjs`: 0 kakor i webbläsaren efter besök.

**Åtgärd.** `Header always unset Set-Cookie` och `Header unset Set-Cookie`. `--url` larmar om ett svar ändå sätter en kaka. En kaka som läggs till av en proxy framför Apache går inte att ta bort härifrån, men den upptäcks.

**Återskapa.** Riggen lägger till två `Set-Cookie` i serverkonfigurationen, som ett webbhotell kan göra. `curl -sI $H $F/ | grep -ic set-cookie` ger 2 (sårbart), mot `$N` 0 (härdat). En kaka som en proxy framför Apache lägger till syns bara med `--url` mot den riktiga servern.

---

### F22 Felsvar kan mellanlagras

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 5 |

**Beskrivning.** Felsvaren (404, 405) hade ingen eller en kort cacheinstruktion. En webbläsare eller en cache framför servern kan då spara ett 404-svar, så att en sida som skapas senare fortsätter att visas som saknad, eller spara ett felsvar som framkallats med en ovanlig header.

**PoC.** `server.sh`, rad F22.

```
                                          före        efter
Cache-Control på 404                      (ingen)     no-store
Cache-Control på 405                      max-age=0   no-store
Cache-Control på startsidan               max-age=0   max-age=0
```

**Åtgärd.** `Header always set Cache-Control "no-store" "expr=%{REQUEST_STATUS} >= 400"`.

**Återskapa.** `curl -sI $H $F/finns-inte | grep -i cache-control` ger ingenting (sårbart), mot `$N` `no-store` (härdat). Samma för 405 med `-X POST`. Startsidan ska ha kvar `max-age=0`. Prov: `server.sh` rad F22.

---

### F23 Verkningslösa `ErrorDocument`-rader

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess`, avsnitt 2 |

**Beskrivning.** Mutationsprovet visade att flera `ErrorDocument`-rader från F05 kunde tas bort utan att något ändrades. Tre av dem kan aldrig ge den egna felsidan:

| Del | Kod | Framkallad med | Svar | Egen felsida | Orsak |
|---|---|---|---|---|---|
| F23.1 | 412 | `If-Match: "x"` | 412 | Nej | Villkorsheadern följer med till felsidan, som själv ger 412 |
| F23.2 | 414 | Adress på 9 000 tecken | 414 | Nej | Avgörs innan `.htaccess` läses |
| F23.3 | 501 | Metoden `FOO` | 405 | – | 405-regeln hinner före |
| – | 400 | `GET /%` | 400 | Nej | Avgörs innan `.htaccess` läses; raden fanns före granskningen och står kvar |

**Varför ett fynd.** De tre raderna lades till samtidigt i F05, avslöjades av samma prov (mutationsprovets överlevare) och rättades på samma sätt, genom att tas bort. Orsaken skiljer sig mellan raderna, men följden är densamma: en rad som ser ut att skydda men inte gör något.

**PoC.** `mutation.py` tar bort varje `ErrorDocument`-rad och kör proven. Före åtgärd överlevde raderna för 412, 414 och 501, alltså utan att något prov märkte skillnaden. Koderna framkallas med anropen i tabellen; svaret saknar felsidans rubrik "Sidan hittades inte".

**Åtgärd.** Raderna för 412, 414 och 501 är borttagna. 400 fanns före granskningen och står kvar. 401, 406, 415 och 503 går inte att framkalla och står kvar som skyddsnät, med en kommentar om att de inte är provade.

**Återskapa.** `curl -s -o /dev/null -w '%{http_code}\n' $H -H 'If-Match: "x"' $N/robots.txt` ger 412 utan den egna felsidan, i båda versionerna. `-X FOO` ger 501 före och 405 efter. En adress på 9 000 tecken ger 414. `python3 docs/poc/mutation.py $RIGG` listar raderna som överlever; varje överlevare ska vara förklarad i `mutation.py`.

---

### K13 Fältrensningen byggde på en uppräknad teckenlista

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `ren()`, `RADBRYT` och `OSYNLIGT` i mejlförberedaren |
| Ramverk | ASVS 5.1.4 · CWE-176, CWE-184 |

**Beskrivning.** Åtgärden i K03 räknade upp de osynliga tecken som skulle bort. Egenskapsprovet visade att 133 kodpunkter ändå passerade, bland dem:

- **Taggtecken U+E0001–E007F.** De är osynliga kopior av ASCII och används för att gömma text i meddelanden.
- **U+206A–206F och U+180E.** Formattecken som listan saknade.
- **U+0600–0605 med flera.** Formattecken i arabisk och syrisk skrift.

Funktionen var inte heller idempotent: 793 av 300 000 strängar gav ett annat resultat vid en andra rensning, eftersom kapningen vid 120 tecken kunde lämna ett avslutande mellanslag.

**PoC.** `fuzz_ren.mjs REF 300000`. Se sammandraget ovan. `policy_och_guide.mjs`, rad K13, visar samma sak i den riktiga sidan: taggtecken och formattecken i organisationsfältet är borta ur mejllänken, och "AB Öst" är kvar.

**Åtgärd.** Rensningen går på Unicode-kategori: `Cc`, `Zl` och `Zp` blir mellanslag; `Cf` och `Cs` tas bort, utom U+200C och U+200D. Uttrycken byggs med `new RegExp`, så att en webbläsare utan stöd för `\p{…}` faller tillbaka på en uppräknad lista i stället för att sluta läsa hela filen. Reservgrenen täcker BMP och är provad för sig (`RESERV=1`).

**Återskapa.** `node docs/poc/fuzz_ren.mjs 214a46e 300000` (sårbart: 868 039 otillåtna tecken och 793 fall som inte är idempotenta) och `node docs/poc/fuzz_ren.mjs HEAD 300000` (härdat: 0 och 0). `RESERV=1` provar grenen utan stöd för `\p{…}`. Oraklet går på Unicode-kategori och kan användas för varje rensningsfunktion.

---

### R06 Publiceringskontrollen följde symboliska länkar

| | |
|---|---|
| Allvar | Info |
| Plats | `verktyg/kontrollera_publicering.py`, `--katalog` |

**Beskrivning.** `--katalog` läste målet för en symbolisk länk och jämförde dess innehåll. En länk i kopian av webbroten rapporterades som en vanlig fil.

**PoC.** `verktyg.sh` lägger två symboliska länkar i en kopia av webbroten och kör `--katalog`. Före åtgärd jämfördes målens innehåll och länkarna syntes inte. Efter:

```
LÄNK      mapp -> /etc
LÄNK      bilder/ny.png -> /etc/passwd
34 filer kontrollerade, 2 avvikelser.
```

**Åtgärd.** `--katalog` går igenom kopian med `os.walk(followlinks=False)`, läser aldrig målet för en länk och rapporterar varje länk som `LÄNK`, oavsett vart den pekar.

**Återskapa.** `sh docs/poc/verktyg.sh $(mktemp -d)` lägger en länk till `/etc` och en till `/etc/passwd` i kopian. Härdat: två rader `LÄNK`. För hand: `ln -s /etc/passwd KOPIA/bilder/x.png` och kör `--katalog KOPIA`.

---

### Kontroller utan anmärkning

| Prov | Resultat |
|---|---|
| NIS2-guidens alla 171 svarskombinationer (`policy_och_guide.mjs`, K14) | Varje svar är ett av de fyra tillåtna och har förbehållstexten. Inget svar är tomt. Fördelning: Behöver bedömas 59, Sannolikt viktig 66, Sannolikt väsentlig 24, Sannolikt inte direkt omfattad 22. Efter ändringen av svaren 2026-12-02: går inte att avgöra 41, myndighet 9, kommun eller region 9 (3 väsentliga, 6 viktiga), sannolikt viktig 66, sannolikt väsentlig 24, sannolikt inte 22. |
| Innehållsförhandling (MultiViews) påslagen | Kringgår inte spärrarna: `/x`, `/nyckel`, `/conf` och `/README` ger 404. |
| De ordinarie proven F01–F16 och klientproven | Oförändrade utfall efter ändringarna. |
| `--url` mot den lokala servern | Rapporterar endast F03 och den lokala serverns versionssträng. |

### Mutationsprovets överlevare

88 direktiv muterades. 70 märktes av proven. De 18 som överlevde är förklarade, och skälen står i `mutation.py`:

| Antal | Rader | Skäl |
|---|---|---|
| 7 | `ErrorDocument` 400, 401, 406, 410, 415, 500, 503 | Felkoden går inte att framkalla i riggen |
| 6 | `AddType`, `ForceType`, `ExpiresByType` för alternativa MIME-typer | Riggens typtabell ger redan samma typ; raden behövs på servrar med annan tabell |
| 2 | `Header always unset X-Powered-By` och `X-Loopia-Node` | Riggen sätter headern i den andra tabellen |
| 1 | `X-Robots-Tag` i blocket för `security.txt` | Täcks även av regeln för `.txt` |
| 1 | `RewriteCond %{ENV:REDIRECT_STATUS}` | Apache byter själv metod till GET för felsidan; skyddsnät |
| 1 | `RewriteCond %{HTTPS} !=on` | Riggen kör http, så villkoret är alltid sant |

Ingen åtkomstregel överlever. Första körningen gav 33 överlevare. Skillnaden är de luckor i proven och i reservskyddet som beskrivs i F19 och F23.

---

## 8. Tillägg: tredje omgången, kodkvalitet

Koden granskades ur ett utvecklarperspektiv: det som står på flera ställen, det som motsäger varandra, död kod och dokumentation som inte stämmer. Det har säkerhetsvärde. F19 (reservskyddet saknade listan) och K13 (en lista som missade 133 kodpunkter) uppstod båda för att samma sak stod på två ställen eller var uppräknad för hand, och R04 (README beskrev skydd som inte fanns) hör till samma slag.

Tillägget gäller ändringar mellan `5b90882` (före kodstädningen) och `c2327bd`. `.htaccess` är oförändrad sedan `5b90882`, så serverproven i avsnitt 3 och 7 gäller fortfarande.

| Metod | Skript | Vad den gör |
|---|---|---|
| Räkning före och efter | `kvalitet.py` | Läser filer ur två incheckningar och räknar block, färgvärden, attribut, deklarationer och påståenden. Ändrar ingenting. |
| Stilavtryck | `stilavtryck.mjs` | Sparar den beräknade stilen för varje element på alla sidor, i ljust och mörkt läge och i bredderna 390 och 1 280 px, och jämför två versioner. Visar att en omstrukturering inte ändrar något som ritas. CSS-variabler och `<head>` jämförs inte. |
| Planterade fel | `verktyg.sh` | Tio fel av de nya slagen planteras i en kopia och körs mot både den gamla och den nya versionen av publiceringskontrollen. |

### Resultat i sammandrag

```
Räkning, före (5b90882) -> efter (c2327bd)                    före         efter
  Indexerbara sidor utan og:title / og:description (R07)      6 / 6        0 / 0       (av 13 sidor)
  README-påståenden som inte stämmer med koden (R08)          3            0
  Kontroller av dubbletter i publiceringskontrollen (R09)     0 av 5       5 av 5
  Osynliga kodpunkter som kontrollen hittar (R10)             88 av 234    234 av 234
  Block som sätter --bg med egna färgvärden (K15)             5 av 5       0 av 5
  Färgvärden skrivna i stilmallen (K15)                       58           27          (alla i paletten)
  Död kod: [data-t=…]-regler / data-t / lista-alla (K16)      6 / 6 / 1    0 / 0 / 0
  Mejltexter "Vi vill boka" / "Jag vill boka" (R11)           1 / 1        2 / 0

Tio planterade fel som publiceringskontrollen hittar          0 av 10      10 av 10
Stilavtryck, 56 vyer, 9 644 element                           0 skillnader
Negativ kontroll: en färg ändrad en enhet                     1 300 skillnader
```

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| K15 | Färger på flera ställen | Info | Åtgärdat |
| K16 | Död kod efter att tjänstelistan slutade sorteras | Info | Åtgärdat |
| K17 | `main.js`: skuggad variabel, upprepad mejlkod och inaktuella kommentarer | Info | Åtgärdat |
| R07 | Delningsmetadata saknas på sex artiklar | Info | Åtgärdat |
| R08 | README beskriver koden fel | Låg | Åtgärdat |
| R09 | Inga kontroller av det som står på flera ställen | Låg | Åtgärdat |
| R10 | Kontrollen av dolda tecken byggde på en lista | Låg | Åtgärdat |
| R11 | Två olika formuleringar i mejlen | Info | Åtgärdat |

---

### K15 Färger på flera ställen

| | |
|---|---|
| Allvar | Info |
| Plats | `css/style.css`, fem block som sätter `--bg` |
| Ramverk | CWE-1041 · NIST SSDF PW.7 |

**Beskrivning.** Samma färger var skrivna ut i flera block. De tretton mörka värdena stod i `.pa-marin` och i `:root` under `prefers-color-scheme: dark`. De ljusa stod i `:root` och, för tio av tretton variabler, i `.pa-papper`. Stilmallen hade 58 färgvärden, och alla fem block hade egna värden i stället för att peka på en gemensam källa. Kontrasttalen stod som kommentar vid värdena i `:root` och `.pa-marin`, men inte i de andra tre blocken.

**Scenario.** En färg justeras för kontrastens skull i ett block men inte i det andra. Samma element får då olika färg beroende på var på sidan det ligger, eller i ljust och mörkt läge, och kontrasttalen i kommentaren stämmer inte längre för båda.

**PoC.** `kvalitet.py`, rad K15.

```
K15  före  block som sätter --bg / varav med egna färgvärden          5 / 5
K15  före  färgvärden (hex) skrivna i stilmallen                      58
K15  före  färgvärden utanför en samlad palett                        ingen palett: alla 58
K15  efter block som sätter --bg / varav med egna färgvärden          5 / 0
K15  efter färgvärden (hex) skrivna i stilmallen                      27
K15  efter färgvärden utanför en samlad palett                        0
```

`stilavtryck.mjs` visar att omstruktureringen inte ändrade något som ritas (se [Stilavtryck](#stilavtryck-inget-som-ritas-har-ändrats) nedan).

**Åtgärd.** Alla färger står en gång, i en palett överst: `--ljus-*`, `--mork-*` och `--mork-papper-*`. Fem temablock (`:root` och `.pa-papper` i ljust läge, `.pa-marin`, och `:root` och `.pa-papper` i mörkt läge) sätter samma tretton variabler genom att peka på paletten. De fasta färgerna för hoppa-till-innehåll-länken och för textmarkeringen pekar också dit. Kontrollen `tema_lika` larmar om en färg skrivs utanför paletten eller ett tema saknar en variabel.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad K15, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan. `--lokalt` (`tema_lika`) larmar om en färg skrivs utanför paletten.

---

### K16 Död kod efter att tjänstelistan slutade sorteras

| | |
|---|---|
| Allvar | Info |
| Plats | `css/style.css` (sex regler), `index.html` (sex attribut och ett id) |
| Ramverk | CWE-561 |

**Beskrivning.** Tjänstelistan sorterades tidigare av skriptet efter en vald situation. Den funktionen ersattes av de fyra panelerna, men sex CSS-regler som gav varje tjänst ett `view-transition-name`, sex `data-t`-attribut och id:t `lista-alla` blev kvar. Inget skript läser dem. En kommentar i stilmallen påstod fortfarande att tjänster glider till sin nya plats.

**Delar.**

| Del | Brist | Visas av |
|---|---|---|
| K16.1 | Sex CSS-regler med `[data-t=…]` och `view-transition-name` | `kvalitet.py`, första raden K16 |
| K16.2 | Sex `data-t`-attribut och id:t `lista-alla` i `index.html` | `kvalitet.py`, andra raden K16 |
| K16.3 | En kommentar i stilmallen som beskrev en animering som inte längre finns | Granskning av stilmallen |

**Varför ett fynd.** Alla tre är rester av samma borttagna funktion, sorteringen av tjänstelistan, och togs bort i samma städning. Stilavtrycket visar att borttagningen inte ändrade något som ritas.

**Scenario.** Ingen säkerhetspåverkan. Den som läser koden tror att tjänsterna är animerade och sorterbara, och söker efter skriptet som gör det.

**PoC.** `kvalitet.py`, rad K16.

```
K16  före  CSS-regler med [data-t=…]                                  6
K16  före  data-t i index.html / id="lista-alla"                      6 / 1
K16  före  skript som läser data-t, lista-alla eller lista-rek        0
K16  efter CSS-regler med [data-t=…]                                  0
K16  efter data-t i index.html / id="lista-alla"                      0 / 0
K16  efter skript som läser data-t, lista-alla eller lista-rek        0
```

**Åtgärd.** Reglerna, attributen och id:t är borttagna och kommentaren rättad. Stilavtrycket visar 0 skillnader.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad K16, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan.

---

### K17 `main.js`: skuggad variabel, upprepad mejlkod och inaktuella kommentarer

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js` |
| Ramverk | CWE-1116, CWE-1041 |

**Beskrivning.** Fyra saker:

- `mindreRorelse` deklarerades i den yttre funktionen och igen i rullberättelsens del, och `'use strict'` stod två gånger.
- Mejladressen och sättet att bygga länken (`?subject=…&body=…`) stod på två ställen.
- En kommentar hänvisade till "kommentaren i början av blocket nedan", som inte fanns.
- Filhuvudet nämnde "situationsväljaren", som är borttagen, och räknade bara upp tre av de tio delar som finns.

**Delar.**

| Del | Brist | Visas av |
|---|---|---|
| K17.1 | `mindreRorelse` deklarerad två gånger, och `'use strict'` två gånger | `kvalitet.py`, första raden K17 |
| K17.2 | Mejladressen och sättet att bygga `mailto:`-länken stod på två ställen | `kvalitet.py`, andra raden K17 |
| K17.3 | En kommentar hänvisade till text som inte finns | `kvalitet.py`, tredje raden K17 |
| K17.4 | Filhuvudet nämnde den borttagna situationsväljaren och räknade upp tre av tio delar | `kvalitet.py`, fjärde raden K17 |

**Varför ett fynd.** Delarna har olika orsaker men gäller samma fil, hittades i samma genomgång av kodkvalitet, rättades i samma städning och visas av samma prov med en rad per del. Ingen av dem har en utnyttjandeväg; allvaret är info för alla. K17.2 är den enda med säkerhetsbetydelse, eftersom mejlkoden är den som K03 skyddar. Hade den haft ett annat allvar eller krävt en egen åtgärd hade den fått ett eget ID.

**Scenario.** Den som ändrar adressen eller sättet att koda mejlet ändrar bara ett av två ställen; mejlet från panelerna och från formuläret skiljer sig då åt. Det är samma mejlsäkerhet som K03 behandlar, så logiken ska finnas på ett ställe.

**PoC.** `kvalitet.py`, rad K17.

```
K17  före  var mindreRorelse / 'use strict' deklarerade               2 / 2
K17  före  mailto:info@portalcs.se skrivet i koden                    2
K17  före  kommentar som hänvisar till text som inte finns            1
K17  före  huvudkommentaren nämner situationsväljaren / koden finns   True / False
K17  efter var mindreRorelse / 'use strict' deklarerade               1 / 1
K17  efter mailto:info@portalcs.se skrivet i koden                    1
K17  efter kommentar som hänvisar till text som inte finns            0
K17  efter huvudkommentaren nämner situationsväljaren / koden finns   False / False
```

**Åtgärd.** En deklaration, en funktion `mejllank(amne, rader)` som bygger länken från en gemensam adress, rullberättelsens beskrivning flyttad in i dess egen kommentar, och ett filhuvud som räknar upp de tio delarna i ordning. Verifierat med `klientkod.mjs` (K05–K09), `policy_och_guide.mjs`, `fuzz_ren.mjs` och stilavtrycket.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad K17, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan. Verifieras även med `klientkod.mjs` (K05–K09) och stilavtrycket.

---

### R07 Delningsmetadata saknas på sex artiklar

| | |
|---|---|
| Allvar | Info |
| Plats | Sex artiklar i `artiklar/` |
| Ramverk | Open Graph-protokollet |

**Beskrivning.** Sex av åtta artiklar hade `og:type` och `og:image` men inte `og:title` och `og:description`. En delad länk visar då bild och adress utan rubrik och beskrivning, medan övriga sju sidor visar dem. Det syntes först när metadatan jämfördes sida för sida.

**PoC.** `kvalitet.py`, rad R07, och kontrollen `metadata` i `verktyg.sh`.

```
R07  före  indexerbara sidor utan og:title                            6 av 13
R07  före  indexerbara sidor utan og:description                      6 av 13
R07  efter indexerbara sidor utan og:title                            0 av 13
R07  efter indexerbara sidor utan og:description                      0 av 13
```

**Åtgärd.** `og:title` tas från sidans `<h1>` och `og:description` från sidans `<meta name="description">`. I fem av de sex artiklarna är rubriken identisk med `<title>`. I Miljödata-artikeln är rubriken längre än `<title>`; `og:title` följer rubriken och `<title>` är orörd. Kontrollen `metadata` kräver sex taggar per indexerbar sida och att `canonical` pekar på sidans egen adress.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad R07, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan. `--lokalt` (`metadata`) kräver taggarna på varje indexerbar sida.

---

### R08 README beskriver koden fel

| | |
|---|---|
| Allvar | Låg |
| Plats | `README.md` |
| Ramverk | CWE-1059 (som R04) |

**Beskrivning.** Tre påståenden stämde inte med koden:

- Mobilmenyns brytpunkt skulle stå på två ställen, varav `(min-width: 721px)` i `js/main.js`. Skriptet läser ingen skärmbredd.
- Färgerna skulle heta `--navy` och `--babyblue`. Inga sådana variabler finns.
- Listan över mappar som inte ska laddas upp saknade `.githooks/`.

R04 handlade om samma slag av fel. Att det återkom visar att inget kontrollerar texten mot koden (se R09).

**Delar.**

| Del | Påstående i README | Visas av |
|---|---|---|
| R08.1 | Mobilmenyns brytpunkt `(min-width: 721px)` står i `js/main.js` | `kvalitet.py`, första raden R08 |
| R08.2 | Färgerna heter `--navy` och `--babyblue` | `kvalitet.py`, andra raden R08 |
| R08.3 | Listan över mappar som inte laddas upp (saknade `.githooks/`) | `kvalitet.py`, tredje raden R08 |

**Varför ett fynd.** Samma slags fel i samma dokument, rättat på samma sätt. Det är R04 som återkommer, och det är skälet till att det blev ett fynd och inte tre: felet är att inget jämför README med koden, och det rättades i R09. R08.3 är den del som kunde ge en verklig följd, en mapp som laddas upp av misstag; den sätter fyndets allvar.

**PoC.** `kvalitet.py`, rad R08.

```
R08  före  README: brytpunkt 721 px i js/main.js                      påstås: True, finns i main.js: False
R08  före  README: variabeln --navy i css/style.css                   påstås: True, finns i css: False
R08  före  README: .githooks/ i listan över filer som inte laddas upp nämns: False, mappen spåras: True
R08  efter README: brytpunkt 721 px i js/main.js                      påstås: False, finns i main.js: False
R08  efter README: variabeln --navy i css/style.css                   påstås: False, finns i css: False
R08  efter README: .githooks/ i listan över filer som inte laddas upp nämns: True, mappen spåras: True
```

**Åtgärd.** Avsnitten om brytpunkter, färger och publicering är omskrivna efter koden. Exakt vilka filer som ska laddas upp skriver verktyget ut med `--lista`, så att listan bara finns på ett ställe.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad R08, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan.

---

### R09 Inga kontroller av det som står på flera ställen

| | |
|---|---|
| Allvar | Låg |
| Plats | `verktyg/kontrollera_publicering.py` |
| Ramverk | NIST SSDF PW.7 · CWE-1041 |

**Beskrivning.** Fem slag av innehåll finns i flera kopior, och ingenting jämförde dem:

| Del | Står på flera ställen | Kopior | Kontroll efter åtgärd |
|---|---|---|---|
| R09.1 | Spärrlistorna | `.htaccess`: mod_rewrite och, som reserv, mod_alias | `lager_lika` |
| R09.2 | Färgerna | Fem temablock i `style.css` (K15) | `tema_lika` |
| R09.3 | Panelernas text, med lagtext och källhänvisningar | `js/situationer.js`, `index.html` och ärendelistan i kontaktdelen | `situationer_lika` |
| R09.4 | Sidhuvud och sidfot | 14 sidor | `gemensamma_delar` |
| R09.5 | Delningsmetadata och `canonical` | 13 indexerbara sidor | `metadata` |

**Varför ett fynd.** Bristen är en: publiceringskontrollen jämförde inget som står på flera ställen. Delarna är de fem ställen där det märktes. Varje del fick en egen kontroll och ett eget planterat fel i `verktyg.sh`, men åtgärden är densamma, och kontrollerna som tillkommit senare (`prioriteringar_lika`, `atagandena_lika`) följer samma mönster utan att vara egna fynd.

F19 är ett utfall av luckan: de två lagren av spärrar gled isär och ingen märkte det.

**Scenario.** Lagtexten i en panel ändras i `situationer.js` men inte i `index.html`, och sidan och bokningsmejlet visar olika text för samma val. Eller en ändelse läggs till i ett lager av spärrarna och fungerar bara så länge den modulen finns.

**PoC.** `verktyg.sh` planterar tio fel, ett av varje slag, i en kopia och kör både den gamla och den nya versionen av kontrollen.

| Planterat fel | Larmas av |
|---|---|
| `kdbx` borttagen ur ändelselistan i mod_rewrite | `lager_lika` |
| `docs` borttagen ur utvecklingsmapparna i mod_rewrite | `lager_lika` |
| `#123456` skrivet i en vanlig regel | `tema_lika` |
| `--btn-ink` borttagen ur `.pa-papper` | `tema_lika` |
| "minst en gång per år" ändrat i `situationer.js` | `situationer_lika` |
| Valets text ändrad i ärendelistan | `situationer_lika` |
| Extra länk i en artikels sidfot | `gemensamma_delar` |
| `og:title` borttagen från en artikel | `metadata` |
| `canonical` pekar på en annan sida | `metadata` |
| Taggtecken U+E0041 i en rubrik | `dolda_tecken` (se R10) |

Nya versionen:

```
== --lokalt: planterade dubbletter och motsägelser
TECKEN    integritetspolicy.html:62 dolt tecken U+E0041
DUBBLETT  ändelselistan skiljer mellan lagren: bara mod_rewrite ['kdbx'], bara mod_alias -
DUBBLETT  utvecklingsfilerna skiljer mellan lagren: bara mod_rewrite -, bara mod_alias ['docs']
DUBBLETT  css/style.css:947 färg utanför paletten: #123456
DUBBLETT  css/style.css:89 temat .pa-papper saknar ['btn-ink'], har extra -
DUBBLETT  val-1: faktum skiljer mellan situationer.js och index.html
DUBBLETT  val-3: ärendelistan i kontaktdelen har annan text än panelen
DUBBLETT  sidfot på artiklar/cyberhygien-fem-vanor.html skiljer sig från 13 andra sidor
METADATA  artiklar/lagspelare-i-ett-stort-lag.html saknar og:title
METADATA  artiklar/losenordshanterare-kom-igang.html har canonical https://portalcs.se/artiklar/annan.html
34 filer kontrollerade, 10 avvikelser.
```

Versionen före städningen (`5b90882`), samma tio fel:

```
== --lokalt med verktyget från 5b90882 (före kodstädningen): samma planterade fel
34 filer kontrollerade, 0 avvikelser.
```

`kvalitet.py`, rad R09:

```
R09  före  kontroller av dubbletter i publiceringskontrollen          0 av 5: -
R09  efter kontroller av dubbletter i publiceringskontrollen          5 av 5: lager_lika, tema_lika, situationer_lika, gemensamma_delar, metadata
```

**Åtgärd.** Kontrollerna `lager_lika`, `tema_lika`, `situationer_lika`, `gemensamma_delar` och `metadata`. Den lokala delen, tidigare en funktion på drygt hundra rader, är nu tolv namngivna kontroller i `LOKALA_KONTROLLER`; en ny kontroll läggs till som en funktion i listan.

**Återskapa.** `sh docs/poc/verktyg.sh $(mktemp -d)` planterar de tio felen i tabellen och kör både den nuvarande kontrollen och den från `5b90882`. Härdat: tio rader, en per fel. Sårbart: 0 avvikelser. Ett nytt slag av innehåll som står på flera ställen ska få en egen kontroll och ett eget planterat fel.

---

### R10 Kontrollen av dolda tecken byggde på en lista

| | |
|---|---|
| Allvar | Låg |
| Plats | `verktyg/kontrollera_publicering.py` (`DOLDA_TECKEN`) |
| Ramverk | CWE-184, CWE-176 (som K13) |

**Beskrivning.** Kontrollen av dolda tecken i källkod ("Trojan Source") räknade upp kodpunktsintervall. Det är samma svaghet som i K13. Av de 234 osynliga kodpunkterna (kategorierna Cc, Cf, Zl och Zp, utom tabb och radslut) hittade den 88. Den missade bland annat taggtecknen U+E0001–E007F, som kan gömma text, formattecknen U+206A–206F, U+0600–0605, U+06DD och U+070F, samt alla 137 468 kodpunkter för privat användning.

**Scenario.** Någon lägger ett osynligt taggtecken eller en dold text i en källfil. Publiceringskontrollen, som ska hindra just det, säger "0 avvikelser".

**PoC.** `kvalitet.py`, rad R10, och en planterad U+E0041 i `verktyg.sh`.

```
R10  före  osynliga kodpunkter (Cc, Cf, Zl, Zp) som kontrollen hittar 88 av 234, missar t.ex. U+0600 U+0601 U+0602 U+0603 U+0604
R10  före  kodpunkter för privat användning (Co) som kontrollen hittar 0 av 137468
R10  efter osynliga kodpunkter (Cc, Cf, Zl, Zp) som kontrollen hittar 234 av 234, missar t.ex. -
R10  efter kodpunkter för privat användning (Co) som kontrollen hittar 137468 av 137468
R10  prov  U+E0041 TAG LATIN CAPITAL LETTER A                         före: MISSAS, efter: hittas
R10  prov  U+206A INHIBIT SYMMETRIC SWAPPING                          före: MISSAS, efter: hittas
R10  prov  U+0600 ARABIC NUMBER SIGN                                  före: MISSAS, efter: hittas
R10  prov  U+1D173 MUSICAL SYMBOL BEGIN BEAM                          före: MISSAS, efter: hittas
```

Nya versionen larmar för det planterade tecknet (raden `TECKEN integritetspolicy.html:62 dolt tecken U+E0041` i R09 ovan), och versionen före städningen gör det inte.

**Åtgärd.** Kontrollen går på Unicode-kategori: `Cc`, `Cf`, `Zl`, `Zp`, `Cs` och `Co`, utom tabb, radmatning och vagnretur. Kodpunkter för privat användning flaggas eftersom de visas som okända tecken och inte har någon användning i sajtens filer.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad R10, räknar vilka av de osynliga kodpunkterna som kontrollen hittar. `verktyg.sh` planterar U+E0041 i en rubrik. För hand: `printf '<h1>\xf3\xa0\x81\x81</h1>' >> KOPIA/x.html` och kör `--lokalt`. Härdat: en rad `TECKEN`.

---

### R11 Två olika formuleringar i mejlen

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js` |

**Beskrivning.** Panelernas förifyllda mejl började "Vi vill boka ett samtal", mejlförberedaren "Jag vill boka ett samtal". Båda skickas av besökaren som företrädare för en verksamhet. Enhetsprovet efterliknade den andra formuleringen. Ägaren valde "Vi".

**PoC.** `kvalitet.py`, rad R11.

```
R11  före  mejltexter: "Vi vill boka" / "Jag vill boka"               1 / 1
R11  efter mejltexter: "Vi vill boka" / "Jag vill boka"               2 / 0
```

**Åtgärd.** En formulering i båda mejlen, och i enhetsprovet.

**Återskapa.** `python3 docs/poc/kvalitet.py`, rad R11, räknar i `5b90882` (före) och HEAD (efter) och läser bara git. Utfallen före och efter står i PoC ovan.

---

### Stilavtryck: inget som ritas har ändrats

K15, K16 och K17 ändrar stilmall, markup och skript men ska inte ändra utseendet. `stilavtryck.mjs` visar det:

1. Grundavtrycket tas av `5b90882`, utexporterat ur git och serverat av `tls.sh` med en annan dokumentrot: `sparat: 56 vyer, 9596 element`.
2. Nuvarande kod jämförs mot det.

```
jämfört: 56 vyer, 9644 element, 0 skillnader
```

De 48 extra elementen är de tolv nya metataggarna i `<head>` (sex sidor, två taggar) i fyra vyer vardera. `<head>` ritas inte och jämförs inte.

En negativ kontroll visar att provet kan se skillnader. Samma kod, men `--ljus-ink-2` ändrad från `#38424f` till `#38424e`:

```
jämfört: 56 vyer, 9644 element, 1300 skillnader
  light 390 /artiklar.html  div:1>div:1>p:3  -webkit-text-fill-color:rgb(56, 66, 79) -> -webkit-text-fill-color:rgb(56, 66, 78) | -webkit-text-stroke-color:rgb(56, 66, 79) -> -webkit-text-stroke-color:rgb(
```

---

### Kontroller utan anmärkning

| Kontroll | Resultat |
|---|---|
| Panelernas text, `situationer.js` mot `index.html` | Fyra av fyra poster stämmer i val, beskrivning, faktum och källa, och valet i ärendelistan stämmer |
| Sidhuvud och sidfot på 14 sidor, efter normalisering av sökvägar | Sidfoten finns i en variant. Sidhuvudet i två: startsidans egna ankarlänkar (`#tjanster`) mot `index.html#tjanster` på övriga sidor, vilket är avsikten och normaliseras bort av kontrollen. |
| `canonical` | Pekar på sidans egen adress på alla 13 indexerbara sidor |
| Dubblerade `id` | Inga på någon sida |
| CSS-klasser som ingen HTML eller skript använder | Inga |
| `!important` | Sex förekomster på fem rader: `[hidden]`, `scripting: none`, smal skärm (`.prio .borja`), `prefers-reduced-motion` (två) och utskrift. Alla åsidosätter avsiktligt andra regler. |
| NIS2-guiden, alla 171 svarskombinationer | Oförändrat resultat (K14, avsnitt 7) |
| Hela provsviten mot `c2327bd` | `klientkod.mjs`: 30 rader, 0 avvikande efter-rader, 0 nätvaktsträffar. `policy_och_guide.mjs`: allt gick igenom. `fuzz_ren.mjs`, 300 000 strängar vardera i huvudgrenen och reservgrenen: 0 brott av de fyra egenskaperna. `enhet.mjs`: alla åtta K03-fall rena efter åtgärd. |

### Lämnat avsiktligt

| Punkt | Skäl |
|---|---|
| Elva olika brytpunkter i `style.css` (480, 560, 641, 720, 721, 760, 800, 860, 900, 901, 1080) | Paren 720/721 och 900/901 är kompletterande gränser. Fem av värdena (480, 641, 760, 800, 860) används på ett ställe vardera. En samordning är ett designbeslut som påverkar layouten och ingår inte i en städning som inte ska ändra utseendet. |
| Sex klasser i HTML utan egen CSS-regel (`footer-col`, `hero--ensam`, `pkt-b`, `pkt-d`, `pkt-e`, `scen-inre`), och två som skriptet sätter (`guide-forbehall`, `guide-vantar`) | De saknar egen regel och inget skript läser dem. `pkt-b`, `pkt-d` och `pkt-e` är syskon till `pkt-a` och `pkt-c`, som har regler. Jag lät dem stå eftersom de kan vara tänkta som hakar för stil; de är underlag för en senare rensning, inte ett fel. |

---

## 9. Tillägg: fjärde omgången, ny kod och nyare ramverk

Incheckningen `a712134` lade till ett utökat prioriteringsexempel: `js/prioriteringar.js` med fem exempel och cirka 220 nya rader i `main.js`. Den koden granskades och provades här för första gången. `.htaccess` är oförändrad sedan `5b90882`, så serverproven i avsnitt 3 och 7 gäller fortfarande.

Samma omgång kartlade sajten mot två nyare utgåvor: OWASP ASVS 5.0.0 och OWASP Top 10:2025. Kravnumren, nivåerna och kravtexterna nedan är lästa ordagrant ur de råa filerna för kapitlen V2, V3 och V16 i [OWASP/ASVS v5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en) och listan på [top10.owasp.org/2025](https://top10.owasp.org/2025). Avsnitt 3–8 hänvisar till ASVS 4.0.3 och Top 10 2021, och de numren är inte omräknade.

| Metod | Skript | Vad den gör |
|---|---|---|
| Hela tillståndsrummet | `prioriteringar_tillstand.mjs`, del 1 | Varje exempel i båda sorteringarna, alla paneler och ärenden, alla 171 svar i NIS2-guiden, med och utan låst val. Bokstävernas placering i kartan kontrolleras mot varandra och mot punkterna. |
| Riktade fel | `prioriteringar_tillstand.mjs`, del 2, 3 och 6 | Förfalskad och avlyssnad signal, markup som saknar en rad, luckor och fel typer i alla tre datafilerna, och sidan utan JavaScript. |
| Egenskapsprov | `prioriteringar_tillstand.mjs`, del 4 | Slumpade förvanskningar av `js/prioriteringar.js` (fel typer, borttagna fält, dubbla id, fel antal åtgärder, okända mål, `__proto__`). Fem invarianter ska alltid hålla: inga fel i konsolen, det som visas är ett helt exempel, ingen text som avslöjar ett typfel, inga dubbletter i listan, och övriga delar fungerar. |
| Snabba byten | `prioriteringar_tillstand.mjs`, del 5 | Arton byten utan väntan, med övergångar påslagna. |

Proven körs mot `main.js` ur `a712134` (före) och mot arbetskopian (efter). Egenskapsprovet är kört med två frön: 120 fall med frö 20261117 och 250 fall med frö 7.

### Resultat i sammandrag

```
                                                              före (a712134)        efter
  Förfalskad text från annan kod visas som sajtens (K18)      ja                    nej
  Annan kod hör besökarens svar i guiden (K18)                ja                    nej
  Exempel blir halvt utbytt (K19, K20)                        ja, i två fall        nej
  Guiden svarar fel eller inte alls vid fel i datan (K19)     ja, i två fall        nej, guiden döljs
  Förvanskad datafil, 120 fall (K19)                          14 bröt invarianter   0
  Förvanskad datafil, 250 fall med annat frö (K19)            –                     0
  Ohanterade fel vid arton snabba byten (K22)                 5–6                   0
  Tillståndsrummet, 198 lägen (kontroll)                      inga fel              inga fel
  Utan JavaScript (kontroll)                                  fungerar              fungerar
  Stilavtryck mot a712134, 56 vyer                            –                     0 skillnader
```

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| K18 | Signalen mellan guiden och skissen kunde förfalskas och avlyssnas | Info | Åtgärdat |
| K19 | Formkontrollen av datafilerna släppte igenom luckor, dubbla id och fel typer | Låg | Åtgärdat |
| K20 | Ett exempel kunde bli halvt utbytt när markup saknade en rad | Låg | Åtgärdat |
| K22 | Avbrutna övergångar gav ohanterade fel | Info | Åtgärdat |
| K23 | Ingen kontroll mot DOM clobbering | Info | Åtgärdat |
| R12 | Dokumentation som ASVS 5.0 kräver saknades | Info | Åtgärdat |

---

### K18 Signalen mellan guiden och skissen kunde förfalskas och avlyssnas

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js`, NIS2-guiden (avsändare) och prioriteringsskissen (mottagare) |
| Ramverk | CWE-940, CWE-359 · OWASP Top 10:2025 A08 |

**Beskrivning.** Guiden meddelade skissen sitt svar genom en händelse på `document` (`kundsignal`). Händelsen bar med sig en text, `skal`, som skissen visade som sajtens egen förklaring. Vilken kod som helst på sidan kunde skicka en egen händelse med egen text, och vilken kod som helst kunde lyssna och läsa besökarens svar. Avsändare och mottagare ligger i samma skript, så händelsen behövdes inte.

**Scenario.** Förutsätter annan kod i sidan, till exempel ett webbläsartillägg eller en utbytt egen fil, samma hotbild som i K09. Koden lägger en falsk uppmaning i skissen ("Myndigheten kräver att ni anlitar oss före fredag"), eller läser vad besökaren svarat om sin verksamhet.

**PoC.** `prioriteringar_tillstand.mjs`, del 2. Från sidans egen kontext skickas en händelse med egen text, och en lyssnare läggs på `document` innan guiden besvaras. Den sista raden prövar samma sak utan händelsen: läsa svaret och skriva i skissen direkt.

```
K18  före  ok  förfalskad händelse med egen text från annan kod             TEXTEN VISAS som sajtens egen, exempel grund -> nis2
K18  före  ok  annan kod lyssnar på besökarens svar i guiden                HÖRDE 1: Visas eftersom NIS2-guiden svarade ”Sannolikt viktig”.
K18  före  ok  begränsning: kod i sidan läser och skriver sidan direkt      läser guidens svar: "Sannolikt viktig", skriver i skissen: true
K18  efter ok  förfalskad händelse med egen text från annan kod             ignoreras, exempel grund -> grund
K18  efter ok  annan kod lyssnar på besökarens svar i guiden                hör ingenting
K18  efter ok  begränsning: kod i sidan läser och skriver sidan direkt      läser guidens svar: "Sannolikt viktig", skriver i skissen: true
```

**Åtgärd.** Delarna talar genom en kanal inne i skriptet (`lyssna()` och `meddela()`), som ingen kod utanför skriptet når. Ett fel hos en mottagare fångas och stoppar inte avsändaren. README och kommentarerna i `main.js` är ändrade.

**Begränsning.** Rättningen tar bort händelsen som väg, inte förmågan. Kod som redan körs i sidan kan fortfarande läsa guidens svar och skriva i skissen direkt, vilket den sista raden i PoC visar. Det är samma gräns som för frysningen i K09, och skälet till att fyndet är satt till Info: rättningen är minsta möjliga yta och hindrar att en framtida egen eller inbäddad fil av misstag kopplar in sig på svaren, men den skyddar inte mot kod som redan har tagit sig in. Mot det skyddar CSP:ns `script-src 'self'` och kataloglåsningen (F20).

**Återskapa.** I rigg B: `node docs/poc/prioriteringar_tillstand.mjs före 120` och `… efter 120`, del 2. Från konsolen: lägg en lyssnare på `document` för `kundsignal` och besvara guiden, och skicka en egen `CustomEvent('kundsignal', {detail: {skal: 'falsk text'}})`. Sårbart: lyssnaren hör svaret och texten visas i skissen. Härdat: ingen händelse skickas och den egna ignoreras.

---

### K19 Formkontrollen av datafilerna släppte igenom luckor, dubbla id och fel typer

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`: formkontrollen i prioriteringsskissen och i NIS2-guiden, `valText()` i delen Situationer |
| Ramverk | ASVS 5.0 16.5.3 (L2) · CWE-20, CWE-1287 · OWASP Top 10:2025 A10 |

**Beskrivning.** Formkontrollerna gick genom listorna med `every()` och `forEach()`, som hoppar över luckor. Ett dubbelt kommatecken i en datafil (`[a, , c]`), ett troligt skrivfel, godkändes därför. Dessutom kontrollerades inte `not`, `alternativ`, värdena i `från_val` eller att varje id förekommer en gång, och NIS2-guiden kontrollerade bara att listorna fanns, inte vad de innehöll. Utfallen:

- **Prioriteringar, lucka bland åtgärderna:** exemplet godkändes, och raden i luckan blev kvar från föregående exempel.
- **Prioriteringar, `not` som objekt:** "[object Object]" visades som text.
- **Prioriteringar, två exempel med samma id:** dubbletter i listan "Exempel för", och det senare skrev över det tidigare.
- **NIS2-guiden, lucka i `utfall`:** varje svar kastade ett ofångat fel. Guiden visade frågorna men svarade aldrig.
- **NIS2-guiden, en utfallspost som är en sträng:** guiden svarade med en tom status, i strid mot regeln "hellre ingen guide än en som svarar fel".
- **Situationer, lucka i listan:** delen avbröts, och bokningslänkarna förlorade sitt förifyllda innehåll i stället för att falla tillbaka på HTML.

**Delar.**

| Del | Brist | Visas av |
|---|---|---|
| K19.1 | Luckor i listor (`[a, , c]`) godkändes, eftersom `every()` och `forEach()` hoppar över dem | Del 3b och 3c: gles lista, lucka i `utfall`, lucka i panelernas lista |
| K19.2 | Fälten `not`, `alternativ` och värdena i `från_val` kontrollerades inte | Del 4: "[object Object]" som text |
| K19.3 | Att varje id förekommer en gång kontrollerades inte | Del 4: dubbletter i listan "Exempel för" |
| K19.4 | NIS2-guiden kontrollerade att listorna fanns, inte vad de innehöll | Del 3c: en utfallspost som är en sträng ger tom status |

**Varför ett fynd.** Alla fyra är luckor i samma skydd, formkontrollen av datafilerna, mot samma krav (ASVS 5.0 16.5.3: fel får inte släppa igenom). De rättades med samma gemensamma hjälpfunktioner (`text()`, `valfriText()`, `varje()`) och visas av samma prov. Var för sig hade de fått samma allvar och samma åtgärd.

**PoC.** `prioriteringar_tillstand.mjs`, del 3b, 3c och 4.

```
K19  före  ok  gles lista: en åtgärd saknas i nis2 (dubbelt kommatecken)    HALVT UTBYTT: ABCDE, rad B står kvar från standardexemplet
K19  före  ok  nis2-regler.js: lucka i utfall                               guide 3/3, svar –, bokningslänkar 4/4, OFÅNGAT Cannot read properties of undefined (reading 'om')
K19  före  ok  nis2-regler.js: en utfallspost är en sträng                  guide 3/3, svar "", bokningslänkar 4/4
K19  före  ok  situationer.js: lucka först i listan                         guide 3/3, svar "Sannolikt väsentlig", bokningslänkar 0/4, fångat TypeError: Cannot read properties of undefined (readi
K19  före  FEL förvanskad datafil: 120 slumpade fall (frö 20261117)         14 fall bröt en invariant, 3 slag
           11 × dubbletter i listan   t.ex. dubbel id nis2 + från_val med __proto__ + ta bort exempel.3.åtgärder.3.verifierad
            3 × texten innehåller [object Object]   t.ex. not i nis2 = {}
            1 × blandat: rad 5 är e/E. <img src=x onerro, väntat e/E. Köpt ö   t.ex. dubbel id grund + satt exempel.5.åtgärder.4.namn + dubbel id inkop

K19  efter ok  gles lista: en åtgärd saknas i nis2 (dubbelt kommatecken)    HTML står kvar, listan dold
K19  efter ok  nis2-regler.js: lucka i utfall                               guide 0/3, svar –, bokningslänkar 4/4
K19  efter ok  nis2-regler.js: en utfallspost är en sträng                  guide 0/3, svar –, bokningslänkar 4/4
K19  efter ok  situationer.js: lucka först i listan                         guide 3/3, svar "Sannolikt väsentlig", bokningslänkar 4/4
K19  efter ok  förvanskad datafil: 120 slumpade fall (frö 20261117)         alla invarianter höll
```

Med frö 7 och 250 fall höll alla invarianter i den rättade koden.

**Åtgärd.** Gemensamma hjälpfunktioner `text()`, `valfriText()` och `varje()`. `varje()` prövar varje plats i en lista, även en lucka. Alla tre datafilerna kontrolleras fullt: typer, att varje id förekommer en gång, och att allt som pekar på ett exempel pekar på ett som finns. Bryter en fil mot kraven används HTML-texten, eller döljs delen. Kraven står i datafilernas filhuvud (R12).

**Återskapa.** I rigg B: `node docs/poc/prioriteringar_tillstand.mjs före 120` och `… efter 120`, del 3b, 3c och 4, och `… efter 250 7` med ett annat frö. För hand: lägg ett dubbelt kommatecken i en lista i en datafil (`[a, , c]`) och ladda sidan. Sårbart: halvt utbytt exempel eller ett svar utan text. Härdat: HTML-texten står kvar eller delen döljs.

---

### K20 Ett exempel kunde bli halvt utbytt när markup saknade en rad

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js`, `skrivIn()` i prioriteringsskissen |
| Ramverk | ASVS 5.0 2.3.3 (L2) · CWE-754 · OWASP Top 10:2025 A10 |

**Beskrivning.** `skrivIn()` hoppade över en rad som saknades i HTML och fortsatte med nästa. Exemplet blev då inskrivet i fyra rader, medan den femte raden och dess punkt i kartan stod kvar från föregående exempel. Modulens egen kommentar säger "Hellre det fasta exemplet i HTML än ett som är halvt utbytt". ASVS 5.0 2.3.3 kräver att en operation antingen lyckas helt eller återgår till föregående tillstånd.

**PoC.** `prioriteringar_tillstand.mjs`, del 3. HTML serveras utan raden C, under sajtens CSP, och panel 4 öppnas.

```
K20  före  ok  raden C saknas i HTML, panel 4 öppnas                        HALVT UTBYTT: raderna ABDE är incidentexemplet, punkt C står kvar från standardexemplet
K20  efter ok  raden C saknas i HTML, panel 4 öppnas                        HTML står kvar som den är, listan dold: true
```

**Åtgärd.** Markupen kontrolleras innan något byts: alla fem rader med rubrik och celler, och alla fem punkter med bokstav. Saknas något används inte datafilen alls, och HTML står kvar.

**Återskapa.** I rigg B: `prioriteringar_tillstand.mjs`, del 3. Servera startsidan utan en av skissens rader (till exempel raden med `data-a="c"`) och öppna panel 4. Sårbart: fyra rader byts och den femte står kvar från förra exemplet. Härdat: inget byts, och listan "Exempel för" döljs.

---

### K22 Avbrutna övergångar gav ohanterade fel

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js`, `flytta()` |
| Ramverk | ASVS 5.0 16.5.3 (L2) · CWE-755 · OWASP Top 10:2025 A10 |

**Beskrivning.** När ett nytt byte startar en övergång medan den förra pågår, hoppar webbläsaren över den förra, och dess löften avvisas med `AbortError`. Ingen kod tog hand om dem, så varje snabbt byte gav ett ohanterat fel i konsolen. Funktionen påverkades inte, men felen döljer verkliga fel och syns som undantag i proven. Antalet varierar med tidtagningen; körningarna gav 5 och 6.

**PoC.** `prioriteringar_tillstand.mjs`, del 5 och 5b. Arton byten mellan paneler, sorteringar och exempel utan väntan; därefter ett injicerat fel inuti själva ändringen under en övergång.

```
K22  före  ok  arton snabba byten med övergångar                            ohanterade fel: 6 (undantag: Transition was skipped. New ViewTransition started); slutläget rätt
K22  före  ok  verkligt fel i ändringen under en övergång                   syns i konsolen: undantag: INJICERAT FEL I ÄNDRINGEN
K22  efter ok  arton snabba byten med övergångar                            ohanterade fel: 0; slutläget rätt
K22  efter ok  verkligt fel i ändringen under en övergång                   syns i konsolen: Error: INJICERAT FEL I ÄNDRINGEN
```

**Åtgärd.** `flytta()` tar hand om `ready` och `finished`. Ett avvisat `updateCallbackDone` med något annat än `AbortError`, alltså ett fel i själva ändringen, skrivs fortfarande till konsolen. Del 5b visar det: före rättningen syntes det injicerade felet som ett ofångat undantag, efter som ett loggat fel.

**Återskapa.** I rigg B: `prioriteringar_tillstand.mjs`, del 5 och 5b, kör arton byten utan väntan med övergångarna påslagna och räknar ohanterade fel (5–6 före, 0 efter). Del 5b lägger ett fel i själva ändringen och kontrollerar att det fortfarande syns i konsolen.

---

### K23 Ingen kontroll mot DOM clobbering

| | |
|---|---|
| Allvar | Info |
| Plats | `verktyg/kontrollera_publicering.py`, `dom_clobbering()` |
| Ramverk | ASVS 5.0 3.2.3 (L3) · CWE-79 · OWASP Top 10:2025 A05 |

**Beskrivning.** Ett `id` eller `name` i HTML blir en egenskap på `window`, och för vissa element på `document`. Ett element med `id="PRIORITERINGAR"` tar datans plats om datafilen inte laddas, och ett med `id="top"` kan lura ramskyddet. Sajtens 46 värden krockade inte med något, men inget hindrade att ett nytt gjorde det. Formkontrollen i K19 skulle i dag avvisa ett element i datans ställe; kontrollen fångar felet innan det kommer så långt.

**PoC.** `verktyg.sh`, planterat `<span id="PRIORITERINGAR">`, tillsammans med de andra planterade felen:

```
== --lokalt: planterade dubbletter och motsägelser
TECKEN    integritetspolicy.html:62 dolt tecken U+E0041
DUBBLETT  ändelselistan skiljer mellan lagren: bara mod_rewrite ['kdbx'], bara mod_alias -
DUBBLETT  utvecklingsfilerna skiljer mellan lagren: bara mod_rewrite -, bara mod_alias ['docs']
DUBBLETT  css/style.css:953 färg utanför paletten: #123456
DUBBLETT  css/style.css:89 temat .pa-papper saknar ['btn-ink'], har extra -
DUBBLETT  val-1: faktum skiljer mellan situationer.js och index.html
DUBBLETT  val-3: ärendelistan i kontaktdelen har annan text än panelen
DUBBLETT  skissens rad A skiljer mellan prioriteringar.js och index.html
DUBBLETT  kartans punkt A stämmer inte med prioriteringar.js
DUBBLETT  kartans linje vag-effekt stämmer inte med prioriteringar.js
DUBBLETT  kartans linje vag-kostnad stämmer inte med prioriteringar.js
DUBBLETT  skissens statusrad stämmer inte med prioriteringar.js
DUBBLETT  sidfot på artiklar/cyberhygien-fem-vanor.html skiljer sig från 13 andra sidor
METADATA  artiklar/lagspelare-i-ett-stort-lag.html saknar og:title
METADATA  artiklar/losenordshanterare-kom-igang.html har canonical https://portalcs.se/artiklar/annan.html
CLOBBER   index.html:51 id="PRIORITERINGAR" skuggar ett namn som skripten läser
35 filer kontrollerade, 16 avvikelser.
```

Raden `CLOBBER` är den nya kontrollen. Raderna om skissen, rad A, punkt A, båda linjerna och statusraden, kommer från en ändrad kostnad i standardexemplet och visar att `prioriteringar_lika` från `a712134` larmar. Versionen från före kodstädningen ger 0 avvikelser för samma sexton fel:

```
== --lokalt med verktyget från 5b90882 (före kodstädningen): samma planterade fel
35 filer kontrollerade, 0 avvikelser.
```

**Åtgärd.** `dom_clobbering()` jämför varje `id` och `name` på alla sidor med de namn skripten läser (`window.x`, `document.x` och globala konstanter på översta nivån) och med en fast lista över namn som alltid ska vara fria. Lokala namn räknas inte, eftersom ett element inte kan skugga dem.

**Återskapa.** `sh docs/poc/verktyg.sh $(mktemp -d)` planterar `<span id="PRIORITERINGAR">` i startsidan. Härdat: raden `CLOBBER` från `--lokalt`. För hand i webbläsaren: lägg ett element med `id` lika med ett globalt namn som skripten läser och kontrollera att skriptet inte tar elementet för datan.

---

### R12 Dokumentation som ASVS 5.0 kräver saknades

| | |
|---|---|
| Allvar | Info |
| Plats | `README.md`, filhuvudet i `js/situationer.js`, `js/nis2-regler.js` och `js/prioriteringar.js` |
| Ramverk | ASVS 5.0 2.1.1 (L1), 3.1.1 (L3), 3.7.5 (L3) |

**Beskrivning.** Två slag av dokumentation saknades:

- **Formkraven på datafilerna (2.1.1).** Vilka regler `main.js` ställer på datan stod bara i koden.
- **Webbläsarstöd (3.1.1, 3.7.5).** Vilka webbläsarfunktioner sajten använder, och hur den beter sig utan dem.

**PoC.** En dokumentationsbrist, så provet är att texten finns:

```
                                                         före (a712134)   efter
"Formkrav" i filhuvudet, nis2-regler.js                  0                1
"Formkrav" i filhuvudet, situationer.js, prioriteringar  0 / 0            1 / 1
README-avsnittet "Webbläsarstöd och reservbeteende"      0                1
```

**Åtgärd.**

- **Formkraven** står i varje datafils filhuvud, tillsammans med vad som händer när en fil bryter mot dem.
- **Webbläsarstödet** står i README i ett nytt avsnitt, "Webbläsarstöd och reservbeteende", som för varje funktion anger vad den används till, vad som händer utan den och vilket prov som visar det. Utan JavaScript provas i del 6:

```
K21  efter ok  utan JavaScript                                              panel öppnas: true, 3 skriptdelar dolda: true, skissen ABCDE med statusrad: true, mejl: mailto:info@portalcs.se
```

Reservbeteendet utan `IntersectionObserver` är beskrivet men inte provat; det står så i README och i avsnitt 2.3.

**Återskapa.** `git show a712134:js/nis2-regler.js | grep -c Formkrav` ger 0 och `grep -c Formkrav js/nis2-regler.js` ger 1; samma för de två andra datafilerna och README-rubriken. Beteendet utan JavaScript provas i rigg B med `prioriteringar_tillstand.mjs`, del 6 (K21).

---

### ASVS 5.0 kapitel V3 mot sajten

| Krav | Nivå | Status |
|---|---|---|
| 3.1.1 Dokumentera vilka webbläsarfunktioner som krävs | L3 | Åtgärdat (R12) |
| 3.2.1 Svar ska inte tolkas i fel sammanhang | L1 | Uppfyllt: `nosniff` och låst CSP för filer som öppnas direkt (F15) |
| 3.2.2 Text skrivs med säkra textfunktioner | L1 | Uppfyllt: `textContent` och `trusted-types 'none'` (K01) |
| 3.2.3 Skydd mot DOM clobbering | L3 | Uppfyllt; kontrolleras nu automatiskt (K23) |
| 3.3.1–3.3.5 Kakor | L1–L3 | Ej tillämpligt: inga kakor (F21) |
| 3.4.1 HSTS minst ett år; från L2 även för alla underdomäner | L1 | Uppfyllt på L1 sedan 2026-11-30: ett år (Ö3). Utan `includeSubDomains`, medvetet i väntan på subdomäner, så L2 uppfylls inte |
| 3.4.2 CORS | L1 | Ej tillämpligt: ingen CORS-header |
| 3.4.3 CSP med `object-src` och `base-uri` | L2 | Uppfyllt (F07) |
| 3.4.4 `nosniff` | L2 | Uppfyllt |
| 3.4.5 Referrer-Policy | L2 | Uppfyllt: `no-referrer` (F10) |
| 3.4.6 `frame-ancestors` | L2 | Uppfyllt |
| 3.4.7 Rapporteringsadress i CSP | L3 | **Avvikelse, medvetet:** en mottagare kräver en tjänst och strider mot `connect-src 'none'` och principen om inga tredjeparter |
| 3.4.8 Cross-Origin-Opener-Policy | L3 | Uppfyllt |
| 3.5.1–3.5.3, 3.5.7, 3.5.8 | L1–L3 | Ej tillämpligt: inga känsliga funktioner, inga anrop, ingen autentiserad data |
| 3.5.4 Separata program på separata värdnamn | L2 | Uppfyllt; `Origin-Agent-Cluster` inför subdomäner (F12) |
| 3.5.5 postMessage från okända ursprung | L2 | Ej tillämpligt: `postMessage` används inte. Sidans egna meddelanden går inte heller längre via `document` (K18). |
| 3.5.6 Ingen JSONP | L3 | Uppfyllt |
| 3.6.1 Externa resurser med SRI | L3 | Uppfyllt: inga externa resurser |
| 3.7.1 Bara stödda klientteknologier | L2 | Uppfyllt |
| 3.7.2 Omdirigering bara till tillåtna mål | L2 | Uppfyllt: alla omdirigeringar går till `https://portalcs.se` |
| 3.7.3 Varna före omdirigering ut | L3 | Ej tillämpligt: inga automatiska omdirigeringar ut |
| 3.7.4 HSTS preload | L3 | **Avvikelse, medvetet:** subdomäner planeras |
| 3.7.5 Beter sig som dokumenterat utan funktioner | L3 | Åtgärdat och provat, utom `IntersectionObserver` (R12) |

Ur V2 och V16 är 2.1.1 (dokumenterade formkrav), 2.3.3 (helt eller inte alls) och 16.5.3 (fel får inte släppa igenom) åtgärdade genom R12, K20 och K19. 2.2.1 och 2.2.2 åberopas inte: de gäller validering av indata som säkerhetskontroll, och 2.2.2 säger uttryckligen att validering i klienten inte får vara en sådan. Formkontrollen av de egna datafilerna i webbläsaren gör sajten robust mot skrivfel; den är ingen säkerhetsgräns. 16.5.4 (en sista felhanterare) är delvis uppfyllt: `modul()` fångar fel när delarna startar, men inte fel i händelsehanterare som körs senare.

### Top 10:2025

Kategorin A10:2025 Mishandling of Exceptional Conditions fanns inte i 2021 års lista. Hit hör, utöver K19, K20 och K22, också K05–K08 från första omgången.

### Kontroller utan anmärkning

| Kontroll | Resultat |
|---|---|
| Tillståndsrummet: fem exempel i båda sorteringarna | Alla tio lägen konsekventa i tabell, karta, ring och statusrad; ingen bokstav krockar med en annan bokstav eller en punkt |
| Signalerna: paneler, 171 guidesvar, ärenden och låst val | 188 lägen, alla gav rätt exempel och rätt skäl |
| Datafilerna fryses | `PRIORITERINGAR` är djupfryst som de två andra (K09) |
| Ditt prov `prioriteringar.mjs` | Alla prov gick igenom, före och efter rättningarna |
| Kontrollen `prioriteringar_lika` från `a712134` | Larmar på en planterad avvikelse mellan datafilen och HTML, med fem rader (se K23) |
| Hela provsviten efter rättningarna | `klientkod.mjs`, `policy_och_guide.mjs`, `enhet.mjs`, `fuzz_ren.mjs` och `--lokalt` utan anmärkning; 0 nätvaktsträffar |
| Stilavtryck mot `a712134` | jämfört: 56 vyer, 9688 element, 0 skillnader. Negativ kontroll mot samma version: en färg ändrad en enhet gav 1 300 skillnader. |

---

## 10. Tillägg: femte omgången, angrepps- och testramverk

2026-11-30 granskades sajten mot sjutton ramverk för angrepp, hotmodellering och penetrationstest. De flesta ramverken beskriver en metod och inte krav på en webbplats. Därför används de på tre sätt: som checklista för nya prov (OWASP WSTG, CAPEC), som karta över angriparens steg mot just den här sajten (ATT&CK, ATLAS, de två kill chain-modellerna och Diamond-modellen) och som mall för hur granskningen görs (PTES, OSSTMM, NIST SP 800-115, ISSAF). Varje nummer nedan är kontrollerat mot källan samma dag: ATT&CK 20.1 (`enterprise-attack.json`), ATLAS-data 2026.07, CAPEC:s förteckning 1000 och OWASP WSTG 4.2 i förrådet `OWASP/wstg`.

### 10.1 Ramverken och hur de används

| Ramverk | Vad det är | Tillämpning här |
|---|---|---|
| OWASP WSTG | Testguide för webbapplikationer | **Används.** Sex nya provgrupper (W1–W6, avsnitt 10.3). Kapitlen om autentisering, sessioner, behörighet och affärslogik gäller inte: sajten har inga konton, kakor eller formulär som skickas. Kryptering (TLS) avgörs av Loopia och är inte provad (10.6). |
| MITRE CAPEC | Katalog över angreppsmönster | **Används.** Varje provgrupp är märkt med sitt mönster. |
| MITRE ATT&CK | Angriparens taktiker och tekniker | **Används** för hotmodellen (10.5). De relevanta teknikerna ligger före och vid första åtkomst: rekognosering, resursutveckling och initial åtkomst. |
| MITRE ATLAS | Angrepp mot och med AI-system | **Delvis.** Sajten har ingen AI-komponent. Utvecklingen görs med en AI-assistent, och där gäller AML.T0051 (LLM Prompt Injection) och AML.T0010 (AI Supply Chain Compromise), se 10.5. |
| Cyber Kill Chain (Lockheed Martin) | Sju steg från rekognosering till mål | **Används** för scenarierna i 10.5: var kedjan bryts. |
| Unified Kill Chain | Arton faser i tre cykler (in, igenom, ut) | **Används** som komplement: sajten berörs bara av cykeln "in". Det finns inget att röra sig vidare till på servern. |
| Diamond-modellen | Angripare, förmåga, infrastruktur, offer | **Används** för scenariot som är öppet (S1). |
| PTES | Penetrationstestets sju faser | **Används som mall.** Förberedelse och regler: produktion ingår inte utan ägarens beslut. Kunskapsinhämtning: passiv (10.2). Hotmodell: 10.5. Sårbarhetsanalys och utnyttjande: lokalt (10.3). Rapport: det här avsnittet. |
| OSSTMM 3 | Metod för säkerhetstest i fem kanaler | **Delvis.** Datakanalen (webb, DNS, e-post) är provad. Mänsklig kanal (social manipulation), fysisk kanal, trådlöst och telefoni ingår inte. Den mänskliga kanalen är ändå där scenario S1 slår till. |
| NIST SP 800-115 | Teknisk vägledning för säkerhetstest | **Används som mall.** Granskning (kod och konfiguration), målidentifiering (passiv DNS), sårbarhetsvalidering (lokala prov med negativ kontroll). Det som kräver den riktiga servern är inte gjort (10.6). |
| ISSAF | Äldre bedömningsmetod (OISSG) | **Används inte.** Den underhålls inte längre, och stegen täcks av PTES och SP 800-115. |
| OWASP MASVS och MASTG | Krav och testguide för mobilappar | **Ej tillämpliga.** Det finns ingen mobilapp. `site.webmanifest` gör inte sajten till en app, och CSP:n har `worker-src 'none'`, så ingen service worker kan registreras. |
| TIBER-EU | EU:s ramverk för hotunderrättelsestyrd red teaming (TLPT) | **Ej tillämpligt.** Gäller finansiella entiteter som myndigheten pekar ut, i dag kopplat till DORA:s krav på TLPT. Idén om scenarier styrda av verkliga hot är lånad till 10.5. |
| TIBER-SE | Riksbankens svenska tillämpning av TIBER-EU | **Ej tillämpligt**, av samma skäl. |
| CBEST | Bank of Englands motsvarighet | **Ej tillämpligt.** |
| iCAST | Hongkongs centralbanks (HKMA) motsvarighet | **Ej tillämpligt.** |
| CREST | Ackreditering av testföretag och certifiering av testare | **Ej tillämpligt på koden.** Köps ett externt penetrationstest kan CREST-ackreditering vara ett urvalskrav. |

### 10.2 Passiv kunskapsinhämtning (PTES fas 2, ATT&CK T1596)

Inga anrop gjordes mot webbservern. DNS lästes via Cloudflares publika resolver (DNS över HTTPS). Förrådet kontrollerades med `gh`.

| Vad | Utfall | Bedömning |
|---|---|---|
| Förrådet på GitHub (T1593.003 Code Repositories) | Privat. Alla 137 incheckningar har GitHubs noreply-adress som författare. | Rapporten, PoC-skripten och de obesvarade frågorna om Loopia i `docs/beroenden.md` är inte publika. Blir förrådet publikt får en angripare hela kartan. |
| DNSSEC (T1584.002 DNS Server) | Påslaget och validerat (AD-flaggan satt, DS i `.se`) | Bra. Förfalskade DNS-svar avvisas av validerande resolvrar. |
| Namnservrar | `ns1.loopia.se`, `ns2.loopia.se` | DNS ligger hos Loopia. Kontot där styr alltså både webb och DNS (S2). |
| E-post (MX) | Proton Mail | – |
| SPF | `v=spf1 include:_spf.protonmail.ch -all` | Bra: strikt. |
| DKIM | `protonmail`, `protonmail2`, `protonmail3` pekar på Proton | Bra. |
| DMARC | `p=none; adkim=s; aspf=s; rua=…; ruf=…` | **Ö5.** Policyn säger åt mottagarna att leverera förfalskad e-post ändå. |
| CAA | Saknas | **Ö6.** Varje certifikatutfärdare får utfärda certifikat för portalcs.se. |
| MTA-STS och TLS-RPT | Saknas | **Ö7** (info). |
| Certificate Transparency (T1596.003 Digital Certificates) | Cert Spotter: sex certifikat sedan 2026-10-09, alla från Let's Encrypt, ett för `portalcs.se` och ett för `www.portalcs.se` per förnyelse. Giltiga till 2027-01-22. Inga wildcard-certifikat och inga andra subdomäner. crt.sh visade bara äldre poster och är ofullständig. | Bra. Inga subdomäner som kan tas över (WSTG-CONF-10). Utfärdaren är bekräftad för CAA (Ö6). |

### 10.3 Nya prov: `docs/poc/wstg.py`

Skriptet skickar råa anrop till riggen, så att Host, sökväg och styrtecken går fram precis som en angripare skriver dem. Det körs mot alla tre lagren (alla moduler, utan `mod_rewrite`, utan `mod_alias`) och ingår i `kor_alla.sh`. Riggen har fått `AcceptPathInfo On` i sin katalogkonfiguration, på samma sätt som den redan har `Options Indexes FollowSymLinks`: den efterliknar ett tillåtande webbhotell, och `.htaccess` ska stänga av det.

| Grupp | WSTG | CAPEC / CWE | Vad som provas | Fall per lager |
|---|---|---|---|---|
| W1 | WSTG-INPV-17 | CAPEC-141 | Främmande `Host`, `X-Forwarded-Host`, absolut adress i anropsraden, saknad `Host`: inget omdirigeringsmål pekar någon annanstans än `https://portalcs.se/` | 21 |
| W2 | WSTG-CLNT-04 | CWE-601 | `//evil.example/`, `/%2F%2F…`, `/\…`, `/%09/…`, `/@…` m.fl., både via frågesträng och via http | 22 |
| W3 | WSTG-INPV-15 | CAPEC-34 | CR, LF, NUL och UTF-8-varianter av CR/LF i sökvägen: inga nya headrar, inga styrtecken i `Location` | 10 |
| W4 | Path Confusion (finns i nästa utgåva av WSTG, inte i 4.2) | CAPEC-141 | `/index.html/x.css`, `;x.css`, `%3B`, `%2F`, `%00`, `/js/main.js/x.html` m.fl.: ingen sida svarar 200 | 10 |
| W5 | – | CAPEC-141 | Nio headrar som en cache inte brukar ha i sin nyckel (`X-Original-URL`, `X-Rewrite-URL`, `Forwarded` m.fl.): svaret ska vara identiskt med grundsvaret | 27 |
| W6 | WSTG-ATHZ-01 | CAPEC-126 | Katalogvandring med åtta kodningar, även överlång UTF-8 | 7 |

```
                                       före (814de48)   efter, alla tre lagren
  W1 Host-headern                      0 av 21          0 av 21 × 3
  W2 Öppen omdirigering                0 av 22          0 av 22 × 3
  W3 Headerinjektion                   0 av 10          0 av 10 × 3
  W4 Sökvägsförväxling (F24)           5 av 10          0 av 10 × 3
  W5 Cacheförgiftning                  0 av 27          0 av 27 × 3
  W6 Katalogvandring                   0 av 7           0 av 7 × 3
  Totalt brutna krav                   5                0 av 291
```

**Negativ kontroll.** Ett prov som aldrig kan slå larm bevisar inget (2.2 punkt 25). Varje grupp provades därför mot en avsiktligt försvagad `.htaccess` i riggens kopia:

| Mutation | Larm |
|---|---|
| Omdirigeringsmålen byggs av `%{HTTP_HOST}` | W1: 10 |
| Målet byggs av sökvägen med flaggan `[NE]` (ingen kodning) | W2 och W3: 14 |
| `AcceptPathInfo On` | W4: 5 |
| Målet byggs av `X-Forwarded-Host` | W5 med flera: 17 |

W6 har ingen mutation: katalogvandring stoppas av Apaches kärna innan `.htaccess` läses, och ingen rad där kan öppna för den. Gruppen visar bara att det fortfarande gäller.

Mutationsprovet (`mutation.py`) har fått två nya anrop, `/index.html/x.css` och `/js/main.js/x.html`, så att raden `AcceptPathInfo Off` märks när den tas bort.

### 10.4 Fynd

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| F24 | Extra sökväg efter ett filnamn tas emot om webbhotellet tillåter det | Låg | Åtgärdat |
| Ö5 | DMARC-policyn släpper igenom förfalskad e-post från portalcs.se | – | **Öppet**, ägarens DNS |
| Ö6 | CAA-post saknas | – | **Öppet**, ägarens DNS |
| Ö7 | MTA-STS och TLS-RPT saknas | – | Avvaktar, ägarens beslut 2026-11-30 (info) |

#### F24 Extra sökväg efter ett filnamn tas emot om webbhotellet tillåter det

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 1 |
| Ramverk | Path Confusion (WSTG, nästa utgåva) · CAPEC-141 Cache Poisoning · CWE-436 |
| Status | Åtgärdat |

**Beskrivning.** Med `AcceptPathInfo On` svarar Apache på `/index.html/x.css` med sidan. Apache har `Off` som standard för statiska filer, så i dag beror skyddet på en inställning hos Loopia som sajten inte styr.

**Scenario.** Ligger en cache framför servern som avgör vad som får lagras utifrån ändelsen, kan en angripare få sidan lagrad som stilmall under en ny adress (web cache deception). På en sajt utan inloggning läcker det inget, men det ger angriparen ett sätt att styra vad cachen innehåller. Förutsättningen, ett tillåtande värdlager och en cache som går på ändelsen, styr angriparen inte. Därför låg.

**PoC.** `docs/poc/wstg.py`, grupp W4.

```
före   W4  /index.html/x.css                 200 text/html; charset=UTF-8
före   W4  /js/main.js/x.html                200 text/javascript
efter  W4  /index.html/x.css                 404
```

**Åtgärd.** `AcceptPathInfo Off` i `.htaccess`. Direktivet är tillåtet i `.htaccess` (`AllowOverride FileInfo`).

**Återskapa.** Riggen har `AcceptPathInfo On` i katalogen, som ett tillåtande webbhotell. `curl -s -o /dev/null -w '%{http_code} %{content_type}\n' $H $F/index.html/x.css` ger `200 text/html` (sårbart), mot `$N` 404 (härdat). `python3 docs/poc/wstg.py 8791 | grep '^W4'` provar tio varianter.

#### Ö5 DMARC-policyn släpper igenom förfalskad e-post

**Beskrivning.** `_dmarc.portalcs.se` har `p=none`. Mottagarna gör då kontrollen och skickar rapport, men levererar e-post som inte klarar SPF eller DKIM ändå. En angripare kan alltså skicka e-post med avsändaren info@portalcs.se till era kunder (ATT&CK T1566 Phishing och T1684.002 Email Spoofing, CAPEC-98 Phishing). För en säkerhetskonsult är det den mest trovärdiga vägen in hos kunderna, och den går inte att stänga i koden.

**PoC.** DNS över HTTPS, ingen kontakt med webbservern (10.2):

```sh
curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=_dmarc.portalcs.se&type=TXT'
# "v=DMARC1; p=none; adkim=s; aspf=s; rua=…; ruf=…"
```

**Åtgärd hos ägaren, i Loopias DNS.** Läs först rapporterna som kommer till `rua`-adressen i några veckor och se efter att all legitim e-post kommer från Proton. Höj sedan till `p=quarantine` och därefter `p=reject`. `adkim=s` och `aspf=s` kan stå kvar. Lägg gärna till `sp=reject`, så att subdomäner som inte skickar e-post inte heller kan förfalskas.

**Återskapa.** Kör frågan ovan för domänen. `p=none` eller ingen post är fyndet; `p=quarantine` eller `p=reject` är härdat. Ett skarpt prov (ett förfalskat mejl till en egen brevlåda hos en annan leverantör) görs bara med ägarens beslut.

#### Ö6 CAA-post saknas

**Beskrivning.** Utan CAA får vilken utfärdare som helst utfärda ett certifikat för portalcs.se. Ett felutfärdat certifikat, efter social manipulation av en utfärdare eller ett kapat konto, kan användas för att avlyssna trafiken (ATT&CK T1608.003 Install Digital Certificate, T1557 Adversary-in-the-Middle). HSTS och DNSSEC skyddar inte mot ett certifikat som webbläsaren litar på.

**Åtgärd hos ägaren, i Loopias DNS.** Utfärdaren är bekräftad: Loopia använder Let's Encrypt (ägaren 2026-11-30, och Certificate Transparency visar bara Let's Encrypt). Inga wildcard-certifikat har utfärdats. Lägg till tre poster på `portalcs.se`:

```
portalcs.se.  CAA  0 issue     "letsencrypt.org"
portalcs.se.  CAA  0 issuewild ";"
portalcs.se.  CAA  0 iodef     "mailto:info@portalcs.se"
```

`issue` gäller även `www.portalcs.se` och framtida subdomäner, eftersom CAA ärvs uppåt i namnträdet. `issuewild ";"` förbjuder wildcard-certifikat helt. Byter Loopia utfärdare slutar förnyelsen att fungera, och med HSTS i ett år blir sajten då oåtkomlig när certifikatet går ut. Kontrollera därför efter nästa förnyelse (de nuvarande certifikaten gäller till 2027-01-22) att ett nytt certifikat har kommit, till exempel i Cert Spotter. Behöver en subdomän längre fram en annan utfärdare, får den en egen CAA-post.

**PoC och återskapa.** `curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=portalcs.se&type=CAA'` ger inget `Answer`. Härdat: tre poster enligt ovan. Kontrollera även `www` och varje subdomän, eftersom en egen post där har företräde.

#### Ö7 MTA-STS och TLS-RPT saknas (info)

**Beskrivning.** Utan MTA-STS kan en angripare i nätet mellan en avsändare och Proton ta bort STARTTLS, så att e-post till info@portalcs.se går okrypterad (T1557). Proton har sin egen transportkryptering, men policyn är det som får avsändarna att vägra okrypterad leverans. Ta reda på om Proton stöder MTA-STS för egna domäner. MTA-STS kräver en policyfil över HTTPS på `mta-sts.portalcs.se`, alltså en subdomän. **Ägaren har beslutat att avvakta (2026-11-30).**

**PoC och återskapa.** TXT-frågor (DNS över HTTPS, som för Ö5) för `_mta-sts.portalcs.se` och `_smtp._tls.portalcs.se` ger inget svar. Härdat: `v=STSv1; id=…` respektive `v=TLSRPTv1; rua=mailto:…`, och policyfilen på `https://mta-sts.portalcs.se/.well-known/mta-sts.txt`.

**Åtgärd.** Ta upp igen när subdomänerna finns och Protons stöd är bekräftat.

### 10.5 Hotmodell

Scenarierna är valda så som TIBER-EU gör: utifrån vad en verklig angripare skulle vilja åstadkomma mot en liten säkerhetskonsult, och inte utifrån vilka prov som är lätta att göra. Kolumnen "bryts vid" anger det första steget i Lockheed Martins Cyber Kill Chain där kedjan bryts.

| Scenario | Angriparens mål | ATT&CK / ATLAS / CAPEC | Skydd | Bryts vid | Status |
|---|---|---|---|---|---|
| S1 Förfalskad e-post i ert namn | Lura kunder att öppna en länk eller betala en faktura | T1566, T1684.002, T1583.001 Domains, CAPEC-98 | SPF `-all`, DKIM | **Bryts inte.** DMARC `p=none` (Ö5). Liknande domäner bevakas inte. | **Öppet** |
| S2 Kapat konto hos Loopia eller GitHub | Byta sajtens innehåll, plantera skadlig kod för besökare | T1078 Valid Accounts, T1584.004 Server, T1491.002 External Defacement, T1608.004 Drive-by Target, T1189 Drive-by Compromise | `--url` och `--katalog` jämför servern med git, CSP begränsar vad utbytt kod når, `connect-src 'none'` | Handlingar på målet, och då bara om jämförelsen görs. Den körs för hand. | Delvis. Tvåfaktorsinloggning är obekräftad (`docs/beroenden.md` 2.3). |
| S3 Angrepp mot besökare via sajten | Köra kod i sajtens namn, rama in den, styra om till falsk sida | T1189, T1190, CAPEC-63, CAPEC-103, CAPEC-141, CWE-601 | CSP med Trusted Types, `frame-ancestors`, W1–W5, inga formulär | Leverans | Skyddat |
| S4 Avlyssning eller falsk sajt via DNS eller certifikat | Visa en förfalskad sida med annan kontaktadress eller PGP-nyckel | T1584.002 DNS Server, T1608.003, T1557, CAPEC-89 Pharming | DNSSEC, HSTS ett år | Leverans, utom vid felutfärdat certifikat | Delvis: CAA saknas (Ö6), registrarlås obekräftat |
| S5 Leveranskedjan i utvecklingen | Få in kod via ett paket, en action eller AI-assistenten | T1195.002, AML.T0010 AI Supply Chain Compromise, AML.T0051 LLM Prompt Injection | Låsfil med kontrollsumma, actions låsta till SHA, kontroll av dolda tecken (stoppar osynliga instruktioner i källkoden), krok och GitHub Actions, att text från webben och artefakter behandlas som data och inte instruktioner | Installation | Skyddat. Grenskydd och signerade incheckningar är inte inställda. |
| S6 Överbelastning | Göra sajten oåtkomlig | T1498, T1499, CAPEC-125, CAPEC-469 | Statiska filer, inga tunga svar | – | Loopias ansvar |

**Unified Kill Chain.** Alla scenarier ligger i cykeln "in": rekognosering, resursutveckling, leverans, social manipulation och utnyttjande. Det finns inget att röra sig vidare till ("igenom") och inget att föra ut ("ut") från servern. Sajten har inga hemligheter och ingen databas. Det enda en angripare vinner är sajtens trovärdighet, och den används mot kunderna. Därför väger S1 och S2 tyngst, trots att de inte är tekniska fel i koden.

**Diamond-modellen för S1.**

```
                    Angripare
           bedragare som utger sig för
              att vara Portal Cybersecurity
                    /           \
   Förmåga                         Infrastruktur
   förfalskad avsändare             egen e-postserver eller
   info@portalcs.se,                tjänst; liknande domän
   trovärdig text om NIS2           (portalcs.com, portal-cs.se)
                    \           /
                      Offer
         era kunder och presumtiva kunder,
         som litar på avsändaren
```

Kanten mellan förmåga och offer är den som går att påverka: med `p=reject` stoppar mottagarnas e-posttjänster den förfalskade avsändaren. Infrastrukturkanten (liknande domäner) går bara att bevaka, inte stänga.

### 10.6 Inte gjort, och varför

| Vad | Ramverk | Varför | Förslag |
|---|---|---|---|
| TLS-konfigurationen (protokoll, chiffer, certifikatkedja) | WSTG-CRYP-01, SP 800-115 | Avgörs av Loopia och går bara att prova mot den riktiga servern | Ägarens beslut: en skanning med `testssl.sh` mot portalcs.se, en gång |
| Serverns versionssträng (`Server: Apache`) | WSTG-INFO-02 | Styrs av `ServerTokens`, som inte är tillåtet i `.htaccess` | Fråga Loopia, samtidigt som `TraceEnable` (F03) |
| HTTP request smuggling | WSTG-INPV-15, CAPEC-33 | Kräver Loopias proxy framför Apache. Riggen har ingen proxy, och ett prov mot produktion kan påverka andra kunder på servern. | Inget. Ligger hos Loopia. |
| Social manipulation, fysisk åtkomst | OSSTMM | Utanför uppdraget | – |
| Liknande domäner | T1583.001 | Bevakning är en tjänst, inte kod | Överväg att registrera de närmaste varianterna |

---

## 11. Tillägg: sjätte omgången, fullständig genomgång

2026-11-30 gicks alla ramverk från omgång fyra och fem igenom igen, punkt för punkt. Det gällde OWASP Top 10:2025, alla sjutton kapitel i ASVS 5.0.0, NIST SSDF 1.1 och SP 800-218A, CRA och alla 109 prov i WSTG 4.2, och därtill de angrepps- och testramverk som togs upp i avsnitt 10. Resultatet för varje punkt står i [Ramverkskarta](ramverkskarta.md). Det här avsnittet beskriver det som hittades och åtgärdades.

Ägaren beslutade samma dag att inga anrop görs mot produktionen. TLS-inställningarna och `--url` är därför inte provade.

### Resultat i sammandrag

```
                                                    före (814de48)   efter, alla tre lagren
  W7 Tvetydiga anrop (F26)                          1 av 10          0 av 10 × 3
  W8 Content-Type, nosniff, CORP, CORS              –                0 av 34 × 3
  W9 Ändelser utanför listan (F25)                  4 av 6           0 av 6 × 2 (lagret utan mod_rewrite har ingen reserv)
  W1–W6 (avsnitt 10)                                5 av 97          0 av 97 × 3
  Mutationsprov av .htaccess                        –                97 direktiv, 0 oförklarade överlevare
```

W8 i versionen före bröt bara för att datafilerna inte fanns då. Det är inget fynd.

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| F25 | Filer med ändelser som ingen spärrlista känner till serveras | Medel | Åtgärdat |
| F26 | Apache läser ett nytt anrop ur kroppen när Transfer-Encoding är vikt över två rader | Låg | Åtgärdat |
| Ö8 | `portalcs.com` är registrerad av någon annan | – | **Öppet** (bevakning) |

Utöver fynden tillkom dokumentation som ASVS kräver: tidsgränser för sårbara beroenden (15.1.1, L1) och hemligheter och byte (13.1.4, L3) i `beroenden.md`. Dessutom körs Dependabot med en veckas fördröjning, `npm audit` i GitHub Actions och kontrollen `tillatna_andelser` i `--lokalt`.

### F25 Filer med ändelser som ingen spärrlista känner till serveras

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess`, avsnitt 7 |
| Ramverk | ASVS 5.0 13.4.7 (L3) · WSTG-CONF-03 · OWASP Top 10:2025 A01 · CWE-552 · CAPEC-87 Forceful Browsing |
| Status | Åtgärdat |

**Beskrivning.** Spärrarna räknar upp det som är känt farligt: drygt fyrtio ändelser, skriptändelser och utvecklingsmappar. En fil som inte står där serveras. Det gäller `config.json`, `export.csv`, en privat nyckel utan ändelse (`id_rsa`) och `installningar.inc`.

**Scenario.** Samma som F04: en fil som av misstag följer med vid uppladdning, till exempel en export eller en nyckel. Spärrlistan kan aldrig bli fullständig. Därför medel, som F04.

**PoC.** `docs/poc/wstg.py`, grupp W9. Filerna planteras av `forbered.sh`.

```
före   W9  /config.json            200   (innehållet läcker)
före   W9  /id_rsa                 200
efter  W9  /config.json            404
```

**Åtgärd.** En lista över tillåtna ändelser i `mod_rewrite`: befintliga filer som inte slutar på `html`, `css`, `js`, `svg`, `png`, `ico`, `txt`, `xml` eller `webmanifest` ger 404. Spärrlistorna står kvar som eget lager. `--lokalt` kontrollerar att varje publik fil har en tillåten ändelse, så att en ny filtyp inte försvinner efter uppladdning. Listan har ingen reserv i `mod_alias`, eftersom `mod_alias` inte kan se om en fil finns. Utan `mod_rewrite` gäller bara spärrlistorna.

**Återskapa.** `forbered.sh` planterar `config.json`, `export.csv`, `id_rsa` och `js/installningar.inc`. `for f in config.json export.csv id_rsa js/installningar.inc; do curl -s -o /dev/null -w "$f %{http_code}\n" $H $F/$f; done` ger 200 (sårbart), mot `$N` 404 (härdat). Utan mod_rewrite (`$NU`) serveras de fortfarande, eftersom listan saknar reserv. `wstg.py`, grupp W9.

### F26 Apache läser ett nytt anrop ur kroppen när Transfer-Encoding är vikt

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess`, avsnitt 7 och reserven i avsnitt 3 |
| Ramverk | WSTG-INPV-15 · CAPEC-33 HTTP Request Smuggling · CWE-444 |
| Status | Åtgärdat |

**Beskrivning.** När `Transfer-Encoding: chunked` delas över två rader (obs-fold) slår Apache ihop raderna, läser kroppen som chunked och svarar därefter på nästa anrop i samma ström. Det följer RFC 9112. Men ett lager framför Apache som inte känner igen den vikta headern ser ingen kropp, och då tolkar de två lagren strömmen olika. De nio andra varianterna (CL.TE, TE.CL, dubbla `Content-Length`, `xchunked` m.fl.) besvarar Apache redan med 400 eller genom att stänga förbindelsen.

**Scenario.** Kräver att Loopia har en proxy framför Apache som tolkar headern annorlunda. Det vet vi inte, och det går inte att prova utan att påverka andra kunder. Därför låg.

**PoC.** `docs/poc/wstg.py`, grupp W7.

```
före   W7  TE vikt på två rader    200 200   (robots.txt besvarades ur kroppen)
efter  W7  TE vikt på två rader    400
```

**Åtgärd.** GET och HEAD har aldrig en kropp. Ett anrop med `Transfer-Encoding` eller `Content-Length` över noll besvaras med 400, och vid 400 stänger Apache förbindelsen. Regeln står i `mod_rewrite`, och som reserv i ett `<If>`-block med `RedirectMatch 400`. `<If>` hör till Apaches kärna och fungerar utan `mod_rewrite`. Mutationsprovet skickar anrop med kropp till alla tre lagren. En ny omdirigering i reservlagret måste stå efter `<If>`-blocket; annars svarar den före 400-regeln (se avsnitt 6, 2026-12-01).

**Återskapa.** `python3 docs/poc/wstg.py 8790 | grep 'vikt'` ger `W7 … FEL  TE vikt på två rader  200 200`: robots.txt besvarades ur kroppen (sårbart). Mot 8791, 8891 och 8991: `400` (härdat, i alla tre lagren). Anropet är `GET` med `Transfer-Encoding:` och `chunked` på nästa rad (obs-fold), kroppen `0` och därefter ett helt anrop efter `/robots.txt`. Kör W7 efter varje ändring av omdirigeringar i `.htaccess` (avsnitt 6, 2026-12-01).

### Ö8 `portalcs.com` är registrerad av någon annan

**Beskrivning.** Av femton liknande domäner är `portalcs.com` registrerad, med namnservrar hos `dns-redirect.com`. Den ser parkerad ut. Den går att använda för e-post eller en falsk sajt i ert namn (ATT&CK T1583.001 Domains, scenario S1). `portalcybersecurity.se` ligger hos Loopia, och den förutsätts vara er. Övriga tretton är lediga: `.nu`, `.eu`, `.net`, `.org`, `.io`, `.dk`, `.no`, `.co`, `portal-cs.se`, `portalcybersecurity.com`, `portalcybersecurity.nu`, `portaics.se` och `porta1cs.se`.

**PoC och återskapa.** NS-fråga per variant (DNS över HTTPS, som för Ö5): ett svar betyder att domänen är registrerad, `NXDOMAIN` att den är ledig. För `portalcs.com` pekar svaret på `dns-redirect.com`. Bevakningen görs på samma sätt, och med Certificate Transparency (Cert Spotter) för certifikat som utfärdas för domänen.

**Åtgärd.** Bevaka `portalcs.com` (DNS och Certificate Transparency), och överväg att registrera de närmaste lediga.

### Övriga kontroller utan anmärkning

| Kontroll | Utfall |
|---|---|
| `npm audit` (ASVS 15.2.1) | 0 sårbarheter i `playwright-core` 1.65.1 |
| PGP-nyckeln (ASVS V11) | Ed25519 med en Curve25519-undernyckel; saknar utgångsdatum (Ö2) |
| Provpaketets namn (ASVS 15.2.4) | `portalcs-prov` finns inte i npm-registret och är märkt `private` |
| Certifikat (ASVS 12.2.2) | Let's Encrypt, giltiga till 2027-01-22 |

---

## Bilaga A: Reproducera

Förutsättningar: `apache2` (Ubuntu-paketet), Python 3, Node 22 eller senare, `playwright-core` med `chromium-headless-shell`, och ett självsignerat certifikat för `portalcs.se`.

Fallgropar och vad som inte behöver göras om står i [Inför nästa granskning](infor-nasta-granskning.md).

Sedan nivå 1 i kodstädningen (efter avsnitt 9) körs allt med ett kommando, som slutar med felkod om något prov avviker:

```sh
sh test/kor.sh --installera   # en gång: låst playwright-core och Chromium
sh test/kor.sh --allt         # sätter PLAYWRIGHT_CORE och startar docs/poc/kor_alla.sh
```

Stegen nedan visar vad kommandot gör, och hur ett enskilt prov körs. `node --import ./docs/poc/natvakt.mjs` behövs inte längre; vakten laddas av skripten själva. Tre skript har bytt namn: `klient.mjs` heter `klientkod.mjs`, `klient2.mjs` heter `policy_och_guide.mjs` och `prioriteringar2.mjs` heter `prioriteringar_tillstand.mjs`; rapportens text använder de nya namnen.

```sh
RIGG=/tmp/rigg          # utanför förrådet
# 1. Dokumentrötter före/efter med planterade filer (se 2.1)
sh docs/poc/forbered.sh $RIGG

# 2. Serverprov
sh docs/poc/rigg.sh start $RIGG
sh docs/poc/server.sh http://127.0.0.1:8790 http://127.0.0.1:8792 http://127.0.0.1:8890   # före
sh docs/poc/server.sh http://127.0.0.1:8791 http://127.0.0.1:8793 http://127.0.0.1:8891   # efter
sh docs/poc/rigg.sh stop $RIGG

# 3. Klientprov och --url lokalt (Apache med TLS för portalcs.se på 127.0.0.1:443)
sudo sh docs/poc/tls.sh start $RIGG
PLAYWRIGHT_CORE=…/playwright-core/index.mjs node --import ./docs/poc/natvakt.mjs docs/poc/klientkod.mjs
SSL_CERT_FILE=$RIGG/cert.pem python3 docs/poc/url_lokalt.py verktyg/kontrollera_publicering.py --url https://portalcs.se
sudo sh docs/poc/tls.sh stop $RIGG

# 3b. Andra omgången (riggen från steg 1–2 igång, byggd med: forbered.sh $RIGG 814de48 DISK)
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8791 $RIGG/nu      # alla moduler
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8891 $RIGG/nu      # bara mod_alias
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8991 $RIGG/nu      # bara mod_rewrite
python3 docs/poc/mutation.py $RIGG                            # cirka fem minuter
node --import ./docs/poc/natvakt.mjs docs/poc/fuzz_ren.mjs HEAD 300000
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/policy_och_guide.mjs   # kräver tls.sh

# 3c. Tredje omgången
python3 docs/poc/kvalitet.py                 # före = 5b90882, efter = HEAD; läser bara git
mkdir -p $RIGG/fore5b && git archive 5b90882 | tar -x -C $RIGG/fore5b
sudo sh docs/poc/tls.sh start $RIGG $RIGG/fore5b                    # serverar den gamla versionen
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/stilavtryck.mjs spara  $RIGG/stil.json
sudo sh docs/poc/tls.sh stop $RIGG
sudo sh docs/poc/tls.sh start $RIGG                                 # serverar arbetskopian
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/stilavtryck.mjs jämför $RIGG/stil.json
sudo sh docs/poc/tls.sh stop $RIGG

# 3d. Fjärde omgången (kräver tls.sh)
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar_tillstand.mjs före  120
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar_tillstand.mjs efter 120
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar_tillstand.mjs efter 250 7
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar.mjs

# 4. Enhetsprov, innehåll och verktyg
node --import ./docs/poc/natvakt.mjs docs/poc/enhet.mjs
sh docs/poc/innehall.sh
sh docs/poc/verktyg.sh /tmp/verktygsprov     # R05, R09 och R10
```

| Fil | Fynd |
|---|---|
| `docs/poc/forbered.sh` | Bygger dokumentrötterna i 2.1 med planterade filer |
| `docs/poc/rigg.sh` | Startar och stoppar de åtta Apache-instanserna |
| `docs/poc/tls.sh` | Apache med TLS för portalcs.se på 127.0.0.1:443; valfri dokumentrot som tredje argument |
| `docs/poc/server.sh` | F01–F22 |
| `docs/poc/wstg.py` | F24–F26 och kontrollerna W1–W9 (avsnitt 10.3 och 11) |
| `docs/poc/fuzz_sokvag.py` | Sökvägsfuzzning: F17–F19 |
| `docs/poc/fuzz_ren.mjs` | Egenskapsprov av `ren()`: K13 |
| `docs/poc/mutation.py` | Mutationsprov av `.htaccess`: F19, F23 |
| `docs/poc/policy_och_guide.mjs` | F20, F21, K13, K14 |
| `docs/poc/klientkod.mjs` | K01, K02, K05–K09, F10, F15, KTRL |
| `docs/poc/enhet.mjs` | K03, K04 |
| `docs/poc/innehall.sh` | K11, K12, R02–R04 |
| `docs/poc/verktyg.sh` | R05, R09, R10, K23 |
| `docs/poc/prioriteringar_tillstand.mjs` | K18–K22: tillståndsrum, signal, markup, datafiler, egenskapsprov, snabba byten, utan JavaScript |
| `docs/poc/prioriteringar.mjs` | Ägarens prov av prioriteringsskissen |
| `docs/poc/kvalitet.py` | R07–R11, K15–K17: räkning före och efter ur git |
| `docs/poc/stilavtryck.mjs` | K15–K17: beräknad stil för varje element, före och efter |
| `docs/poc/natvakt.mjs` | Stoppar Node-anslutningar till annat än 127.0.0.1 |
| `docs/poc/url_lokalt.py` | Kör `--url` mot den lokala servern; stoppar andra värdnamn |

## Bilaga B: Ändrade filer

| Fil | Fynd |
|---|---|
| `.htaccess` | F01, F02, F04–F22, F24–F26, K01 |
| Alla 14 HTML-sidor | F07, F10, K01 (meta-CSP och referrer) |
| `js/main.js` | K02–K08, K13, K17–K20, K22, R11 |
| `js/nis2-regler.js`, `js/situationer.js`, `js/prioriteringar.js` | K09, R12 |
| `index.html` | K11, K16, R02 |
| Fem artiklar | K12 |
| Sex artiklar | R07 |
| `css/style.css` | K15, K16 |
| `integritetspolicy.html`, `sitemap.xml` | R03 |
| `README.md` | R04, R05, R08, K18, R12 |
| `verktyg/kontrollera_publicering.py`, `.githooks/pre-commit` | R05, R06, R09, R10, K23 |
| `.gitignore`, `.gitattributes` | Konfigurationshygien |
