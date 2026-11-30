# Beroenden

Förteckning över allt sajten, publiceringskontrollen och proven är beroende
av: bibliotek, plattformsfunktioner, verktyg och tjänster. Den svarar mot
ASVS 5.0 kapitel V15 (säker kodning och arkitektur) och OWASP Top 10:2025
A03 (Software Supply Chain Failures).

Genomgången gjordes 2026-11-30 genom att söka igenom alla spårade filer
efter importer, externa adresser, laddade resurser, webbläsar-API:er,
kommandon i skalskript och Apache-direktiv. Uppdatera förteckningen när
något av det tillkommer eller tas bort.

**Sammanfattning.** Webbplatsen har inga bibliotek, ramverk, typsnitt eller
tredjepartsresurser. Den laddar bara egna filer från portalcs.se. Det enda
paketet utifrån är `playwright-core`, och det används bara av proven och
laddas aldrig upp. Det största beroendet är därför webbhotellet: Loopias
Apache-uppsättning bär säkerhetsheadrarna och spärrarna i `.htaccess`.

---

## 1. Webbplatsen i besökarens webbläsare

| Typ | Beroende | Kontroll |
|---|---|---|
| JavaScript-bibliotek | Inga. `js/main.js` och de tre datafilerna är egen kod. | CSP `script-src 'self'` och den andra policyn låser skript till `/js/`. `--lokalt` larmar för inbäddad kod och tredjepartsresurser. |
| CSS-ramverk | Inga. `css/style.css` är egen kod och har inga `url()` eller `@import`. | CSP `style-src 'self'` och `/css/` |
| Typsnitt | Inga filer. Besökarens systemtypsnitt används. | CSP `font-src 'none'` |
| Bilder och ikoner | Bara egna filer i `bilder/`, och SVG-ikoner direkt i HTML | CSP `img-src 'self'` och `/bilder/` |
| CDN, analys, inbäddningar | Inga | CSP `default-src 'none'`, `connect-src 'none'`, `frame-src 'none'` |
| Webbläsarfunktioner | View Transitions, `IntersectionObserver`, `\p{…}` i reguljära uttryck, `<canvas>`, CSP nivå 3, Trusted Types, `prefers-reduced-motion` | Sidan fungerar utan dem. Se README, avsnittet "Webbläsarstöd och reservbeteende". |
| E-post | Kontaktvägen är en `mailto:`-länk till info@portalcs.se. Den fungerar bara om besökaren har ett e-postprogram, och mejlet går genom den e-posttjänst som domänen pekar på. | Inget skickas från sajten själv (`form-action 'none'`). |

### Externa länkar

Sajten länkar till andra webbplatser men laddar ingenting därifrån. De är
därför inga tekniska beroenden. De är ändå en risk: byter en länkad domän
ägare eller innehåll kan en länk från sajten leda till fel ställe.

| Var | Domäner |
|---|---|
| Sidfoten på alla sidor | linkedin.com, facebook.com, instagram.com (`rel="me noopener noreferrer"`) |
| Artiklar och källhänvisningar | ncsc.se, imy.se, riksdagen.se, pts.se, cert.se, iva.se, svt.se, polisen.se, sakerhetskollen.se, cyberportal.mcf.se, ifi.se, pocketsafe.se, anthropic.com, platform.claude.com, github.com, open.spotify.com, youtube.com |

Gå igenom länkarna vid varje granskning. Byt eller ta bort en länk vars
domän har bytt ägare.

---

## 2. Webbhotellet: Loopia

Sajten ligger på Loopias delade webbhotell (UNIX-plattformen, Apache 2.4)
i `public_html/`. Vi styr filerna och `.htaccess` men inte servern. Det
här är vad sajten förutsätter av Loopia, vad som händer om det ändras och
hur det kontrolleras.

### 2.1 Apache och moduler

| Beroende | Används till | Om det saknas eller ändras | Kontroll |
|---|---|---|---|
| Apache 2.4.10 eller senare | `Header … "expr=…"` (inget mellanlagrat felsvar, F22) | Äldre version: raden ger fel och hela sajten svarar 500 | `--url` |
| `AllowOverride` som tillåter `Options`, `FileInfo` och `Indexes` | Att `.htaccess` läses alls | Läses inte: inga headrar eller spärrar. Är ett direktiv förbjudet svarar hela sajten 500. | `--url` |
| PCRE med blickframåt (`(?!…)`, `(?i)`) | Spärren för dolda filer utom `.well-known` | Spärren fungerar inte | `--url`, `fuzz_sokvag.py` |
| `mod_headers` | CSP, HSTS, ramskydd, COOP/COEP/CORP, Permissions-Policy, borttagning av `Set-Cookie` och `X-Loopia-Node` | **Faller öppet.** Allt står i `<IfModule>`, så sajten fortsätter utan headrarna. CSP i sidornas meta-tagg finns kvar, men inte `frame-ancestors`, HSTS eller de andra. | `--url` jämför varje header med `.htaccess` |
| `mod_rewrite` | Endast GET och HEAD, ingen kropp i GET (F26), https, kanoniskt värdnamn, borttagning av frågesträngar, spärrar, lista över tillåtna ändelser (F25) | Spärrarna tas över av reserven i `mod_alias` och regeln mot kropp av `<If>`. Metodspärren, https-tvånget, borttagningen av frågesträngar och listan över tillåtna ändelser har ingen reserv. | `--url`; riggen provar varje lager för sig (`rigg.sh`) |
| `mod_alias` | Rotfallback (favicon m.fl.), reservspärrar | Rotadresserna ger 404; reserven försvinner | `--url` |
| `mod_mime` | `text/plain` för `.txt`, typ för `.webmanifest` | Fel innehållstyp; med `nosniff` kan manifestet då vägras | `--url` |
| Kärnan: `<If>` med uttrycksfunktionerna `req()` och `reqenv()` | Reserv för 400 på GET och HEAD med kropp (F26) när `mod_rewrite` saknas | Är `<If>` förbjudet svarar hela sajten 500 | `wstg.py` W7 mot lagret utan `mod_rewrite`, `mutation.py` |
| Kärnan: `AcceptPathInfo` | Avstängt i `.htaccess`, så att `/index.html/x.css` ger 404 (F24) | Är direktivet förbjudet svarar hela sajten 500; tas raden bort beror skyddet på Loopias standardvärde | `wstg.py` W4, `mutation.py` |
| `mod_dir` | Bara `index.html` som startsida (F13) | En inplanterad `index.php` kan ta över roten | `server.sh` F13 |
| `mod_expires` | HTML, CSS, JS och textfiler kontrolleras mot servern vid varje besök | Längre cachning; gamla versioner kan visas | `server.sh` F14 |
| Komprimering (gzip/Brotli) | Påslagen av Loopia, inte av oss | Större svar, ingen säkerhetspåverkan | – |
| `mod_filter` | **Finns inte hos Loopia.** Använd aldrig `AddOutputFilterByType`: raden ger 500. | – | Kommentaren överst i `.htaccess` |

### 2.2 Plattformen i övrigt

| Beroende | Varför det spelar roll | Kontroll |
|---|---|---|
| TLS-certifikat och förnyelse | HTTPS och HSTS (ett år) förutsätter att certifikatet alltid är giltigt. `.htaccess` släpper igenom `/.well-known/acme-challenge/` över http för förnyelsen. Går förnyelsen fel kan besökare med HSTS inte nå sajten alls förrän det är rättat. | Bevaka utgångsdatum; `--url` misslyckas med ogiltigt certifikat |
| TLS-avslutning | Avslutas TLS i en proxy framför Apache läses `X-Forwarded-Proto`. Regeln förutsätter att proxyn sätter headern och att den inte går att sätta utifrån direkt mot Apache. | `--url` provar att http leder till https |
| `TraceEnable` | TRACE besvaras av Apaches kärna och kan bara stängas av Loopia (F03, öppen) | `--url` rapporterar `PROV TRACE` |
| PHP och andra hanterare | Finns på plattformen. Därför spärras skriptändelser var som helst i sökvägen (F04, F18). | `fuzz_sokvag.py`, `mutation.py` |
| Delad server | Andra kunder på samma maskin. Symboliska länkar följs bara vid samma ägare (F17). | `server.sh` F17 |
| Värdlagrets headrar och kakor | `X-Loopia-Node` och eventuella `Set-Cookie` tas bort (F21) | `--url` |
| Serverloggar | Loopia loggar IP-adress och anrop; beskrivs i integritetspolicyn | Läs om policyn om Loopias villkor ändras |
| Uppladdning | Loopias filhanterare eller SFTP till `public_html/`. Den som kommer åt kontot kan byta vilken fil som helst. | `--url` och `--katalog` jämför servern med git, fil för fil med SHA-256 |

### 2.3 Att bekräfta hos Loopia

Det här går inte att se i koden. Fyll i när det är kontrollerat.

| Fråga | Svar |
|---|---|
| Vem utfärdar certifikatet, och förnyas det automatiskt? | Let's Encrypt (bekräftat av ägaren 2026-11-30). Separata certifikat för `portalcs.se` och `www.portalcs.se`, senast förnyade 2026-10-24, giltiga till 2027-01-22 (Certificate Transparency). CAA-posterna står i rapporten Ö6. |
| Är tvåfaktorsinloggning påslagen för Loopia-kontot (kundzon och SFTP)? | |
| Är domänen portalcs.se registrerad hos Loopia, och är DNS och registrarlås hanterade där? | DNS ligger hos Loopia (`ns1`/`ns2.loopia.se`) med DNSSEC påslaget (läst 2026-11-30). Registrar och registrarlås: att bekräfta. |
| Vilken tjänst tar emot e-post till info@portalcs.se? | Proton Mail (MX), med SPF `-all` och DKIM. DMARC är `p=none` (rapporten Ö5). |
| Kan Loopia stänga av `TraceEnable` (F03)? | |
| Hur länge sparas serverloggarna? | |

---

## 3. Publiceringskontroll och pre-commit-krok

`verktyg/kontrollera_publicering.py` och `.githooks/pre-commit` använder
bara Python 3:s standardbibliotek och git. Inga paket installeras.

| Beroende | Moduler eller kommandon |
|---|---|
| Python 3 | `argparse`, `datetime`, `hashlib`, `os`, `re`, `subprocess`, `sys`, `unicodedata`, `urllib.request`, `urllib.error` |
| git | `git ls-files`, `git status` |
| Nätverk | Bara i `--url`: HTTPS mot den adress som anges, med systemets certifikatlager |

---

## 4. Testsviten och proven

| Beroende | Version | Varifrån | Kontroll |
|---|---|---|---|
| `playwright-core` | **1.65.1**, låst | npm-registret | `test/package-lock.json` anger version och kontrollsumma (`integrity`). `npm ci` installerar exakt den och vägrar om summan inte stämmer. Paketet har inga egna beroenden. Installationsskript körs aldrig (`test/.npmrc`). |
| `chromium-headless-shell` | Följer av `playwright-core` | Laddas ned av `playwright-core install` från Playwrights servrar | Versionen bestäms av paketversionen. Webbläsaren läggs i `test/webblasare/`, som git ignorerar. |
| Node.js | 22 eller senare | Systemet | Kontrolleras av `kor_alla.sh`. Bara inbyggda moduler: `node:child_process`, `node:fs`, `node:https`, `node:net`. |
| Python 3 | – | Systemet | Bara standardbiblioteket; i proven även `http.client`, `socket`, `runpy` och `collections` |
| Apache 2.4 | 2.4.58 i provmiljön | Ubuntus paket `apache2` | Moduler som laddas: `mpm_event`, `authz_core`, `mime`, `dir`, `alias`, `rewrite`, `headers`, `expires`, `autoindex`; för TLS även `ssl` och `socache_shmcb` |
| Kommandon | – | Systemet | `sh`, `git`, `curl`, `openssl`, `sudo`, `tar`, `mktemp`, `xargs`, `sed`, `grep`, `tail`, `tee`, `wc`, `date`, `kill`, `chown` |

Proven ansluter bara till 127.0.0.1. Nätvakten (`docs/poc/natvakt.mjs`)
stoppar annan trafik från Node.

### Tidsgränser för sårbara beroenden (ASVS 5.0 15.1.1)

Sajten har inga körtidsberoenden. Gränserna gäller provmiljön och
GitHub Actions, som kan påverka vad som checkas in.

| Allvar enligt rådgivningen (GitHub Advisory, npm audit) | Åtgärdat inom |
|---|---|
| Kritisk eller hög, och sårbarheten nås i vår användning | 7 dagar |
| Kritisk eller hög, men nås inte | 30 dagar |
| Medel eller låg | Vid nästa granskning, dock inom 90 dagar |
| Ingen känd sårbarhet, men ny version finns | Vid nästa granskning |

Dependabot (`.github/dependabot.yml`) föreslår uppdateringar av
`playwright-core` och de tre actions varje vecka, med en veckas fördröjning
efter att en version släppts. `npm audit` körs i GitHub Actions vid varje
push och stoppar vid en känd sårbarhet. Sårbarheter i Loopias plattform
åtgärdar Loopia.

### Byta version av `playwright-core`

1. Vänta minst en vecka efter att en version släppts. Ett kapat paket
   upptäcks och dras ofta tillbaka inom några dagar.
2. Kontrollera att den nya versionen fortfarande saknar beroenden och
   installationsskript: `npm view playwright-core@VERSION dependencies scripts`.
3. Ändra versionen i `test/package.json` och kör
   `npm install --package-lock-only --prefix test`.
4. Läs ändringen i `test/package-lock.json`: bara versionen, adressen och
   kontrollsumman ska ändras.
5. `sh test/kor.sh --installera` och sedan `sh test/kor.sh --allt`.
6. Ändra versionen i tabellen ovan.

---

## 5. Tjänster runt koden

| Tjänst | Används till | Om den komprometteras |
|---|---|---|
| GitHub (`APS-CS/portalcybersecurity-test`) | Versionshantering. Publicerar ingenting. | Ändrad kod kan följa med vid nästa uppladdning. Skydd: grenskydd, signerade incheckningar och tvåfaktorsinloggning (SSDF PS.1), och att `--url` jämför servern med git. |
| GitHub Actions (`.github/workflows/kontroll.yml`) | Kör `sh test/kor.sh` vid varje push och förfrågan om sammanslagning, på `ubuntu-24.04` med Node 24 och Python 3.14 | Flödet har bara läsrätt (`contents: read`) och sparar inga inloggningsuppgifter. Varje action är låst till en incheckning: `actions/checkout` v7.0.1, `actions/setup-node` v7.1.0, `actions/setup-python` v7.1.0. Byt version på samma sätt som `playwright-core`. |
| npm-registret | `playwright-core` för proven | Fångas av kontrollsumman i låsfilen |
| Playwrights nedladdningsservrar | Chromium för proven | Påverkar provmiljön, inte sajten |
| Ubuntus paketförråd | `apache2` för provriggen | Påverkar provmiljön, inte sajten |
| GitHub Codespaces | Utvecklings- och provmiljö | Samma som GitHub ovan |
| PGP-nyckeln (`pgp-key.txt`) | Krypterade sårbarhetsrapporter | Den hemliga nyckeln finns bara hos ägaren. Saknar utgångsdatum (Ö2). |


## 6. Hemligheter och byte (ASVS 5.0 13.1.4)

Sajten har inga hemligheter i koden eller på servern. Säkerheten vilar i
stället på kontona som styr den. Byte sker alltid vid misstanke om
läcka, när någon med åtkomst slutar, och enligt tabellen.

| Hemlighet | Vad den styr | Skydd | Byte |
|---|---|---|---|
| Inloggning till Loopias kundzon | Webbhotell, DNS (DNSSEC, CAA, DMARC), domän | Lösenordshanterare; tvåfaktorsinloggning att bekräfta (2.3) | Vid misstanke |
| SFTP-uppgifter hos Loopia | Allt i `public_html/` | Lösenordshanterare. Ligger aldrig i förrådet (`.gitignore`: `sftp.json`, `.ftpconfig`) | Årligen och vid misstanke |
| GitHub-kontot | Koden och GitHub Actions | Tvåfaktorsinloggning; grenskydd ej inställt | Vid misstanke |
| Proton-kontot | E-post till info@portalcs.se, DKIM-nycklarna | Tvåfaktorsinloggning att bekräfta | Vid misstanke. DKIM-nycklarna byter Proton. |
| Hemlig PGP-nyckel (Ed25519, `E116 9327 … BB13 7563`) | Krypterade rapporter, signering av `security.txt` | Bara hos ägaren | Saknar utgångsdatum (Ö2). Sätt två år och förläng före utgång. |

Ingen av dem finns i förrådet. `--lokalt` och `.gitignore` stoppar de
vanligaste filtyperna för nyckelmaterial.
