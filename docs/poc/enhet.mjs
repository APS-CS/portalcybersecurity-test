// PoC för fynd som går att visa utan webbläsare: fältrensningen i
// mejlförberedaren (K03) och uppslagsobjekt med DOM-styrda nycklar (K04).
// Funktionerna läses ur git, så provet kör exakt den kod som publicerades.
//   node docs/poc/enhet.mjs
import { REF, git } from './gemensamt.mjs';
// Från och med K13 använder ren() två uttryck som definieras före funktionen.
// De tas med när de finns, annars blir provet av den nya versionen fel.
const hamtaRen = ref => {
  const kalla = git(ref, 'js/main.js');
  const forspel = (kalla.match(/    var RADBRYT, OSYNLIGT;[\s\S]*?\n    \}\n(?=    function ren)/) || [''])[0];
  return (0, eval)(`(function () { ${forspel} return ${kalla.match(/function ren\(v\) \{[\s\S]*?\n    \}/)[0]}; })()`);
};
/* Raderna för "efter" ska visa att felet är åtgärdat. */
const KRAV = {
  K03: u => u.includes('?/&: 2 (2 väntat)') && !/KVAR|KASTAR/.test(u),
  K04: u => u.includes('tjanst.constructor: undefined') && u.includes('tjanst.falsk: undefined'),
};
let fel = 0, antal = 0;
const rad = (id, variant, prov, utfall) => {
  antal++;
  const brister = variant === 'efter' && !KRAV[id](utfall);
  if (brister) fel++;
  console.log(`${id.padEnd(4)} ${variant.padEnd(5)} ${prov.padEnd(46)} ${utfall}${brister ? '   <- FEL' : ''}`);
};
const synlig = s => JSON.stringify(s).replace(/[\u0080-\uFFFF]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/* K03: samma sätt som main.js bygger mejllänken. */
function lank(ren, namn, org) {
  const rader = ['Hej!', '', 'Vi vill boka ett samtal.', '', 'Namn: ' + ren(namn), 'Organisation: ' + ren(org)];
  return 'mailto:info@portalcs.se?subject=' + encodeURIComponent('Boka ett samtal – ' + ren(org))
    + '&body=' + encodeURIComponent(rader.join('\r\n'));
}
const FALL = [
  ['CR/LF och Bcc i namnet', 'Anna\r\nBcc: ond@x.se', 'AB'],
  ['&cc= och ?bcc= i organisationen', 'Anna', 'AB&cc=ond@x.se?bcc=y'],
  ['riktningsstyrning U+202E i ämnet', 'Anna', 'AB \u202Etxt.exe'],
  ['radbrytare U+2028 och NEL U+0085', 'Anna\u2028Bcc: ond@x.se', 'AB\u0085X'],
  ['nollbreddstecken U+200B', 'An\u200Bna', 'AB'],
  ['ensamt surrogat', 'Anna \uD83D', 'AB'],
  ['119 tecken + emoji (kluvet par vid 120)', 'x'.repeat(119) + '\u{1F600}', 'AB'],
  ['å, ä, ö och +46 ska vara kvar', 'Åsa Öberg', 'Ängs AB +46'],
];
for (const [variant, ref] of [['före', REF.FORE_HARDNING], ['efter', 'HEAD']]) {
  const ren = hamtaRen(ref);
  for (const [prov, namn, org] of FALL) {
    let utfall;
    try {
      const l = lank(ren, namn, org);
      const avkodad = decodeURIComponent(l.split('?')[1]);
      const separatorer = (l.match(/[?&]/g) || []).length;
      const kvar = [...avkodad].filter(c => /[\u0085\u200B\u2028\u2029\u202A-\u202E]/.test(c)).map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
      utfall = `?/&: ${separatorer} (2 väntat)` + (kvar.length ? ` | KVAR: ${kvar.join(' ')}` : '') + ` | ${synlig(ren(namn)).slice(0, 34)}`;
    } catch (e) {
      utfall = `KASTAR ${e.name}: ${e.message} -> länken uppdateras inte`;
    }
    rad('K03', variant, prov, utfall);
  }
}

/* K04: uppslag i vanligt objekt med nyckel ur ett data-attribut. */
for (const [variant, skapa] of [['före', () => ({})], ['efter', () => Object.create(null)]]) {
  const tjanst = skapa();
  tjanst['__proto__'] = { hidden: false, falsk: 'från prototyp' };   // som tjanst[li.dataset.t] = li med data-t="__proto__"
  const arvd = tjanst['constructor'];
  rad('K04', variant, 'data-t="__proto__", sedan uppslag "constructor"', `egna nycklar: ${JSON.stringify(Object.keys(tjanst))} | tjanst.constructor: ${typeof arvd === 'function' ? arvd.name + ' (ärvd)' : String(arvd)} | tjanst.falsk: ${tjanst.falsk}`);
}
console.log(`enhet.mjs: ${antal} rader, ${fel} avvikelser från förväntat`);
process.exit(fel ? 1 : 0);
