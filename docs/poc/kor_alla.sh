#!/bin/sh
# Kör alla prov mot arbetskopian och slutar med felkod om något avviker.
#
#   PLAYWRIGHT_CORE=…/playwright-core/index.mjs PLAYWRIGHT_BROWSERS_PATH=…/pw \
#     sh docs/poc/kor_alla.sh [--snabb | --utan-server] [BAS-REF]
#
# Vanligen startas skriptet av test/kor.sh, som sätter PLAYWRIGHT_CORE och
# PLAYWRIGHT_BROWSERS_PATH från test/node_modules och test/webblasare.
#
# BAS-REF är den version stilavtrycket jämförs mot (standard HEAD): 0
# skillnader betyder att inget som ritas har ändrats sedan den.
# --snabb hoppar över mutationsprovet och kör färre slumpade fall.
# --utan-server kör bara proven som inte behöver Apache, sudo eller
# webbläsare (några minuter, kräver git, node 22+ och python3).
#
# Tar 10–20 minuter. Kräver apache2, curl, git, node 22+, python3,
# playwright-core med chromium-headless-shell, och sudo (bara för tls.sh,
# som lyssnar på port 80 och 443). Allt lyssnar på 127.0.0.1 och allt
# skapas i en tillfällig katalog utanför förrådet, som tas bort när
# skriptet slutar, även vid fel.
ROT="$(cd "$(dirname "$0")/../.." && pwd)"; POC="$ROT/docs/poc"
SNABB=0; UTAN_SERVER=0; BAS=HEAD
for a in "$@"; do case "$a" in --snabb) SNABB=1 ;; --utan-server) UTAN_SERVER=1 ;; *) BAS="$a" ;; esac; done
. "$POC/referenser.env"
T=$(mktemp -d "${TMPDIR:-/tmp}/portalcs-prov.XXXXXX")
RESULTAT="$T/resultat"; : > "$RESULTAT"

stada() {
  sh "$POC/rigg.sh" stop "$T/rigg" >/dev/null 2>&1
  sudo -n sh "$POC/tls.sh" stop "$T/tls" >/dev/null 2>&1
  sudo -n rm -rf "$T" 2>/dev/null || rm -rf "$T"
}
trap stada EXIT INT TERM

# Startar TLS-servern med valfri dokumentrot. Misslyckas den slutar körningen,
# eftersom alla webbläsarprov annars skulle ge följdfel.
tls_start() {
  sudo -n sh "$POC/tls.sh" start "$T/tls" "$@" >> "$T/logg/tls.txt" 2>&1 \
    || { echo "TLS-servern startade inte:"; tail -5 "$T/logg/tls.txt"; tail -5 "$T/tls/tls.log" 2>/dev/null; exit 1; }
}
tls_stopp() { sudo -n sh "$POC/tls.sh" stop "$T/tls" >/dev/null 2>&1; }

# Ett steg: namn, sedan kommandot. Utdata sparas i $T/logg/NAMN.txt.
mkdir -p "$T/logg"
steg() {
  namn="$1"; shift
  start=$(date +%s)
  if "$@" > "$T/logg/$namn.txt" 2>&1; then status=OK; else status=FEL; fi
  printf '%-4s %-28s %4ss\n' "$status" "$namn" "$(( $(date +%s) - start ))" | tee -a "$RESULTAT"
  [ "$status" = OK ] || tail -5 "$T/logg/$namn.txt" | sed 's/^/       /'
}

# ---------- Förutsättningar ----------
saknas=''
if [ "$UTAN_SERVER" = 1 ]; then kravlista='git node python3'; else kravlista='apache2:/usr/sbin/apache2 curl git node python3'; fi
for p in $kravlista; do
  namn=${p%%:*}; vag=${p#*:}; [ "$vag" = "$p" ] && vag=$namn
  command -v "$vag" >/dev/null 2>&1 || [ -x "$vag" ] || saknas="$saknas $namn"
done
if [ "$UTAN_SERVER" = 0 ]; then
  [ -n "$PLAYWRIGHT_CORE" ] && [ -f "$PLAYWRIGHT_CORE" ] || saknas="$saknas PLAYWRIGHT_CORE"
  sudo -n true 2>/dev/null || saknas="$saknas sudo(utan lösenord)"
fi
node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' 2>/dev/null || saknas="$saknas node22+"
if [ -n "$saknas" ]; then echo "Saknas:$saknas (se test/README.md)" >&2; exit 2; fi
export PLAYWRIGHT_CORE PLAYWRIGHT_BROWSERS_PATH
cd "$ROT" || exit 2
echo "Prov mot arbetskopian $(git rev-parse --short HEAD)$(git status --porcelain | grep -q . && echo ' med oincheckade ändringar'); stilavtryck mot $BAS"

# ---------- Utan server ----------
steg lokalt          python3 verktyg/kontrollera_publicering.py --lokalt
steg enhet           node "$POC/enhet.mjs"
steg fuzz_ren        node "$POC/fuzz_ren.mjs" DISK 100000
steg fuzz_ren_reserv env RESERV=1 node "$POC/fuzz_ren.mjs" DISK 100000
steg kvalitet        python3 "$POC/kvalitet.py"
steg innehall        sh "$POC/innehall.sh"
steg verktyg         sh "$POC/verktyg.sh" "$T/verktyg"

if [ "$UTAN_SERVER" = 1 ]; then
  fel=$(grep -c '^FEL' "$RESULTAT")
  echo "$(grep -c . "$RESULTAT") steg, $fel med fel (utan server och webbläsare)"
  [ "$fel" -eq 0 ]; exit
fi

# ---------- Server utan TLS (spärrar, fuzzning, mutation) ----------
sh "$POC/forbered.sh" "$T/rigg" "$FORE_HARDNING" DISK > "$T/logg/forbered.txt" 2>&1
sh "$POC/rigg.sh" start "$T/rigg" > "$T/logg/rigg.txt" 2>&1; sleep 1
steg server          env VANTA=efter sh "$POC/server.sh" http://127.0.0.1:8791 http://127.0.0.1:8793 http://127.0.0.1:8891
for port in 8791 8891 8991; do
  steg "fuzz_sokvag_$port" python3 "$POC/fuzz_sokvag.py" "127.0.0.1:$port" "$T/rigg/nu"
done
steg wstg            python3 "$POC/wstg.py" 8791 8891 8991
[ "$SNABB" = 1 ] || steg mutation python3 "$POC/mutation.py" "$T/rigg"
sh "$POC/rigg.sh" stop "$T/rigg" >/dev/null 2>&1

# ---------- Server med TLS (webbläsaren) ----------
# Grundavtryck av BAS-REF, sedan proven mot arbetskopian.
mkdir -p "$T/bas" && git archive "$BAS" | tar -x -C "$T/bas"
tls_start "$T/bas"
steg stilavtryck_bas  node "$POC/stilavtryck.mjs" spara "$T/stil.json"
tls_stopp
tls_start
steg klientkod        node "$POC/klientkod.mjs"
steg policy_och_guide node "$POC/policy_och_guide.mjs"
steg prioriteringar   node "$POC/prioriteringar.mjs"
if [ "$SNABB" = 1 ]; then ANTAL=30; else ANTAL=120; fi
steg prioriteringar_tillstand node "$POC/prioriteringar_tillstand.mjs" efter "$ANTAL"
steg stilavtryck      node "$POC/stilavtryck.mjs" jämför "$T/stil.json"
# Lokalt ska --url bara rapportera TRACE och den lokala serverns versionssträng.
url_lokalt() {
  SSL_CERT_FILE="$T/tls/cert.pem" python3 "$POC/url_lokalt.py" verktyg/kontrollera_publicering.py --url https://portalcs.se > "$T/url.txt" 2>/dev/null
  cat "$T/url.txt"
  ovantat=$(grep -E '^[A-ZÅÄÖ]+ ' "$T/url.txt" | grep -vE '^PROV +TRACE / gav 200|^LÄCKER +Server: Apache' | wc -l)
  [ "$ovantat" -eq 0 ] && grep -q 'PROV *TRACE' "$T/url.txt"
}
steg url_lokalt url_lokalt
tls_stopp

# Negativ kontroll: en färg ändrad en enhet ska ge skillnader.
mkdir -p "$T/neg" && git ls-files -z | xargs -0 cp --parents -t "$T/neg"
sed -i 's/--ljus-ink-2:     #38424f;/--ljus-ink-2:     #38424e;/' "$T/neg/css/style.css"
tls_start "$T/neg"
negativ() { ! node "$POC/stilavtryck.mjs" jämför "$T/stil.json"; }
steg stilavtryck_negativ negativ
tls_stopp

# ---------- Sammanfattning ----------
fel=$(grep -c '^FEL' "$RESULTAT")
echo "$(grep -c . "$RESULTAT") steg, $fel med fel"
[ "$fel" -eq 0 ]
