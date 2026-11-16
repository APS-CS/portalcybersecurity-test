// Egenskapsprov (fuzzing) av ren() i mejlförberedaren.
// I stället för utvalda exempel matas funktionen med slumpade strängar ur
// hela Unicode, och fyra egenskaper ska alltid hålla:
//   1. encodeURIComponent(ren(x)) kastar aldrig
//   2. utdata innehåller inga styr-, format-, rad- eller styckestecken
//      (Unicode-kategorierna Cc, Cf, Zl, Zp, Cs) utom ZWNJ och ZWJ
//   3. utdata är högst 120 tecken (kodpunkter)
//   4. ren(ren(x)) === ren(x)
// Oraklet använder Unicode-kategorier och är oberoende av hur ren() är skriven.
//   node docs/poc/fuzz_ren.mjs [REF] [ANTAL] [FRÖ]
import { execFileSync } from 'node:child_process';
const ROT = new URL('../..', import.meta.url).pathname;
const ref = process.argv[2] || 'HEAD', ANTAL = Number(process.argv[3] || 200000);
let fro = Number(process.argv[4] || 20261116);
const kalla = ref === 'DISK'
  ? (await import('node:fs')).readFileSync(ROT + 'js/main.js', 'utf8')
  : execFileSync('git', ['-C', ROT, 'show', `${ref}:js/main.js`]).toString();
// Tar med variablerna som ren() använder (från och med kategoriversionen).
const forspel = (kalla.match(/    var RADBRYT, OSYNLIGT;[\s\S]*?\n    \}\n(?=    function ren)/) || [''])[0];
const hamta = tvingaReserv => (0, eval)(`(function () { ${tvingaReserv ? forspel.replace("'gu');", "'gq');") : forspel}
  return ${kalla.match(/function ren\(v\) \{[\s\S]*?\n    \}/)[0]} })()`);
// RESERV=1 provar reservgrenen, som om webbläsaren saknade stöd för \p{…}.
const ren = hamta(process.env.RESERV === '1');
const RESERV = process.env.RESERV === '1';

// Deterministisk slump, så att ett fynd går att återskapa med samma frö.
// (mulberry32: räknar i 32 bitar med Math.imul, så ingen precision går förlorad.)
const slump = () => {
  fro = (fro + 0x6D2B79F5) | 0;
  let t = Math.imul(fro ^ (fro >>> 15), 1 | fro);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const heltal = n => Math.floor(slump() * n);
const INTRESSANTA = [0x00, 0x09, 0x0a, 0x0d, 0x1f, 0x7f, 0x85, 0xa0, 0xad, 0x061c, 0x115f, 0x180e, 0x200b, 0x200c, 0x200d,
  0x200e, 0x202a, 0x202e, 0x2028, 0x2029, 0x2060, 0x2066, 0x2069, 0x206a, 0x206f, 0x3164, 0xfeff, 0xfff9, 0xfffb,
  0xd800, 0xdbff, 0xdc00, 0xdfff, 0x1d173, 0xe0001, 0xe0020, 0xe007f, 0x1f600];
function kodpunkt() {
  const v = slump();
  if (v < 0.35) return 0x20 + heltal(0x5f);                 // ASCII
  if (v < 0.55) return INTRESSANTA[heltal(INTRESSANTA.length)];
  if (v < 0.75) return heltal(0x3000);                      // låga plan
  if (v < 0.80) return 0xd800 + heltal(0x800);              // ensamma surrogat
  if (v < 0.90) return 0xe0000 + heltal(0x80);              // taggtecken
  return heltal(0x110000);
}
function strang() {
  const n = heltal(8) === 0 ? 100 + heltal(60) : heltal(24);   // ibland runt gränsen 120
  let s = '';
  for (let i = 0; i < n; i++) { const c = kodpunkt(); s += c > 0xffff ? String.fromCodePoint(c) : String.fromCharCode(c); }
  return s;
}

const FORBJUDNA = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/u;
// Reservgrenen har en uppräknad lista för BMP och lovar inte mer än så.
const utanforLoftet = cp => RESERV && cp > 0xffff;
const brott = { kastar: 0, tecken: 0, langd: 0, idempotens: 0 };
const exempel = {}, kvar = new Map();
const visa = s => [...s].map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).slice(0, 8).join(' ');
for (let i = 0; i < ANTAL; i++) {
  const x = strang(); let ut;
  try { ut = ren(x); encodeURIComponent(ut); }
  catch (e) { brott.kastar++; exempel.kastar ??= visa(x); continue; }
  for (const c of ut) {
    const cp = c.codePointAt(0);
    if (cp === 0x200c || cp === 0x200d || utanforLoftet(cp)) continue;
    if (FORBJUDNA.test(c)) { brott.tecken++; kvar.set(cp, (kvar.get(cp) || 0) + 1); exempel.tecken ??= visa(x); }
  }
  if ([...ut].length > 120) { brott.langd++; exempel.langd ??= visa(x); }
  if (ren(ut) !== ut) { brott.idempotens++; exempel.idempotens ??= visa(ut); }
}
console.log(`ren() ur ${ref}${RESERV ? ' (reservgrenen, endast BMP)' : ''}, ${ANTAL} slumpade strängar`);
console.log(`  1 kastar fel:                 ${brott.kastar}` + (exempel.kastar ? `   t.ex. ${exempel.kastar}` : ''));
console.log(`  2 otillåtna tecken i utdata:  ${brott.tecken}   (${kvar.size} olika kodpunkter)`);
if (kvar.size) console.log('    ' + [...kvar.keys()].sort((a, b) => a - b).slice(0, 14).map(c => 'U+' + c.toString(16).toUpperCase().padStart(4, '0')).join(' ') + (kvar.size > 14 ? ' …' : ''));
console.log(`  3 längre än 120 tecken:       ${brott.langd}`);
console.log(`  4 ren(ren(x)) != ren(x):      ${brott.idempotens}` + (exempel.idempotens ? `   t.ex. ${exempel.idempotens}` : ''));
process.exit(Object.values(brott).some(Boolean) ? 1 : 0);
