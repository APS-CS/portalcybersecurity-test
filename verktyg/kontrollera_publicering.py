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
import urllib.error
import urllib.request

ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Spåras i git men ska inte finnas på servern.
EJ_PUBLICERAT = ('README.md', 'SECURITY.md', '.gitignore', '.gitattributes')
EJ_PUBLICERADE_MAPPAR = ('verktyg/', 'test/', 'docs/', '.githooks/')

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
        try:
            data, headrar = hamta(oppnare, bas + '/' + namn)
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

DOLDA_TECKEN = re.compile(
    '[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]'
    '|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]')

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


def las(namn):
    with open(os.path.join(ROT, namn), encoding='utf-8') as f:
        return f.read()


def kontrollera_lokalt(filer):
    fel = []
    htaccess = las('.htaccess')
    sidor = [f for f in filer if f.endswith('.html')]

    # CSP och referrer: en enda variant, och samma som i headern.
    def header(namn):
        m = re.search(r'^\s*Header always set ' + namn + r' "([^"]*)"', htaccess, re.M)
        return m.group(1) if m else None

    csp = (header('Content-Security-Policy') or '').replace(" frame-ancestors 'none';", '')
    for namn in sidor:
        text = las(namn)
        huvud = text[:text.find('</head>')]
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', huvud)
        if not m:
            fel.append('CSP       %s saknar meta-CSP' % namn)
        else:
            if m.group(1) != csp:
                fel.append('CSP       %s avviker från .htaccess' % namn)
            fore = huvud[:m.start()]
            if re.search(r'<(?:script|link|style|base)\b', fore):
                fel.append('CSP       %s laddar något före meta-CSP' % namn)
        m = re.search(r'<meta name="referrer" content="([^"]*)">', huvud)
        if not m or m.group(1) != header('Referrer-Policy'):
            fel.append('REFERRER  %s avviker från .htaccess' % namn)
        for monster, vad in FARLIGT_I_HTML:
            for traff in re.finditer(monster, text, re.I):
                rad = text.count('\n', 0, traff.start()) + 1
                fel.append('HTML      %s:%d %s' % (namn, rad, vad))

    for namn in filer:
        if namn.endswith('.js'):
            text = las(namn)
            # Kommentarer får nämna orden; bara kod räknas.
            kod = re.sub(r'/\*.*?\*/', lambda m: '\n' * m.group().count('\n'), text, flags=re.S)
            kod = re.sub(r'(?m)^\s*//.*$', '', kod)
            for monster in FARLIGT_I_JS:
                for traff in re.finditer(monster, kod):
                    rad = kod.count('\n', 0, traff.start()) + 1
                    fel.append('JS        %s:%d %s' % (namn, rad, traff.group()))
        if namn.endswith('.css'):
            for traff in re.finditer(r'@import|url\s*\(|expression\s*\(', las(namn)):
                fel.append('CSS       %s %s' % (namn, traff.group()))
        if namn.endswith('.svg'):
            for traff in re.finditer(r'<script|\son[a-z]+=|foreignObject|href=|<style|style=|<!ENTITY|<!DOCTYPE',
                                     las(namn), re.I):
                fel.append('SVG       %s %s' % (namn, traff.group().strip()))

    # Dolda tecken och riktningsstyrning i källkod ("Trojan Source").
    for namn in git('ls-files', '-z').split('\0'):
        if not namn or namn.endswith(('.png', '.ico')):
            continue
        try:
            text = las(namn)
        except UnicodeDecodeError:
            fel.append('TECKEN    %s är inte giltig UTF-8' % namn)
            continue
        for traff in DOLDA_TECKEN.finditer(text):
            rad = text.count('\n', 0, traff.start()) + 1
            fel.append('TECKEN    %s:%d dolt tecken U+%04X' % (namn, rad, ord(traff.group())))

    # Sitemap: varje adress finns, och varje indexerbar sida står med.
    i_sitemap = set()
    for adress in re.findall(r'<loc>([^<]+)</loc>', las('sitemap.xml')):
        if not adress.startswith('https://portalcs.se/'):
            fel.append('SITEMAP   främmande adress %s' % adress)
            continue
        namn = adress[len('https://portalcs.se/'):] or 'index.html'
        i_sitemap.add(namn)
        if namn not in filer:
            fel.append('SITEMAP   %s finns inte' % namn)
    for namn in sidors_indexerbara(sidor):
        if namn not in i_sitemap:
            fel.append('SITEMAP   %s saknas i sitemap.xml' % namn)

    # security.txt: giltig, högst ett år framåt, inte på väg att löpa ut.
    m = re.search(r'^Expires:\s*(\d{4}-\d{2}-\d{2})', las('.well-known/security.txt'), re.M)
    if not m:
        fel.append('SECURITY  Expires saknas i security.txt')
    else:
        dagar = (datetime.date.fromisoformat(m.group(1)) - datetime.date.today()).days
        if dagar < 30:
            fel.append('SECURITY  security.txt löper ut om %d dagar' % dagar)
        elif dagar > 366:
            fel.append('SECURITY  Expires ligger mer än ett år fram (RFC 9116)')

    # Ingen publik fil får ha en ändelse som .htaccess spärrar.
    m = re.search(r'RewriteRule (\(\\\.\(md\|[^ ]+) - \[NC,R=404,L\]', htaccess)
    if m:
        for namn in filer:
            if namn != '.htaccess' and re.search(m.group(1), namn, re.I):
                fel.append('SPÄRRAD   %s matchar en spärrad ändelse' % namn)
    # Samma sak för skriptändelser, som spärras var de än står i sökvägen.
    m = re.search(r'RewriteCond %\{REQUEST_URI\} (\\\.\(php\S+) \[NC\]', htaccess)
    if m:
        for namn in filer:
            if re.search(m.group(1), '/' + namn, re.I):
                fel.append('SPÄRRAD   %s innehåller en spärrad skriptändelse' % namn)
    # Kataloglåsningen i den andra CSP-policyn: resurser måste ligga rätt.
    for namn in filer:
        if namn.endswith('.js') and not namn.startswith('js/'):
            fel.append('CSP       %s ligger utanför js/ och kan inte laddas' % namn)
        if namn.endswith('.css') and not namn.startswith('css/'):
            fel.append('CSP       %s ligger utanför css/ och kan inte laddas' % namn)
        if namn.endswith(('.png', '.svg', '.ico', '.jpg', '.jpeg', '.webp', '.gif', '.avif')) \
                and not namn.startswith('bilder/'):
            fel.append('CSP       %s ligger utanför bilder/ och kan inte laddas' % namn)
    return fel


def sidors_indexerbara(sidor):
    for namn in sidor:
        if namn == '404.html' or re.search(r'<meta name="robots" content="[^"]*noindex', las(namn)):
            continue
        yield namn


def main():
    p = argparse.ArgumentParser(description='Jämför det publicerade med git.')
    val = p.add_mutually_exclusive_group(required=True)
    val.add_argument('--lokalt', action='store_true', help='granska förrådets filer före uppladdning')
    val.add_argument('--katalog', help='nedladdad kopia av public_html')
    val.add_argument('--url', help='webbplatsens adress, t.ex. https://portalcs.se')
    a = p.parse_args()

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
