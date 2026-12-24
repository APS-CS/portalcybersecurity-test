// Webbläsarprov för omgång 2 (F17–F22, K13, K14). Körs mot den lokala
// TLS-servern (tls.sh) med arbetskopian som DocumentRoot.
//
//   PLAYWRIGHT_CORE=…/playwright-core/index.mjs node --import ./docs/poc/natvakt.mjs docs/poc/policy_och_guide.mjs
//
// Skriptet hämtar ingenting från Node-sidan: bara page.goto och
// route.fulfill används. Alla värdnamn pekas till 127.0.0.1.
import { execFileSync } from 'node:child_process';
import { ROT, B, webblasare } from './gemensamt.mjs';
const browser = await webblasare();
let fel = 0;
const rad = (id, prov, utfall, ok = true) => { if (!ok) fel++; console.log(`${id.padEnd(4)} ${ok ? 'ok ' : 'FEL'} ${prov.padEnd(56)} ${utfall}`); };

/* ---------- F20: alla sidor laddar under båda policyerna ---------- */
const sidor = execFileSync('git', ['-C', ROT, 'ls-files', '*.html']).toString().trim().split('\n').filter(f => f !== '404.html');
let policyer = [];   // en post per CSP-header i svaret
{
  const ctx = await browser.newContext(); let anm = [];
  for (const f of [...sidor, 'finns-inte']) {
    const page = await ctx.newPage(); const brott = [];
    await page.exposeFunction('__brott', d => brott.push(d));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.__brott(e.effectiveDirective + ' ' + e.blockedURI)));
    page.on('pageerror', e => brott.push('undantag ' + e.message));
    const svar = await page.goto(B + f, { waitUntil: 'load' });
    if (f === 'index.html') policyer = await svar.headerValues('content-security-policy');
    const trasigt = await page.evaluate(() => ({
      bilder: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).length,
      stil: document.styleSheets.length,
      skript: typeof document.querySelector('[data-year]')?.textContent,
    }));
    if (brott.length || trasigt.bilder || !trasigt.stil) anm.push(`${f}: ${brott[0] || JSON.stringify(trasigt)}`);
    await page.close();
  }
  rad('F20', `${sidor.length + 1} sidor under två CSP-policyer`, anm.length ? anm.join(' | ') : 'inga CSP-brott, alla bilder och stilmallar laddade', anm.length === 0);
  rad('F20', 'antal policyer i svaret på startsidan', String(policyer.length), policyer.length === 2);
  await ctx.close();
}

/* ---------- F20: skript utanför /js/ ----------
   En provsida med sajtens riktiga CSP-headrar laddar samma skript från två
   platser. Före = bara den första policyn, efter = båda. */
// Flera policyer i samma header skiljs med kommatecken.
for (const [variant, csp] of [['före', policyer[0]], ['efter', policyer.join(', ')]]) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.route(B + 'provsida.html', r => r.fulfill({
    headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp },
    body: '<!doctype html><html><body><script src="/bilder/planterad.js"></script><script src="/planterad.js"></script><script src="/js/planterad.js"></script></body></html>',
  }));
  for (const [sokvag, namn] of [['bilder/planterad.js', 'bilder'], ['planterad.js', 'rot'], ['js/planterad.js', 'js']]) {
    await page.route(B + sokvag, r => r.fulfill({ contentType: 'text/javascript', body: `document.documentElement.setAttribute('data-${namn}', '1')` }));
  }
  await page.goto(B + 'provsida.html');
  const k = await page.evaluate(() => ['bilder', 'rot', 'js'].map(n => `/${n === 'rot' ? '' : n + '/'}planterad.js ${document.documentElement.dataset[n] ? 'KÖRDES' : 'stoppad'}`).join(', '));
  rad('F20', `${variant}: samma skript från tre platser`, k, variant === 'före' || (k.includes('/bilder/planterad.js stoppad') && k.includes('/planterad.js stoppad') && k.includes('/js/planterad.js KÖRDES')));
  await ctx.close();
}

/* ---------- F21: inga kakor ---------- */
{
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  const svar = await page.goto(B, { waitUntil: 'load' });
  const kakor = await ctx.cookies();
  rad('F21', 'kakor efter besök på startsidan', `${kakor.length} st, Set-Cookie i svaret: ${svar.headers()['set-cookie'] ? 'JA' : 'nej'}`, kakor.length === 0 && !svar.headers()['set-cookie']);
  await ctx.close();
}

/* ---------- K13: fältrensningen i riktig sida ---------- */
{
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(B, { waitUntil: 'load' });
  // U+E0048 U+E0049 är taggtecken ("HI" osynligt), U+206A och U+202E är formattecken.
  await page.evaluate(() => { const f = document.getElementById('k-org'); f.value = 'AB\u{E0048}\u{E0049}\u206A\u202E Öst'; f.dispatchEvent(new Event('input')); });
  const href = decodeURIComponent(await page.locator('#k-skicka').getAttribute('href'));
  const kvar = [...href].filter(c => /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(c) && c !== '\r' && c !== '\n').map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase());
  rad('K13', 'taggtecken och formattecken i organisationsfältet', kvar.length ? 'KVAR: ' + kvar.join(' ') : 'borta; "AB Öst" kvar: ' + href.includes('AB Öst'), kvar.length === 0 && href.includes('AB Öst'));
  await ctx.close();
}

/* ---------- K14: guidens alla svarskombinationer ---------- */
{
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(B + 'tjanster/nis2-cybersakerhetslagen.html', { waitUntil: 'load' });
  await page.locator('#nis2-guide').waitFor({ state: 'visible', timeout: 5000 });
  const u = await page.evaluate(() => {
    const val = id => [...document.getElementById(id).options].map(o => o.value).filter(Boolean);
    const satt = (id, v) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change')); };
    const TILLATNA = new Set(['Det går inte att avgöra med de här frågorna', 'Det beror på vilken myndighet ni är', 'Ni omfattas sannolikt inte av lagen',
      'Ni omfattas sannolikt, som väsentlig verksamhetsutövare', 'Ni omfattas sannolikt, som viktig verksamhetsutövare',
      'Ni omfattas, som väsentlig verksamhetsutövare', 'Ni omfattas, som viktig verksamhetsutövare']);
    const res = { antal: 0, statusar: {}, utanForbehall: 0, otillatna: [], tomma: 0, felForbehall: 0, felLista: 0, felVidare: 0 };
    for (const a of val('g-sektor')) for (const b of val('g-storlek')) for (const c of val('g-koncern')) {
      satt('g-sektor', a); satt('g-storlek', b); satt('g-koncern', c);
      res.antal++;
      const status = document.querySelector('.guide-status')?.textContent || '';
      if (!status) res.tomma++;
      res.statusar[status] = (res.statusar[status] || 0) + 1;
      if (!TILLATNA.has(status)) res.otillatna.push(`${a}/${b}/${c}: "${status}"`);
      const forbehall = document.querySelector('.guide-forbehall')?.textContent || '';
      if (!forbehall.includes('fingervisning, inte ett besked')) res.utanForbehall++;
      // Där lagen säger att verksamheten omfattas får förbehållet inte säga att den själv bedömer om lagen gäller.
      const saker = status.startsWith('Ni omfattas, som');
      if (saker !== forbehall.includes('Vilka delar av verksamheten som omfattas')) res.felForbehall++;
      // Ett svar som säger att verksamheten omfattas har en lista med tre punkter; övriga har ingen.
      const punkter = document.querySelectorAll('.guide-svar .guide-punkter li').length;
      if (status.endsWith('verksamhetsutövare') ? punkter !== 3 : punkter !== 0) res.felLista++;
      // Bara "omfattas sannolikt inte" har en länk vidare, och den ska gå till ett avsnitt som finns.
      const vidare = document.querySelector('.guide-svar .guide-vidare');
      if (!!vidare !== status.startsWith('Ni omfattas sannolikt inte') || (vidare && !document.getElementById(vidare.hash.slice(1)))) res.felVidare++;
    }
    return res;
  });
  rad('K14', `guiden: ${u.antal} kombinationer`, `otillåtna svar: ${u.otillatna.length}, utan förbehåll: ${u.utanForbehall}, fel förbehåll: ${u.felForbehall}, fel lista: ${u.felLista}, fel länk vidare: ${u.felVidare}, tomma: ${u.tomma}`, u.otillatna.length === 0 && u.felVidare === 0 && u.utanForbehall === 0 && u.felForbehall === 0 && u.felLista === 0 && u.tomma === 0);
  console.log('          ' + Object.entries(u.statusar).map(([s, n]) => `${s}: ${n}`).join(' · '));
  await ctx.close();
}

await browser.close();
console.log(fel ? `\n${fel} FEL` : '\nallt gick igenom');
process.exit(fel ? 1 : 0);
