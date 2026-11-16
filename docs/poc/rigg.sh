#!/bin/sh
# Startar eller stoppar lokala Apache-instanser för PoC-körningarna.
#   docs/poc/rigg.sh start RIGGKATALOG   (kataloger: fore, nu, fore-idx, nu-idx)
#   docs/poc/rigg.sh stop  RIGGKATALOG
# Port 8790+n: med mod_rewrite. Port 8890+n: utan mod_rewrite (reservskyddet).
# Instanserna lyssnar bara på 127.0.0.1. Kräver paketet apache2.
set -e
LAGE="$1"; RIGG="$(cd "$2" && pwd)"; M=/usr/lib/apache2/modules
n=0
for katalog in fore nu fore-idx nu-idx; do
  for variant in med utan; do
    if [ "$variant" = med ]; then port=$((8790 + n)); else port=$((8890 + n)); fi
    conf="$RIGG/$katalog-$variant.conf"
    if [ "$LAGE" = start ]; then
      {
        echo "ServerRoot \"$RIGG\""
        echo "PidFile \"$RIGG/$katalog-$variant.pid\""
        echo "ErrorLog \"$RIGG/$katalog-$variant.log\""
        echo "Listen 127.0.0.1:$port"
        echo "ServerName portalcs.se"
        for mod in mpm_event authz_core mime dir alias headers expires autoindex; do
          echo "LoadModule ${mod}_module $M/mod_$mod.so"
        done
        [ "$variant" = med ] && echo "LoadModule rewrite_module $M/mod_rewrite.so"
        echo "TypesConfig /etc/mime.types"
        # Samma standardlista som Debian/Ubuntu och många webbhotell.
        echo "DirectoryIndex index.html index.cgi index.pl index.php index.xhtml index.htm"
        echo "DocumentRoot \"$RIGG/$katalog\""
        echo "<Directory \"$RIGG/$katalog\">"
        echo "  AllowOverride All"
        echo "  Options Indexes FollowSymLinks"
        echo "  Require all granted"
        echo "</Directory>"
      } > "$conf"
      /usr/sbin/apache2 -f "$conf" -k start
    else
      [ -f "$conf" ] && /usr/sbin/apache2 -f "$conf" -k stop || true
    fi
  done
  n=$((n + 1))
done
