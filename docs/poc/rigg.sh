#!/bin/sh
# Startar eller stoppar lokala Apache-instanser för PoC-körningarna.
#   docs/poc/rigg.sh start RIGGKATALOG   (kataloger: fore, nu, fore-idx, nu-idx)
#   docs/poc/rigg.sh stop  RIGGKATALOG
# Port 8790+n: alla moduler. Port 8890+n: utan mod_rewrite (bara reservskyddet
# i mod_alias). Port 8990+n: utan mod_alias (bara mod_rewrite). De två sista
# finns för att lagren ska gå att prova var för sig; annars döljer de varandra.
# Instanserna lyssnar bara på 127.0.0.1. Kräver paketet apache2.
set -e
LAGE="$1"; RIGG="$(cd "$2" && pwd)"; M=/usr/lib/apache2/modules
n=0
for katalog in fore nu fore-idx nu-idx; do
  for variant in med utan utanalias; do
    case "$variant" in med) port=$((8790 + n)) ;; utan) port=$((8890 + n)) ;; *) port=$((8990 + n)) ;; esac
    conf="$RIGG/$katalog-$variant.conf"
    if [ "$LAGE" = start ]; then
      {
        echo "ServerRoot \"$RIGG\""
        echo "PidFile \"$RIGG/$katalog-$variant.pid\""
        echo "ErrorLog \"$RIGG/$katalog-$variant.log\""
        echo "Listen 127.0.0.1:$port"
        echo "ServerName portalcs.se"
        for mod in mpm_event authz_core mime dir headers expires autoindex; do
          echo "LoadModule ${mod}_module $M/mod_$mod.so"
        done
        [ "$variant" != utan ] && echo "LoadModule rewrite_module $M/mod_rewrite.so"
        [ "$variant" != utanalias ] && echo "LoadModule alias_module $M/mod_alias.so"
        echo "TypesConfig /etc/mime.types"
        # Samma standardlista som Debian/Ubuntu och många webbhotell.
        echo "DirectoryIndex index.html index.cgi index.pl index.php index.xhtml index.htm"
        # PHP-hanterare tar emot extra sökväg efter filnamnet (/x.php/a.html).
        # Riggen har ingen PHP, så beteendet efterliknas för de ändelserna.
        echo '<FilesMatch "\.(php|phtml|phar)">'
        echo "  AcceptPathInfo On"
        echo "</FilesMatch>"
        echo "DocumentRoot \"$RIGG/$katalog\""
        echo "<Directory \"$RIGG/$katalog\">"
        echo "  AllowOverride All"
        echo "  Options Indexes FollowSymLinks"
        echo "  Require all granted"
        # Efterliknar ett webbhotell som själv lägger till headrar, så att
        # det går att se att .htaccess tar bort dem.
        echo '  Header set X-Powered-By "PHP/8.3.0"'
        echo '  Header set X-Loopia-Node "nod-17"'
        echo '  Header always set Set-Cookie "lastbalans=nod17; Path=/"'
        echo '  Header set Set-Cookie "spar=1; Path=/"'
        echo "</Directory>"
      } > "$conf"
      /usr/sbin/apache2 -f "$conf" -k start
    else
      [ -f "$conf" ] && /usr/sbin/apache2 -f "$conf" -k stop || true
    fi
  done
  n=$((n + 1))
done
