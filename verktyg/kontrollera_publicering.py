#!/usr/bin/env python3
"""Kontrollerar att det publicerade är detsamma som det som ligger i git.

Två lägen, båda utan andra beroenden än Python 3 och git:

  python3 verktyg/kontrollera_publicering.py --katalog SÖKVÄG
      Jämför en nedladdad kopia av public_html (hämtad via SFTP) med
      förrådet, fil för fil med SHA-256. Rapporterar ändrade filer,
      saknade filer och filer som finns på servern men inte i git.
      Det sista är det viktiga: så syns en inplanterad fil.

  python3 verktyg/kontrollera_publicering.py --url https://portalcs.se
      Hämtar varje publik fil över HTTPS och jämför med förrådet.
      Kontrollerar också att säkerhetsheadrarna i svaret stämmer med
      .htaccess. Ser inte filer som inte finns i git och kan inte
      hämta .htaccess (den är spärrad), så läget ersätter inte det
      första.

Verktyget ändrar ingenting, varken lokalt eller på servern. Läget
--url gör en hämtning per publik fil mot den angivna adressen och
kontaktar ingenting annat. Kör det bara mot den egna webbplatsen.

Slutkod 0 betyder att allt stämmer, 1 att något avviker.
"""

import argparse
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
EJ_PUBLICERADE_MAPPAR = ('verktyg/', 'test/', 'docs/')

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
        if not os.path.isfile(sokvag):
            fel.append('SAKNAS    ' + namn)
            continue
        with open(sokvag, 'rb') as f:
            if summa(f.read()) != lokal_summa(namn):
                fel.append('ÄNDRAD    ' + namn)
    for mapp, undermappar, namnlista in os.walk(katalog, followlinks=False):
        for namn in namnlista:
            rel = os.path.relpath(os.path.join(mapp, namn), katalog).replace(os.sep, '/')
            if rel not in vantade:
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
    return fel


def main():
    p = argparse.ArgumentParser(description='Jämför det publicerade med git.')
    val = p.add_mutually_exclusive_group(required=True)
    val.add_argument('--katalog', help='nedladdad kopia av public_html')
    val.add_argument('--url', help='webbplatsens adress, t.ex. https://portalcs.se')
    a = p.parse_args()

    if git('status', '--porcelain').strip():
        print('Varning: arbetskopian har oincheckade ändringar. Jämförelsen görs '
              'mot filerna på disk, inte mot senaste incheckning.', file=sys.stderr)

    filer = publika_filer()
    fel = kontrollera_katalog(a.katalog, filer) if a.katalog else kontrollera_url(a.url, filer)
    for rad in fel:
        print(rad)
    print('%d filer kontrollerade, %d avvikelser.' % (len(filer), len(fel)))
    return 1 if fel else 0


if __name__ == '__main__':
    sys.exit(main())
