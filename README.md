# Portal Cybersecurity — webbplats

Källkoden till Portal Cybersecuritys publika webbplats: en minimalistisk, statisk
sajt med landningssida, artiklar och integritetspolicy. Byggd i ren HTML, CSS och
JavaScript — utan ramverk, byggsteg, databaser eller externa beroenden.

---

## Tanken bakom sajten

Portal Cybersecurity hjälper små verksamheter att höja sin cybersäkerhet. Då ska
den egna webbplatsen hålla samma standard som råden vi ger. Sajten är därför
byggd utifrån tre principer:

**1. Minimal attackyta.** Ingen backend, inga formulär, inga tredjepartsskript
och noll beroenden. Det som inte finns kan varken angripas, gå sönder eller
läcka. Hela sajten är statiska filer som kan serveras var som helst.

**2. Integritet på riktigt.** Inga kakor, ingen spårning, ingen besöksstatistik.
Typografin använder besökarens egna systemtypsnitt — inga typsnittsfiler laddas
ner över huvud taget, varken från oss eller någon tredje part. Detaljerna finns i
[integritetspolicyn](integritetspolicy.html).

**3. Enkelt att granska.** Sidhuvud, sidfot och artikellistor står direkt i
HTML på varje sida. Skripten bygger ingen markup, så det som syns i källkoden
är det som visas. Färger och typografi styrs av variabler överst i
`css/style.css`.

Designen är medvetet avskalad — mycket luft, få färger, tydlig typografi — för
att signalera samma sak som tjänsterna: ordning, lugn och inga onödiga rörliga
delar.

## Säkerhetsåtgärder i koden

Sajten är härdad enligt principen defense-in-depth, med OWASP Top 10 och
MITRE ATT&CK som utgångspunkt:

| Skydd | Vad det gör |
|---|---|
| Strikt Content-Security-Policy på varje sida | Utgångsläget är `default-src 'none'`; skript, stilar, bilder och manifest får bara laddas från egen domän och allt annat nekas. `connect-src 'none'` stänger fetch, XHR, WebSocket och beacon, alltså de vanliga vägarna att skicka ut data i bakgrunden. Navigering går inte att stänga med CSP, det finns inget direktiv för det som webbläsare implementerar. |
| Trusted Types (`trusted-types 'none'`) | I webbläsare med stöd vägrar DOM ta emot HTML-strängar över huvud taget. Inga policyer får skapas, eftersom skripten aldrig skriver HTML till DOM. |
| Ingen HTML-tolkning av data (`js/main.js`) | Sidhuvud, sidfot och artikellistor står direkt i HTML. Skripten ändrar bara med `textContent`, `setAttribute` och flytt av befintliga element. Fälten i mejlförberedaren rensas från styrtecken och kodas med `encodeURIComponent` innan de hamnar i `mailto:`-länken |
| Testsvit (`test/kor.sh`) | Kör publiceringskontrollen och proven i `docs/poc/`: filkontroller, fuzzning av mejlförberedaren, spärrarna mot en lokal Apache och angrepp mot sidorna i en riktig webbläsare. Slutar med felkod vid avvikelse |
| Låsta beroenden (`test/package-lock.json`) | Sajten har inga. Det enda paketet utifrån, `playwright-core` för proven, är låst till exakt version och kontrollsumma och installeras utan installationsskript. Allt sajten är beroende av står i `docs/beroenden.md` |
| Systemtypsnitt — inga typsnittsfiler | Besökaren laddar ingenting; CSP:n sätter `font-src 'none'` |
| `Referrer-Policy: no-referrer` + clickjacking-spärr | Externa webbplatser får ingen hänvisningsadress; sajten kan inte ramas in |
| Publiceringskontroll (`verktyg/kontrollera_publicering.py`) | Granskar filerna före uppladdning, jämför sedan servern med git fil för fil med SHA-256 och prövar att spärrarna i `.htaccess` verkligen fungerar på servern |
| Låst CSP för allt som inte är en sida | En bild, textfil eller ett skript som öppnas direkt får `default-src 'none'` och `sandbox`. En utbytt SVG kan då inte köra kod i sajtens namn |
| Bara tillåtna filtyper | En fil som finns men inte är en av sajtens nio filtyper (html, css, js, svg, png, ico, txt, xml, webmanifest) ger 404. En kvarglömd `config.json` eller privat nyckel serveras alltså inte, även om spärrlistorna inte känner till den |
| Inga frågesträngar | Sajten läser dem aldrig. De tas bort med en omdirigering, så att spårningsparametrar inte blir kvar i adressfält och historik |
| `.htaccess` | HTTP-säkerhetsheaders (HSTS, `frame-ancestors`, `nosniff` m.m.), endast GET och HEAD, blockering av interna filer, säkerhetskopior och nyckelmaterial samt avstängd kataloglistning — aktiv i produktion på Loopia (Apache 2.4) |
| `.well-known/security.txt` + `SECURITY.md` | Tydlig kanal för att rapportera sårbarheter (RFC 9116) |

Hittar du ett säkerhetsproblem? Se [SECURITY.md](SECURITY.md).

## Struktur

```
├── index.html                     ← Startsidan
├── artiklar.html                  ← Artikelöversikt med kategorifilter
├── integritetspolicy.html         ← Så här behandlar vi dina uppgifter
├── leverantorsinfo.html           ← Information till potentiella kunder/partners
├── sarbarhetsrapportering.html    ← Villkor för att rapportera sårbarheter i webbplatsen
├── css/
│   └── style.css                  ← All design. Varumärkesfärger + typsnitt överst.
├── js/
│   ├── situationer.js             ← Text och fakta till situationspanelerna
│   ├── nis2-regler.js             ← Regler till NIS2-guiden
│   ├── prioriteringar.js          ← Exemplen i "Det viktigaste först"
│   └── main.js                    ← Paneler, NIS2-guide, skiss, mejlförberedare, artikelfilter
├── artiklar/
│   └── *.html                     ← Publicerade artiklar
├── tjanster/
│   └── *.html                     ← En sida per tjänst (tjanster/ leds om till /#tjanster)
├── bilder/                        ← ALLA bilder: logotyper, favicon, ikoner, delningsbild
├── site.webmanifest               ← PWA-manifest (ikonsökvägar pekar in i bilder/)
├── .well-known/security.txt       ← Säkerhetskontakt (RFC 9116)
├── pgp-key.txt                    ← Publik PGP-nyckel för krypterade rapporter
├── .htaccess                      ← Apache-konfiguration: headers, blockeringar, cache
├── 404.html                       ← Egen felsida (rotabsoluta länkar, fungerar på alla djup)
├── robots.txt                     ← Indexeringsregler + pekare till sitemap
├── sitemap.xml                    ← De sidor som ska indexeras — inget annat
├── SECURITY.md                    ← Hur sårbarheter rapporteras (endast repo, laddas ej upp)
├── docs/                          ← Säkerhetsrapport, PoC-skript och beroenden (endast repo)
├── test/                          ← Testsviten: kor.sh och låsta provberoenden (endast repo)
├── .github/workflows/kontroll.yml ← Kör testsviten på GitHub vid varje push (endast repo)
└── verktyg/                       ← Publiceringskontroll (endast repo, laddas ej upp)
```

## Drift

Sajten driftas på **Loopia** (UNIX-plattformen, Apache 2.4) under
**portalcs.se**. Det här repot är enbart versionshantering — GitHub
publicerar ingenting.

Vad sajten är beroende av hos Loopia, i webbläsaren och i proven står i
`docs/beroenden.md`, tillsammans med frågor som ska bekräftas hos Loopia.

`docs/` och `test/` ingår i förrådet men laddas aldrig upp till
webbservern. I `docs/` ligger säkerhetsrapporten
(`docs/sakerhetsrapport.md`), PoC-skripten som rapportens utfall kommer
från (`docs/poc/`) och `docs/infor-nasta-granskning.md`: vad som redan är
provat, vilka metoder som inte ska användas igen och en logg att fylla i vid
nästa granskning. `docs/ramverkskarta.md` visar hur sajten står sig mot varje
ramverk (OWASP, NIST, MITRE m.fl.), punkt för punkt.

Vid uppdatering: kör först testsviten.

```
sh test/kor.sh                  # sekunder; kräver git, Node 22+ och Python 3
sh test/kor.sh --installera     # en gång per miljö: playwright-core och Chromium
sh test/kor.sh --allt           # 10–20 min; även Apache, webbläsare och sudo
```

Det första kommandot granskar filerna och provar mejlförberedaren och
publiceringskontrollen. Det tredje provar dessutom spärrarna i `.htaccess`
mot en lokal Apache och angrepp mot sidorna i headless Chromium
(HTML-injektion, `eval`, exfiltrering, inramning). Inget prov ansluter till
den riktiga portalcs.se. Mer i `test/README.md`.

Ladda sedan upp ändrade filer till `public_html/` via Loopias
filhanterare eller SFTP. Följande ska **inte**
laddas upp: `README.md`, `SECURITY.md`, `.gitignore`, `.gitattributes`, `.editorconfig` och
mapparna `test/`, `docs/`, `verktyg/`, `.githooks/` och `.github/` (`.htaccess` blockerar
dem som skyddsnät om de ändå råkar följa med). Exakt vilka filer som ska upp
skriver verktyget ut: `python3 verktyg/kontrollera_publicering.py --lista`.

Publiceringskontrollen har tre lägen:

```
python3 verktyg/kontrollera_publicering.py --lokalt
python3 verktyg/kontrollera_publicering.py --url https://portalcs.se
python3 verktyg/kontrollera_publicering.py --katalog SÖKVÄG-TILL-NEDLADDAD-KOPIA
```

`--lokalt` körs före uppladdning och gör inga nätverksanrop. Det granskar att
CSP och referrer är identiska på alla sidor och i `.htaccess`, att ingen
inbäddad kod, tredjepartsresurs eller DOM-skrivning har smugit in, att
källkoden saknar dolda tecken, att sitemap stämmer och att `security.txt` inte
håller på att löpa ut.

Det kontrollerar också det som står på flera ställen och måste hållas lika:

| Står på flera ställen | Kontroll |
|---|---|
| Spärrlistorna i `.htaccess`, i mod_rewrite och som reserv i mod_alias | Listorna är identiska |
| Färgerna i `css/style.css` | Varje färg står bara i paletten; varje tema sätter samma variabler |
| Panelernas text i `js/situationer.js` och `index.html`, valet även i ärendelistan | Val, faktum, källa och beskrivning stämmer |
| Åtagandena under Underlag i `index.html` och `leverantorsinfo.html` | Varje åtagande står ordagrant i leverantörsinformationen |
| Standardexemplet i `js/prioriteringar.js` och skissen i `index.html` | Namn, värden, ord, kartans punkter och linjer och statusraden stämmer; varje exempel har fem åtgärder med värden 1–5 i ordning efter effekt och utan två på samma punkt |
| Sidhuvud och sidfot på alla 14 sidor | Identiska, bortsett från sökvägar och startsidans ankarlänkar |
| Delningsmetadata | Varje indexerbar sida har `og:title`, `og:description`, `og:type`, `og:image`, beskrivning och rätt canonical |
| `id` och `name` i HTML mot de namn skripten läser | Inget element skuggar `window.x`, `document.x` eller en datafils globala konstant (DOM clobbering) |

Med `git config core.hooksPath .githooks` körs det automatiskt före varje
incheckning. Kroken gäller bara den egna arbetskopian och kan kringgås, så
GitHub kör dessutom `sh test/kor.sh` vid varje push och förfrågan om
sammanslagning (`.github/workflows/kontroll.yml`). Gör kontrollen obligatorisk
i grenskyddet för `main` på GitHub.

`--url` körs efter uppladdning. Det hämtar varje publik fil över HTTPS,
jämför med git och kontrollerar att säkerhetsheadrarna stämmer med
`.htaccess`. Sedan prövar det spärrarna på den riktiga servern: att dolda
filer ger 404, att POST ger 405, att frågesträngar tas bort och att http leder
till https. Det är ett femtontal ofarliga anrop mot den egna webbplatsen.

`--katalog` jämför en kopia av `public_html` som hämtats via SFTP och är det
som upptäcker en fil som inte ska finnas där. Gör den första kontrollen även mellan uppdateringarna, till
exempel en gång i månaden.

### Märka det som är publicerat

När uppladdningen är klar och `--url` har gett 0 avvikelser märks
incheckningen med en tagg, så att det alltid går att se vilken version som
ligger på servern (NIST SSDF PS.3):

```
git tag -a publicerad-ÅÅÅÅ-MM-DD -m "Publicerad på portalcs.se"
git push origin publicerad-ÅÅÅÅ-MM-DD
```

Publiceras flera versioner samma dag får taggen ett löpnummer
(`publicerad-2026-12-01-2`). Taggen sätts på incheckningen som laddades
upp, inte på en senare. Arbetskopian ska alltså vara ren vid uppladdningen.

## Lägga till en artikel

1. **Kopiera en befintlig artikel** i `artiklar/`, döp om filen och byt
   innehåll, titel, beskrivning, `canonical` och `og:url` (samma adress som
   `canonical`). Sätt `article:published_time` och samma dag i
   `<time datetime>` i artikelhuvudet; vid en större uppdatering även
   `article:modified_time`. Rör inte CSP-raden i `<head>`; den ska vara
   identisk på alla sidor.

   Länka till startsidan med `./` (roten), `../` (artiklar och tjänster)
   eller `/` (felsidan), aldrig till `index.html`: `/index.html` leds om
   till `/`, som är den kanoniska adressen. Publiceringskontrollen larmar.

2. **Lägg till en rad i listorna.** Kopiera ett `<a class="article-row">`-block
   överst i listan i `artiklar.html` och i `index.html` och fyll i länk,
   kategori (`data-kategori`), datum, lästid, rubrik och utdrag. En ny
   kategori behöver också en egen `filter-btn`-knapp i `artiklar.html`.

3. **Lägg till adressen i `sitemap.xml`.**

## Tjänstesidorna

Varje tjänst på startsidan har en egen sida i `tjanster/` med samma
sidhuvud, sidfot och delningsmetadata som artiklarna (`og:type` är
`website`). Startsidans tjänstelista länkar dit, och panelernas länkar till
`#tjanst-…` står kvar. En ny tjänst behöver en rad i listan på startsidan,
en sida i `tjanster/` och en adress i `sitemap.xml`.

## Ändra meny eller sidfot

Sidhuvud och sidfot står i HTML på varje sida. En ändring görs därför på alla
sidor, även `404.html` (som har rotabsoluta sökvägar). Skriv aldrig HTML till
DOM från skript: CSP:n anger `trusted-types 'none'`, så webbläsare med stöd
vägrar. Lägg aldrig `style="..."`-attribut eller inbäddade skript i markup
(CSP:n blockerar dem). Använd klasser i `css/style.css`.

## Mobil och mörkt läge

Sajten har en enda kodbas som anpassar sig efter enheten. Brytpunkterna står
bara i `css/style.css`; skripten läser ingen skärmbredd. Mobilmenyn byter vid
720 px och de flesta rutnät vid 900 px.

Mörkt läge följer enhetens inställning (`prefers-color-scheme`). Det finns
ingen knapp, eftersom ett sparat val skulle kräva lagring i webbläsaren, och
integritetspolicyn säger att ingenting lagras. Logotypen finns i två
varianter, `bilder/logo.svg` och `bilder/logo-dark.svg`, som väljs med
`<picture>` i HTML. Ändras den ena ska den andra följa med.

## Webbläsarstöd och reservbeteende

Sajten förutsätter ingen viss webbläsare. Varje funktion nedan används där
den finns, och sidan fungerar utan den. Det som är provat står i sista
kolumnen; proven körs i Chromium.

| Funktion | Används till | Utan stöd | Provat |
|---|---|---|---|
| JavaScript | Paneler, guide, skiss, mejlförberedare, filter | Panelerna är `<details>` och går att öppna; skissen visar standardexemplet ur HTML; mejlknappen är en vanlig `mailto:`; delar som kräver skript döljs (`.kraver-js`) | `prioriteringar_tillstand.mjs`, del 6 |
| HTTPS och HSTS | Krypterad förbindelse; webbläsaren går direkt till https | Första besöket kan gå över http och omdirigeras av servern | Med stöd: `server.sh` (F01, F16) och `--url`. Utan stöd: inte provat |
| CSP nivå 3 och Trusted Types | Skydd mot inbäddad kod och HTML-skrivning | Skydden gäller inte, men inget i sajten beror på dem | Med stöd: `klientkod.mjs`, KTRL. Utan stöd: inte provat |
| View Transitions | Rörelse när ordningen byts | Ändringen sker direkt, som vid reducerad rörelse; en avbruten övergång ger inget fel | `prioriteringar_tillstand.mjs`, del 4 och 5 |
| `IntersectionObserver` | Menyn markerar aktuell sektion; skissen byter exempel tyst när den inte syns | Ingen markering i menyn; skissen räknas som osynlig tills besökaren rör vid den | Inte provat |
| Unicode-egenskaper i reguljära uttryck (`\p{…}`) | `ren()` i mejlförberedaren | En uppräknad lista för tecken i BMP | `fuzz_ren.mjs` med `RESERV=1` |
| `<canvas>` 2D | Rullberättelsen | Bara texten visas | `klientkod.mjs`, K06 |
| `prefers-reduced-motion` | Ingen rörelse | – | `prioriteringar_tillstand.mjs`, del 4 |

Datafilerna (`js/situationer.js`, `js/nis2-regler.js`, `js/prioriteringar.js`)
har sina formkrav i filhuvudet. Bryter en fil mot dem används HTML-texten i
stället, eller döljs delen; ingen del visar ett halvt eller felaktigt svar.

## Varumärke

Alla färger står en gång, i paletten överst i `css/style.css`: `--ljus-*` för
ljust papper, `--mork-*` för den marinblå pärmen och `--mork-papper-*` för
portalens insida i mörkt läge. Kontrastvärdena står vid varje färg.

Under paletten väljer fem temablock bland färgerna: `:root` och `.pa-papper`
(ljust papper), `.pa-marin` (marinblå pärm) och samma två i mörkt läge. Varje
tema sätter samma tretton variabler (`--bg`, `--ink`, `--btn` …), som resten
av stilmallen använder. Lägg aldrig en färg direkt i en regel; lägg den i
paletten och peka på den. `--lokalt` larmar om en färg utanför paletten eller
ett tema som saknar en variabel.

Samtliga bilder ligger i `bilder/`.
Logotypvarianterna finns i `bilder/`
(`logo.svg` horisontell, `logo-stacked.svg` stående, `logo-icon.svg` enbart
symbolen).


Läggs det till en bild: refereras relativt (`bilder/...` från roten,
`../bilder/...` från en artikel) eller rotabsolut (`/bilder/...`) på felsidan.
Sökvägarna i `site.webmanifest` tolkas relativt manifestets plats i roten,
alltså `bilder/ikon.png` utan inledande snedstreck.

## Underlag till situationspanelerna och NIS2-guiden

Det här avsnittet laddas inte upp (`.htaccess` blockerar `.md`). Här står det
som inte ska synas i de filer besökaren kan läsa.

**Panelernas text och fakta (`js/situationer.js`).** Texterna godkändes av
innehavaren 2026-11-15, och fakta bekräftades av innehavaren samma dag. De är
inte kontrollerade mot källan av någon annan. `gäller_från` saknas för
MCFFS 2026:11 (3 kap. 4 §) och MCFFS 2026:8.

Bekräftat underlag som inte används på sidan ännu:

- 12 % av små företag (1–49 anställda) har märkt ökade kundkrav på
  cybersäkerhet de senaste tolv månaderna (SSF Stöldskyddsföreningen och
  Demoskop, december 2025).
- Slutrapport ska lämnas senast en månad efter incidentanmälan
  (MCFFS 2026:8, 2 kap. 3–6 §§).

**Guidens regler (`js/nis2-regler.js`).** Reglerna jämfördes med källorna av en
AI-assistent 2026-11-15 och bekräftades av innehavaren samma dag. Lagen och
rekommendationen lästes på lagen.nu och EUR-Lex. Tillsynen per sektor
(förordningen 7–9 §§) är återgiven efter en sammanfattning och inte läst i
originaltext. Inte lästa: föreskrifter om ytterligare kriterier för när en
verksamhet omfattas och är väsentlig (troligen MCFFS 2026:1), och uppdelningen
mellan de sex länsstyrelserna.

2026-12-02 ändrades svaren på ägarens begäran. Rubrikerna är hela meningar
("Ni omfattas sannolikt, som viktig verksamhetsutövare") med en kort
förklaring under. Kommuner och regioner svarar "Ni omfattas", väsentlig om
de är stora och annars viktig, i stället för "Behöver bedömas". Statliga
myndigheter svarar "Det beror på vilken myndighet ni är", med lagens
avgränsning. Där svaret är säkert (kommuner och regioner) har utfallet ett eget
förbehåll: "Vilka delar av verksamheten som omfattas behöver ni bedöma själva."
Svar som säger att verksamheten omfattas har en kort lista under rubriken
("Det betyder att ni ska:" och tre punkter), så att svaret går att förstå
utan att jämföra med något annat svar.
Underlaget är cybersäkerhetslagen 3, 8, 9, 12 och 14 §§ i
lagen.nu:s återgivning, inte i SFS. Därför är `verifierad` satt till `false`
och guiden visar en utkastrad, tills innehavaren har stämt av paragraferna mot
SFS 2025:1506 och satt tillbaka `true`.

**Exemplen i "Det viktigaste först" (`js/prioriteringar.js`).** Fem exempel
togs fram av en AI-assistent 2026-11-16 och är inte godkända av innehavaren.
Effekt och kostnad är bedömningar, inte mätvärden. Raderna som återger krav
i lag eller föreskrift lästes i originaltext samma dag: cybersäkerhetslagen
2 kap. 2 och 4–6 §§ (riksdagen.se) samt MCFFS 2026:11, 3 kap. 5 § och
4 kap. 1 § (mcf.se). Lagen kräver ingen certifiering. Övriga rader bygger på
NCSC:s Rekommenderade säkerhetsåtgärder (2022) och brittiska NCSC:s Cyber
Essentials Supply Chain Playbook, båda lästa i original. Exercise in a Box
är bara sedd i sökresultat och utdrag. 2026-12-02 byttes tre rader på ägarens
begäran: rutinen mot fakturabedrägeri blev utbildning mot nätfiske och
bedrägerier (CIS Controls v8 IG1, kontroll 14, och SSF:s siffra i panel 3),
anmälningsrutinen blev "Ta reda på vart ni anmäler och inom vilken tid" (lagen och
dataskyddsförordningen art. 33), och "Köpt övervakning" heter "Övervakning"
som i incidentexemplet. CIS och art. 33 är inte lästa i original vid
ändringen. Ingen källa graderar effekt mot kostnad för just de här
åtgärderna. Alla rader har `verifierad: false` tills innehavaren har gått
igenom dem.

Vilket exempel som visas följer besökarens val på sidan: panel eller ärende
(`från_val`), svaret i NIS2-guiden (ett meddelande inne i `main.js`, inte en
händelse på `document`; det kan inte förfalskas eller avlyssnas som händelse,
men kod som redan körs i sidan når sidan direkt) eller listan
"Exempel för", som låser valet. Ingenting sparas eller skickas.

**Tjänstesidorna (`tjanster/`).** Texterna skrevs av en AI-assistent
2026-11-30 och är inte godkända av innehavaren. Fakta om lag och
föreskrift är hämtade från det som redan står på sidan och i
`js/situationer.js` och `js/nis2-regler.js`, inte lästa i original på nytt.
Uppdateringsrutan i artikeln om cybersäkerhetslagen (samma dag) bygger på
att MCFFS 2026:11 gäller säkerhetsåtgärder och att flera krav gäller från
2026-10-01; ikraftträdandet är inte läst i föreskriftens originaltext.

**Rutan "Pågående incident?" (`index.html`).** När det finns ett avtal med en
partner för akut hjälp ska en rad läggas överst i rutan: "Akut hjälp dygnet
runt via vår partner [PARTNER], [KONTAKTVÄG]." Hänvisningarna till CERT-SE och
IMY ska stå kvar under den.

**Avsnittet Underlag (`index.html`).** De tre åtagandena överst ("30 dagar",
"Utan dröjsmål", "Era kanaler") är ordagranna meningar ur
`leverantorsinfo.html`, och `--lokalt` kontrollerar att de fortfarande står
där. Ändras en text ska den andra följa med. Porträttplatshållaren till höger
väntar på foto, namn, roll och en mening om bakgrund. När det finns uppdrag
som får nämnas läggs en del "Referenser" till bredvid Ramverk och Dokument.

Planerat: en egen incidentsida (`incident.html`). När den finns läggs en länk
sist i rutan: "Mer om vad ni gör vid en incident".
