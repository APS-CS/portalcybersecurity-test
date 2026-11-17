#!/bin/sh
# Lokal Apache med TLS för portalcs.se på 127.0.0.1:80 och :443, med förrådet
# som DocumentRoot. Krävs av klientkod.mjs och av url_lokalt.py.
#   sudo docs/poc/tls.sh start RIGGKATALOG [DOKUMENTROT]
#   sudo docs/poc/tls.sh stop  RIGGKATALOG
# DOKUMENTROT är förrådet om den utelämnas. Ange en utexporterad äldre version
# (git archive REF | tar -x -C KATALOG) för att jämföra mot den, till exempel
# med stilavtryck.mjs.
#
# Webbläsaren behöver riktig https: CSP:ns upgrade-insecure-requests skriver
# annars om alla underresurser till https och de går inte att ladda.
# Certifikatet är självsignerat och skapas i RIGGKATALOG. Ta bort katalogen
# efter provningen. Portarna under 1024 kräver sudo.
set -e
ROT="$(cd "$(dirname "$0")/../.." && pwd)"
LAGE="$1"; M=/usr/lib/apache2/modules
[ -d "$2" ] || { mkdir -p "$2" && [ -z "$SUDO_USER" ] || chown "$SUDO_USER" "$2"; }   # ägs av den som körde sudo
RIGG="$(cd "$2" && pwd)"
DOK="${3:-$ROT}"
CONF="$RIGG/tls.conf"
# Väntar tills Apache har avslutat. apache2 -k stop återvänder innan
# porten är släppt, och en start direkt efteråt misslyckas då.
vanta_stopp() {
  pid=$(cat "$1" 2>/dev/null) || return 0
  i=0
  while [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null && [ $i -lt 100 ]; do sleep 0.1; i=$((i + 1)); done
}
if [ "$LAGE" = stop ]; then
  [ -f "$CONF" ] && /usr/sbin/apache2 -f "$CONF" -k stop || true
  vanta_stopp "$RIGG/tls.pid"
  exit 0
fi
[ -f "$RIGG/cert.pem" ] || openssl req -x509 -newkey rsa:2048 -nodes -days 2 \
  -keyout "$RIGG/nyckel.pem" -out "$RIGG/cert.pem" -subj /CN=portalcs.se \
  -addext subjectAltName=DNS:portalcs.se >/dev/null 2>&1
ANV="${SUDO_USER:-$(id -un)}"
{
  echo "ServerRoot \"$RIGG\""
  echo "PidFile \"$RIGG/tls.pid\""
  echo "ErrorLog \"$RIGG/tls.log\""
  echo "Listen 127.0.0.1:80"
  echo "Listen 127.0.0.1:443"
  echo "ServerName portalcs.se"
  echo "User $ANV"
  echo "Group $(id -gn "$ANV")"
  for mod in mpm_event authz_core mime dir alias rewrite headers expires autoindex ssl socache_shmcb; do
    echo "LoadModule ${mod}_module $M/mod_$mod.so"
  done
  echo "TypesConfig /etc/mime.types"
  echo "DocumentRoot \"$DOK\""
  echo "<Directory \"$DOK\">"
  echo "  AllowOverride All"
  echo "  Options Indexes FollowSymLinks"
  echo "  Require all granted"
  # Efterliknar ett webbhotell som själv lägger till en kaka.
  echo '  Header always set Set-Cookie "lastbalans=nod17; Path=/"'
  echo "</Directory>"
  echo "<VirtualHost 127.0.0.1:443>"
  echo "  ServerName portalcs.se"
  echo "  SSLEngine on"
  echo "  SSLCertificateFile \"$RIGG/cert.pem\""
  echo "  SSLCertificateKeyFile \"$RIGG/nyckel.pem\""
  echo "</VirtualHost>"
} > "$CONF"
/usr/sbin/apache2 -f "$CONF" -k start
# Klar först när servern svarar.
i=0
until curl -sk -o /dev/null --resolve portalcs.se:443:127.0.0.1 https://portalcs.se/ 2>/dev/null; do
  i=$((i + 1)); [ $i -ge 50 ] && { echo "tls.sh: servern svarar inte; se $RIGG/tls.log" >&2; exit 1; }
  sleep 0.1
done
echo "igång: https://portalcs.se -> 127.0.0.1 (certifikat: $RIGG/cert.pem)"
