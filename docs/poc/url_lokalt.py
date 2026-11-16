#!/usr/bin/env python3
"""Kör publiceringskontrollens --url-läge mot en lokal server i stället för produktion.

    SSL_CERT_FILE=CERT.pem python3 docs/poc/url_lokalt.py \\
        verktyg/kontrollera_publicering.py --url https://portalcs.se

Namnuppslaget för portalcs.se pekas om till 127.0.0.1 inne i processen.
Alla andra värdnamn stoppas med ett fel, så att ingenting kan nå nätet.
Kräver en lokal Apache med TLS för portalcs.se på 127.0.0.1:443 och att
SSL_CERT_FILE pekar på dess (självsignerade) certifikat.
"""
import runpy
import socket
import sys

_uppslag = socket.getaddrinfo


def lokalt_uppslag(vard, *argument, **nyckelord):
    if vard not in ('portalcs.se', '127.0.0.1'):
        raise OSError('url_lokalt: anslutning till %r stoppad' % vard)
    return _uppslag('127.0.0.1', *argument, **nyckelord)


socket.getaddrinfo = lokalt_uppslag
sys.argv = sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
