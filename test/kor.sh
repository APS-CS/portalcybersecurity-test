#!/bin/sh
# Sajtens testsvit. Kör från förrådets rot eller var som helst:
#
#   sh test/kor.sh                 snabbt: filkontroller, enhetsprov, fuzzning
#                                  (några minuter, kräver git, node 22+, python3)
#   sh test/kor.sh --installera    installerar playwright-core och Chromium
#                                  i test/ (en gång per miljö, kräver nätverk)
#   sh test/kor.sh --allt [--snabb] [BAS-REF]
#                                  allt, även Apache och webbläsare (10–20 min,
#                                  kräver dessutom apache2, curl och sudo)
#
# Slutar med felkod om något prov avviker. Se test/README.md.
set -e
ROT="$(cd "$(dirname "$0")/.." && pwd)"
TEST="$ROT/test"
PW_INDEX="$TEST/node_modules/playwright-core/index.mjs"
export PLAYWRIGHT_BROWSERS_PATH="$TEST/webblasare"

# Versionen i låsfilen, så att det installerade paketet kan jämföras mot den.
last_version() {
  node -e 'const l=require(process.argv[1]);process.stdout.write(l.packages["node_modules/playwright-core"].version)' "$TEST/package-lock.json"
}

case "$1" in
  --installera)
    # npm ci installerar exakt det som står i låsfilen och kontrollerar
    # kontrollsumman (integrity). Installationsskript körs inte (.npmrc).
    cd "$TEST"
    npm ci --ignore-scripts
    node "$TEST/node_modules/playwright-core/cli.js" install chromium-headless-shell
    echo "Installerat: playwright-core $(last_version) och Chromium i $PLAYWRIGHT_BROWSERS_PATH"
    ;;
  --allt)
    shift
    [ -f "$PW_INDEX" ] || { echo "playwright-core saknas. Kör först: sh test/kor.sh --installera" >&2; exit 2; }
    installerad=$(node -e 'process.stdout.write(require(process.argv[1]).version)' "$TEST/node_modules/playwright-core/package.json")
    if [ "$installerad" != "$(last_version)" ]; then
      echo "playwright-core $installerad är installerad men låsfilen anger $(last_version). Kör: sh test/kor.sh --installera" >&2
      exit 2
    fi
    PLAYWRIGHT_CORE="$PW_INDEX" exec sh "$ROT/docs/poc/kor_alla.sh" "$@"
    ;;
  ''|--snabb)
    exec sh "$ROT/docs/poc/kor_alla.sh" --utan-server
    ;;
  *)
    sed -n '2,12p' "$0" >&2; exit 2
    ;;
esac
