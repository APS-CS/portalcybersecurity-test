#!/bin/sh
# Bygger dokumentrötterna som serverproven körs mot (rapporten avsnitt 2.1).
#   docs/poc/forbered.sh RIGGKATALOG [FÖRE-REF] [EFTER-REF]
# Standard: före = FORE_HARDNING i referenser.env, efter = HEAD. EFTER-REF = DISK
# använder arbetskopian som den är, även oincheckade ändringar.
#
# Skapar fore/, nu/, fore-idx/ och nu-idx/ i RIGGKATALOG och planterar samma
# provfiler i alla. Förrådets arbetskopia rörs inte: plantera aldrig provfiler
# där, eftersom de då kan följa med vid uppladdning eller incheckning.
set -e
ROT="$(cd "$(dirname "$0")/../.." && pwd)"
. "$ROT/docs/poc/referenser.env"
RIGG="$1"; FORE="${2:-$FORE_HARDNING}"; EFTER="${3:-HEAD}"
[ -n "$RIGG" ] || { echo "ange RIGGKATALOG" >&2; exit 2; }
case "$(cd "$(dirname "$RIGG")" 2>/dev/null && pwd)/" in
  "$ROT"/*) echo "RIGGKATALOG får inte ligga i förrådet" >&2; exit 2 ;;
esac
rm -rf "$RIGG/fore" "$RIGG/nu" "$RIGG/fore-idx" "$RIGG/nu-idx"
mkdir -p "$RIGG/fore" "$RIGG/nu"
git -C "$ROT" archive "$FORE"  | tar -x -C "$RIGG/fore"
if [ "$EFTER" = DISK ]; then
  # Arbetskopian som den ser ut nu, även oincheckade ändringar.
  (cd "$ROT" && git ls-files -z | xargs -0 cp --parents -t "$RIGG/nu")
else
  git -C "$ROT" archive "$EFTER" | tar -x -C "$RIGG/nu"
fi

for d in fore nu; do
  D="$RIGG/$d"
  mkdir -p "$D/.git" "$D/verktyg"
  echo 'ref: refs/heads/main'       > "$D/.git/HEAD"
  echo '[remote "origin"] url = https://x' > "$D/.git/config"
  echo 'HEMLIG=1'                   > "$D/.env"
  # Kopiorna får en egen markör, så att de går att skilja från index.html.
  for f in index.html~ index.html.bak index.html.old; do { cat "$D/index.html"; echo '<!-- KVARGLOMD KOPIA -->'; } > "$D/$f"; done
  echo 'arkiv'                      > "$D/backup.tar.gz"
  echo '-----BEGIN PGP PRIVATE KEY BLOCK-----' > "$D/nyckel.asc"
  echo 'db: hemligt'                > "$D/conf.yml"
  echo '<?php $losen = "hemligt"; ?>' > "$D/x.php"
  # Dubbla ändelser: körs som PHP på servrar där hanteraren satts med AddHandler.
  cp "$D/x.php" "$D/x.php.jpg"
  cp "$D/x.php" "$D/bilder/bild.php.png"
  cp "$D/x.php" "$D/x.phtml"
  # Utvecklingsfiler och mappar som aldrig ska gå att hämta.
  for m in test docs node_modules __pycache__; do mkdir -p "$D/$m"; echo "INTERN FIL i $m" > "$D/$m/hemlig.txt"; done
  echo 'INTERN MALL' > "$D/artiklar/_mall.html"
  echo 'INTERN KONFIG' > "$D/_config.yml.txt"; echo 'INTERN KONFIG' > "$D/_headers"
  # Ändelser som ingen spärrlista känner till (F25): bara listan över
  # tillåtna ändelser stoppar dem.
  echo '{"losen": "HEMLIG-JSON"}'          > "$D/config.json"
  echo 'namn;epost;HEMLIG-CSV'               > "$D/export.csv"
  echo '-----BEGIN OPENSSH PRIVATE KEY----- HEMLIG-NYCKEL' > "$D/id_rsa"
  echo 'HEMLIG-INC'                           > "$D/js/installningar.inc"
  # Symbolisk länk till en fil som ägs av någon annan (root).
  ln -sf /etc/hostname "$D/bilder/lank.png"
  [ -f "$D/verktyg/kontrollera_publicering.py" ] || echo 'x=1' > "$D/verktyg/kontrollera_publicering.py"
  # Indexfallet (F13): ingen index.html, men en index.php.
  cp -r "$D" "$D-idx"
  rm "$D-idx/index.html"
  cp "$D/x.php" "$D-idx/index.php"
  echo 'ANNAN STARTSIDA' > "$D-idx/index.htm"
done
echo "klart: $RIGG/{fore,nu,fore-idx,nu-idx} (före = $FORE, efter = $EFTER)"
