#!/usr/bin/env python3
"""PoC för tredje omgången (kodkvalitet): R07–R11, K15–K17.

    python3 docs/poc/kvalitet.py [FÖRE-REF] [EFTER-REF]

Standard: före = 5b90882 (innan kodstädningen), efter = HEAD. Skriptet läser
filer ur git och räknar. Det ändrar ingenting och ansluter inte till något.
Varje rad är "ID variant prov utfall", som i de andra proven.
"""
import re
import subprocess
import sys
import unicodedata

ROT = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True,
                     cwd=__file__.rsplit('/', 1)[0]).stdout.strip()
FORE = sys.argv[1] if len(sys.argv) > 1 else '5b90882'
EFTER = sys.argv[2] if len(sys.argv) > 2 else 'HEAD'


def git(*arg):
    return subprocess.run(['git', '-C', ROT] + list(arg), capture_output=True, text=True, check=True).stdout


def las(ref, fil):
    return git('show', '%s:%s' % (ref, fil))


def filer(ref, andelse):
    return [f for f in git('ls-tree', '-r', '--name-only', ref).split('\n') if f.endswith(andelse)]


def rad(id_, variant, prov, utfall):
    print('%-4s %-5s %-58s %s' % (id_, variant, prov, utfall))


def varianter():
    return (('före', FORE), ('efter', EFTER))


# ---------- R07: delningsmetadata ----------
for namn, ref in varianter():
    sidor = [f for f in filer(ref, '.html') if f != '404.html' and 'noindex' not in las(ref, f)]
    for tagg in ('og:title', 'og:description'):
        saknas = [f for f in sidor if 'property="%s"' % tagg not in las(ref, f)]
        rad('R07', namn, 'indexerbara sidor utan %s' % tagg, '%d av %d' % (len(saknas), len(sidor)))

# ---------- R08: README mot koden ----------
PAPPER_SKRIPT = {'före': FORE, 'efter': EFTER}
for namn, ref in varianter():
    readme, main, css = las(ref, 'README.md'), las(ref, 'js/main.js'), las(ref, 'css/style.css')
    rad('R08', namn, 'README: brytpunkt 721 px i js/main.js',
        'påstås: %s, finns i main.js: %s' % ('(min-width: 721px)' in readme, '721' in main))
    rad('R08', namn, 'README: variabeln --navy i css/style.css',
        'påstås: %s, finns i css: %s' % ('--navy' in readme, '--navy' in css))
    stycke = re.search(r'laddas upp:(.*?)\)\.', readme, re.S)
    rad('R08', namn, 'README: .githooks/ i listan över filer som inte laddas upp',
        'nämns: %s, mappen spåras: %s' % (bool(stycke and '.githooks' in stycke.group(1)),
                                          '.githooks/pre-commit' in git('ls-tree', '-r', '--name-only', ref)))

# ---------- R09: kontroller av det som står på flera ställen ----------
for namn, ref in varianter():
    verktyg = las(ref, 'verktyg/kontrollera_publicering.py')
    kontroller = [f for f in ('lager_lika', 'tema_lika', 'situationer_lika', 'gemensamma_delar', 'metadata')
                  if re.search(r'^def %s\(' % f, verktyg, re.M)]
    rad('R09', namn, 'kontroller av dubbletter i publiceringskontrollen', '%d av 5: %s' % (len(kontroller), ', '.join(kontroller) or '-'))

# ---------- R10: dolda tecken, lista mot kategori ----------
gammal = las(FORE, 'verktyg/kontrollera_publicering.py')
m = re.search(r'^DOLDA_TECKEN = re\.compile\(.*?\n\)\n', gammal, re.M | re.S)
if not m:
    m = re.search(r'^DOLDA_TECKEN = re\.compile\(.*?\)\n\n', gammal, re.M | re.S)
ns = {'re': re}
exec(m.group(0), ns)
gammalt = ns['DOLDA_TECKEN']


def nytt(c):
    return c not in '\t\n\r' and unicodedata.category(c) in ('Cc', 'Cf', 'Zl', 'Zp', 'Cs', 'Co')


alla = [chr(i) for i in range(0x110000) if not 0xD800 <= i <= 0xDFFF]
# Osynliga tecken: styrtecken (utom tab och radslut), formattecken, rad- och styckeavgränsare.
osynliga = [c for c in alla if c not in '\t\n\r' and unicodedata.category(c) in ('Cc', 'Cf', 'Zl', 'Zp')]
privata = [c for c in alla if unicodedata.category(c) == 'Co']      # privat användning
for namn, f in (('före', lambda c: bool(gammalt.match(c))), ('efter', nytt)):
    missade = [c for c in osynliga if not f(c)]
    rad('R10', namn, 'osynliga kodpunkter (Cc, Cf, Zl, Zp) som kontrollen hittar',
        '%d av %d, missar t.ex. %s' % (len(osynliga) - len(missade), len(osynliga),
                                       ' '.join('U+%04X' % ord(c) for c in missade[:5]) or '-'))
    rad('R10', namn, 'kodpunkter för privat användning (Co) som kontrollen hittar',
        '%d av %d' % (sum(1 for c in privata if f(c)), len(privata)))
for c in ('\U000E0041', '\u206A', '\u0600', '\U0001D173'):
    rad('R10', 'prov', 'U+%04X %s' % (ord(c), unicodedata.name(c, '?')[:34]),
        'före: %s, efter: %s' % ('hittas' if gammalt.match(c) else 'MISSAS', 'hittas' if nytt(c) else 'MISSAS'))

# ---------- R11: mejltexterna ----------
for namn, ref in varianter():
    main = las(ref, 'js/main.js')
    rad('R11', namn, 'mejltexter: "Vi vill boka" / "Jag vill boka"',
        '%d / %d' % (main.count("'Vi vill boka ett samtal.'"), main.count("'Jag vill boka ett samtal.'")))

# ---------- K15: färger på flera ställen ----------
for namn, ref in varianter():
    css = las(ref, 'css/style.css')
    block = re.findall(r'([^{};/]*)\{([^{}]*--bg:[^{}]*)\}', css)
    egna = [b for b in block if re.search(r'--bg:\s*#', b[1])]
    hex_ = re.findall(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', re.sub(r'/\*.*?\*/', '', css, flags=re.S))
    rad('K15', namn, 'block som sätter --bg / varav med egna färgvärden', '%d / %d' % (len(block), len(egna)))
    rad('K15', namn, 'färgvärden (hex) skrivna i stilmallen', '%d' % len(hex_))
    gräns = css.find('/* --- Teman ---')
    utanfor = len(re.findall(r'#[0-9a-fA-F]{3,8}\b|rgba?\(', css[gräns:])) if gräns >= 0 else None
    rad('K15', namn, 'färgvärden utanför en samlad palett', 'ingen palett: alla %d' % len(hex_) if utanfor is None else str(utanfor))

# ---------- K16: död kod efter att tjänstelistan slutade sorteras ----------
for namn, ref in varianter():
    css, html, js = las(ref, 'css/style.css'), las(ref, 'index.html'), las(ref, 'js/main.js')
    rad('K16', namn, 'CSS-regler med [data-t=…]', str(len(re.findall(r'\[data-t="', css))))
    rad('K16', namn, 'data-t i index.html / id="lista-alla"', '%d / %d' % (html.count(' data-t="'), html.count('id="lista-alla"')))
    rad('K16', namn, 'skript som läser data-t, lista-alla eller lista-rek',
        str(len(re.findall(r'data-t|dataset\.t\b|lista-alla|lista-rek', js))))

# ---------- K17: main.js ----------
for namn, ref in varianter():
    main = las(ref, 'js/main.js')
    rubrik = main[:main.find('*/')]
    rad('K17', namn, "var mindreRorelse / 'use strict' deklarerade", '%d / %d' % (main.count('var mindreRorelse'), main.count("'use strict'")))
    rad('K17', namn, 'mailto:info@portalcs.se skrivet i koden', str(main.count('mailto:info@portalcs.se')))
    rad('K17', namn, 'kommentar som hänvisar till text som inte finns', str(main.count('Se kommentaren i början av blocket nedan')))
    rad('K17', namn, 'huvudkommentaren nämner situationsväljaren / koden finns',
        '%s / %s' % ('situationsväljaren' in rubrik, 'name="situation"' in main))
