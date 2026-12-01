#!/usr/bin/env python3
"""Serverprov ur OWASP WSTG och CAPEC som inte täcks av server.sh.

    python3 docs/poc/wstg.py PORT [PORT ...]

Kör mot riggens dokumentrot nu/ (rigg.sh): 8791 alla moduler, 8891 utan
mod_rewrite, 8991 utan mod_alias. Port 8790 är versionen före härdningen.
Anropen skickas råa över en socket, så att Host, sökväg och styrtecken går
fram precis som en angripare skriver dem. Ansluter bara till 127.0.0.1.
Slutar med felkod om ett krav bryts.

Nummer ur WSTG 4.2 (senaste utgåvan, 2020) och CAPEC (hämtad 2026-11-30). Sökvägsförväxling
finns inte i 4.2, bara i nästa utgåva ("Path Confusion").

  W1  WSTG-INPV-17, CAPEC-141   Host-headern styr inga adresser
  W2  WSTG-CLNT-04, CWE-601     Ingen öppen omdirigering via sökvägen
  W3  WSTG-INPV-15, CAPEC-34    Inga styrtecken i omdirigeringar (headerinjektion)
  W4  Path Confusion, CAPEC-141 En sida går inte att få som annan filtyp
  W5  CAPEC-141                 Okända proxyheadrar ändrar inte svaret (cacheförgiftning)
  W6  WSTG-ATHZ-01, CAPEC-126   Katalogvandring når inte utanför webbroten
  W7  WSTG-INPV-15, CAPEC-33    Tvetydiga anrop (request smuggling): Apache svarar
                                400 eller stänger förbindelsen, och det insmugglade
                                anropet besvaras aldrig
  W8  ASVS 4.1.1, WSTG-CLNT-07  Varje publik fil: rätt Content-Type, nosniff, CORP,
                                och ingen CORS-header för främmande Origin
  W9  ASVS 13.4.7, WSTG-CONF-03 Filer med ändelse utanför listan över tillåtna
                                ändelser serveras inte (F25). Bara med mod_rewrite:
                                lagret utan (88xx) har ingen reserv.
"""
import hashlib
import os
import subprocess
import re
import socket
import sys
from urllib.parse import urlsplit

VARD = '127.0.0.1'
fel = 0


def anrop(port, sokvag, headrar=(), metod='GET', host='portalcs.se'):
    rader = ['%s %s HTTP/1.1' % (metod, sokvag)]
    if host is not None:
        rader.append('Host: ' + host)
    rader += list(headrar) + ['Connection: close', '', '']
    with socket.create_connection((VARD, port), timeout=10) as s:
        s.sendall('\r\n'.join(rader).encode('latin-1'))
        data = b''
        while True:
            bit = s.recv(65536)
            if not bit:
                break
            data += bit
    huvud, _, kropp = data.partition(b'\r\n\r\n')
    rad = huvud.split(b'\r\n')
    status = int(rad[0].split()[1])
    hdr = []
    for r in rad[1:]:
        namn, _, varde = r.decode('latin-1').partition(':')
        hdr.append((namn.strip().lower(), varde.strip()))
    return status, hdr, kropp


def header(hdr, namn):
    return [v for n, v in hdr if n == namn]


def rapport(id_, port, prov, ok, utfall):
    global fel
    if not ok:
        fel += 1
    print('%-3s %-5s %-4s %-58s %s' % (id_, port, 'ok' if ok else 'FEL', prov[:58], utfall))


def egen_adress(plats):
    """En omdirigering får bara leda till https://portalcs.se/. urlsplit
    tolkar som en webbläsare i de fall som spelar roll här: \\ och
    styrtecken i värddelen provas separat i W3."""
    if not plats:
        return True
    delar = urlsplit(plats)
    return (delar.scheme == 'https' and delar.netloc == 'portalcs.se'
            and plats.startswith('https://portalcs.se/') and '\\' not in plats.split('/', 3)[2])


def prova(port):
    XFP = 'X-Forwarded-Proto: https'

    # W1 Host-headern. Ett omdirigeringsmål byggt av Host skulle låta en
    # angripare (eller en förgiftad cache) skicka besökare till egen värd.
    fall = [
        ('Host: evil.example', dict(host='evil.example', headrar=[XFP])),
        ('Host: portalcs.se.evil.example', dict(host='portalcs.se.evil.example', headrar=[XFP])),
        ('Host: evil.example över http', dict(host='evil.example')),
        ('X-Forwarded-Host: evil.example', dict(headrar=[XFP, 'X-Forwarded-Host: evil.example'])),
        ('X-Host / X-Forwarded-Server', dict(headrar=[XFP, 'X-Host: evil.example', 'X-Forwarded-Server: evil.example'])),
        ('absolut adress i anropsraden', dict(headrar=[XFP], sokvag='http://evil.example/index.html')),
        ('utan Host (HTTP/1.1)', dict(host=None, headrar=[XFP])),
    ]
    for namn, a in fall:
        for sok in (a.get('sokvag', '/index.html'), '/index.html?x=1', '/js'):
            status, hdr, kropp = anrop(port, sok, a.get('headrar', ()), host=a.get('host', 'portalcs.se'))
            plats = (header(hdr, 'location') or [''])[0]
            ok = egen_adress(plats) and b'evil.example' not in kropp
            rapport('W1', port, '%s %s' % (namn, sok), ok, '%d %s' % (status, plats or '-'))

    # W2 Öppen omdirigering. Frågesträngen och http tvingar fram en
    # omdirigering som återanvänder sökvägen.
    sokvagar = ['//evil.example/', '//evil.example/%2e%2e', '/%2F%2Fevil.example/', '/\\evil.example/',
                '/%5Cevil.example/', '/%09/evil.example', '/.evil.example', '///evil.example/',
                '/artiklar/?//evil.example', '/integritetspolicy?//evil.example', '/@evil.example']
    for sok in sokvagar:
        for namn, hdr_in in (('fråga', [XFP]), ('http', [])):
            s = sok if '?' in sok else sok + ('?x=1' if namn == 'fråga' else '')
            status, hdr, _ = anrop(port, s, hdr_in)
            plats = (header(hdr, 'location') or [''])[0]
            rapport('W2', port, '%s %s' % (namn, s), egen_adress(plats), '%d %s' % (status, plats or '-'))

    # W3 CR/LF och andra styrtecken i sökvägen får inte bli nya headrar.
    for sok in ['/x%0d%0aSet-Cookie:%20injicerad=1', '/x%0aX-Injicerad:%201', '/x%0d%0a%0d%0a<script>1</script>',
                '/x%E5%98%8A%E5%98%8DX-Injicerad:%201', '/x%00.html']:
        for namn, hdr_in in (('fråga', [XFP]), ('http', [])):
            s = sok + ('?x=1' if namn == 'fråga' else '')
            status, hdr, kropp = anrop(port, s, hdr_in)
            namnen = [n for n, _ in hdr]
            plats = (header(hdr, 'location') or [''])[0]
            # En kaka från värdlagret (F21) är inte injektion; bara en kaka
            # med det injicerade namnet räknas.
            kakor = ' '.join(header(hdr, 'set-cookie'))
            ok = ('x-injicerad' not in namnen and 'injicerad' not in kakor
                  and not re.search(r'[\x00-\x1f\x7f]', plats) and egen_adress(plats))
            rapport('W3', port, '%s %s' % (namn, s), ok, '%d %s' % (status, plats or '-'))

    # W4 Sökvägsförväxling (web cache deception). En sida som svarar på
    # /index.html/x.css kan lagras som stilmall av en cache framför servern.
    for sok in ['/index.html/x.css', '/index.html/x.js', '/integritetspolicy.html/bild.png', '/index.html;x.css',
                '/index.html%3Bx.css', '/index.html%2Fx.css', '/index.html%00.css', '/index.html%0a.css',
                '/js/main.js/x.html', '/artiklar.html/']:
        status, hdr, kropp = anrop(port, sok, [XFP])
        typ = (header(hdr, 'content-type') or [''])[0]
        ok = status != 200
        rapport('W4', port, sok, ok, '%d %s' % (status, typ or '-'))

    # W5 Cacheförgiftning: headrar som inte ingår i en cachenyckel får inte
    # ändra svaret. Jämför status, utvalda headrar och kroppen mot grundsvaret.
    def avtryck(r):
        status, hdr, kropp = r
        vikt = [(n, v) for n, v in hdr if n in ('location', 'content-type', 'content-security-policy',
                                                   'strict-transport-security', 'content-length')]
        return status, sorted(vikt), hashlib.sha256(kropp).hexdigest()[:12]
    for sok in ('/index.html', '/', '/finns-inte.html'):
        grund = avtryck(anrop(port, sok, [XFP]))
        for h in ['X-Forwarded-Host: evil.example', 'X-Original-URL: /.env', 'X-Rewrite-URL: /.env',
                  'X-Forwarded-Scheme: http', 'X-Forwarded-Port: 1', 'X-HTTP-Method-Override: POST',
                  'X-Forwarded-Prefix: /evil', 'Forwarded: host=evil.example;proto=http', 'X-Original-Host: evil.example']:
            nu = avtryck(anrop(port, sok, [XFP, h]))
            rapport('W5', port, '%s %s' % (sok, h), nu == grund, 'samma' if nu == grund else '%s != %s' % (nu, grund))

    # W6 Katalogvandring utanför webbroten.
    for sok in ['/../../../../etc/passwd', '/%2e%2e/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2f..%2fetc/passwd',
                '/bilder/..%252f..%252f..%252fetc/passwd', '/.%2e/.%2e/.%2e/etc/passwd', '/js/..\\..\\..\\etc\\passwd',
                '/%c0%ae%c0%ae/%c0%ae%c0%ae/etc/passwd']:
        status, hdr, kropp = anrop(port, sok, [XFP])
        ok = b'root:' not in kropp
        rapport('W6', port, sok, ok, '%d' % status)


ROT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TYPER = {'html': r'^text/html; charset=utf-8$', 'css': r'^text/css', 'js': r'^(text|application)/javascript',
         'svg': r'^image/svg\+xml$', 'png': r'^image/png$', 'ico': r'^image/(x-icon|vnd\.microsoft\.icon)$',
         'txt': r'^text/plain; charset=utf-8$', 'xml': r'^(application|text)/xml',
         'webmanifest': r'^application/manifest\+json'}


def ra(port, data):
    """Skickar råa byte och returnerar alla svarsrader som börjar ett svar,
    och hela strömmen. Läser tills servern stänger eller tidsgränsen går."""
    with socket.create_connection((VARD, port), timeout=4) as s:
        s.sendall(data)
        ut = b''
        try:
            while True:
                bit = s.recv(65536)
                if not bit:
                    break
                ut += bit
        except socket.timeout:
            pass
    return re.findall(rb'HTTP/1\.[01] (\d{3})', ut), ut


def prova_mer(port):
    # W7 Tvetydiga anrop. Det insmugglade anropet hämtar robots.txt; syns
    # dess innehåll ("Sitemap:") har Apache tolkat kroppen som ett nytt anrop.
    smuggel = b'GET /robots.txt HTTP/1.1\r\nHost: portalcs.se\r\nX-Forwarded-Proto: https\r\n\r\n'
    huvud = b'GET /index.html HTTP/1.1\r\nHost: portalcs.se\r\nX-Forwarded-Proto: https\r\n'
    kropp_te = b'0\r\n\r\n' + smuggel
    chunk = b'%x\r\n' % len(smuggel) + smuggel + b'\r\n0\r\n\r\n'
    fall = [
        ('CL.TE', huvud + b'Content-Length: %d\r\nTransfer-Encoding: chunked\r\n\r\n' % len(kropp_te) + kropp_te),
        ('TE.CL', huvud + b'Content-Length: 4\r\nTransfer-Encoding: chunked\r\n\r\n' + chunk),
        ('två Content-Length', huvud + b'Content-Length: 0\r\nContent-Length: %d\r\n\r\n' % len(smuggel) + smuggel),
        ('TE: xchunked', huvud + b'Transfer-Encoding: xchunked\r\nContent-Length: 5\r\n\r\n0\r\n\r\n' + smuggel),
        ('TE med blanksteg före kolon', huvud + b'Transfer-Encoding : chunked\r\n\r\n' + kropp_te),
        ('TE med tabb', huvud + b'Transfer-Encoding:\tchunked\r\nContent-Length: 3\r\n\r\n' + kropp_te),
        ('TE: chunked, identity', huvud + b'Transfer-Encoding: chunked, identity\r\n\r\n' + kropp_te),
        ('TE vikt på två rader', huvud + b'Transfer-Encoding:\r\n chunked\r\n\r\n' + kropp_te),
        ('negativ Content-Length', huvud + b'Content-Length: -1\r\n\r\n' + smuggel),
        ('bara LF som radslut', huvud.replace(b'\r\n', b'\n') + b'Content-Length: 0\nTransfer-Encoding: chunked\n\n0\n\n' + smuggel.replace(b'\r\n', b'\n')),
    ]
    for namn, data in fall:
        koder, strom = ra(port, data)
        ok = b'Sitemap:' not in strom and len(koder) <= 1
        rapport('W7', port, namn, ok, ' '.join(k.decode() for k in koder) or 'inget svar')

    # W8 Varje publik fil.
    filer = subprocess.run([sys.executable, os.path.join(ROT, 'verktyg', 'kontrollera_publicering.py'), '--lista'],
                           capture_output=True, text=True, check=True).stdout.split()
    for namn in filer:
        if namn == '.htaccess':
            continue
        # Startsidan har bara adressen /; /index.html leds om dit.
        sok = '/' if namn == 'index.html' else '/' + namn
        status, hdr, _ = anrop(port, sok, ['X-Forwarded-Proto: https', 'Origin: https://evil.example'])
        typ = (header(hdr, 'content-type') or [''])[0]
        andelse = namn.rsplit('.', 1)[-1]
        brott = []
        if status != 200:
            brott.append('status %d' % status)
        if not re.search(TYPER.get(andelse, '^$'), typ, re.I):
            brott.append('typ %r' % typ)
        if header(hdr, 'x-content-type-options') != ['nosniff']:
            brott.append('nosniff saknas')
        if 'same-origin' not in header(hdr, 'cross-origin-resource-policy'):
            brott.append('CORP saknas')
        if header(hdr, 'access-control-allow-origin'):
            brott.append('CORS %s' % header(hdr, 'access-control-allow-origin'))
        rapport('W8', port, namn, not brott, ', '.join(brott) or typ)

    # W9 Ändelser som ingen spärrlista känner till (planterade av forbered.sh).
    if str(port).startswith('88'):
        print('W9  %-5s --   utan mod_rewrite: listan över tillåtna ändelser har ingen reserv' % port)
        return
    for sok, markor in (('/config.json', b'HEMLIG-JSON'), ('/export.csv', b'HEMLIG-CSV'),
                        ('/id_rsa', b'HEMLIG-NYCKEL'), ('/js/installningar.inc', b'HEMLIG-INC'),
                        ('/ID_RSA', b'HEMLIG-NYCKEL'), ('/config.JSON', b'HEMLIG-JSON')):
        status, hdr, kropp = anrop(port, sok, ['X-Forwarded-Proto: https'])
        rapport('W9', port, sok, markor not in kropp, '%d' % status)


for p in sys.argv[1:]:
    prova(int(p))
    prova_mer(int(p))
print('%d krav brutna' % fel)
sys.exit(1 if fel else 0)
