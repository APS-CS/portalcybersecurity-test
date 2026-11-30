# Ramverkskarta

Hur sajten står sig mot varje ramverk som den har granskats mot, punkt för
punkt. Kartan sammanfattar. Belägg, PoC och resonemang står i
`docs/sakerhetsrapport.md` (fynd-ID och avsnitt anges) och
`docs/beroenden.md`. Senast genomgången: 2026-11-30.

Varje nummer och namn är kontrollerat mot källan samma dag: OWASP Top 10:2025
och ASVS 5.0.0 ur förråden `OWASP/Top10` och `OWASP/ASVS` (tagg `v5.0.0`),
WSTG 4.2 ur `OWASP/wstg` (tagg `v4.2`), NIST SP 800-218 (SSDF 1.1) ur NIST:s
PDF, ATT&CK 20.1, ATLAS-data 2026.07 och CAPEC:s förteckning 1000.

| Tecken | Betydelse |
|---|---|
| ✓ | Uppfyllt och provat, eller dokumenterat där kravet gäller dokumentation |
| ◐ | Delvis uppfyllt |
| ✗ | Inte uppfyllt: öppen punkt |
| – | Gäller inte sajten, med skäl |
| ○ | Inte provat, med skäl |

---

## 1. OWASP Top 10:2025

| Kategori | | Läge |
|---|---|---|
| A01 Broken Access Control | ✓ | Sajten har ingen behörighetsstyrning. Det som inte ska nås (förråd, utvecklingsfiler, säkerhetskopior, kataloger, okända ändelser) spärras och är provat med fuzzning och mutation (F04, F06, F18–F20, F25). |
| A02 Security Misconfiguration | ◐ | Headrar, felsidor, metoder, sökvägar och tvetydiga anrop är härdade (F01–F26). TRACE besvaras fortfarande, eftersom bara Loopia kan stänga det (F03). |
| A03 Software Supply Chain Failures | ✓ | Inga körtidsberoenden. Provberoendet är låst med kontrollsumma, actions är låsta till SHA, och Dependabot har en veckas fördröjning. `npm audit` körs i GitHub Actions. |
| A04 Cryptographic Failures | ◐ | HTTPS tvingas, HSTS i ett år och certifikat från Let's Encrypt. TLS-inställningarna hos Loopia är inte provade (ägarens beslut). |
| A05 Injection | ✓ | Ingen indata når servern. I webbläsaren: `textContent`, `trusted-types 'none'`, ingen `eval`, och mejlfälten kodas (K01–K03, K13). |
| A06 Insecure Design | ◐ | Hotmodell med sex scenarier (rapport 10.5). Scenario S1, förfalskad e-post i ert namn, bryts inte förrän DMARC skärps (Ö5). |
| A07 Authentication Failures | – / ◐ | Sajten har inga konton. Kontona som styr den (Loopia, GitHub, Proton) ska ha tvåfaktorsinloggning; för Loopia och Proton är det obekräftat. |
| A08 Software or Data Integrity Failures | ◐ | Servern jämförs med git fil för fil med SHA-256 (R05), och datafilerna formkontrolleras (K19). Incheckningarna är osignerade och `main` saknar grenskydd. |
| A09 Security Logging and Alerting Failures | ◐ | Sajten loggar inget själv; Loopia loggar anropen. Ingenting larmar om innehållet på servern ändras. Jämförelsen med git körs för hand. |
| A10 Mishandling of Exceptional Conditions | ✓ | Varje del av skriptet körs för sig (`modul()`), och datafiler med fel form ger HTML-texten i stället (K08, K19, K20). Att `<IfModule>` faller öppet när en modul saknas är ett medvetet val mot HTTP 500, se 1.1. |

### 1.1 Accepterad risk: `<IfModule>` faller öppet

Allt i `.htaccess` ligger i `<IfModule>`. Saknas en modul fortsätter sajten
utan den delen, i stället för att svara 500. För `mod_headers` betyder det att
HSTS, `frame-ancestors` och de andra headrarna försvinner, men CSP i sidornas
meta-tagg finns kvar. Valet är medvetet: ett fel i Loopias uppsättning ska inte
göra sajten oåtkomlig. Risken hålls nere på tre sätt:

- `--url` jämför varje header med `.htaccess` efter uppladdning.
- Spärrarna har reserv i `mod_alias`, och regeln mot kropp i GET har reserv i `<If>`.
- Riggen provar varje lager för sig.

---

## 2. OWASP ASVS 5.0.0

Kapitel V2, V3 och V16 granskades krav för krav i fjärde omgången (rapport
avsnitt 9). Här står de övriga kapitlen, med de krav som gäller en statisk
sajt. Nivå inom parentes.

| Kapitel | | Läge |
|---|---|---|
| V1 Encoding and Sanitization | ✓ | 1.2.2 (L1) mejllänken kodas med `encodeURIComponent`. 1.3.2 (L1) ingen `eval`, vilket `--lokalt` och CSP kontrollerar. Övriga krav gäller databaser, XML och kommandon, som sajten saknar. |
| V2 Validation and Business Logic | ✓ | Rapport avsnitt 9. |
| V3 Web Frontend Security | ◐ | Rapport avsnitt 9. 3.4.1 (L1) HSTS ett år är uppfyllt; `includeSubDomains` (L2) saknas medvetet. |
| V4 API and Web Service | ✓ | 4.1.1 (L1) rätt `Content-Type` på varje svar: provat för alla 34 publika filer i tre lager (`wstg.py` W8). Övrigt gäller API:er, som sajten saknar. |
| V5 File Handling | – | Inga uppladdningar och inga filer skapade av indata. |
| V6 Authentication, V7 Session Management, V8 Authorization, V9 Self-contained Tokens, V10 OAuth and OIDC | – | Inga konton, sessioner, behörigheter eller token. |
| V11 Cryptography | ✓ | Sajten krypterar inget själv. Publiceringskontrollen använder SHA-256. PGP-nyckeln är Ed25519 med Curve25519 som undernyckel. |
| V12 Secure Communication | ◐ | 12.2.1 (L1) bara HTTPS ✓. 12.2.2 (L1) publikt betrott certifikat ✓ (Let's Encrypt). 12.1.1 (L1) och 12.1.2 (L2) TLS-versioner och chiffer ○: kan bara provas mot produktion. |
| V13 Configuration | ◐ | 13.1.1 (L2) kommunikationsbehov ✓ (`beroenden.md`). 13.1.4 (L3) hemligheter och byte ✓ (`beroenden.md` 6). 13.4.1 (L1) inga förrådsdata ✓. 13.4.3 (L2) ingen kataloglistning ✓. 13.4.4 (L2) TRACE ✗ (F03). 13.4.5 (L2) inga dokumentations- eller övervakningsadresser ✓. 13.4.6 (L3) versionsinformation ◐: `Server: Apache` sätts av Loopia. 13.4.7 (L3) bara tillåtna ändelser ✓ (F25). |
| V14 Data Protection | ✓ | 14.2.1 (L1) inga känsliga data i adresser; frågesträngar tas bort (F16). 14.2.3 (L2) ingen spårning. 14.2.5 (L3) cachen kan inte lura fram en sida som annan filtyp ✓ (F24). 14.3.3 (L2) inget sparas i webbläsaren. |
| V15 Secure Coding and Architecture | ✓ | 15.1.1 (L1) tidsgränser för sårbara beroenden ✓. 15.1.2 (L2) förteckning ✓. 15.2.1 (L1) inga beroenden över tidsgränsen; `npm audit` gav 0. 15.2.3 (L2) inget provmaterial i produktion ✓. 15.2.4 (L3) beroendet hämtas bara från npm-registret, och provpaketet heter inget som finns där. 15.3.6 (L2) skydd mot prototypförorening ✓ (K04). |
| V17 WebRTC | – | Används inte. |

---

## 3. NIST SSDF (SP 800-218)

Version 1.1 gäller. 1.2 (SP 800-218 Rev. 1) är fortfarande ett utkast från
2025-12-17.

| Metod | | Läge |
|---|---|---|
| PO.1 Define Security Requirements for Software Development | ✓ | ASVS-kartläggningen, README och rapportens krav |
| PO.2 Implement Roles and Responsibilities | ◐ | En ägare; sårbarhetskontakt i `SECURITY.md` och `security.txt`. AI-assistentens roll är inte nedskriven. |
| PO.3 Implement Supporting Toolchains | ✓ | `kontrollera_publicering.py`, `test/kor.sh`, GitHub Actions, Dependabot |
| PO.4 Define and Use Criteria for Software Security Checks | ✓ | Varje prov har krav och felkod; tidsgränser i `beroenden.md` |
| PO.5 Implement and Maintain Secure Environments for Software Development | ◐ | Codespaces; nätvakt i proven. Tvåfaktorsinloggning är obekräftad för Loopia och Proton. |
| PS.1 Protect All Forms of Code from Unauthorized Access and Tampering | ◐ | Privat förråd, krok och GitHub Actions. Grenskydd och signerade incheckningar saknas. |
| PS.2 Provide a Mechanism for Verifying Software Release Integrity | ✓ | `--url` och `--katalog` jämför servern med git med SHA-256 |
| PS.3 Archive and Protect Each Software Release | ◐ | Rutinen för taggning finns i README; ingen tagg ännu, eftersom inget har publicerats sedan rutinen kom till |
| PW.1 Design Software to Meet Security Requirements and Mitigate Security Risks | ✓ | Hotmodell (rapport 10.5) |
| PW.2 Review the Software Design to Verify Compliance | ✓ | Sex granskningsomgångar |
| PW.4 Reuse Existing, Well-Secured Software | ✓ | Inga bibliotek; provberoendet låst |
| PW.5 Create Source Code by Adhering to Secure Coding Practices | ✓ | Reglerna i README, och `--lokalt` stoppar inbäddad kod och HTML-skrivning |
| PW.6 Configure the Compilation, Interpreter, and Build Processes | – | Inget byggsteg |
| PW.7 Review and/or Analyze Human-Readable Code | ✓ | Krok, GitHub Actions och granskningarna |
| PW.8 Test Executable Code to Identify Vulnerabilities | ✓ | `test/kor.sh --allt`: fuzzning, mutation och webbläsarprov |
| PW.9 Configure Software to Have Secure Settings by Default | ✓ | `default-src 'none'`, lista över tillåtna ändelser, endast GET och HEAD |
| RV.1 Identify and Confirm Vulnerabilities on an Ongoing Basis | ✓ | `security.txt`, villkor för sårbarhetsrapportering, Dependabot och `npm audit` |
| RV.2 Assess, Prioritize, and Remediate Vulnerabilities | ✓ | Allvarsgrad och tidsgränser |
| RV.3 Analyze Vulnerabilities to Identify Their Root Causes | ✓ | Rapportens avsnitt 6 och fallgroparna i `infor-nasta-granskning.md` |

## 4. NIST SP 800-218A (generativ AI)

Tillägget riktar sig till dem som tar fram AI-modeller. Sajten har ingen
AI-komponent. Utvecklingen görs med en AI-assistent, och där gäller
tilläggets tanke om ursprung och mänsklig granskning:

| Punkt | | Läge |
|---|---|---|
| Mänsklig granskning av AI-skriven kod | ✓ | Allt går genom krok, GitHub Actions och ägarens beslut |
| Ursprung i historiken | ◐ | En del av incheckningarna har `Co-Authored-By` för AI-assistenten. Ägaren har inte beslutat om alla AI-bidrag ska märkas. |
| AI-genererat innehåll på sajten | ✗ | Prioriteringsexemplen är AI-genererade, inte godkända och visas utan utkastmarkering (Ö4) |
| Indirekt promptinjektion via det assistenten läser (ATLAS AML.T0051) | ✓ | Text från webben, filer och artefakter behandlas som data. `--lokalt` stoppar osynliga tecken som kan bära dolda instruktioner. |

## 5. EU:s cyberresiliensakt (CRA, 2024/2847)

– Gäller inte. En webbplats som tillhandahålls som tjänst är ingen produkt
med digitala element som släpps ut på marknaden, och verktygen distribueras
inte. Blir det aktuellt att ge kunder programvara gäller lagen för den
programvaran: rapportering sedan 2026-09-11 och övriga krav från 2027-12-11.

---

## 6. OWASP WSTG 4.2, alla 109 prov

| Prov | | Läge |
|---|---|---|
| **INFO Kunskapsinhämtning** | | |
| INFO-01 Sökmotorer | ○ | Ingen sökning gjord; `robots.txt` och sitemap styr vad som indexeras |
| INFO-02 Webbserverns fingeravtryck | ◐ | `Server: Apache` sätts av Loopia; `X-Powered-By` och `X-Loopia-Node` tas bort |
| INFO-03 Metafiler | ✓ | `robots.txt`, `sitemap.xml` och `security.txt` avslöjar inga dolda sökvägar |
| INFO-04 Applikationer på servern | ✓ | Certificate Transparency: bara `portalcs.se` och `www` |
| INFO-05 Sidinnehåll | ✓ | Kommentarer granskade (K11); dolda tecken kontrolleras av `--lokalt` |
| INFO-06 Ingångar | ✓ | Inga: bara GET och HEAD, inga frågesträngar och inga formulär som skickas |
| INFO-07 Exekveringsvägar | ✓ | Statiska sidor; skriptens tillstånd provat (`prioriteringar_tillstand.mjs`) |
| INFO-08 Ramverk, INFO-09 Applikation | ✓ | Ingen ramverkssignatur, inga genererade filer |
| INFO-10 Arkitektur | ✓ | `beroenden.md` |
| **CONF Konfiguration och driftsättning** | | |
| CONF-01 Nätinfrastruktur | ○ | Loopias ansvar; portskanning av produktion inte beslutad |
| CONF-02 Plattformens konfiguration | ◐ | `.htaccess` provad lager för lager; Loopias globala inställningar okända |
| CONF-03 Filändelser | ✓ | Lista över tillåtna ändelser och spärrlistor (F04, F18, F25) |
| CONF-04 Gamla filer och säkerhetskopior | ✓ | F04, fuzzning, mutation |
| CONF-05 Administrationsgränssnitt | – | Finns inte på sajten; Loopias kundzon ligger på annan domän |
| CONF-06 HTTP-metoder | ◐ | Bara GET och HEAD (F02); TRACE öppet (F03) |
| CONF-07 HSTS | ✓ | Ett år (F01) |
| CONF-08 RIA-korsdomänpolicy | ✓ | `X-Permitted-Cross-Domain-Policies: none`, ingen `crossdomain.xml` |
| CONF-09 Filbehörigheter | ○ | På servern; sätts vid uppladdning hos Loopia |
| CONF-10 Subdomänövertagande | ✓ | Inga subdomäner utöver `www` |
| CONF-11 Molnlagring | – | Används inte |
| **IDNT, ATHN, SESS Identitet, autentisering, sessioner (24 prov)** | – | Inga konton, inloggning, kakor eller sessioner (F21 tar bort kakor från värdlagret). SESS-05 CSRF: inga åtgärder som ändrar något. |
| **ATHZ Behörighet** | | |
| ATHZ-01 Katalogvandring | ✓ | `wstg.py` W6, `fuzz_sokvag.py` |
| ATHZ-02–04 | – | Ingen behörighetsmodell |
| **INPV Indatavalidering** | | |
| INPV-01 Reflekterad XSS, INPV-02 Lagrad XSS | ✓ | Ingen indata speglas av servern; CSP och Trusted Types (K01) |
| INPV-03 Verb tampering | ✓ | F02; `mutation.py` |
| INPV-04 Parameterförorening | – | Frågesträngar tas bort (F16) |
| INPV-05 SQL med underavsnitt, INPV-06 LDAP, INPV-07 XML, INPV-09 XPath, INPV-10 IMAP/SMTP, INPV-12 kommandon, INPV-13 buffertspill och formatsträngar, INPV-18 mallar, INPV-19 SSRF | – | Ingen serverkod som tar emot indata |
| INPV-05.8 Klientsidan | ✓ | Ingen lagring i webbläsaren |
| INPV-08 SSI | – | Ingen indata hamnar i filerna; `.shtml` spärras |
| INPV-11 Kodinjektion, LFI, RFI | ✓ | Skriptändelser spärras var som helst i sökvägen (F18) |
| INPV-14 Inkuberad sårbarhet | – | Inget lagras |
| INPV-15 HTTP-splitting och smuggling | ✓ | `wstg.py` W3 och W7 (F26) |
| INPV-16 Inkommande anrop | – | Ingen backend |
| INPV-17 Host-header | ✓ | `wstg.py` W1 |
| **ERRH Felhantering** | | |
| ERRH-01 Felhantering, ERRH-02 Stackspår | ✓ | Egen felsida för alla koder som går att framkalla (F05, F23) |
| **CRYP Kryptografi** | | |
| CRYP-01 Svag TLS | ○ | Bara mot produktion; ägaren har avböjt |
| CRYP-02 Padding oracle, CRYP-04 Svag kryptering | – | Sajten krypterar inget själv |
| CRYP-03 Okrypterad kanal | ✓ | http leder till https; HSTS |
| **BUSL Affärslogik (9 prov)** | – | Ingen affärslogik och inga uppladdningar |
| **CLNT Klientsidan** | | |
| CLNT-01 DOM-XSS, CLNT-02 JavaScript-körning, CLNT-03 HTML-injektion | ✓ | `klientkod.mjs`; `#val-n` läses mot ett exakt mönster |
| CLNT-04 Omdirigering | ✓ | `wstg.py` W2 |
| CLNT-05 CSS-injektion | ✓ | K05; `style-src 'self'` |
| CLNT-06 Resursmanipulation | ✓ | Inga resurser väljs av adressen |
| CLNT-07 CORS | ✓ | Ingen CORS-header för främmande `Origin` (`wstg.py` W8) |
| CLNT-08 Flash | – | |
| CLNT-09 Clickjacking | ✓ | `frame-ancestors 'none'`, `X-Frame-Options` (K02) |
| CLNT-10 WebSockets | – | `connect-src 'none'` |
| CLNT-11 Web messaging | ✓ | Ingen `postMessage`; delarna talar inuti skriptet (K18) |
| CLNT-12 Lagring i webbläsaren | ✓ | Inget sparas |
| CLNT-13 XSSI | ✓ | Datafilerna innehåller bara publik text; CORP `same-origin` på varje fil (W8) |
| **APIT GraphQL** | – | Inget API |

---

## 7. Angrepps- och testramverk

| Ramverk | Var |
|---|---|
| MITRE ATT&CK 20.1, MITRE ATLAS, MITRE CAPEC | Rapport 10.5 (hotmodell, sex scenarier) och märkningen av proven i `wstg.py` |
| Cyber Kill Chain, Unified Kill Chain, Diamond-modellen | Rapport 10.5 |
| PTES, OSSTMM 3, NIST SP 800-115 | Rapport 10.1 och 10.6: används som mall; produktion, mänsklig och fysisk kanal ingår inte |
| ISSAF | Används inte; underhålls inte längre |
| OWASP MASVS och MASTG | – Ingen mobilapp; `worker-src 'none'` |
| TIBER-EU, TIBER-SE, CBEST, iCAST | – Gäller utpekade finansiella entiteter; scenariotänkandet är lånat |
| CREST | – Ackreditering av testföretag; ett urvalskrav om externt test köps |

## 8. Det som återstår, och vems det är

| Punkt | Ramverk | Vem |
|---|---|---|
| DMARC `p=none` (Ö5) | Top 10 A06, ATT&CK T1566 och T1684.002 | Ägaren, Loopias DNS |
| CAA saknas (Ö6) | ATT&CK T1608.003 | Ägaren, Loopias DNS; posterna står i rapporten 10.4 |
| `portalcs.com` registrerad av annan (Ö8) | ATT&CK T1583.001 | Ägaren: bevaka |
| TRACE (F03), `Server: Apache` | ASVS 13.4.4, 13.4.6 | Loopia |
| TLS-inställningar | ASVS 12.1.1, WSTG-CRYP-01 | Ägarens beslut (avböjt 2026-11-30) |
| Grenskydd, signerade incheckningar | SSDF PS.1, Top 10 A08 | Ägaren, GitHub |
| Larm när innehållet på servern ändras | Top 10 A09 | Ägarens beslut: kräver regelbundna anrop mot produktion |
| Tvåfaktorsinloggning hos Loopia och Proton | SSDF PO.5, Top 10 A07 | Ägaren bekräftar |
| PGP-nyckelns utgångsdatum (Ö2), signerad `security.txt` (Ö1) | ASVS V11, RFC 9116 | Ägaren |
| Utkastmarkering av prioriteringsexemplen (Ö4) | SP 800-218A | Ägaren |
| MTA-STS (Ö7) | ATT&CK T1557 | Avvaktar (ägarens beslut) |
