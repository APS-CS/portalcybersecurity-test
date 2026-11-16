// Prov för prioriteringsskissen på startsidan: vilket exempel som visas
// efter panel, ärende och NIS2-guidens svar, att eget val låser, att byten
// utom synhåll är tysta och att HTML står kvar när js/prioriteringar.js
// saknas eller har fel form.
//
//   PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar.mjs [BILDKATALOG]
//
// Kräver tls.sh (lokal Apache med TLS för portalcs.se). Utbytta filer
// besvaras med route.fulfill, så ingenting hämtas från nätet. Med
// BILDKATALOG sparas skärmbilder av lagexemplet i två bredder.
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const [ut] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP * 127.0.0.1', '--ignore-certificate-errors'] });
let fel = 0;
const prov = (namn, ok, info = '') => { if (!ok) fel++; console.log((ok ? 'OK   ' : 'FEL  ') + namn + (info ? '  [' + info + ']' : '')); };
async function sida(byt) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const logg = [];
  p.on('pageerror', e => logg.push('undantag: ' + e));
  p.on('console', m => { if (m.type() === 'error') logg.push(m.text()); });
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error('CSP: ' + e.violatedDirective)));
  if (byt) await p.route('**/js/prioriteringar.js', r => r.fulfill(byt));
  await p.goto('https://portalcs.se/', { waitUntil: 'load' });
  return { ctx, p, logg };
}
const las = p => p.evaluate(() => ({
  val: document.getElementById('skiss-profil').value,
  valSyns: !document.querySelector('.skiss-profil').hidden,
  alternativ: document.getElementById('skiss-profil').options.length,
  forsta: document.querySelector('#prio-rader th').firstChild.nodeValue.trim(),
  status: document.getElementById('skiss-status').textContent,
  live: document.getElementById('skiss-status').getAttribute('aria-live'),
  skal: document.getElementById('skiss-anpassat').hidden ? null : document.getElementById('skiss-anpassat').textContent,
  knappar: [...document.querySelectorAll('.skiss-byt')].map(k => k.textContent),
}));
const vanta = p => p.waitForTimeout(500);

{ const { ctx, p, logg } = await sida();
  let s = await las(p);
  prov('standard: allmänt exempel, fem val i listan', s.val === 'grund' && s.valSyns && s.alternativ === 5 && s.skal === null, s.forsta);
  await p.click('#val-4 summary'); await vanta(p); s = await las(p);
  prov('panel 4 ger incidentexemplet', s.val === 'incident' && s.forsta.startsWith('A. Kontaktlista'), s.forsta);
  prov('skälet visas', s.skal && s.skal.includes('Visas eftersom ni valde ”Vi har haft en incident'), s.skal);
  prov('bytet utom synhåll är tyst', s.live === 'off', String(s.live));
  await p.locator('.skiss').scrollIntoViewIfNeeded(); await vanta(p); s = await las(p);
  prov('statusraden hörs igen när skissen syns', s.live === null, String(s.live));
  await p.click('#val-1 summary');
  await p.selectOption('#g-sektor', 'osaker'); await p.selectOption('#g-storlek', 'liten'); await p.selectOption('#g-koncern', 'nej'); await vanta(p); s = await las(p);
  prov('guiden "Behöver bedömas" ger lagexemplet, villkorat', s.val === 'nis2' && s.forsta.startsWith('A. Avgör om ni omfattas') && s.skal.includes('NIS2-guiden svarade ”Behöver bedömas”') && s.skal.includes('Omfattas ni, krävs'), s.skal);
  await p.selectOption('#g-sektor', 'energi'); await p.selectOption('#g-storlek', 'stor'); await p.selectOption('#g-koncern', 'nej'); await vanta(p); s = await las(p);
  prov('guiden "Sannolikt väsentlig" ger lagexemplet med not', s.val === 'nis2' && s.skal.includes('NIS2-guiden svarade ”Sannolikt väsentlig”') && s.skal.includes('Omfattas ni, krävs allt utom certifieringen'), s.skal);
  await p.selectOption('#g-sektor', 'ingen'); await vanta(p); s = await las(p);
  prov('guiden "inte direkt omfattad" ger leverantörsexemplet', s.val === 'krav' && s.knappar.some(k => k.includes('ställer krav')), s.knappar.join(' | '));
  await p.locator('.skiss-byt', { hasText: 'ställer krav' }).click(); await vanta(p); s = await las(p);
  prov('knappen byter till inköparens exempel', s.val === 'inkop' && s.forsta.startsWith('A. Lista leverantörerna'), s.forsta);
  await p.click('#val-4 summary'); await vanta(p); s = await las(p);
  prov('eget val låser: panel 4 ändrar inte längre', s.val === 'inkop', s.val);
  await p.locator('.skiss').scrollIntoViewIfNeeded();
  await p.check('input[value=kostnad]'); await vanta(p); s = await las(p);
  prov('dyrast först i inköparens exempel', s.forsta.startsWith('E. Revision') && s.status.startsWith('Dyrast först: E. Revision på plats') && s.status.includes('medelhög effekt'), s.status);
  await p.locator('.skiss-byt', { hasText: 'allmänna' }).click(); await vanta(p); s = await las(p);
  prov('tillbaka till det allmänna, sorteringen behålls', s.val === 'grund' && s.forsta.startsWith('E. Köpt övervakning') && s.skal === null, s.forsta);
  await p.check('input[value=effekt]'); await vanta(p);
  await p.selectOption('#skiss-profil', 'nis2'); await vanta(p);
  if (ut) {
    await p.locator('.skiss').screenshot({ path: ut + '/nis2-dator.png' });
    await p.setViewportSize({ width: 390, height: 900 }); await vanta(p);
    await p.locator('.skiss').screenshot({ path: ut + '/nis2-mobil.png' });
  }
  prov('inga fel i konsolen och inga CSP-brott', logg.length === 0, logg.join(' | '));
  await ctx.close(); }

for (const [namn, byt] of [
  ['datafilen har fel form', { contentType: 'text/javascript', body: 'const PRIORITERINGAR = { standard: "grund", exempel: null };' }],
  ['en åtgärd har värdet 9', { contentType: 'text/javascript', body: 'const PRIORITERINGAR = { standard: "grund", från_val: {}, exempel: [{ id: "grund", etikett: "x", åtgärder: [1,2,3,4,5].map(i => ({ namn: "n" + i, effekt: 9, kostnad: 1 })) }] };' }],
  ['datafilen saknas (404)', { status: 404, contentType: 'text/plain', body: '' }],
]) {
  const { ctx, p, logg } = await sida(byt);
  const fore = await p.locator('#prio-rader').innerHTML();
  let s = await las(p);
  prov(namn + ': HTML står kvar, listan dold', !s.valSyns && s.forsta.startsWith('A. Automatiska'), s.forsta);
  await p.check('input[value=kostnad]'); await vanta(p); s = await las(p);
  prov(namn + ': sorteringen fungerar ändå', s.forsta.startsWith('E. Köpt') && s.status.startsWith('Dyrast först: E. Köpt övervakning'), s.status);
  await p.click('#val-4 summary'); await vanta(p); s = await las(p);
  const mejl = await p.evaluate(() => document.querySelector('a[data-boka="val-4"]').href.includes('subject='));
  prov(namn + ': panel, guide och mejl opåverkade', mejl && s.forsta.startsWith('E. Köpt'), logg.join(' | ').slice(0, 80));
  await ctx.close();
}
await b.close();
console.log(fel ? fel + ' FEL' : 'alla prov gick igenom');
process.exit(fel ? 1 : 0);
