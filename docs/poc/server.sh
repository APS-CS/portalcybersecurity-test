#!/bin/sh
# PoC för serverfynden. Kör samma prov mot en instans och skriver ut
# det faktiska svaret per fynd.
#   docs/poc/server.sh BAS [BAS_INDEXFALL] [BAS_UTAN_REWRITE]
# Exempel: docs/poc/server.sh http://127.0.0.1:8791 http://127.0.0.1:8793 http://127.0.0.1:8891
# Värdnamn och https anges med headrar, eftersom reglerna kräver portalcs.se.
BAS="$1"; IDX="$2"; UTAN="$3"
H1='Host: portalcs.se'; H2='X-Forwarded-Proto: https'
kod()    { curl -s -o /dev/null -w '%{http_code}' -H "$H1" -H "$H2" "$@"; }
header() { curl -s -D - -o /dev/null -H "$H1" -H "$H2" "$2" | tr -d '\r' | grep -i "^$1:" | cut -d' ' -f2- ; }
rad()    { printf '%-4s %-44s %s\n' "$1" "$2" "$3"; }

rad F01 'Strict-Transport-Security' "$(header Strict-Transport-Security "$BAS/")"
for m in POST PUT DELETE OPTIONS PROPFIND; do rad F02 "$m /" "$(kod -X $m "$BAS/")"; done
rad F03 'TRACE / (ekar headern X-Prov?)' "$(kod -X TRACE "$BAS/") $(curl -s -X TRACE -H "$H1" -H "$H2" -H 'X-Prov: hemlig-kaka' "$BAS/" | grep -c 'X-Prov: hemlig-kaka') träff"
for p in index.html~ index.html.bak index.html.old backup.tar.gz nyckel.asc conf.yml x.php verktyg/kontrollera_publicering.py; do
  rad F04 "GET /$p" "$(kod "$BAS/$p")"
done
rad F04 'GET /x.php (visas källkoden?)' "$(curl -s -H "$H1" -H "$H2" "$BAS/x.php" | grep -c 'losen') träff"
rad F05 'Range utanför filen: status' "$(kod -H 'Range: bytes=999999999-' "$BAS/css/style.css")"
rad F05 'Range utanför filen: egen felsida?' "$(curl -s -H "$H1" -H "$H2" -H 'Range: bytes=999999999-' "$BAS/css/style.css" | grep -c 'Sidan hittades inte') träff"
if [ -n "$UTAN" ]; then
  for p in .git/HEAD .git/config .env README.md verktyg/kontrollera_publicering.py; do
    rad F06 "utan mod_rewrite: GET /$p" "$(kod "$UTAN/$p")"
  done
fi
rad F07 'CSP default-src / base-uri / trusted-types' "$(header Content-Security-Policy "$BAS/" | grep -oE "default-src [^;]*|base-uri [^;]*|trusted-types [^;\"]*" | tr '\n' ' ')"
rad F08 'GET /security.txt' "$(kod "$BAS/security.txt") $(curl -s -o /dev/null -w '%{redirect_url}' -H "$H1" -H "$H2" "$BAS/security.txt")"
rad F09 'X-DNS-Prefetch-Control' "$(header X-DNS-Prefetch-Control "$BAS/")"
rad F10 'Referrer-Policy' "$(header Referrer-Policy "$BAS/")"
rad F11 'Permissions-Policy: antal funktioner' "$(header Permissions-Policy "$BAS/" | tr ',' '\n' | grep -c '=()')"
rad F12 'Origin-Agent-Cluster' "$(header Origin-Agent-Cluster "$BAS/")"
if [ -n "$IDX" ]; then
  rad F13 'GET / utan index.html, med index.php' "$(kod "$IDX/") $(curl -s -H "$H1" -H "$H2" "$IDX/" | grep -c 'losen') träff på PHP-källkod"
fi
for f in .well-known/security.txt pgp-key.txt sitemap.xml; do
  rad F14 "Cache-Control /$f" "$(header Cache-Control "$BAS/$f")"
done
rad F15 'CSP på /bilder/logo.svg' "$(header Content-Security-Policy "$BAS/bilder/logo.svg" | cut -c1-60)"
rad F15 'CSP på /js/main.js' "$(header Content-Security-Policy "$BAS/js/main.js" | cut -c1-60)"
rad F16 'GET /artiklar.html?fbclid=abc' "$(kod "$BAS/artiklar.html?fbclid=abc") $(curl -s -o /dev/null -w '%{redirect_url}' -H "$H1" -H "$H2" "$BAS/artiklar.html?fbclid=abc")"
# Kontroll: legitima filer ska fortfarande svara 200.
fel=0
for f in index.html artiklar.html .well-known/security.txt pgp-key.txt robots.txt sitemap.xml site.webmanifest bilder/logo.svg js/main.js css/style.css; do
  [ "$(kod "$BAS/$f")" = 200 ] || { fel=$((fel + 1)); rad KTRL "GET /$f" "$(kod "$BAS/$f")"; }
done
rad KTRL 'legitima filer som inte svarar 200' "$fel"
