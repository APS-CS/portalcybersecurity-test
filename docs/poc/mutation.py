#!/usr/bin/env python3
"""Mutationsprov av .htaccess: provar proven.

    python3 docs/poc/mutation.py RIGGKATALOG

Varje direktiv i .htaccess tas bort, ett i taget, i riggens kopia (nu/ och
nu-idx/). Därefter körs proven. Märker inget prov skillnaden har raden
"överlevt": den är antingen verkningslös eller oprovad. Båda är värda att
veta. Förrådets .htaccess rörs inte.

Kräver att forbered.sh (med DISK eller HEAD) och rigg.sh start har körts.
Ansluter bara till 127.0.0.1.
"""
import http.client
import os
import re
import subprocess
import sys

RIGG = os.path.abspath(sys.argv[1])
HAR = os.path.dirname(os.path.abspath(__file__))
MALFILER = [os.path.join(RIGG, d, '.htaccess') for d in ('nu', 'nu-idx')]
MED, IDX, UTAN, UTANALIAS = 8791, 8793, 8891, 8991
FLYKTIGA = ('date', 'etag', 'last-modified', 'expires', 'content-length', 'keep-alive', 'connection')

# (port, metod, sökväg, extra headrar). Värdnamn och https sätts om inget annat anges.
BEGARANDEN = [(MED, 'GET', p, {}) for p in (
    '/', '/artiklar.html', '/finns-inte', '/?a=1', '/bilder/logo.svg', '/bilder/og-image.png',
    '/bilder/favicon.ico', '/js/main.js', '/css/style.css', '/robots.txt', '/sitemap.xml',
    '/site.webmanifest', '/pgp-key.txt', '/.well-known/security.txt', '/security.txt',
    '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png',
    '/og-image.png', '/integritetspolicy', '/leverantorsinfo', '/artiklar/', '/artiklar', '/js/', '/css',
    '/bilder/', '/.git/HEAD', '/README.md', '/SECURITY.md', '/artiklar/_mall.html', '/test/x', '/docs/x',
    '/verktyg/x', '/node_modules/x', '/__pycache__/x', '/x.php', '/x.php/a.html', '/x.php.jpg',
    '/index.html~', '/backup.tar.gz', '/bilder/lank.png', '/.well-known/', '/.well-known/acme-challenge/x',
    '/.well-known/security.txt?a=1', '/test/hemlig.txt', '/_headers', '/index.html/x.css', '/js/main.js/x.html',
    '/config.json', '/export.csv', '/id_rsa', '/js/installningar.inc', '/index.html', '/index.html?a=1',
    '/tjanster', '/tjanster/', '/tjanster/nis2-cybersakerhetslagen.html')]
BEGARANDEN += [
    (MED, 'POST', '/', {}), (MED, 'HEAD', '/', {}), (MED, 'OPTIONS', '/', {}),
    (MED, 'GET', '/css/style.css', {'Range': 'bytes=999999999-'}),
    (MED, 'GET', '/artiklar.html', {'X-Forwarded-Proto': None}),                    # okrypterat
    (MED, 'GET', '/.well-known/acme-challenge/x', {'X-Forwarded-Proto': None}),
    (MED, 'GET', '/artiklar.html', {'Host': 'www.portalcs.se'}),
    # Kropp i GET (F26): ska ge 400 i båda lagren. _kropp skickas efter headrarna.
    (MED, 'GET', '/', {'Content-Length': '5', '_kropp': 'hallo'}),
    (MED, 'GET', '/', {'Transfer-Encoding': 'chunked', '_kropp': '0\r\n\r\n'}),
    (UTAN, 'GET', '/', {'Content-Length': '5', '_kropp': 'hallo'}),
    (UTAN, 'GET', '/', {'Transfer-Encoding': 'chunked', '_kropp': '0\r\n\r\n'}),
    (UTANALIAS, 'GET', '/', {'Content-Length': '5', '_kropp': 'hallo'}),
    (UTANALIAS, 'GET', '/', {'Transfer-Encoding': 'chunked', '_kropp': '0\r\n\r\n'}),
    (IDX, 'GET', '/', {}),
]
BEGARANDEN += [(UTAN, 'GET', p, {}) for p in (
    '/', '/.git/HEAD', '/.env', '/README.md', '/test/x', '/docs/x', '/verktyg/x', '/x.php', '/x.php.jpg',
    '/index.html~', '/backup.tar.gz', '/security.txt', '/js/', '/favicon.ico', '/test/hemlig.txt', '/_headers',
    '/artiklar/_mall.html', '/SECURITY.md', '/index.html')]
# Bara mod_rewrite: här syns varje rewrite-regel utan att reservskyddet täcker.
BEGARANDEN += [(UTANALIAS, 'GET', p, {}) for p in (
    '/', '/.git/HEAD', '/.env', '/README.md', '/SECURITY.md', '/artiklar/_mall.html', '/_headers',
    '/test/hemlig.txt', '/docs/hemlig.txt', '/node_modules/hemlig.txt', '/x.php', '/x.php/a.html',
    '/x.php.jpg', '/index.html~', '/backup.tar.gz', '/nyckel.asc', '/js/', '/bilder/', '/artiklar/',
    '/index.html', '/tjanster/')]


def begar(port, metod, sokvag, extra):
    headrar = {'Host': 'portalcs.se', 'X-Forwarded-Proto': 'https'}
    headrar.update(extra)
    kropp_ut = headrar.pop('_kropp', None)
    k = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    try:
        k.putrequest(metod, sokvag, skip_host=True, skip_accept_encoding=True)
        for namn, varde in headrar.items():
            if varde is not None:
                k.putheader(namn, varde)
        k.endheaders(kropp_ut.encode('ascii') if kropp_ut else None)
        svar = k.getresponse()
        kropp = svar.read()
        h = sorted((n.lower(), v) for n, v in svar.getheaders() if n.lower() not in FLYKTIGA)
        return '%s %s:%d %s -> %d %s egen_felsida=%s' % (
            metod, sokvag, port, extra or '', svar.status, h, b'Sidan hittades inte' in kropp)
    except (http.client.HTTPException, OSError) as e:
        return '%s %s:%d -> FEL %s' % (metod, sokvag, port, type(e).__name__)
    finally:
        k.close()


def prov(med_fuzz):
    bild = [begar(*b) for b in BEGARANDEN]
    if med_fuzz:
        for port in (MED, UTAN, UTANALIAS):
            ut = subprocess.run([sys.executable, os.path.join(HAR, 'fuzz_sokvag.py'), '127.0.0.1:%d' % port,
                                 os.path.join(RIGG, 'nu')], capture_output=True, text=True).stdout
            bild.append('fuzz:%d %s' % (port, ut.strip().split('\n')[-1]))
    return bild


with open(MALFILER[0], encoding='utf-8') as f:
    original = f.read()
rader = original.split('\n')


def skriv(text):
    for fil in MALFILER:
        with open(fil, 'w', encoding='utf-8') as f:
            f.write(text)


kandidater = [i for i, r in enumerate(rader)
              if r.strip() and not r.strip().startswith('#') and not r.strip().startswith('<')]
# Fuzzningen är långsam och behövs bara för rader som styr åtkomst.
ATKOMST = re.compile(r'^\s*(Rewrite|RedirectMatch 404|Options|DirectoryIndex)')
try:
    grund_snabb, grund_full = prov(False), None
    overlevde, dodade = [], 0
    for n, i in enumerate(kandidater, 1):
        skriv('\n'.join(rader[:i] + rader[i + 1:]))
        markt = prov(False) != grund_snabb
        if not markt and ATKOMST.match(rader[i]):
            if grund_full is None:
                skriv(original)
                grund_full = prov(True)
                skriv('\n'.join(rader[:i] + rader[i + 1:]))
            markt = prov(True) != grund_full
        if markt:
            dodade += 1
        else:
            overlevde.append(i)
        print('\r%d/%d' % (n, len(kandidater)), end='', file=sys.stderr)
finally:
    skriv(original)
print('', file=sys.stderr)
# Överlevare som är förklarade. Allt annat är en ny lucka i proven eller en död rad.
KANDA = (
    (r'^ErrorDocument (400|401|406|410|415|500|503) ', 'felkoden går inte att framkalla i riggen'),
    (r'^AddType |^ForceType |^ExpiresByType (application/javascript|image/x-icon|text/xml) ',
     'riggens typtabell ger redan samma typ; raden behövs på servrar med annan tabell'),
    (r'^Header always set X-Robots-Tag "noindex"$', 'täcks även av FilesMatch-regeln för .txt'),
    (r'^Header always unset X-(Powered-By|Loopia-Node)$', 'riggen sätter headern i den andra tabellen'),
    (r'^RewriteCond %\{ENV:REDIRECT_STATUS\}', 'Apache byter själv metod till GET för felsidan; skyddsnät'),
    (r'^RewriteCond %\{HTTPS\} !=on$', 'riggen kör http, så villkoret är alltid sant'),
    (r'^RewriteCond %\{THE_REQUEST\} \^\[A-Z\]\+\\ /index', 'i riggen når DirectoryIndex uppslag av /index.html '
     'inte regeln; skyddsnät mot slinga på servrar där det gör det'),
    (r'^RewriteRule \(\\\.\(md\|py\|', 'befintliga filer stoppas även av listan över tillåtna ändelser (F25); '
     'spärrlistan står kvar som eget lager och speglas i mod_alias'),
)
print('%d direktiv muterade: %d märktes av proven, %d överlevde' % (len(kandidater), dodade, len(overlevde)))
nya = 0
for i in overlevde:
    text = rader[i].strip()
    skal = next((s for m, s in KANDA if re.search(m, text)), None)
    nya += skal is None
    print('%s  rad %3d  %s%s' % ('FÖRKLARAD ' if skal else 'OFÖRKLARAD', i + 1, text[:70], '  <- ' + skal if skal else ''))
print('%d oförklarade överlevare' % nya)
sys.exit(1 if nya else 0)
