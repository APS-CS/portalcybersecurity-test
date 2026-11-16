#!/bin/sh
# PoC för fynd i markup, innehåll och förråd. Jämför en tidigare
# incheckning med HEAD. Läser bara git; ändrar ingenting.
#   docs/poc/innehall.sh
cd "$(dirname "$0")/../.." || exit 1
rad() { printf '%-4s %-5s %-50s %s\n' "$1" "$2" "$3" "$4"; }
sidor() { git ls-tree -r --name-only "$1" | grep '\.html$'; }

for v in fore:814de48 efter:HEAD; do
  namn=${v%%:*}; ref=${v#*:}; [ "$namn" = fore ] && namn=före
  # R02: fält som skickas till molnbaserad stavningskontroll
  rad R02 "$namn" 'fält i mejlförberedaren med spellcheck="false"' "$(git show $ref:index.html | grep -oE '<input id="k-[a-z]+"[^>]*>' | grep -c 'spellcheck="false"') av $(git show $ref:index.html | grep -cE '<input id="k-(namn|org|tel)"')"
  # R03: integritetspolicyn mot sidan
  rad R03 "$namn" 'policyn säger "inga formulär" utan förbehåll' "$(git show $ref:integritetspolicy.html | grep -cE 'det finns inga formulär|Det finns <strong>inga formulär</strong> på sajten')"
  rad R03 "$namn" 'startsidan har inmatningsfält' "$(git show $ref:index.html | grep -cE '<input id="k-')"
  # R04: README beskriver filer som inte finns
  saknas=0; for f in js/partials.js js/articles.js artiklar/_mall.html; do
    git show $ref:README.md | grep -q "$f" && ! git cat-file -e $ref:$f 2>/dev/null && saknas=$((saknas + 1))
  done
  rad R04 "$namn" 'README hänvisar till filer som saknas i förrådet' "$saknas"
  rad R04 "$namn" 'README påstår Trusted Types-policy i partials.js' "$(git show $ref:README.md | grep -c 'Policyn skapas i `js/partials.js`')"
done

for v in fore:b48f397 efter:HEAD; do
  namn=${v%%:*}; ref=${v#*:}; [ "$namn" = fore ] && namn=före
  # K11: HTML-kommentar som avslöjar opublicerad sida
  rad K11 "$namn" 'HTML-kommentarer med TODO eller länk' "$(for s in $(sidor $ref); do git show $ref:$s; done | grep -cE '<!--.*(TODO|href=)')"
  git show $ref:index.html | grep -oE '<!-- TODO[^>]*-->' | sed 's/^/                 /'
  # K12: externa länkar utan rel
  rad K12 "$namn" 'externa <a> utan rel="noopener noreferrer"' "$(for s in $(sidor $ref); do git show $ref:$s; done | grep -oE '<a [^>]*href="https://[^"]*"[^>]*>' | grep -v 'portalcs\.se' | grep -vc 'rel=')"
  rad K12 "$namn" 'varav med target="_blank"' "$(for s in $(sidor $ref); do git show $ref:$s; done | grep -oE '<a [^>]*href="https://[^"]*"[^>]*>' | grep -v 'portalcs\.se' | grep -v 'rel=' | grep -c 'target=')"
done
