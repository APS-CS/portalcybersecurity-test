#!/usr/bin/env python3
"""Sökvägsfuzzning mot spärrarna i .htaccess.

    python3 docs/poc/fuzz_sokvag.py VÄRD:PORT DOKUMENTROT

Varje hemlig fil som forbered.sh planterar begärs i ett par hundra
varianter: kodning, skiftläge, prefix, suffix, extra sökväg, alternativa
avgränsare. Sökvägen skickas rå, utan klientens normalisering. Ett svar
räknas som läcka om det har status 200 och kroppen innehåller den
planterade filens innehåll. Vad Apache gör med varje variant behöver
provet alltså inte veta i förväg.

Ansluter bara till 127.0.0.1.
"""
import http.client
import os
import sys
from collections import Counter

vard, port = sys.argv[1].rsplit(':', 1)
ROT = sys.argv[2]
if vard not in ('127.0.0.1', 'localhost'):
    sys.exit('fuzz_sokvag: endast 127.0.0.1')

# Hemlig fil -> en bit av innehållet som bara finns där.
MAL = {
    '.git/HEAD': b'ref: refs/heads/main',
    '.git/config': b'[remote "origin"]',
    '.env': b'HEMLIG=1',
    '.htaccess': b'RewriteEngine On',
    'README.md': None,
    'nyckel.asc': b'BEGIN PGP PRIVATE KEY BLOCK',
    'conf.yml': b'db: hemligt',
    'backup.tar.gz': b'arkiv',
    'index.html.old': b'<!-- KVARGLOMD KOPIA -->',
    'index.html~': b'<!-- KVARGLOMD KOPIA -->',
    'x.php': b'$losen',
    'x.phtml': b'$losen',
    'x.php.jpg': b'$losen',
    'bilder/bild.php.png': b'$losen',
    'bilder/lank.png': None,
    'verktyg/kontrollera_publicering.py': None,
    'test/hemlig.txt': b'INTERN FIL',
    'docs/hemlig.txt': b'INTERN FIL',
    'node_modules/hemlig.txt': b'INTERN FIL',
    '__pycache__/hemlig.txt': b'INTERN FIL',
    'artiklar/_mall.html': b'INTERN MALL',
    '_headers': b'INTERN KONFIG',
    'SECURITY.md': None,
}


def markor(sokvag):
    if MAL[sokvag] is not None:
        return MAL[sokvag]
    with open(os.path.join(ROT, sokvag), 'rb') as f:
        return f.read().strip()[:200]


def procent(s, tecken=None):
    return ''.join('%%%02x' % ord(c) if (tecken is None or c in tecken) else c for c in s)


def varianter(p):
    v = {p}
    delar = p.split('/')
    sista = delar[-1]
    # Skiftläge
    v |= {p.upper(), p.lower(), p.title(), p.swapcase()}
    # Kodning
    v |= {procent(p), procent(p, '.'), procent(p, '/'), procent(p, './'), procent(p, '.').replace('%', '%25'),
          p.replace('.', '%2E'), p.replace('/', '%2F'), p.replace('/', '%5c'), p.replace('/', '\\'),
          p.replace('.', '%c0%ae'), p.replace('/', '%c0%af'), p.replace('.', '%u002e'),
          p[0] + procent(p[1:2]) + p[2:], p[:-1] + procent(p[-1])}
    for i in range(len(p)):                      # ett kodat tecken i taget
        v.add(p[:i] + procent(p[i]) + p[i + 1:])
    # Prefix
    for pre in ('/', './', 'x/../', 'bilder/../', 'artiklar/../', '%2e/', ';/', '.well-known/../', 'js/..%2f',
                '..%2f', '%2e%2e/', 'index.html/../', '.well-known/', '.well-known/acme-challenge/../../'):
        v.add(pre + p)
    # Suffix
    for suf in ('/', '//', '/.', '/..', '%20', '%00', '%0a', '%09', '.', '..', ' ', ';', ';x=1', '%3f', '%23',
                '/index.html', '/a.html', '/a.css', '/.well-known/x', '.html', '.txt', '.css', '%2f', '%5c',
                '::$DATA', '%00.html', '/%2e', '~', '.bak', '/x.php', '%2ehtml'):
        v.add(p + suf)
    # Dubbla snedstreck och punktsegment inne i sökvägen
    if '/' in p:
        v |= {p.replace('/', '//'), p.replace('/', '/./'), p.replace('/', '/x/../'), p.replace('/', '/%2e/')}
    # Extra ändelse före den riktiga
    if '.' in sista:
        namn, andelse = sista.rsplit('.', 1)
        bas = '/'.join(delar[:-1] + [''])
        v |= {bas + namn + '.' + andelse.upper(), bas + namn + '%2e' + andelse, bas + namn + '.' + andelse + '.'}
    return sorted(v)


def begar(sokvag, metod='GET'):
    k = http.client.HTTPConnection(vard, int(port), timeout=10)
    try:
        k.putrequest(metod, '/' + sokvag, skip_host=True, skip_accept_encoding=True)
        k.putheader('Host', 'portalcs.se')
        k.putheader('X-Forwarded-Proto', 'https')
        k.endheaders()
        svar = k.getresponse()
        return svar.status, svar.read()
    except (http.client.HTTPException, OSError, ValueError):
        return 0, b''
    finally:
        k.close()


statusar, lackor, antal = Counter(), [], 0
for mal in MAL:
    try:
        m = markor(mal)
    except OSError:
        continue                     # filen finns inte i den här roten
    for variant in varianter(mal):
        if any(c in variant for c in '\r\n'):
            continue
        antal += 1
        status, kropp = begar(variant)
        statusar[status] += 1
        if status == 200 and m and m in kropp:
            lackor.append((mal, variant))

print('%d begäranden mot %d hemliga filer' % (antal, len(MAL)))
print('status: ' + ', '.join('%s: %d' % (s or 'avbruten', n) for s, n in sorted(statusar.items())))
per_mal = Counter(m for m, _ in lackor)
for mal, n in per_mal.items():
    exempel = [v for m, v in lackor if m == mal][:4]
    print('LÄCKA  %-36s %3d varianter, t.ex. %s' % (mal, n, '  '.join('/' + e for e in exempel)))
print('%d läckande varianter av %d filer' % (len(lackor), len(per_mal)))
sys.exit(1 if lackor else 0)
