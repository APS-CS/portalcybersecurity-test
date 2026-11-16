# Säkerhetsgranskning av portalcs.se

| | |
|---|---|
| Objekt | Statisk webbplats portalcs.se: HTML, CSS, JavaScript och `.htaccess` (Apache 2.4) |
| Granskad version | `b851352` (avsnitt 1–6), därefter arbetskopian efter andra omgången (avsnitt 7) |
| Jämförelsepunkter | `814de48` före härdning · `29c7be1` startsidan före sammanslagning · `b48f397` före kodhärdning |
| Datum | 2026-11-16 |
| Metod | Kodgranskning mot OWASP ASVS 4.0.3, OWASP Top 10 2021, OWASP Secure Headers Project, CWE, MITRE ATT&CK och MITRE D3FEND. Varje fynd verifierat med PoC mot koden före och efter åtgärd. |
| Provmiljö | Lokal Apache 2.4.58 (Ubuntu), headless Chromium via `playwright-core` (`chromium_headless_shell-1255`), Node 24, Python 3. Produktionsservern ingår inte. |
| PoC-skript | `docs/poc/` (se [Bilaga A](#bilaga-a-reproducera)) |

---

## 1. Sammanfattning

Webbplatsen saknar backend, formulärmottagning, kakor och tredjepartsresurser. Angreppsytan består av serverkonfigurationen, klientskripten och det som publiceras i dokumentroten. Inget fynd ger kodkörning eller dataläckage utan en förutsättning som angriparen inte styr. De allvarligaste fynden gällde filer som serverades trots att de inte skulle vara publika (F04, F06, F13), och ett ramskydd i JavaScript som inte fungerade (K02).

En andra omgång med fuzzning och mutationsprov hittade nio fynd till, varav flera var luckor i åtgärder som redan rapporterats som klara. De står i [avsnitt 7](#7-tillägg-andra-omgången) och ingår inte i räkningen nedan.

31 fynd: 0 hög, 3 medel, 18 låg, 10 info. 30 är åtgärdade (F01 delvis), och åtgärden är verifierad med PoC eller headerkontroll. F03 är öppet, liksom tre punkter utanför koden (Ö1–Ö3). Dessa kräver åtgärd hos värden eller med den hemliga PGP-nyckeln.

### Fyndöversikt

| ID | Fynd | Allvar | Status |
|---|---|---|---|
| [F01](#f01-hsts-med-kort-giltighetstid) | HSTS med kort giltighetstid | Medel | Delvis åtgärdat |
| [F02](#f02-http-metoder-begränsas-inte) | HTTP-metoder begränsas inte | Låg | Åtgärdat |
| [F03](#f03-trace-besvaras-och-ekar-anropets-headrar) | TRACE besvaras och ekar anropets headrar | Låg | **Öppet** |
| [F04](#f04-säkerhetskopior-arkiv-nycklar-och-php-serveras) | Säkerhetskopior, arkiv, nycklar och PHP serveras | Medel | Åtgärdat |
| [F05](#f05-felkoder-utan-egen-felsida) | Felkoder utan egen felsida | Låg | Åtgärdat |
| [F06](#f06-spärrarna-faller-om-mod_rewrite-saknas) | Spärrarna faller om mod_rewrite saknas | Låg | Åtgärdat |
| [F07](#f07-csp-med-tillåtande-standarddirektiv) | CSP med tillåtande standarddirektiv | Låg | Åtgärdat |
| [F08](#f08-äldre-sökväg-för-securitytxt-saknas) | Äldre sökväg för security.txt saknas | Info | Åtgärdat |
| [F09](#f09-dns-förhämtning-av-externa-länkar) | DNS-förhämtning av externa länkar | Info | Åtgärdat |
| [F10](#f10-hänvisningsadress-skickas-till-externa-webbplatser) | Hänvisningsadress skickas till externa webbplatser | Låg | Åtgärdat |
| [F11](#f11-permissions-policy-ofullständig) | Permissions-Policy ofullständig | Info | Åtgärdat |
| [F12](#f12-origin-agent-cluster-saknas) | Origin-Agent-Cluster saknas | Info | Åtgärdat |
| [F13](#f13-indexphp-kan-ta-över-roten) | `index.php` kan ta över roten | Medel | Åtgärdat |
| [F14](#f14-säkerhetsfiler-kan-visas-ur-gammal-cache) | Säkerhetsfiler kan visas ur gammal cache | Info | Åtgärdat |
| [F15](#f15-filer-som-öppnas-direkt-får-sidornas-csp) | Filer som öppnas direkt får sidornas CSP | Låg | Åtgärdat |
| [F16](#f16-frågesträngar-tas-emot-och-behålls) | Frågesträngar tas emot och behålls | Info | Åtgärdat |
| [K01](#k01-ledigt-trusted-types-policynamn) | Ledigt Trusted Types-policynamn | Låg | Åtgärdat |
| [K02](#k02-ramskyddet-i-javascript-fungerar-inte) | Ramskyddet i JavaScript fungerar inte | Låg | Åtgärdat |
| [K03](#k03-fältrensningen-släpper-igenom-unicode-styrtecken) | Fältrensningen släpper igenom Unicode-styrtecken | Låg | Åtgärdat |
| [K04](#k04-uppslagsobjekt-med-prototyp) | Uppslagsobjekt med prototyp | Info | Åtgärdat |
| [K05](#k05-css-selektor-byggd-av-attributvärde) | CSS-selektor byggd av attributvärde | Låg | Åtgärdat |
| [K06](#k06-ritytan-används-utan-null-kontroll) | Ritytan används utan null-kontroll | Låg | Åtgärdat |
| [K07](#k07-regeldata-används-utan-formkontroll) | Regeldata används utan formkontroll | Låg | Åtgärdat |
| [K08](#k08-ett-fel-i-en-del-stoppar-hela-skriptet) | Ett fel i en del stoppar hela skriptet | Låg | Åtgärdat |
| [K09](#k09-regler-och-lagtext-kan-ändras-efter-laddning) | Regler och lagtext kan ändras efter laddning | Låg | Åtgärdat |
| [K11](#k11-html-kommentar-avslöjar-opublicerad-sida) | HTML-kommentar avslöjar opublicerad sida | Info | Åtgärdat |
| [K12](#k12-externa-länkar-utan-rel) | Externa länkar utan `rel` | Info | Åtgärdat |
| [R02](#r02-inmatning-kan-skickas-till-molnbaserad-stavningskontroll) | Inmatning kan skickas till molnbaserad stavningskontroll | Info | Åtgärdat |
| [R03](#r03-integritetspolicyn-beskriver-sajten-felaktigt) | Integritetspolicyn beskriver sajten felaktigt | Låg | Åtgärdat |
| [R04](#r04-dokumentationen-beskriver-skydd-som-inte-finns) | Dokumentationen beskriver skydd som inte finns | Låg | Åtgärdat |
| [R05](#r05-inget-sätt-att-verifiera-serverns-innehåll) | Inget sätt att verifiera serverns innehåll | Låg | Åtgärdat |
| [Ö1–Ö3](#4-öppna-punkter-utanför-koden) | Signering av security.txt, PGP-nyckelns giltighet, HSTS-nivå | – | **Öppet** |

| [F17–F23, K13, R06](#7-tillägg-andra-omgången) | Andra omgången: fuzzning, egenskapsprov och mutationsprov | 1 medel, 4 låg, 4 info | Åtgärdat |

K10 och R01 finns inte som egna fynd: deras webbläsarprov ingår i F15 respektive F10.

### Allvarsgrad

| Grad | Kriterium |
|---|---|
| Hög | Utnyttjbart utifrån utan förutsättningar och med direkt påverkan på konfidentialitet, riktighet eller tillgänglighet. |
| Medel | Utnyttjbart utifrån om en vanlig driftsituation inträffar (kvarglömd fil, besök på öppet nät). |
| Låg | Kräver en förutsättning som angriparen inte styr (saknad modul, egen kodkörning i sidan) eller har begränsad påverkan. |
| Info | Härdning, hygien eller dokumentation utan känd utnyttjandeväg. |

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
- Node-processen körs med `docs/poc/natvakt.mjs`, som stoppar varje TCP- eller TLS-anslutning till annat än 127.0.0.1. Den sista körningen av samtliga prov gav 0 nätvaktsträffar.

Se [avsnitt 6](#6-avvikelser-under-granskningen) för en avvikelse under utvecklingen av proven.

### 2.3 Begränsningar

- Provmiljön har inte PHP. En `.php`-fil som når hanteraren visas därför som källkod. På ett webbhotell med PHP hade filen körts.
- Webbläsarproven körs bara i Chromium.
- Produktionsserverns modulsättning, `TraceEnable`, `ServerTokens` och eventuell proxy framför Apache är inte provade.

---

## 3. Fynd

### F01 HSTS med kort giltighetstid

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess:95` |
| Ramverk | ASVS 9.1.1, 14.4.5 · OWASP Top 10 A02 · CWE-319 · ATT&CK T1557 · RFC 6797 §11.2 |
| Status | Delvis åtgärdat: 1 dygn → 30 dagar. Rekommenderat värde är ett år, se Ö3. |

**Beskrivning.** `Strict-Transport-Security: max-age=86400` ger skydd i 24 timmar efter senaste besöket. En besökare som återkommer senare och skriver `portalcs.se` utan schema gör först ett okrypterat anrop.

**Scenario.** På ett öppet nät besvarar en angripare det okrypterade anropet (T1557) i stället för serverns 301 och visar en förfalskad sida, till exempel med ändrad kontaktadress eller PGP-nyckel. Med giltig HSTS hade webbläsaren gått direkt till https.

**PoC.** `docs/poc/server.sh`, rad F01.

```
före   F01  Strict-Transport-Security   max-age=86400
efter  F01  Strict-Transport-Security   max-age=2592000
```

**Åtgärd.** `Header always set Strict-Transport-Security "max-age=2592000"`. `includeSubDomains` och `preload` är medvetet utelämnade eftersom subdomäner planeras.

---

### F02 HTTP-metoder begränsas inte

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:136–143` |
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

---

### F04 Säkerhetskopior, arkiv, nycklar och PHP serveras

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess:175` |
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

---

### F05 Felkoder utan egen felsida

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:21–36` |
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

**Åtgärd.** `ErrorDocument 401|406|412|414|415|416|501|503 /404.html`.

---

### F06 Spärrarna faller om mod_rewrite saknas

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:52–55` |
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

---

### F07 CSP med tillåtande standarddirektiv

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:73` och meta-CSP på alla 14 sidor |
| Ramverk | ASVS 14.4.3 · OWASP Top 10 A05 · CWE-693 · D3FEND D3-EAL |

**Beskrivning.** Policyn hade `default-src 'self'` och `base-uri 'self'`. Alla resurstyper som sajten använder har egna direktiv, så `'self'` som standard gjorde ingen nytta. Det släppte däremot igenom resurstyper som inte räknats upp. Ingen sida har `<base>`. `trusted-types portal-html` behandlas i K01.

**PoC.** `docs/poc/server.sh`, rad F07, samt kontrollproven i `klient.mjs` (avsnitt 5.2).

```
före   F07  default-src 'self'  base-uri 'self'  trusted-types portal-html
efter  F07  default-src 'none'  base-uri 'none'  trusted-types 'none'
```

```
KTRL efter <base> till extern domän     stoppat
```

**Åtgärd.** `default-src 'none'`, `base-uri 'none'`, `trusted-types 'none'` i headern och identiskt i meta-taggen på alla sidor (`frame-ancestors` endast i headern). Alla 14 sidor laddar i ljust och mörkt läge utan CSP-brott (avsnitt 5.2).

---

### F08 Äldre sökväg för security.txt saknas

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:51` |
| Ramverk | RFC 9116 §3 |

**PoC.** `docs/poc/server.sh`, rad F08.

```
före   F08  GET /security.txt   404
efter  F08  GET /security.txt   301 https://portalcs.se/.well-known/security.txt
```

**Åtgärd.** `RedirectMatch 301 ^/security\.txt$ https://portalcs.se/.well-known/security.txt`.

---

### F09 DNS-förhämtning av externa länkar

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:87` |
| Ramverk | OWASP Secure Headers Project |

**Beskrivning.** Chromium och Firefox kan slå upp värdnamnen i en sidas externa länkar innan besökaren klickar. Uppslagningen når besökarens DNS-resolver, inte målservern. Det går ändå emot sajtens princip att ingenting kontaktas utan besökarens handling. CSP styr inte DNS-förhämtning.

**PoC.** `docs/poc/server.sh`, rad F09: headern saknades före och är `off` efter. Själva förhämtningen är inte mätt, eftersom provmiljön pekar alla namn till 127.0.0.1.

**Åtgärd.** `Header always set X-DNS-Prefetch-Control "off"`.

---

### F10 Hänvisningsadress skickas till externa webbplatser

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:80` och `<meta name="referrer">` på alla sidor |
| Ramverk | ASVS 14.4.6 · OWASP Secure Headers Project · CWE-200 |

**Beskrivning.** Med `strict-origin-when-cross-origin` får varje extern webbplats som besökaren går vidare till veta att besöket kom från portalcs.se. Sajten har ingen besöksstatistik och ingen användning för hänvisningsadressen.

**PoC.** `docs/poc/server.sh` rad F10 (headern) och `docs/poc/klient.mjs` rad F10 (webbläsaren). Webbläsarprovet klickar på en länk till `www.imy.se` i en artikel. Mottagaren besvaras av Playwright, som registrerar `Referer`-headern; mottagarsidan läser dessutom `document.referrer`. Varianten "bara rel" har den gamla policyn men länkarnas nya `rel="noopener noreferrer"` (K12).

```
F10  före     Referer / document.referrer hos imy.se   https://portalcs.se/ / https://portalcs.se/
F10  bara rel Referer / document.referrer hos imy.se   (ingen) / (ingen)
F10  efter    Referer / document.referrer hos imy.se   (ingen) / (ingen)
```

**Åtgärd.** `Referrer-Policy: no-referrer` i header och meta. `rel="noreferrer"` på länkarna ger samma effekt som ett andra lager.

---

### F11 Permissions-Policy ofullständig

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:81` |
| Ramverk | OWASP Secure Headers Project |

**Beskrivning.** 26 funktioner var avstängda. Bland annat `clipboard-read`, `clipboard-write`, `publickey-credentials-get`, `fullscreen`, `autoplay`, `sync-xhr` och `storage-access` var tillåtna för sidan och för inbäddade ramar.

**PoC.** `docs/poc/server.sh`, rad F11: 26 funktioner före, 41 efter.

**Anmärkning.** Chromium skriver varningar för sju namn den inte känner till: `interest-cohort`, `browsing-topics`, `attribution-reporting`, `join-ad-interest-group`, `run-ad-auction`, `bluetooth` och `web-share`. Okända namn ignoreras; resten av headern gäller. Fem av namnen fanns före åtgärd.

---

### F12 Origin-Agent-Cluster saknas

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:90` |
| Ramverk | HTML Living Standard, origin-keyed agent clusters |

**Beskrivning.** Subdomäner planeras. Utan headern kan sidor på olika subdomäner under portalcs.se hamna i samma process och, via `document.domain`, i samma ursprung.

**PoC.** `docs/poc/server.sh`, rad F12: saknades före, `?1` efter.

---

### F13 `index.php` kan ta över roten

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess:16–18` |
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

---

### F14 Säkerhetsfiler kan visas ur gammal cache

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:203–206` |

**Beskrivning.** `security.txt`, `pgp-key.txt` och `sitemap.xml` fick ingen cacheinstruktion. Webbläsare och mellanliggande cacher får då själva bestämma livslängden, och en ersatt PGP-nyckel eller kontaktadress kan fortsätta visas i gammal version.

**PoC.** `docs/poc/server.sh`, rad F14: ingen `Cache-Control` före, `max-age=0` efter för alla tre.

---

### F15 Filer som öppnas direkt får sidornas CSP

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:106–116` |
| Ramverk | ASVS 14.4.3 · CWE-79, CWE-693 · D3FEND D3-EAL |

**Beskrivning.** En SVG, textfil eller skriptfil som öppnas direkt i adressfältet är ett eget dokument i sajtens ursprung. Den fick sidornas policy, som tillåter skript från egen domän. Ett SVG-dokument kan ladda skript med `<script href>`.

**Scenario.** Förutsätter att angriparen kan placera en fil i dokumentroten. Den som kan det kan oftast även byta `index.html`, så åtgärden skyddar främst mot delvis skrivåtkomst, till exempel en uppladdningsväg som bara tar emot bilder. Allvaret är satt därefter.

**PoC.** `docs/poc/klient.mjs`, rad F15. En planterad `bilder/planterad.svg` med `<script href="/js/planterad.js"/>` öppnas direkt. Skriptet sätter ett attribut på SVG-roten. Headrarna hämtas från den lokala servern: före = headrarna för `index.html`, efter = headrarna för `bilder/logo.svg`.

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

---

### F16 Frågesträngar tas emot och behålls

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:157–164` |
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

---

### K01 Ledigt Trusted Types-policynamn

| | |
|---|---|
| Allvar | Låg |
| Plats | CSP i `.htaccess:73` och alla meta-taggar |
| Ramverk | OWASP Top 10 A03 · CWE-79 · W3C Trusted Types |

**Beskrivning.** CSP:n tillät policynamnet `portal-html`, men ingen kod skapade policyn. Filen `js/partials.js`, som enligt README skapade den, finns inte längre. Det första skript i sidan som anropar `trustedTypes.createPolicy('portal-html', …)` får därmed en policy som släpper igenom godtycklig HTML till `innerHTML`.

**Scenario.** Förutsätter kodkörning i sidan, till exempel en utbytt egen skriptfil eller en framtida egen fil med en sårbarhet. Trusted Types ska då fortfarande stoppa DOM-skrivning av HTML. Med ett ledigt policynamn gör det inte det.

**PoC.** `docs/poc/klient.mjs`, rad K01. Före-varianten återställer `trusted-types portal-html` i både header och meta.

```js
const p = trustedTypes.createPolicy('portal-html', { createHTML: s => s });
el.innerHTML = p.createHTML('<b id="injicerad">markup</b>');
```

```
K01  före   createPolicy('portal-html') + innerHTML   policy skapad, markup skriven till DOM: true
K01  efter  createPolicy('portal-html') + innerHTML   stoppat: TypeError
```

**Åtgärd.** `trusted-types 'none'`. Inga skript använder HTML-sinks, så ingen funktion påverkas.

---

### K02 Ramskyddet i JavaScript fungerar inte

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:10–15` |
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

**PoC.** `docs/poc/klient.mjs`, rad K02. `ond.example` ramar in startsidan. Serverns ramheadrar tas bort i svaret, så att bara skriptets skydd prövas. `main.js` byts mot versionen ur `814de48` respektive HEAD.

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

---

### K03 Fältrensningen släpper igenom Unicode-styrtecken

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:216` (`ren()`) |
| Ramverk | ASVS 5.1.4 · CWE-176, CWE-451 |

**Beskrivning.** Mejlförberedaren bygger en `mailto:`-länk av namn, organisation och telefon. Den gamla `ren()` tog bort U+0000–001F och U+007F och kapade med `slice(0, 120)`.

- **Header-injektion var inte möjlig ens före åtgärd.** Allt kodas med `encodeURIComponent`, och CR/LF togs bort.
- **Riktningsstyrning och osynliga tecken passerade.** U+202E, U+200B, U+2028 och U+0085 hamnade i ämne och brödtext. U+202E i organisationsfältet vänder texten i ämnesraden; U+2028 och U+0085 visas som radbrytning i flera e-postprogram.
- **`slice` räknar UTF-16-enheter och kan klyva ett surrogatpar.** Ett ensamt surrogat får `encodeURIComponent` att kasta `URIError`. Indatahanteraren avbryts då, och länken behåller sitt tidigare värde, så att mejlet inte stämmer med fälten. `maxlength` hindrar inte detta för värden från autofyll eller tillägg.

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
K03  efter  (samtliga fall)                           ?/&: 2, inga styrtecken kvar, inga undantag, "Åsa Öberg" bevarat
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

---

### K04 Uppslagsobjekt med prototyp

| | |
|---|---|
| Allvar | Info |
| Plats | `js/main.js:275` (och motsvarande i tidigare tjänstelista) |
| Ramverk | CWE-1321 |

**Beskrivning.** Objekt indexerade med värden från DOM-attribut (`tjanst[li.dataset.t]`, `lankar[href]`) var vanliga objektliteraler. Nyckeln `__proto__` byter objektets prototyp, och uppslag kan träffa ärvda egenskaper. Nycklarna kommer från sajtens egen markup, så det är inte utnyttjbart i dag.

**PoC.** `docs/poc/enhet.mjs`, rad K04.

```
K04  före   egna nycklar: []              | tjanst.constructor: Object (ärvd) | tjanst.falsk: från prototyp
K04  efter  egna nycklar: ["__proto__"]   | tjanst.constructor: undefined     | tjanst.falsk: undefined
```

**Åtgärd.** `Object.create(null)`.

---

### K05 CSS-selektor byggd av attributvärde

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:54` (`valText`) |
| Ramverk | CWE-20 |

**Beskrivning.** I startsidan från `29c7be1` byggdes en selektor genom strängsammanfogning:

```js
var s = document.querySelector('#' + id + ' .panel-val');   // id = a.dataset.boka
```

Ett värde som inte är en giltig selektor ger `SyntaxError`. Skriptet saknade då felisolering (K08), så hela `main.js` stannade. Värdet kommer från sajtens egen markup; konsekvensen är avbrott, inte injektion.

**PoC.** `docs/poc/klient.mjs`, rad K05. En länk med `data-boka="saknas)"` läggs i sidan. `main.js` från `29c7be1` respektive HEAD.

```
K05  före   undantag: '#saknas) .panel-val' is not a valid selector | guide 0/3, mejl DÖD, årtal DÖTT
K05  efter  undantag: inget                                        | guide 3/3, mejl ok, årtal ok
```

**Åtgärd.**

```js
var panel = document.getElementById(id);
var s = panel && panel.querySelector('.panel-val');
```

---

### K06 Ritytan används utan null-kontroll

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:314` |
| Ramverk | CWE-476 |

**Beskrivning.** `getContext('2d')` returnerar `null` när ritytan inte kan skapas (spärrad av integritetstillägg eller policy, slut på minne). Kontrollen infördes i `js/poc.js` men försvann när rullberättelsen flyttades in i `main.js` vid sammanslagningen (regression).

**PoC.** `docs/poc/klient.mjs`, rad K06. `HTMLCanvasElement.prototype.getContext` returnerar `null`. Årtalet i sidfoten nollställs i HTML före provet, så att det bara kan bli rätt om skriptet sätter det.

```
K06  före   ofångat: Cannot read properties of null (reading 'clearRect') | guide 3/3, mejl ok, årtal DÖTT
K06  efter  inget                                                         | guide 3/3, mejl ok, årtal ok
```

**Åtgärd.** `if (!ctx) { return; }`.

---

### K07 Regeldata används utan formkontroll

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:92` |
| Ramverk | CWE-20, CWE-1287 |

**Beskrivning.** NIS2-guiden läste `NIS2_REGLER` utan att kontrollera formen. En regelfil med saknad eller felaktig lista kastade ett fel, eller kunde ge ett svar utan förbehållstext.

**PoC.** `docs/poc/klient.mjs`, rad K07. `js/nis2-regler.js` byts mot `const NIS2_REGLER = { verifierad: true, sektorer: null };`.

```
K07  före   ofångat: Cannot read properties of null (reading 'forEach') | guide 0/3, mejl DÖD, årtal DÖTT
K07  efter  inget                                                      | guide 0/3, mejl ok, årtal ok
```

**Åtgärd.** Guiden byggs bara om `sektorer`, `storlek` och `utfall` är icke-tomma listor och `förbehåll` är en icke-tom sträng. Annars visas ingen guide.

---

### K08 Ett fel i en del stoppar hela skriptet

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:36` |
| Ramverk | CWE-755 |

**Beskrivning.** `main.js` bestod av sju delar i en gemensam funktion. Ett ofångat fel i en del stoppade alla efterföljande. K05, K06 och K07 visar tre konkreta utlösare.

**PoC.** `docs/poc/klient.mjs`, rad K08. `document.querySelectorAll('details.panel')` kastar ett fel, så att den första delen fallerar.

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

---

### K09 Regler och lagtext kan ändras efter laddning

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/nis2-regler.js:83–90`, `js/situationer.js:65–72` |
| Ramverk | OWASP Top 10 A08 · CWE-471 |

**Beskrivning.** `NIS2_REGLER` och `SITUATIONER` innehåller lagtext, källhänvisningar och regler som avgör vad guiden svarar. De var vanliga, ändringsbara globala objekt.

**Scenario.** Förutsätter annan kod i sidan, till exempel ett webbläsartillägg eller en utbytt egen fil. Den koden kan få guiden att svara "Omfattas inte" och byta förbehållstexten, utan att något syns i källkoden.

**PoC.** `docs/poc/klient.mjs`, rad K09. Efter laddning:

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

---

### K11 HTML-kommentar avslöjar opublicerad sida

| | |
|---|---|
| Allvar | Info |
| Plats | `index.html` (borttagen rad) |
| Ramverk | CWE-615 · ATT&CK T1594 |

**PoC.** `docs/poc/innehall.sh`, rad K11.

```
K11  före   HTML-kommentarer med TODO eller länk   1
            <!-- TODO incidentsida: <p><a href="incident.html">Mer om vad ni gör vid en incident</a></p> -->
K11  efter  HTML-kommentarer med TODO eller länk   0
```

**Åtgärd.** Kommentaren är flyttad till README:s interna avsnitt. `--lokalt` larmar om kommentarer med TODO, FIXME, länkar eller lösenord.

---

### K12 Externa länkar utan `rel`

| | |
|---|---|
| Allvar | Info |
| Plats | 20 länkar i fem artiklar |
| Ramverk | CWE-1022 |

**Beskrivning.** Sidfotens externa länkar hade `rel="noopener noreferrer"`, men 20 länkar i artiklarna saknade det. Ingen av dem har `target="_blank"`, så `window.opener` sätts inte och CWE-1022 gäller inte. Värdet är ett andra lager mot hänvisningsadressen (F10).

**PoC.** `docs/poc/innehall.sh`, rad K12 (20 före, 0 efter, ingen med `target`), och `klient.mjs` rad F10, varianten "bara rel".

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

---

### R04 Dokumentationen beskriver skydd som inte finns

| | |
|---|---|
| Allvar | Låg |
| Plats | `README.md` |
| Ramverk | CWE-1059 |

**Beskrivning.** README beskrev en Trusted Types-policy i `js/partials.js`, artikeldata i `js/articles.js` och en mall i `artiklar/_mall.html`. Ingen av filerna finns. En förvaltare som litar på beskrivningen tror att ett skydd finns som inte gör det (jfr K01).

**PoC.** `docs/poc/innehall.sh`, rad R04.

```
R04  före   README hänvisar till filer som saknas i förrådet   3
R04  före   README påstår Trusted Types-policy i partials.js   1
R04  efter  (båda)                                            0
```

**Åtgärd.** Säkerhetstabellen, strukturen och arbetsgångerna är omskrivna efter den faktiska koden.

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
== --lokalt: ren klon av HEAD
34 filer kontrollerade, 0 avvikelser.
== --lokalt: nio planterade fel
REFERRER  404.html avviker från .htaccess
CSP       artiklar.html avviker från .htaccess
HTML      index.html:476 inbäddat skript
HTML      index.html:476 extern resurs
SVG       bilder/logo.svg <script
CSS       css/style.css url(
JS        js/main.js:430 innerHTML
TECKEN    leverantorsinfo.html:58 dolt tecken U+202E
SITEMAP   finns-inte.html finns inte
SITEMAP   artiklar.html saknas i sitemap.xml
SECURITY  security.txt löper ut om 4 dagar
34 filer kontrollerade, 11 avvikelser.
```

Alla nio planterade fel hittas. Ordet `innerHTML` i en kommentar ger inget falsklarm. `--url` är provat mot den lokala Apache-instansen över HTTPS, inte mot produktion.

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
| Ö3 | HSTS 30 dagar i stället för ett år | Medvetet val i väntan på subdomäner | Höj till `max-age=31536000` när subdomänerna är på plats |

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

Angrepp inifrån sidan (`docs/poc/klient.mjs`, rad KTRL). Proven körs i en vanlig uppgift i sidan (`setTimeout`), eftersom Playwrights `page.evaluate` är undantaget från CSP för `eval`.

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
- `klient.mjs` hämtar nu allt från Node-sidan genom en egen funktion som bara ansluter till 127.0.0.1.
- Alla Node-körningar görs med `docs/poc/natvakt.mjs`, som stoppar anslutningar till annat än 127.0.0.1. Rapportens körning gav 0 träffar.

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
| Plats | `.htaccess:15` |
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

---

### F18 Skriptspärren kringgås med extra sökväg och dubbla ändelser

| | |
|---|---|
| Allvar | Medel |
| Plats | `.htaccess:195–200` |
| Ramverk | ASVS 12.5.1 · OWASP Top 10 A05 · CWE-434, CWE-178 · ATT&CK T1505.003 |

**Beskrivning.** Spärren från F04 matchade bara hur adressen slutar (`\.php$`). Två vägar gick förbi den:

- **Extra sökväg.** `/x.php/a.html` slutar på `.html`. En PHP-hanterare kör ändå `x.php` och lämnar resten som `PATH_INFO`.
- **Dubbla ändelser.** `x.php.jpg` slutar på `.jpg`. Där PHP kopplats med `AddHandler` räcker det att `.php` finns någonstans i filnamnet.

F04 rapporterades som åtgärdat. Luckan fanns kvar tills fuzzningen hittade den.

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

---

### F19 Reservskyddet täckte inte ändelselistan

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:59–61` |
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

---

### F20 Skript kan köras från vilken katalog som helst

| | |
|---|---|
| Allvar | Låg |
| Plats | `.htaccess:114` |
| Ramverk | ASVS 14.4.3 · CWE-829 · D3FEND D3-EAL |

**Beskrivning.** `script-src 'self'` tillåter skript från hela ursprunget. En skriptfil som hamnar bland bilderna eller i roten kan laddas av en sida.

**PoC.** `klient2.mjs`, rad F20. En provsida med sajtens riktiga CSP-headrar laddar samma skript från tre platser.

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

---

### F21 Kakor från värdlagret når besökaren

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:106–107` |
| Ramverk | GDPR art. 5.1 a · lagen om elektronisk kommunikation 9 kap. 28 § |

**Beskrivning.** Integritetspolicyn säger att inga kakor sätts. Sajten sätter inga, men ingenting hindrade en kaka som webbhotellet lägger till, till exempel för lastbalansering.

**PoC.** `server.sh`, rad F21. Riggen lägger till två kakor i serverkonfigurationen.

```
före   F21  Set-Cookie från värdlagret kvar i svaret   2 st
efter  F21  Set-Cookie från värdlagret kvar i svaret   0 st
```

`klient2.mjs`: 0 kakor i webbläsaren efter besök.

**Åtgärd.** `Header always unset Set-Cookie` och `Header unset Set-Cookie`. `--url` larmar om ett svar ändå sätter en kaka. En kaka som läggs till av en proxy framför Apache går inte att ta bort härifrån, men den upptäcks.

---

### F22 Felsvar kan mellanlagras

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:118` |

**PoC.** `server.sh`, rad F22.

```
                                          före        efter
Cache-Control på 404                      (ingen)     no-store
Cache-Control på 405                      max-age=0   no-store
Cache-Control på startsidan               max-age=0   max-age=0
```

**Åtgärd.** `Header always set Cache-Control "no-store" "expr=%{REQUEST_STATUS} >= 400"`.

---

### F23 Verkningslösa `ErrorDocument`-rader

| | |
|---|---|
| Allvar | Info |
| Plats | `.htaccess:30–40` |

**Beskrivning.** Mutationsprovet visade att flera `ErrorDocument`-rader från F05 kunde tas bort utan att något ändrades. Tre av dem kan aldrig ge den egna felsidan:

| Kod | Framkallad med | Svar | Egen felsida | Orsak |
|---|---|---|---|---|
| 412 | `If-Match: "x"` | 412 | Nej | Villkorsheadern följer med till felsidan, som själv ger 412 |
| 414 | Adress på 9 000 tecken | 414 | Nej | Avgörs innan `.htaccess` läses |
| 501 | Metoden `FOO` | 405 | – | 405-regeln hinner före |
| 400 | `GET /%` | 400 | Nej | Avgörs innan `.htaccess` läses |

**Åtgärd.** Raderna för 412, 414 och 501 är borttagna. 400 fanns före granskningen och står kvar. 401, 406, 415 och 503 går inte att framkalla och står kvar som skyddsnät, med en kommentar om att de inte är provade.

---

### K13 Fältrensningen byggde på en uppräknad teckenlista

| | |
|---|---|
| Allvar | Låg |
| Plats | `js/main.js:211–238` |
| Ramverk | ASVS 5.1.4 · CWE-176, CWE-184 |

**Beskrivning.** Åtgärden i K03 räknade upp de osynliga tecken som skulle bort. Egenskapsprovet visade att 133 kodpunkter ändå passerade, bland dem:

- **Taggtecken U+E0001–E007F.** De är osynliga kopior av ASCII och används för att gömma text i meddelanden.
- **U+206A–206F och U+180E.** Formattecken som listan saknade.
- **U+0600–0605 med flera.** Formattecken i arabisk och syrisk skrift.

Funktionen var inte heller idempotent: 793 av 300 000 strängar gav ett annat resultat vid en andra rensning, eftersom kapningen vid 120 tecken kunde lämna ett avslutande mellanslag.

**PoC.** `fuzz_ren.mjs REF 300000`. Se sammandraget ovan. `klient2.mjs`, rad K13, visar samma sak i den riktiga sidan: taggtecken och formattecken i organisationsfältet är borta ur mejllänken, och "AB Öst" är kvar.

**Åtgärd.** Rensningen går på Unicode-kategori: `Cc`, `Zl` och `Zp` blir mellanslag; `Cf` och `Cs` tas bort, utom U+200C och U+200D. Uttrycken byggs med `new RegExp`, så att en webbläsare utan stöd för `\p{…}` faller tillbaka på en uppräknad lista i stället för att sluta läsa hela filen. Reservgrenen täcker BMP och är provad för sig (`RESERV=1`).

---

### R06 Publiceringskontrollen följde symboliska länkar

| | |
|---|---|
| Allvar | Info |
| Plats | `verktyg/kontrollera_publicering.py`, `--katalog` |

**Beskrivning.** `--katalog` läste målet för en symbolisk länk och jämförde dess innehåll. En länk i kopian av webbroten rapporterades som en vanlig fil.

**PoC.**

```
LÄNK      mapp -> /etc
LÄNK      bilder/ny.png -> /etc/passwd
34 filer kontrollerade, 2 avvikelser.
```

---

### Kontroller utan anmärkning

| Prov | Resultat |
|---|---|
| NIS2-guidens alla 171 svarskombinationer (`klient2.mjs`, K14) | Varje svar är ett av de fyra tillåtna och har förbehållstexten. Inget svar är tomt. Fördelning: Behöver bedömas 59, Sannolikt viktig 66, Sannolikt väsentlig 24, Sannolikt inte direkt omfattad 22. |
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

## Bilaga A: Reproducera

Förutsättningar: `apache2` (Ubuntu-paketet), Python 3, Node 22 eller senare, `playwright-core` med `chromium-headless-shell`, och ett självsignerat certifikat för `portalcs.se`.

Fallgropar och vad som inte behöver göras om står i [Inför nästa granskning](infor-nasta-granskning.md).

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
PLAYWRIGHT_CORE=…/playwright-core/index.mjs node --import ./docs/poc/natvakt.mjs docs/poc/klient.mjs
SSL_CERT_FILE=$RIGG/cert.pem python3 docs/poc/url_lokalt.py verktyg/kontrollera_publicering.py --url https://portalcs.se
sudo sh docs/poc/tls.sh stop $RIGG

# 3b. Andra omgången (riggen från steg 1–2 igång, byggd med: forbered.sh $RIGG 814de48 DISK)
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8791 $RIGG/nu      # alla moduler
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8891 $RIGG/nu      # bara mod_alias
python3 docs/poc/fuzz_sokvag.py 127.0.0.1:8991 $RIGG/nu      # bara mod_rewrite
python3 docs/poc/mutation.py $RIGG                            # cirka fem minuter
node --import ./docs/poc/natvakt.mjs docs/poc/fuzz_ren.mjs HEAD 300000
PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/klient2.mjs   # kräver tls.sh

# 4. Enhetsprov, innehåll och verktyg
node --import ./docs/poc/natvakt.mjs docs/poc/enhet.mjs
sh docs/poc/innehall.sh
sh docs/poc/verktyg.sh /tmp/verktygsprov
```

| Fil | Fynd |
|---|---|
| `docs/poc/forbered.sh` | Bygger dokumentrötterna i 2.1 med planterade filer |
| `docs/poc/rigg.sh` | Startar och stoppar de åtta Apache-instanserna |
| `docs/poc/tls.sh` | Apache med TLS för portalcs.se på 127.0.0.1:443 |
| `docs/poc/server.sh` | F01–F22 |
| `docs/poc/fuzz_sokvag.py` | Sökvägsfuzzning: F17–F19 |
| `docs/poc/fuzz_ren.mjs` | Egenskapsprov av `ren()`: K13 |
| `docs/poc/mutation.py` | Mutationsprov av `.htaccess`: F19, F23 |
| `docs/poc/klient2.mjs` | F20, F21, K13, K14 |
| `docs/poc/klient.mjs` | K01, K02, K05–K09, F10, F15, KTRL |
| `docs/poc/enhet.mjs` | K03, K04 |
| `docs/poc/innehall.sh` | K11, K12, R02–R04 |
| `docs/poc/verktyg.sh` | R05 |
| `docs/poc/natvakt.mjs` | Stoppar Node-anslutningar till annat än 127.0.0.1 |
| `docs/poc/url_lokalt.py` | Kör `--url` mot den lokala servern; stoppar andra värdnamn |

## Bilaga B: Ändrade filer

| Fil | Fynd |
|---|---|
| `.htaccess` | F01, F02, F04–F16, K01 |
| Alla 14 HTML-sidor | F07, F10, K01 (meta-CSP och referrer) |
| `js/main.js` | K02–K08 |
| `js/nis2-regler.js`, `js/situationer.js` | K09 |
| `index.html` | K11, R02 |
| Fem artiklar | K12 |
| `integritetspolicy.html`, `sitemap.xml` | R03 |
| `README.md` | R04, R05 |
| `verktyg/kontrollera_publicering.py`, `.githooks/pre-commit` | R05 |
| `.gitignore`, `.gitattributes` | Konfigurationshygien |
