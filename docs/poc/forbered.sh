#!/bin/sh
# Bygger dokumentrötterna som serverproven körs mot (rapporten avsnitt 2.1).
#   docs/poc/forbered.sh RIGGKATALOG [FÖRE-REF] [EFTER-REF]
# Standard: före = 814de48 (före härdning), efter = HEAD.
#
# Skapar fore/, nu/, fore-idx/ och nu-idx/ i RIGGKATALOG och planterar samma
# provfiler i alla. Förrådets arbetskopia rörs inte: plantera aldrig provfiler
# där, eftersom de då kan följa med vid uppladdning eller incheckning.
set -e
ROT="$(cd "$(dirname "$0")/../.." && pwd)"
RIGG="$1"; FORE="${2:-814de48}"; EFTER="${3:-HEAD}"
[ -n "$RIGG" ] || { echo "ange RIGGKATALOG" >&2; exit 2; }
case "$(cd "$(dirname "$RIGG")" 2>/dev/null && pwd)/" in
  "$ROT"/*) echo "RIGGKATALOG får inte ligga i förrådet" >&2; exit 2 ;;
esac
rm -rf "$RIGG/fore" "$RIGG/nu" "$RIGG/fore-idx" "$RIGG/nu-idx"
mkdir -p "$RIGG/fore" "$RIGG/nu"
git -C "$ROT" archive "$FORE"  | tar -x -C "$RIGG/fore"
git -C "$ROT" archive "$EFTER" | tar -x -C "$RIGG/nu"

for d in fore nu; do
  D="$RIGG/$d"
  mkdir -p "$D/.git" "$D/verktyg"
  echo 'ref: refs/heads/main'       > "$D/.git/HEAD"
  echo '[remote "origin"] url = https://x' > "$D/.git/config"
  echo 'HEMLIG=1'                   > "$D/.env"
  for f in index.html~ index.html.bak index.html.old; do cp "$D/index.html" "$D/$f"; done
  echo 'arkiv'                      > "$D/backup.tar.gz"
  echo '-----BEGIN PGP PRIVATE KEY BLOCK-----' > "$D/nyckel.asc"
  echo 'db: hemligt'                > "$D/conf.yml"
  echo '<?php $losen = "hemligt"; ?>' > "$D/x.php"
  [ -f "$D/verktyg/kontrollera_publicering.py" ] || echo 'x=1' > "$D/verktyg/kontrollera_publicering.py"
  # Indexfallet (F13): ingen index.html, men en index.php.
  cp -r "$D" "$D-idx"
  rm "$D-idx/index.html"
  cp "$D/x.php" "$D-idx/index.php"
done
echo "klart: $RIGG/{fore,nu,fore-idx,nu-idx} (före = $FORE, efter = $EFTER)"
