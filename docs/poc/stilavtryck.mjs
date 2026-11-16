// Stilavtryck: visar att en omstrukturering av CSS eller markup inte ändrar
// hur sidorna ser ut. För varje sida, i ljust och mörkt läge och i två
// bredder, sparas den beräknade stilen för varje element.
//
//   PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/stilavtryck.mjs spara  FIL
//   PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/stilavtryck.mjs jämför FIL
//
// Kräver tls.sh. Rörelse stängs av (prefers-reduced-motion), så att
// avtrycket inte beror på när det tas. Ritytan på startsidan jämförs
// inte pixel för pixel; dess storlek och stil ingår som för andra element.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const [lage, fil] = process.argv.slice(2);
if (!['spara', 'jämför'].includes(lage) || !fil) { console.error('ange spara|jämför FIL'); process.exit(2); }
const ROT = new URL('../..', import.meta.url).pathname;
const B = 'https://portalcs.se/';
const sidor = execFileSync('git', ['-C', ROT, 'ls-files', '*.html']).toString().trim().split('\n')
  .filter(f => f !== '404.html').concat('finns-inte');

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * 127.0.0.1', '--ignore-certificate-errors'] });
const avtryck = {};
for (const schema of ['light', 'dark']) {
  for (const bredd of [390, 1280]) {
    const ctx = await browser.newContext({ colorScheme: schema, reducedMotion: 'reduce', viewport: { width: bredd, height: 900 } });
    for (const sida of sidor) {
      const page = await ctx.newPage();
      await page.goto(B + sida, { waitUntil: 'load' });
      avtryck[`${schema} ${bredd} /${sida}`] = await page.evaluate(() => {
        const ut = {};
        const vag = el => {
          const delar = [];
          for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
            let i = 1; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) i++;
            delar.unshift(n.tagName.toLowerCase() + ':' + i);
          }
          return delar.join('>');
        };
        for (const el of document.querySelectorAll('*')) {
          for (const pseudo of ['', '::before', '::after']) {
            const cs = getComputedStyle(el, pseudo || null);
            if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue;
            const v = [];
            for (let i = 0; i < cs.length; i++) {
              const namn = cs[i];
              // Namn på övergångar och värden som beror på laddningstid hoppas över.
              if (namn.startsWith('view-transition')) continue;
              v.push(namn + ':' + cs.getPropertyValue(namn));
            }
            // Sorteras: Chromium räknar upp CSS-variabler i varierande ordning.
            ut[vag(el) + pseudo] = v.sort().join(';');
          }
        }
        return ut;
      });
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();

const antalElement = Object.values(avtryck).reduce((n, s) => n + Object.keys(s).length, 0);
if (lage === 'spara') {
  fs.writeFileSync(fil, JSON.stringify(avtryck));
  console.log(`sparat: ${Object.keys(avtryck).length} vyer, ${antalElement} element`);
  process.exit(0);
}
const bas = JSON.parse(fs.readFileSync(fil, 'utf8'));
// CSS-variabler (--namn) jämförs inte: att flytta en färg till en palett
// ger nya variabler utan att något på sidan ändras. Det som jämförs är
// egenskaperna som faktiskt ritas (color, background-color, border ...).
const utanVariabler = s => s.split(';').filter(x => !x.startsWith('--')).join(';');
// <head> ritas aldrig. Nya metataggar där flyttar bara elementens position.
for (const vy of [bas, avtryck]) for (const sida of Object.values(vy)) for (const el in sida) {
  if (el.startsWith('html:1>head:1')) delete sida[el]; else sida[el] = utanVariabler(sida[el]);
}
let skillnader = 0; const exempel = [];
for (const vy of new Set([...Object.keys(bas), ...Object.keys(avtryck)])) {
  const a = bas[vy] || {}, b = avtryck[vy] || {};
  for (const el of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[el] === b[el]) continue;
    skillnader++;
    if (exempel.length < 12) {
      const pa = Object.fromEntries((a[el] || '').split(';').map(x => [x.slice(0, x.indexOf(':')), x]));
      const pb = Object.fromEntries((b[el] || '').split(';').map(x => [x.slice(0, x.indexOf(':')), x]));
      const olika = [...new Set([...Object.keys(pa), ...Object.keys(pb)])].filter(k => pa[k] !== pb[k]).slice(0, 3);
      exempel.push(`${vy}  ${el.split('>').slice(-3).join('>')}  ${olika.map(k => `${pa[k] || '(saknas)'} -> ${pb[k] || '(saknas)'}`).join(' | ')}`);
    }
  }
}
console.log(`jämfört: ${Object.keys(avtryck).length} vyer, ${antalElement} element, ${skillnader} skillnader`);
exempel.forEach(e => console.log('  ' + e.slice(0, 260)));
process.exit(skillnader ? 1 : 0);
