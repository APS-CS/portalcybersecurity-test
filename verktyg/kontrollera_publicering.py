#!/usr/bin/env python3
"""Kontrollerar att det publicerade är detsamma som det som ligger i git.

Tre lägen, alla utan andra beroenden än Python 3 och git:

  python3 verktyg/kontrollera_publicering.py --lokalt
      Granskar filerna i förrådet före uppladdning: att CSP och
      referrer är identiska på alla sidor och i .htaccess, att ingen
      inbäddad kod, tredjepartsresurs eller farlig DOM-skrivning har
      smugit in, att källkoden saknar dolda tecken, att sitemap
      stämmer och att security.txt inte håller på att löpa ut.
      Gör inga nätverksanrop.

  python3 verktyg/kontrollera_publicering.py --katalog SÖKVÄG
      Jämför en nedladdad kopia av public_html (hämtad via SFTP) med
      förrådet, fil för fil med SHA-256. Rapporterar ändrade filer,
      saknade filer och filer som finns på servern men inte i git.
      Det sista är det viktiga: så syns en inplanterad fil.

  python3 verktyg/kontrollera_publicering.py --url https://portalcs.se
      Hämtar varje publik fil över HTTPS och jämför med förrådet.
      Kontrollerar också att säkerhetsheadrarna i svaret stämmer med
      .htaccess och prövar att spärrarna verkligen fungerar på
      servern: att dolda filer ger 404, att POST ger 405, att
      frågesträngar tas bort och att http leder till https. Ser inte
      filer som inte finns i git och kan inte hämta .htaccess (den är
      spärrad), så läget ersätter inte --katalog.

Verktyget ändrar ingenting, varken lokalt eller på servern. Läget
--url gör en hämtning per publik fil och ett femtontal prov mot den
angivna adressen och kontaktar ingenting annat. Proven är ofarliga
(de begär adresser som ska vara spärrade och skickar en tom POST).
Kör det bara mot den egna webbplatsen.

Slutkod 0 betyder att allt stämmer, 1 att något avviker.
"""

import argparse
import datetime
import hashlib
import os
import re
import subprocess
import sys
import unicodedata
import urllib.error
import urllib.request

ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Spåras i git men ska inte finnas på servern.
EJ_PUBLICERAT = ('README.md', 'SECURITY.md', '.gitignore', '.gitattributes', '.editorconfig')
EJ_PUBLICERADE_MAPPAR = ('verktyg/', 'test/', 'docs/', '.githooks/', '.github/')

# Headrar som ska finnas i varje svar. Värdet jämförs mot .htaccess.
HEADRAR = (
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
    'Cross-Origin-Embedder-Policy',
)


def git(*argument):
    return subprocess.run(('git', '-C', ROT) + argument, check=True,
                          capture_output=True, text=True).stdout


def publika_filer():
    filer = []
    for namn in git('ls-files', '-z').split('\0'):
        if not namn or namn in EJ_PUBLICERAT or namn.startswith(EJ_PUBLICERADE_MAPPAR):
            continue
        filer.append(namn)
    return sorted(filer)


def summa(data):
    return hashlib.sha256(data).hexdigest()


def lokal_summa(namn):
    with open(os.path.join(ROT, namn), 'rb') as f:
        return summa(f.read())


def kontrollera_katalog(katalog, filer):
    fel = []
    katalog = os.path.abspath(katalog)
    vantade = set(filer)
    for namn in filer:
        sokvag = os.path.join(katalog, namn)
        if os.path.islink(sokvag):
            continue   # rapporteras som LÄNK nedan
        if not os.path.isfile(sokvag):
            fel.append('SAKNAS    ' + namn)
            continue
        with open(sokvag, 'rb') as f:
            if summa(f.read()) != lokal_summa(namn):
                fel.append('ÄNDRAD    ' + namn)
    for mapp, undermappar, namnlista in os.walk(katalog, followlinks=False):
        for namn in namnlista + undermappar:
            hel = os.path.join(mapp, namn)
            rel = os.path.relpath(hel, katalog).replace(os.sep, '/')
            # En symbolisk länk hör aldrig hemma i webbroten: den kan peka på
            # vilken fil som helst och serveras under ett oskyldigt namn.
            if os.path.islink(hel):
                fel.append('LÄNK      %s -> %s' % (rel, os.readlink(hel)))
            elif os.path.isdir(hel):
                continue
            elif rel not in vantade:
                fel.append('OVÄNTAD   ' + rel)
    return fel


class IngenOmdirigering(urllib.request.HTTPRedirectHandler):
    """En omdirigering är en avvikelse och ska synas, inte följas."""

    def redirect_request(self, *argument, **nyckelord):
        return None


def hamta(oppnare, adress):
    begaran = urllib.request.Request(adress, headers={
        'User-Agent': 'publiceringskontroll',
        'Accept-Encoding': 'identity',
    })
    with oppnare.open(begaran, timeout=20) as svar:
        return svar.read(), svar.headers


def vantade_headrar():
    with open(os.path.join(ROT, '.htaccess'), encoding='utf-8') as f:
        text = f.read()
    vantat = {}
    for namn in HEADRAR:
        m = re.search(r'^\s*Header always set ' + re.escape(namn) + r' "([^"]*)"\s*$', text, re.M)
        if m:
            vantat[namn] = m.group(1)
    return vantat


def kontrollera_url(bas, filer):
    if not bas.startswith('https://') and not bas.startswith('http://127.0.0.1') \
            and not bas.startswith('http://localhost'):
        return ['FEL       adressen måste börja med https://']
    bas = bas.rstrip('/')
    oppnare = urllib.request.build_opener(IngenOmdirigering)
    fel = []
    startsidans_headrar = None
    for namn in filer:
        if namn == '.htaccess':
            continue   # spärrad på servern, kontrolleras med --katalog
        # Startsidan har bara adressen / (canonical); /index.html leds om dit.
        sokvag = '' if namn == 'index.html' else namn
        try:
            data, headrar = hamta(oppnare, bas + '/' + sokvag)
        except urllib.error.HTTPError as e:
            fel.append('HTTP %d  %s' % (e.code, namn))
            continue
        except (urllib.error.URLError, OSError) as e:
            fel.append('FEL       %s (%s)' % (namn, e))
            continue
        if summa(data) != lokal_summa(namn):
            fel.append('ÄNDRAD    ' + namn)
        if namn == 'index.html':
            startsidans_headrar = headrar
    if startsidans_headrar is not None:
        for namn, varde in vantade_headrar().items():
            faktiskt = startsidans_headrar.get(namn)
            if faktiskt is None:
                fel.append('HEADER    %s saknas i svaret' % namn)
            elif faktiskt.strip() != varde:
                fel.append('HEADER    %s avviker från .htaccess' % namn)
        # Andra policyn, som låser skript, stilmallar och bilder till sina kataloger.
        policyer = startsidans_headrar.get_all('Content-Security-Policy') or []
        if not any('script-src https://portalcs.se/js/' in p for p in policyer):
            fel.append('HEADER    den andra CSP-policyn (kataloglåsningen) saknas i svaret')
        # Integritetspolicyn lovar att inga kakor sätts.
        if startsidans_headrar.get_all('Set-Cookie'):
            fel.append('KAKA      svaret sätter en kaka: %s'
                       % startsidans_headrar.get('Set-Cookie').split(';')[0].split('=')[0])
    return fel


def prov(oppnare, bas, metod, sokvag):
    """Ett enskilt prov. Returnerar (statuskod, headrar), utan att följa omdirigeringar."""
    begaran = urllib.request.Request(bas + sokvag, method=metod, headers={
        'User-Agent': 'publiceringskontroll',
        'Accept-Encoding': 'identity',
    })
    try:
        with oppnare.open(begaran, timeout=20) as svar:
            return svar.status, svar.headers
    except urllib.error.HTTPError as e:
        return e.code, e.headers
    except (urllib.error.URLError, OSError) as e:
        return None, {'fel': str(e)}


def prova_sparrar(bas):
    """Prövar att reglerna i .htaccess gör det de ska på den riktiga servern."""
    bas = bas.rstrip('/')
    oppnare = urllib.request.build_opener(IngenOmdirigering)
    fel = []

    def vanta(metod, sokvag, kod, mal=None, grund=bas):
        status, headrar = prov(oppnare, grund, metod, sokvag)
        etikett = '%s %s%s' % (metod, grund if grund != bas else '', sokvag)
        if status != kod:
            fel.append('PROV      %s gav %s, väntat %d' % (etikett, status, kod))
        elif mal is not None and headrar.get('Location') != mal:
            fel.append('PROV      %s leder till %s, väntat %s'
                       % (etikett, headrar.get('Location'), mal))
        return headrar

    # Sådant som aldrig ska gå att hämta.
    for sokvag in ('/.git/HEAD', '/.git/config', '/.htaccess', '/.env', '/README.md',
                   '/SECURITY.md', '/verktyg/kontrollera_publicering.py', '/docs/sakerhetsrapport.md',
                   '/index.html~', '/index.html.bak', '/index.php', '/index.php/a.html',
                   '/bild.php.png', '/js/', '/artiklar/x/'):
        vanta('GET', sokvag, 404)
    # Endast GET och HEAD.
    vanta('POST', '/', 405)
    vanta('HEAD', '/', 200)
    # TRACE besvaras av Apaches kärna innan .htaccess läses och går inte
    # att stänga där. Ger provet 200 är det webbhotellet som måste sätta
    # TraceEnable Off.
    status, _ = prov(oppnare, bas, 'TRACE', '/')
    if status == 200:
        fel.append('PROV      TRACE / gav 200: TraceEnable är på hos webbhotellet '
                   '(går inte att stänga i .htaccess)')
    # Frågesträngar tas bort, gamla sökvägen för security.txt pekas om.
    vanta('GET', '/?fbclid=prov', 301, bas + '/')
    vanta('GET', '/security.txt', 301, bas + '/.well-known/security.txt')
    # Startsidan har en enda adress, och tjanster/ saknar egen översikt.
    vanta('GET', '/index.html', 301, bas + '/')
    vanta('GET', '/tjanster/', 301, bas + '/#tjanster')
    # Okrypterat besök leder till https.
    if bas.startswith('https://'):
        vanta('GET', '/', 301, bas + '/', grund='http://' + bas[len('https://'):])
    # Det som inte är en sida får den låsta policyn.
    headrar = vanta('GET', '/bilder/logo.svg', 200)
    if 'sandbox' not in (headrar.get('Content-Security-Policy') or ''):
        fel.append('PROV      /bilder/logo.svg saknar låst CSP (sandbox)')
    # Felsidan ska vara den egna och bära samma headrar.
    headrar = vanta('GET', '/finns-inte-' + 'x' * 8, 404)
    if not headrar.get('Content-Security-Policy'):
        fel.append('PROV      felsidan saknar Content-Security-Policy')
    if 'no-store' not in (headrar.get('Cache-Control') or ''):
        fel.append('PROV      felsvar saknar Cache-Control: no-store')
    # Inga versionsuppgifter i svaret.
    for namn in ('Server', 'X-Powered-By', 'Via'):
        varde = headrar.get(namn)
        if varde and re.search(r'\d', varde):
            fel.append('LÄCKER    %s: %s' % (namn, varde))
    return fel


# ---------- Lokal granskning före uppladdning ----------

def dolt_tecken(c):
    """Osynliga tecken och styrtecken, efter Unicode-kategori i stället för
    en uppräknad lista: Cc (styrtecken utom tab och radslut), Cf (format,
    bland annat riktningsstyrning och taggtecken), Zl, Zp, Cs och Co."""
    if c in '\t\n\r':
        return False
    return unicodedata.category(c) in ('Cc', 'Cf', 'Zl', 'Zp', 'Cs', 'Co')


FARLIGT_I_HTML = (
    (r'<script(?![^>]*\ssrc=)[^>]*>', 'inbäddat skript'),
    (r'<style[\s>]', 'inbäddad stilmall'),
    (r'\sstyle\s*=', 'style-attribut'),
    (r'<[a-z][^>]*\son[a-z]+\s*=', 'händelseattribut'),
    (r'(?:href|src|action)\s*=\s*["\']?\s*(?:javascript|data|vbscript):', 'farligt länkschema'),
    (r'<(?:base|iframe|object|embed|form|frame|applet)[\s>]', 'otillåtet element'),
    (r'<(?:script|img|source|link(?![^>]*rel="canonical"))[^>]*(?:src|href|srcset)="(?:https?:)?//', 'extern resurs'),
    (r'(?:href|src)="http://', 'okrypterad länk'),
    (r'<a\s(?=[^>]*target="_blank")(?![^>]*rel="[^"]*noopener)[^>]*>', 'target=_blank utan noopener'),
    (r'<meta[^>]*http-equiv="refresh"', 'meta refresh'),
    (r'<!--(?:(?!-->).)*(?:TODO|FIXME|href=|src=|lösenord|password)', 'kommentar som läcker intern uppgift'),
)

FARLIGT_I_JS = (
    r'\binnerHTML\b', r'\bouterHTML\b', r'insertAdjacentHTML', r'document\.write',
    r'\beval\s*\(', r'new\s+Function\b', r'setTimeout\s*\(\s*["\'`]',
    r'\bfetch\s*\(', r'XMLHttpRequest', r'WebSocket', r'sendBeacon', r'EventSource',
    r'localStorage', r'sessionStorage', r'indexedDB', r'document\.cookie',
    r'\bimport\s*\(', r'createContextualFragment', r'srcdoc', r'trustedTypes',
)

# Färgvariablerna som varje tema i css/style.css ska sätta.
TEMAVARIABLER = ('bg', 'bg-alt', 'surface', 'ink', 'ink-2', 'link', 'accent', 'mark',
                 'line', 'rule', 'btn', 'btn-hover', 'btn-ink')

# Delningsmetadata som varje indexerbar sida ska ha.
METADATA = (
    ('og:title', r'<meta property="og:title" content="[^"]+">'),
    ('og:description', r'<meta property="og:description" content="[^"]+">'),
    ('og:type', r'<meta property="og:type" content="(?:website|article)">'),
    ('og:image', r'<meta property="og:image" content="https://portalcs\.se/bilder/[^"]+">'),
    ('description', r'<meta name="description" content="[^"]+">'),
    ('canonical', r'<link rel="canonical" href="https://portalcs\.se/[^"]*">'),
    ('og:url', r'<meta property="og:url" content="https://portalcs\.se/[^"]*">'),
    ('og:site_name', r'<meta property="og:site_name" content="Portal Cybersecurity">'),
    ('og:locale', r'<meta property="og:locale" content="sv_SE">'),
    ('twitter:card', r'<meta name="twitter:card" content="summary_large_image">'),
)


def las(namn):
    with open(os.path.join(ROT, namn), encoding='utf-8') as f:
        return f.read()


def radnummer(text, pos):
    return text.count('\n', 0, pos) + 1


class Lokalt:
    """Det som alla lokala kontroller läser, inläst en gång."""

    def __init__(self, filer):
        self.filer = filer
        self.sidor = [f for f in filer if f.endswith('.html')]
        self.htaccess = las('.htaccess')

    def header(self, namn):
        m = re.search(r'^\s*Header always set ' + namn + r' "([^"]*)"', self.htaccess, re.M)
        return m.group(1) if m else None

    def indexerbara(self):
        for namn in self.sidor:
            if namn == '404.html' or re.search(r'<meta name="robots" content="[^"]*noindex', las(namn)):
                continue
            yield namn


# ---------- Säkerhet ----------

def csp_och_referrer(lok):
    """CSP och referrer: en enda variant, och samma som i headern."""
    fel = []
    csp = (lok.header('Content-Security-Policy') or '').replace(" frame-ancestors 'none';", '')
    for namn in lok.sidor:
        text = las(namn)
        huvud = text[:text.find('</head>')]
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', huvud)
        if not m:
            fel.append('CSP       %s saknar meta-CSP' % namn)
        else:
            if m.group(1) != csp:
                fel.append('CSP       %s avviker från .htaccess' % namn)
            if re.search(r'<(?:script|link|style|base)\b', huvud[:m.start()]):
                fel.append('CSP       %s laddar något före meta-CSP' % namn)
        m = re.search(r'<meta name="referrer" content="([^"]*)">', huvud)
        if not m or m.group(1) != lok.header('Referrer-Policy'):
            fel.append('REFERRER  %s avviker från .htaccess' % namn)
        for monster, vad in FARLIGT_I_HTML:
            for traff in re.finditer(monster, text, re.I):
                fel.append('HTML      %s:%d %s' % (namn, radnummer(text, traff.start()), vad))
    return fel


def farlig_kod(lok):
    """Skript, stilmallar och SVG får inte innehålla det CSP:n ska stoppa."""
    fel = []
    for namn in lok.filer:
        if namn.endswith('.js'):
            text = las(namn)
            # Kommentarer får nämna orden; bara kod räknas.
            kod = re.sub(r'/\*.*?\*/', lambda m: '\n' * m.group().count('\n'), text, flags=re.S)
            kod = re.sub(r'(?m)^\s*//.*$', '', kod)
            for monster in FARLIGT_I_JS:
                for traff in re.finditer(monster, kod):
                    fel.append('JS        %s:%d %s' % (namn, radnummer(kod, traff.start()), traff.group()))
        if namn.endswith('.css'):
            for traff in re.finditer(r'@import|url\s*\(|expression\s*\(', las(namn)):
                fel.append('CSS       %s %s' % (namn, traff.group()))
        if namn.endswith('.svg'):
            for traff in re.finditer(r'<script|\son[a-z]+=|foreignObject|href=|<style|style=|<!ENTITY|<!DOCTYPE',
                                     las(namn), re.I):
                fel.append('SVG       %s %s' % (namn, traff.group().strip()))
    return fel


def dolda_tecken(lok):
    """Dolda tecken och riktningsstyrning i alla spårade filer ("Trojan Source")."""
    fel = []
    for namn in git('ls-files', '-z').split('\0'):
        if not namn or namn.endswith(('.png', '.ico')):
            continue
        try:
            text = las(namn)
        except UnicodeDecodeError:
            fel.append('TECKEN    %s är inte giltig UTF-8' % namn)
            continue
        for pos, c in enumerate(text):
            if dolt_tecken(c):
                fel.append('TECKEN    %s:%d dolt tecken U+%04X' % (namn, radnummer(text, pos), ord(c)))
    return fel


def sitemap(lok):
    """Varje adress i sitemap finns, och varje indexerbar sida står med."""
    fel, i_sitemap = [], set()
    for adress in re.findall(r'<loc>([^<]+)</loc>', las('sitemap.xml')):
        if not adress.startswith('https://portalcs.se/'):
            fel.append('SITEMAP   främmande adress %s' % adress)
            continue
        namn = adress[len('https://portalcs.se/'):] or 'index.html'
        i_sitemap.add(namn)
        if namn not in lok.filer:
            fel.append('SITEMAP   %s finns inte' % namn)
    for namn in lok.indexerbara():
        if namn not in i_sitemap:
            fel.append('SITEMAP   %s saknas i sitemap.xml' % namn)
    return fel


def security_txt(lok):
    """Expires finns, ligger högst ett år fram och är inte på väg att passeras."""
    m = re.search(r'^Expires:\s*(\d{4}-\d{2}-\d{2})', las('.well-known/security.txt'), re.M)
    if not m:
        return ['SECURITY  Expires saknas i security.txt']
    dagar = (datetime.date.fromisoformat(m.group(1)) - datetime.date.today()).days
    if dagar < 30:
        return ['SECURITY  security.txt löper ut om %d dagar' % dagar]
    if dagar > 366:
        return ['SECURITY  Expires ligger mer än ett år fram (RFC 9116)']
    return []


def sparrade_andelser(lok):
    """Ingen publik fil får ha en ändelse som .htaccess spärrar."""
    fel = []
    m = re.search(r'RewriteRule (\(\\\.\(md\|[^ ]+) - \[NC,R=404,L\]', lok.htaccess)
    if m:
        for namn in lok.filer:
            if namn != '.htaccess' and re.search(m.group(1), namn, re.I):
                fel.append('SPÄRRAD   %s matchar en spärrad ändelse' % namn)
    # Skriptändelser spärras var de än står i sökvägen.
    m = re.search(r'RewriteCond %\{REQUEST_URI\} (\\\.\(php\S+) \[NC\]', lok.htaccess)
    if m:
        for namn in lok.filer:
            if re.search(m.group(1), '/' + namn, re.I):
                fel.append('SPÄRRAD   %s innehåller en spärrad skriptändelse' % namn)
    return fel


def tillatna_andelser(lok):
    """Varje publik fil ska ha en ändelse som .htaccess tillåter (ASVS 5.0
    13.4.7). Annars svarar servern 404 på den efter uppladdning."""
    m = re.search(r'RewriteCond %\{REQUEST_FILENAME\} !\\\.\(([a-z|]+)\)\$ \[NC\]', lok.htaccess)
    if not m:
        return ['TILLÅTNA  listan över tillåtna ändelser hittades inte i .htaccess']
    tillatna = set(m.group(1).split('|'))
    return ['TILLÅTNA  %s har en ändelse som .htaccess inte tillåter (%s)' % (namn, ', '.join(sorted(tillatna)))
            for namn in lok.filer
            if namn != '.htaccess' and namn.rsplit('/', 1)[-1].rsplit('.', 1)[-1].lower() not in tillatna]


def kataloglasning(lok):
    """Den andra CSP-policyn låser resurstyperna till sina kataloger."""
    fel = []
    for namn in lok.filer:
        if namn.endswith('.js') and not namn.startswith('js/'):
            fel.append('CSP       %s ligger utanför js/ och kan inte laddas' % namn)
        if namn.endswith('.css') and not namn.startswith('css/'):
            fel.append('CSP       %s ligger utanför css/ och kan inte laddas' % namn)
        if namn.endswith(('.png', '.svg', '.ico', '.jpg', '.jpeg', '.webp', '.gif', '.avif')) \
                and not namn.startswith('bilder/'):
            fel.append('CSP       %s ligger utanför bilder/ och kan inte laddas' % namn)
    return fel


# ---------- Dubbletter som måste hållas lika ----------

def lager_lika(lok):
    """Spärrlistorna står två gånger i .htaccess: i mod_rewrite och som reserv
    i mod_alias. Listorna ska vara identiska, annars har ett lager en lucka."""
    fel = []
    rewrite = lok.htaccess
    alias = '\n'.join(re.findall(r'^\s*RedirectMatch 404 "\(\?i\)(.*)"\s*$', lok.htaccess, re.M))

    def mangd(text, monster):
        return {m for traff in re.findall(monster, text) for m in traff.split('|') if m}

    for vad, monster_rw, monster_al in (
            ('ändelselistan', r'RewriteRule \(\\\.\(([^)]+)\)\|~\)\$', r'^\(\\\.\(([^)]+)\)\|~\)\$'),
            ('skriptändelserna', r'RewriteCond %\{REQUEST_URI\} \\\.\(([^)]+)\)', r'^\\\.\(([^)]+)\)\(\\\.'),
    ):
        a, b = mangd(rewrite, monster_rw), mangd(alias, re.compile(monster_al, re.M))
        if not a or not b:
            fel.append('DUBBLETT  %s hittades inte i båda lagren' % vad)
        elif a != b:
            fel.append('DUBBLETT  %s skiljer mellan lagren: bara mod_rewrite %s, bara mod_alias %s'
                       % (vad, sorted(a - b) or '-', sorted(b - a) or '-'))
    # Utvecklingsfiler och -mappar: mod_rewrite har två regler, mod_alias en.
    a = mangd(rewrite, r'RewriteRule \(\^\|/\)\(([^)]+)\)')
    b = mangd(alias, re.compile(r'^\(\^\|/\)\(([^)]+)\)\(/\|\$\)', re.M))
    if a != b:
        fel.append('DUBBLETT  utvecklingsfilerna skiljer mellan lagren: bara mod_rewrite %s, bara mod_alias %s'
                   % (sorted(a - b) or '-', sorted(b - a) or '-'))
    return fel


def tema_lika(lok):
    """Varje färg står en gång, i paletten. Varje tema sätter samma variabler."""
    fel = []
    css = las('css/style.css')
    gräns = css.find('/* --- Teman ---')
    if gräns < 0:
        return ['DUBBLETT  css/style.css saknar avsnittet "Teman"']
    for traff in re.finditer(r'#[0-9a-fA-F]{3,8}\b|rgba?\(', css[gräns:]):
        fel.append('DUBBLETT  css/style.css:%d färg utanför paletten: %s'
                   % (radnummer(css, gräns + traff.start()), traff.group()))
    vantade = set(TEMAVARIABLER)
    for traff in re.finditer(r'([^{};]*)\{([^{}]*--bg:[^{}]*)\}', css[gräns:]):
        satta = set(re.findall(r'--([\w-]+)\s*:', traff.group(2)))
        if satta != vantade:
            fel.append('DUBBLETT  css/style.css:%d temat %s saknar %s, har extra %s'
                       % (radnummer(css, gräns + traff.start()), ' '.join(traff.group(1).split()),
                          sorted(vantade - satta) or '-', sorted(satta - vantade) or '-'))
    return fel


def situationer_lika(lok):
    """Panelernas text står både i js/situationer.js och i index.html (så att
    sidan går att läsa utan skript), och valet en tredje gång i ärendelistan."""
    fel = []
    js, html = las('js/situationer.js'), las('index.html')
    poster = re.findall(r'id: "(val-\d+)",\s*val: "([^"]*)",\s*handlar_om: "([^"]*)",\s*'
                        r'faktum: \{\s*text: "([^"]*)",\s*källa: "([^"]*)"', js)
    if not poster:
        return ['DUBBLETT  inga poster hittades i js/situationer.js']
    for id_, val, handlar_om, text, kalla in poster:
        start = html.find('id="%s"' % id_)
        if start < 0:
            fel.append('DUBBLETT  %s finns i situationer.js men inte i index.html' % id_)
            continue
        panel = html[start:html.find('</details>', start)]
        platt = re.sub(r'\s+', ' ', panel)
        for vad, vantat, monster in (
                ('val', val, r'class="panel-val">([^<]*)<'),
                ('faktum', text, r'<p data-faktum>([^<]*)</p>'),
                ('källa', kalla, r'<p class="kalla">Källa: ([^<]*)</p>')):
            m = re.search(monster, panel)
            if not m or m.group(1) != vantat:
                fel.append('DUBBLETT  %s: %s skiljer mellan situationer.js och index.html' % (id_, vad))
        if handlar_om not in platt:
            fel.append('DUBBLETT  %s: handlar_om skiljer mellan situationer.js och index.html' % id_)
        m = re.search(r'<option value="%s">([^<]*)</option>' % id_, html)
        if not m or m.group(1) != val:
            fel.append('DUBBLETT  %s: ärendelistan i kontaktdelen har annan text än panelen' % id_)
    return fel


def prioriteringar_lika(lok):
    """Exemplen till prioriteringsskissen står i js/prioriteringar.js, och
    standardexemplet också i index.html (så att skissen går att läsa utan
    skript). Kontrollerar att varje exempel har rätt form och att HTML visar
    standardexemplet: namn, värden, ord, kartans punkter och linjer och
    statusraden."""
    fel = []
    js, html = las('js/prioriteringar.js'), las('index.html')
    ord_ = ['', 'Mycket låg', 'Låg', 'Medel', 'Hög', 'Mycket hög']
    adj = ['', 'mycket låg', 'låg', 'medelhög', 'hög', 'mycket hög']
    exempel = {}
    for m in re.finditer(r'id: "([\w-]+)",\s*etikett: "[^"]+",.*?åtgärder: \[(.*?)\]\s*\}', js, re.S):
        rader = [(n, int(e), int(k)) for n, e, k in re.findall(
            r'\{ namn: "([^"]+)", effekt: (\d+), kostnad: (\d+), källa: "[^"]*", verifierad: (?:true|false) \}',
            m.group(2))]
        exempel[m.group(1)] = rader
        if len(rader) != 5 or m.group(2).count('namn:') != 5:
            fel.append('DUBBLETT  prioriteringar.js: exemplet %s har inte fem läsbara åtgärder' % m.group(1))
        elif any(not 1 <= v <= 5 for _, e, k in rader for v in (e, k)):
            fel.append('DUBBLETT  prioriteringar.js: exemplet %s har värden utanför 1–5' % m.group(1))
        elif len({(e, k) for _, e, k in rader}) != 5:
            fel.append('DUBBLETT  prioriteringar.js: två åtgärder i %s hamnar på samma punkt i kartan' % m.group(1))
        elif [e for _, e, _k in rader] != sorted((e for _, e, _k in rader), reverse=True):
            fel.append('DUBBLETT  prioriteringar.js: åtgärderna i %s står inte i ordning efter effekt' % m.group(1))
    if not exempel:
        return ['DUBBLETT  inga exempel hittades i js/prioriteringar.js']
    for vad, monster in (('från_val', r'"val-\d+": "([\w-]+)"'), ('alternativ', r'alternativ: "([\w-]+)"')):
        for mal in re.findall(monster, js):
            if mal not in exempel:
                fel.append('DUBBLETT  prioriteringar.js: %s pekar på %s, som saknas' % (vad, mal))
    m = re.search(r'standard: "([\w-]+)"', js)
    if not m or m.group(1) not in exempel:
        return fel + ['DUBBLETT  prioriteringar.js: standardexemplet saknas']
    rader = exempel[m.group(1)]
    if len(rader) != 5:
        return fel

    start = html.find('<figure class="skiss"')
    fig = html[start:html.find('</figure>', start)] if start >= 0 else ''
    bokstav = 'abcde'
    for i, (namn, e, k) in enumerate(rader):
        b = bokstav[i]
        tr = re.search(r'<tr data-a="%s" data-effekt="(\d)" data-kostnad="(\d)">\s*<td class="ordning"></td>\s*'
                       r'<th scope="row">([^<]*)<span class="borja">.*?</th>\s*'
                       r'<td><span class="matare" data-v="(\d)"[^>]*></span>([^<]*)</td>\s*'
                       r'<td><span class="matare matare--kostnad" data-v="(\d)"[^>]*></span>([^<]*)</td>' % b, fig, re.S)
        vantat = (str(e), str(k), '%s ' % namn, str(e), ord_[e], str(k), ord_[k])
        if not tr or tr.groups() != vantat:
            fel.append('DUBBLETT  skissens rad %s skiljer mellan prioriteringar.js och index.html' % b.upper())
        x, y = 8 + 46 * k, 26 + 36 * (5 - e)
        g = re.search(r'<g class="karta-pkt pkt-%s%s"><circle class="karta-ring" cx="%d" cy="%d" r="10"/>'
                      r'<circle class="karta-prick" cx="%d" cy="%d" r="4.5"/></g>'
                      % (b, ' forst' if i == 0 else '', x, y, x, y), fig)
        if not g:
            fel.append('DUBBLETT  kartans punkt %s stämmer inte med prioriteringar.js' % b.upper())

    def linje(nyckel):
        ordnad = sorted(range(5), key=lambda i: (-rader[i][nyckel], i))
        return ' '.join('%d,%d' % (8 + 46 * rader[i][2], 26 + 36 * (5 - rader[i][1])) for i in ordnad)
    for klass, nyckel in (('vag-effekt', 1), ('vag-kostnad', 2)):
        if 'class="karta-vag %s" pathLength="1" points="%s"' % (klass, linje(nyckel)) not in fig:
            fel.append('DUBBLETT  kartans linje %s stämmer inte med prioriteringar.js' % klass)
    namn, e, k = rader[0]
    status = ('Störst effekt först: %s görs först. Den ger %s effekt till %s kostnad.' % (namn, adj[e], adj[k]))
    if '<p class="skiss-status" id="skiss-status" role="status">%s</p>' % status not in fig:
        fel.append('DUBBLETT  skissens statusrad stämmer inte med prioriteringar.js')
    if (html.count('<script src="js/prioriteringar.js">') != 1
            or '<script src="js/prioriteringar.js"></script>\n  <script src="js/main.js">' not in html):
        fel.append('DUBBLETT  index.html laddar inte js/prioriteringar.js en gång, direkt före main.js')
    return fel


# Namn som alltid ska vara fria, oavsett vad skripten läser i dag.
FRIA_NAMN = ('top', 'self', 'parent', 'window', 'document', 'location', 'name', 'origin', 'opener',
             'frames', 'console', 'body', 'head', 'forms', 'images', 'links', 'scripts', 'cookie',
             'domain', 'defaultView', 'documentElement', 'trustedTypes', 'alert', 'eval')


def dom_clobbering(lok):
    """Ett id eller name i HTML blir en egenskap på window (och för vissa
    element på document). Ett element med id="NIS2_REGLER" skulle ta datans
    plats om datafilen inte laddas, och ett med id="top" skulle kunna lura
    ramskyddet (ASVS 5.0 3.2.3). Namnen jämförs med det skripten läser:
    window.x, document.x och globala konstanter på översta nivån. Lokala
    namn (till exempel typeof x inne i en funktion) räknas inte; de kan
    inte skuggas av ett element."""
    fel = []
    skydd = set(FRIA_NAMN)
    for namn in lok.filer:
        if namn.endswith('.js'):
            kod = las(namn)
            skydd |= set(re.findall(r'\b(?:window|document)\.([A-Za-z_$][\w$]*)', kod))
            skydd |= set(re.findall(r'^const ([A-Za-z_$][\w$]*)', kod, re.M))
    for namn in lok.sidor:
        text = las(namn)
        for traff in re.finditer(r'\s(id|name)="([^"]+)"', text):
            if traff.group(2) in skydd:
                fel.append('CLOBBER   %s:%d %s="%s" skuggar ett namn som skripten läser'
                           % (namn, radnummer(text, traff.start()), traff.group(1), traff.group(2)))
    return fel


def atagandena_lika(lok):
    """Åtagandena under "Det ni kan räkna med" på startsidan är återgivna
    ordagrant ur leverantorsinfo.html. Står de på två ställen får de inte
    skilja sig åt: en leverantörsbedömning läser båda."""
    fel = []
    html, lev = las('index.html'), las('leverantorsinfo.html')

    def text(s):
        return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()
    kalla = text(lev)
    poster = re.findall(r'<li class="aatagande">\s*<p class="aatagande-stor">([^<]*)</p>\s*<p>([^<]*)</p>', html)
    if len(poster) != 3:
        return ['DUBBLETT  index.html har %d åtaganden under Underlag, väntade 3' % len(poster)]
    for rubrik, mening in poster:
        if text(mening) not in kalla:
            fel.append('DUBBLETT  åtagandet "%s" på startsidan står inte ordagrant i leverantorsinfo.html' % rubrik)
    return fel


def gemensamma_delar(lok):
    """Sidhuvud och sidfot står på varje sida. Utöver relativa sökvägar,
    aktuell sida och startsidans egna ankarlänkar ska de vara identiska."""
    fel = []

    def normalisera(text, namn):
        text = re.sub(r'\s+', ' ', text)
        prefix = '../' * namn.count('/')
        for attr in ('href', 'src', 'srcset'):
            if prefix:
                text = text.replace('%s="%s' % (attr, prefix), '%s="' % attr)
            text = text.replace('%s="/' % attr, '%s="' % attr)          # 404.html är rotabsolut
            text = text.replace('%s="./' % attr, '%s="' % attr)         # startsidan från roten
            text = text.replace('%s="#' % attr, '%s="index.html#' % attr)  # startsidans ankare
        text = re.sub(r'<span data-year>\d*</span>', '<span data-year></span>', text)
        return text.replace(' aria-current="page"', '')

    for del_, monster in (('sidhuvud', r'<header class="site-header.*?</header>'),
                          ('sidfot', r'<footer.*?</footer>')):
        varianter = {}
        for namn in lok.sidor:
            m = re.search(monster, las(namn), re.S)
            varianter.setdefault(normalisera(m.group(0), namn) if m else None, []).append(namn)
        if len(varianter) > 1:
            vanligast = max(varianter.values(), key=len)
            for sidor in varianter.values():
                if sidor is not vanligast:
                    fel.append('DUBBLETT  %s på %s skiljer sig från %d andra sidor'
                               % (del_, ', '.join(sidor), len(vanligast)))
    return fel


def metadata(lok):
    """Delnings- och sökmetadata finns på varje indexerbar sida och canonical
    pekar på sidans egen adress."""
    fel = []
    for namn in lok.indexerbara():
        text = las(namn)
        for vad, monster in METADATA:
            if not re.search(monster, text):
                fel.append('METADATA  %s saknar %s' % (namn, vad))
        m = re.search(r'<link rel="canonical" href="([^"]*)">', text)
        vantad = 'https://portalcs.se/' + ('' if namn == 'index.html' else namn)
        if m and m.group(1) != vantad:
            fel.append('METADATA  %s har canonical %s' % (namn, m.group(1)))
        m = re.search(r'<meta property="og:url" content="([^"]*)">', text)
        if m and m.group(1) != vantad:
            fel.append('METADATA  %s har og:url %s' % (namn, m.group(1)))
        # En artikel ska ha publiceringsdag, och dagen ska stå synligt på sidan.
        if '<meta property="og:type" content="article">' in text:
            m = re.search(r'<meta property="article:published_time" content="(\d{4}-\d{2}-\d{2})">', text)
            if not m:
                fel.append('METADATA  %s saknar article:published_time' % namn)
            elif '<time datetime="%s">' % m.group(1) not in text:
                fel.append('METADATA  %s visar inte publiceringsdagen %s i <time>' % (namn, m.group(1)))
        # Ingen intern länk ska gå till /index.html, som leds om till /.
        for traff in re.finditer(r'href="(?:\.\./|/)?index\.html', text):
            fel.append('LÄNK      %s:%d länkar till index.html i stället för /'
                       % (namn, radnummer(text, traff.start())))
    return fel


# Ordningen är den som utdata skrivs i.
LOKALA_KONTROLLER = (
    csp_och_referrer, farlig_kod, dolda_tecken, sitemap, security_txt,
    sparrade_andelser, tillatna_andelser, kataloglasning,
    lager_lika, tema_lika, situationer_lika, prioriteringar_lika, atagandena_lika,
    gemensamma_delar, metadata, dom_clobbering,
)


def kontrollera_lokalt(filer):
    lok = Lokalt(filer)
    return [rad for kontroll in LOKALA_KONTROLLER for rad in kontroll(lok)]


def main():
    p = argparse.ArgumentParser(description='Jämför det publicerade med git.')
    val = p.add_mutually_exclusive_group(required=True)
    val.add_argument('--lokalt', action='store_true', help='granska förrådets filer före uppladdning')
    val.add_argument('--lista', action='store_true', help='skriv ut de filer som ska laddas upp, en per rad')
    val.add_argument('--katalog', help='nedladdad kopia av public_html')
    val.add_argument('--url', help='webbplatsens adress, t.ex. https://portalcs.se')
    a = p.parse_args()

    if a.lista:
        for namn in publika_filer():
            print(namn)
        return 0

    if git('status', '--porcelain').strip():
        print('Varning: arbetskopian har oincheckade ändringar. Jämförelsen görs '
              'mot filerna på disk, inte mot senaste incheckning.', file=sys.stderr)

    filer = publika_filer()
    if a.lokalt:
        fel = kontrollera_lokalt(filer)
    elif a.katalog:
        fel = kontrollera_katalog(a.katalog, filer)
    else:
        fel = kontrollera_url(a.url, filer)
        if not any(rad.startswith('FEL') for rad in fel):
            fel += prova_sparrar(a.url)
    for rad in fel:
        print(rad)
    print('%d filer kontrollerade, %d avvikelser.' % (len(filer), len(fel)))
    return 1 if fel else 0


if __name__ == '__main__':
    sys.exit(main())
