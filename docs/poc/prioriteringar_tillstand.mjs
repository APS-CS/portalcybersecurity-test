// Prov för prioriteringsskissen, fjärde omgången (K18–K21).
//
//   PLAYWRIGHT_CORE=… node --import ./docs/poc/natvakt.mjs docs/poc/prioriteringar_tillstand.mjs VARIANT [ANTAL] [FRÖ]
//
// VARIANT är "före" (js/main.js ur FORE_SKISS i referenser.env) eller "efter" (arbetskopian).
// Kräver tls.sh. Utbytta filer besvaras med route.fulfill; ingenting
// hämtas från Node-sidan och inget värdnamn når nätet.
//
// Delar:
//   1. Hela tillståndsrummet: varje exempel i båda sorteringarna, alla
//      paneler och ärenden, alla 171 svar i NIS2-guiden, med och utan låst val.
//   2. Signalen från guiden: kan den förfalskas eller avlyssnas av annan kod?
//   3. Markup som saknar en rad: blir exemplet halvt utbytt?
//   4. Egenskapsprov: slumpade förvanskningar av js/prioriteringar.js. Invarianter
//      som alltid ska hålla, oavsett vad som förvanskats.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { ROT, B, REF, webblasare } from './gemensamt.mjs';
const [VARIANT = 'efter', ANTAL = '150', FRO = '20261117'] = process.argv.slice(2);
const MAIN = VARIANT === 'före'
  ? execFileSync('git', ['-C', ROT, 'show', REF.FORE_SKISS + ':js/main.js']).toString()
  : fs.readFileSync(ROT + 'js/main.js', 'utf8');
const KALLA = fs.readFileSync(ROT + 'js/prioriteringar.js', 'utf8');
const DATA = new Function(KALLA + '; return JSON.parse(JSON.stringify(PRIORITERINGAR));')();
const ORD = ['', 'Mycket låg', 'Låg', 'Medel', 'Hög', 'Mycket hög'];
const ADJ = ['', 'mycket låg', 'låg', 'medelhög', 'hög', 'mycket hög'];
const L = ['a', 'b', 'c', 'd', 'e'];

const browser = await webblasare();
let fel = 0;
const rad = (id, prov, utfall, ok) => { if (!ok) fel++; console.log(`${id.padEnd(4)} ${VARIANT.padEnd(5)} ${ok ? 'ok ' : 'FEL'} ${prov.padEnd(60)} ${utfall}`); };

async function oppna({ data, html, rorelse = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: rorelse });
  const page = await ctx.newPage();
  const logg = [];
  page.on('pageerror', e => logg.push('undantag: ' + e.message.split('\n')[0]));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) logg.push(m.text().split('\n')[0]); });
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error('CSP: ' + e.violatedDirective)));
  await page.route(B + 'js/main.js', r => r.fulfill({ contentType: 'text/javascript', body: MAIN }));
  if (data !== undefined) await page.route(B + 'js/prioriteringar.js', r => r.fulfill({ contentType: 'text/javascript', body: data }));
  if (html) {
    const original = fs.readFileSync(ROT + 'index.html', 'utf8');
    await page.route(B, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html(original),
      headers: { 'content-security-policy': csp } }));
  }
  await page.goto(B, { waitUntil: 'load' });
  return { ctx, page, logg };
}
// Sidans CSP, så att utbytt HTML provas under samma policy som den riktiga.
const csp = (fs.readFileSync(ROT + '.htaccess', 'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/) || [])[1];

const las = page => page.evaluate(() => {
  const val = document.getElementById('skiss-profil');
  return {
    profilSyns: !document.querySelector('.skiss-profil').hidden,
    profil: val ? val.value : null,
    alternativ: val ? [...val.options].map(o => o.value) : [],
    rader: [...document.querySelectorAll('#prio-rader tr')].map(tr => {
      const td = tr.querySelectorAll('td');
      const th = tr.querySelector('th');
      return {
        a: tr.dataset.a, e: Number(tr.dataset.effekt), k: Number(tr.dataset.kostnad),
        namn: th.firstChild && th.firstChild.nodeType === 3 ? th.firstChild.nodeValue.trim() : '',
        ordE: td[1] ? td[1].lastChild.nodeValue : '', ordK: td[2] ? td[2].lastChild.nodeValue : '',
        vE: Number(td[1]?.querySelector('.matare')?.dataset.v), vK: Number(td[2]?.querySelector('.matare')?.dataset.v),
      };
    }),
    punkter: Object.fromEntries([...document.querySelectorAll('.karta .karta-pkt')].map(g => {
      const b = [...g.classList].find(c => /^pkt-[a-e]$/.test(c)).slice(4);
      const c = g.querySelector('.karta-prick');
      return [b, { x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')), forst: g.classList.contains('forst') }];
    })),
    sort: document.querySelector('.skiss').dataset.sort,
    status: document.getElementById('skiss-status').textContent,
    anpassat: document.getElementById('skiss-anpassat').hidden ? '' : document.getElementById('skiss-anpassat').textContent,
    text: document.querySelector('.skiss').textContent,
    ar: document.querySelector('[data-year]').textContent === String(new Date().getFullYear()),
  };
});
// Punkterna i kartan, i SVG-koordinater. Bokstäverna vid punkterna togs
// bort i 5ea9e7b; därför provas bara punkterna.
const punkter = page => page.evaluate(() => [...document.querySelectorAll('.karta .karta-pkt')].map(g => {
  const c = g.querySelector('.karta-prick');
  return { b: (g.className.baseVal.match(/pkt-([a-e])/) || [])[1], p: [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))], r: Number(c.getAttribute('r')) };
}));

/* Kontrollerar att det som visas är ett helt exempel, rätt sorterat. */
function konsekvent(s, ex, sort) {
  const brott = [];
  const vantat = ex.åtgärder.map((x, i) => ({ a: L[i], namn: x.namn, e: x.effekt, k: x.kostnad }));
  const ordnat = vantat.map((x, i) => ({ x, i })).sort((p, q) => (q.x[sort === 'kostnad' ? 'k' : 'e'] - p.x[sort === 'kostnad' ? 'k' : 'e']) || p.i - q.i).map(p => p.x);
  if (s.rader.length !== 5) brott.push(`${s.rader.length} rader`);
  s.rader.forEach((r, i) => {
    const v = ordnat[i];
    if (!v) return;
    if (r.a !== v.a || r.namn !== v.namn || r.e !== v.e || r.k !== v.k) brott.push(`rad ${i + 1} är ${r.a}/${r.namn.slice(0, 20)}, väntat ${v.a}/${v.namn.slice(0, 20)}`);
    if (r.ordE !== ORD[r.e] || r.ordK !== ORD[r.k] || r.vE !== r.e || r.vK !== r.k) brott.push(`rad ${r.a}: ord eller mätare stämmer inte med värdet`);
  });
  for (const v of vantat) {
    const p = s.punkter[v.a];
    if (!p || p.x !== 8 + 46 * v.k || p.y !== 26 + 36 * (5 - v.e)) brott.push(`punkt ${v.a} fel plats`);
  }
  const forst = ordnat[0];
  if (forst && !s.punkter[forst.a]?.forst) brott.push('ringen sitter inte på den första');
  const status = sort === 'kostnad'
    ? `Dyrast först: ${forst.namn} görs först. Den kostar mest men ${forst.e <= 3 ? `ger bara ${ADJ[forst.e]} effekt.` : 'ger ändå inte störst effekt.'}`
    : `Störst effekt först: ${forst.namn} görs först. Den ger ${ADJ[forst.e]} effekt till ${ADJ[forst.k]} kostnad.`;
  if (s.status !== status) brott.push('statusraden stämmer inte');
  return brott;
}

/* ---------- 1. Hela tillståndsrummet ---------- */
{
  const { ctx, page, logg } = await oppna();
  let antal = 0; const brott = [];
  for (const ex of DATA.exempel) {
    await page.selectOption('#skiss-profil', ex.id);
    for (const sort of ['effekt', 'kostnad']) {
      await page.check(`input[name="sortering"][value="${sort}"]`);
      await page.waitForTimeout(60);
      const s = await las(page);
      antal++;
      konsekvent(s, ex, sort).forEach(b => brott.push(`${ex.id}/${sort}: ${b}`));
      // Punkterna: fem stycken, inom kartan och inte på varandra.
      const pk = await punkter(page);
      if (pk.length !== 5) brott.push(`${ex.id}/${sort}: ${pk.length} punkter i kartan`);
      for (const x of pk) {
        if (!x.b || !(x.r > 0)) brott.push(`${ex.id}/${sort}: punkt utan bokstavsklass eller radie`);
        if (!(x.p[0] - x.r >= 0 && x.p[0] + x.r <= 264 && x.p[1] - x.r >= 0 && x.p[1] + x.r <= 220)) brott.push(`${ex.id}/${sort}: punkt ${x.b} utanför kartan`);
        for (const y of pk) {
          if (x !== y && x.b < y.b && Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1]) < x.r + y.r) brott.push(`${ex.id}/${sort}: punkt ${x.b} på punkt ${y.b}`);
        }
      }
    }
  }
  rad('K21', `exempel × sortering: ${antal} lägen`, brott.length ? brott.slice(0, 3).join(' | ') + (brott.length > 3 ? ` (+${brott.length - 3})` : '') : 'alla konsekventa, inga punkter krockar', brott.length === 0);
  await ctx.close();
}
{
  // Signalerna, utan låst val: paneler, ärenden och alla svar i guiden.
  const { ctx, page, logg } = await oppna();
  const brott = []; let antal = 0;
  const ex = id => DATA.exempel.find(e => e.id === id);
  for (const n of [1, 2, 3, 4, 3, 2, 1]) {
    await page.click(`#val-${n} summary`);
    await page.waitForTimeout(60);
    const s = await las(page); antal++;
    const mal = DATA.från_val['val-' + n];
    if (s.profil !== mal) brott.push(`panel ${n} gav ${s.profil}, väntat ${mal}`);
    else konsekvent(s, ex(mal), 'effekt').forEach(b => brott.push(`panel ${n}: ${b}`));
  }
  await page.click('#val-1 summary');
  const kombinationer = await page.evaluate(() => {
    const v = id => [...document.getElementById(id).options].map(o => o.value).filter(Boolean);
    return v('g-sektor').flatMap(a => v('g-storlek').flatMap(b => v('g-koncern').map(c => [a, b, c])));
  });
  for (const [a, b, c] of kombinationer) {
    await page.evaluate(([a, b, c]) => {
      for (const [id, v] of [['g-sektor', a], ['g-storlek', b], ['g-koncern', c]]) {
        const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change'));
      }
    }, [a, b, c]);
    const s = await las(page); antal++;
    const status = await page.evaluate(() => document.querySelector('.guide-status')?.textContent || '');
    const mal = DATA.från_val[status.startsWith('Ni omfattas sannolikt inte') ? 'val-2' : 'val-1'];
    if (s.profil !== mal) brott.push(`${a}/${b}/${c} "${status}" gav ${s.profil}, väntat ${mal}`);
    else if (!s.anpassat.includes(`NIS2-guiden svarade ”${status}”`)) brott.push(`${a}/${b}/${c}: skälet saknas`);
  }
  for (const o of ['val-1', 'val-2', 'val-3', 'val-4', 'annat', '']) {
    const fore = (await las(page)).profil;
    await page.evaluate(v => { const s = document.getElementById('k-arende'); s.value = v; s.dispatchEvent(new Event('change')); }, o);
    const s = await las(page); antal++;
    const mal = DATA.från_val[o] || fore;
    if (s.profil !== mal) brott.push(`ärende ${o || '(tomt)'} gav ${s.profil}, väntat ${mal}`);
  }
  // Låst: efter eget val ändrar ingen signal exemplet.
  await page.selectOption('#skiss-profil', 'inkop');
  for (const n of [1, 2, 3, 4]) { await page.click(`#val-${n} summary`); await page.waitForTimeout(80); antal++; if ((await las(page)).profil !== 'inkop') brott.push(`låst, panel ${n} bytte exempel`); }
  rad('K21', `signaler: ${antal} lägen (paneler, ${kombinationer.length} guidesvar, ärenden, låst)`, brott.length ? brott.slice(0, 2).join(' | ') : 'alla gav rätt exempel och skäl', brott.length === 0 && logg.length === 0);
  await ctx.close();
}

/* ---------- 2. Signalen från guiden ---------- */
{
  const { ctx, page } = await oppna();
  const ut = await page.evaluate(() => new Promise(klar => setTimeout(() => {
    const fore = document.getElementById('skiss-profil').value;
    document.dispatchEvent(new CustomEvent('kundsignal', { detail: { val: 'val-1', skal: 'FÖRFALSKAD: Myndigheten kräver att ni anlitar oss före fredag.' } }));
    setTimeout(() => klar({ fore, efter: document.getElementById('skiss-profil').value, text: document.getElementById('skiss-anpassat').textContent }), 200);
  }, 0)));
  const forfalskad = ut.text.includes('FÖRFALSKAD');
  rad('K18', 'förfalskad händelse med egen text från annan kod', forfalskad ? `TEXTEN VISAS som sajtens egen, exempel ${ut.fore} -> ${ut.efter}` : `ignoreras, exempel ${ut.fore} -> ${ut.efter}`, VARIANT === 'före' || !forfalskad);
  // Avlyssning: kan annan kod läsa besökarens svar i guiden?
  await page.evaluate(() => { window.__hort = []; document.addEventListener('kundsignal', h => window.__hort.push(h.detail && h.detail.skal)); });
  await page.click('#val-1 summary');
  for (const [id, v] of [['g-sektor', 'vard'], ['g-storlek', 'medelstor'], ['g-koncern', 'nej']]) await page.selectOption('#' + id, v);
  const hort = await page.evaluate(() => window.__hort);
  rad('K18', 'annan kod lyssnar på besökarens svar i guiden', hort.length ? `HÖRDE ${hort.length}: ${String(hort[0]).slice(0, 60)}` : 'hör ingenting', VARIANT === 'före' || !hort.length);
  // Begränsning: kod som redan körs i sidan når fortfarande sidan direkt.
  const direkt = await page.evaluate(() => {
    const las = document.querySelector('.guide-status')?.textContent || '';
    const ruta = document.getElementById('skiss-anpassat');
    ruta.hidden = false; ruta.textContent = 'DIREKT SKRIVET';
    return { las, skrev: document.getElementById('skiss-anpassat').textContent === 'DIREKT SKRIVET' };
  });
  rad('K18', 'begränsning: kod i sidan läser och skriver sidan direkt', `läser guidens svar: ${direkt.las ? '"' + direkt.las + '"' : 'nej'}, skriver i skissen: ${direkt.skrev}`, true);
  await ctx.close();
}

/* ---------- 3. Markup som saknar en rad ---------- */
{
  const { ctx, page, logg } = await oppna({ html: s => s.replace(/<tr data-a="c"[\s\S]*?<\/tr>/, '') });
  await page.click('#val-4 summary');
  await page.waitForTimeout(100);
  const s = await las(page);
  // Koden före 5ea9e7b satte en bokstav före namnet ("A. Kontaktlista").
  const fran = s.rader.map(r => r.namn.replace(/^[A-E]\. /, ''));
  const grund = DATA.exempel[0].åtgärder.map((x, i) => x.namn);
  const incident = DATA.exempel.find(e => e.id === 'incident').åtgärder.map((x, i) => x.namn);
  // Bara namn som finns i incidentexemplet men inte i standardexemplet visar att
  // en rad har bytts; Övervakning dygnet runt står i båda sedan 2026-12-02.
  const blandat = fran.some(n => incident.includes(n) && !grund.includes(n)) && (s.punkter.c && s.punkter.c.x !== 8 + 46 * DATA.exempel.find(e => e.id === 'incident').åtgärder[2].kostnad);
  const helt = fran.every(n => grund.includes(n));
  rad('K20', 'raden C saknas i HTML, panel 4 öppnas', blandat ? `HALVT UTBYTT: raderna ${fran.map(n => n[0]).join('')} är incidentexemplet, punkt C står kvar från standardexemplet` : helt ? 'HTML står kvar som den är, listan dold: ' + !s.profilSyns : 'annat: ' + fran.join(' | ').slice(0, 80), VARIANT === 'före' || (!blandat && helt && logg.length === 0));
  await ctx.close();
}

/* ---------- 3b. Gles lista i datafilen ---------- */
{
  // Ett dubbelt kommatecken i en lista är ett troligt skrivfel: [a, , c, d, e].
  const fil = KALLA.replace(/(id: "nis2"[\s\S]*?åtgärder: \[\s*)(\{[^\n]*\},)\s*\n\s*(\{[^\n]*\},)/, '$1$2 ,\n');
  const { ctx, page, logg } = await oppna({ data: fil, rorelse: 'reduce' });
  await page.click('#val-1 summary');
  await page.waitForTimeout(80);   // toggle på <details> skickas i en senare uppgift
  const s = await las(page);
  const nis2 = DATA.exempel.find(e => e.id === 'nis2').åtgärder.map((x, i) => x.namn);
  const grund = DATA.exempel[0].åtgärder.map((x, i) => x.namn);
  const namn = s.rader.map(r => r.namn);
  const blandat = namn.some(n => nis2.includes(n)) && namn.some(n => grund.includes(n));
  const helt = !s.profilSyns && namn.every(n => grund.includes(n));
  if (process.env.FELSOK) console.log('FELSÖK', JSON.stringify({ profilSyns: s.profilSyns, profil: s.profil, alt: s.alternativ, logg, namn }).slice(0, 600));
  rad('K19', 'gles lista: en åtgärd saknas i nis2 (dubbelt kommatecken)', blandat ? `HALVT UTBYTT: ${namn.map(n => n.slice(0, 1)).join('')}, rad B står kvar från standardexemplet` : helt ? 'HTML står kvar, listan dold' : 'annat: ' + namn.join(' | ').slice(0, 80), VARIANT === 'före' || (helt && logg.length === 0));
  await ctx.close();
}

/* ---------- 3c. Samma slags fel i guidens och panelernas data ---------- */
{
  const N = fs.readFileSync(ROT + 'js/nis2-regler.js', 'utf8'), SIT = fs.readFileSync(ROT + 'js/situationer.js', 'utf8');
  for (const [namn, fil, kropp] of [
    // Första utfallsposten, även när den står på flera rader: ett objekt
    // med ett inre om-objekt och utan fler klamrar.
    ['nis2-regler.js: lucka i utfall', 'js/nis2-regler.js', N.replace(/(utfall: \[\s*)(\{ om: \{[^}]*\}[^{}]*\},)/, '$1 ,')],
    ['nis2-regler.js: en utfallspost är en sträng', 'js/nis2-regler.js', N.replace(/(utfall: \[\s*)(\{ om: \{[^}]*\}[^{}]*\},)/, '$1"x",')],
    ['situationer.js: lucka först i listan', 'js/situationer.js', SIT.replace(/const SITUATIONER = \[\s*/, 'const SITUATIONER = [ , ')],
  ]) {
    const ctx = await browser.newContext(); const page = await ctx.newPage(); const logg = [];
    page.on('pageerror', e => logg.push('OFÅNGAT ' + e.message.split('\n')[0]));
    page.on('console', m => { if (m.type() === 'error') logg.push('fångat ' + m.text().split('\n')[0]); });
    await page.route(B + 'js/main.js', r => r.fulfill({ contentType: 'text/javascript', body: MAIN }));
    await page.route(B + fil, r => r.fulfill({ contentType: 'text/javascript', body: kropp }));
    await page.goto(B, { waitUntil: 'load' });
    await page.click('#val-1 summary');
    const fragor = await page.locator('#nis2-guide select').count();
    if (fragor) for (const [id, v] of [['g-sektor', 'energi'], ['g-storlek', 'stor'], ['g-koncern', 'nej']]) await page.selectOption('#' + id, v);
    await page.waitForTimeout(150);
    const u = await page.evaluate(() => ({ status: document.querySelector('.guide-status')?.textContent ?? null,
      boka: [...document.querySelectorAll('a[data-boka]')].filter(a => a.href.includes('subject=')).length }));
    // Godkänt: guiden svarar med en verklig status eller visas inte alls, bokningslänkarna är ifyllda och inget fel slipper ut.
    const ok = (fragor === 0 || (u.status && u.status.trim())) && u.boka === 4 && logg.length === 0;
    rad('K19', namn, `guide ${fragor}/3, svar ${u.status === null ? '–' : '"' + u.status + '"'}, bokningslänkar ${u.boka}/4${logg.length ? ', ' + logg[0].slice(0, 60) : ''}`, VARIANT === 'före' || ok);
    await ctx.close();
  }
}

/* ---------- 4. Egenskapsprov: förvanskad datafil ---------- */
let fro = Number(FRO);
const slump = () => { fro = (fro + 0x6D2B79F5) | 0; let t = Math.imul(fro ^ (fro >>> 15), 1 | fro); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const valj = a => a[Math.floor(slump() * a.length)];
const KONSTIGT = [undefined, null, 0, -1, 1.5, 6, 9, NaN, Infinity, '', ' ', '5', 'grund', 'nis2', '__proto__', 'constructor',
  '<img src=x onerror=alert(1)>', 'x'.repeat(3000), [], {}, [1, 2, 3], { a: 1 }, true, false];
function vagar(o, pre = []) {
  const ut = [];
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { ut.push([...pre, k]); ut.push(...vagar(o[k], [...pre, k])); }
  return ut;
}
function forvanska(d) {
  const op = valj(['satt', 'satt', 'satt', 'ta bort', 'dubbel id', 'extra åtgärd', 'färre åtgärder', 'okänd standard', 'från_val okänd', 'alternativ okänd', 'not typ', 'proto']);
  const ex = valj(d.exempel || [{}]);
  try {
    switch (op) {
      case 'satt': case 'ta bort': {
        const v = valj(vagar(d)); let o = d;
        for (const k of v.slice(0, -1)) o = o[k];
        if (op === 'ta bort') delete o[v.at(-1)]; else o[v.at(-1)] = valj(KONSTIGT);
        return op + ' ' + v.join('.');
      }
      case 'dubbel id': d.exempel.push(JSON.parse(JSON.stringify({ ...ex, etikett: 'Kopia' }))); return 'dubbel id ' + ex.id;
      case 'extra åtgärd': ex.åtgärder.push({ namn: 'Extra', effekt: 1, kostnad: 1 }); return 'sex åtgärder i ' + ex.id;
      case 'färre åtgärder': ex.åtgärder.pop(); return 'fyra åtgärder i ' + ex.id;
      case 'okänd standard': d.standard = 'saknas'; return 'okänd standard';
      case 'från_val okänd': d.från_val['val-1'] = valj(['saknas', '__proto__', 'constructor', '']); return 'från_val val-1 = ' + d.från_val['val-1'];
      case 'alternativ okänd': ex.alternativ = valj(['saknas', ex.id, '__proto__', 5]); return 'alternativ i ' + ex.id + ' = ' + ex.alternativ;
      case 'not typ': ex.not = valj([{}, [], 5, true, '']); return 'not i ' + ex.id + ' = ' + JSON.stringify(ex.not);
      case 'proto': d.från_val = JSON.parse('{"__proto__": {"val-1": "krav"}, "val-2": "krav"}'); return 'från_val med __proto__';
    }
  } catch (e) { return 'ingen ändring (' + op + ')'; }
}
const js = v => v === undefined ? 'undefined' : (typeof v === 'number' && !Number.isFinite(v)) ? String(v)
  : Array.isArray(v) ? '[' + v.map(js).join(', ') + ']'
  : v && typeof v === 'object' ? '{ ' + Object.keys(v).map(k => JSON.stringify(k) + ': ' + js(v[k])).join(', ') + ' }'
  : JSON.stringify(v);
const giltigtExempel = e => e && typeof e.id === 'string' && e.id && typeof e.etikett === 'string' && e.etikett
  && Array.isArray(e.åtgärder) && e.åtgärder.length === 5
  && Array.from(e.åtgärder).every(x => x && typeof x.namn === 'string' && x.namn && [x.effekt, x.kostnad].every(v => Number.isInteger(v) && v >= 1 && v <= 5));
const grundRader = DATA.exempel[0];
const brottPerSlag = {}; let fall = 0;
for (let n = 0; n < Number(ANTAL); n++) {
  const d = JSON.parse(JSON.stringify(DATA));
  const andringar = Array.from({ length: 1 + Math.floor(slump() * 3) }, () => forvanska(d));
  // Reducerad rörelse: ändringen sker direkt, utan övergång, så att läget går att läsa
  // av genast. Övergångarna provas för sig i del 5.
  const { ctx, page, logg } = await oppna({ data: 'const PRIORITERINGAR = ' + js(d) + ';', rorelse: 'reduce' });
  const brott = [];
  try {
    const tillstand = [];
    tillstand.push(await las(page));
    for (const panel of [1, 2, 4]) { await page.click(`#val-${panel} summary`); await page.waitForTimeout(80); tillstand.push(await las(page)); }
    const val = tillstand[0].alternativ;
    if (tillstand[0].profilSyns) for (const v of val.slice(0, 5)) { await page.selectOption('#skiss-profil', v); tillstand.push(await las(page)); }
    await page.check('input[name="sortering"][value="kostnad"]'); tillstand.push(await las(page));
    for (const s of tillstand) {
      // I1: inga fel i konsolen (modul() loggar fångade fel) och inga CSP-brott.
      // I2: det som visas är ett helt exempel: standardexemplet i HTML eller ett giltigt exempel i datan.
      const ex = s.profilSyns ? (d.exempel || []).find(e => e && e.id === s.profil) : grundRader;
      if (!ex) { brott.push('visar exempel som saknas: ' + s.profil); continue; }
      if (s.profilSyns && !giltigtExempel(ex)) brott.push('visar ogiltigt exempel ' + s.profil);
      else konsekvent(s, ex, s.sort).forEach(b => brott.push('blandat: ' + b));
      // I3: ingen text som avslöjar ett typfel.
      const m = s.text.match(/undefined|\[object Object\]|NaN|\bnull\b|\btrue\b|\bfalse\b/);
      if (m) brott.push('texten innehåller ' + m[0]);
      // I4: listan har inga dubbletter. I5: övriga delar fungerar.
      if (new Set(s.alternativ).size !== s.alternativ.length) brott.push('dubbletter i listan');
      if (!s.ar) brott.push('årtalet sattes inte');
    }
  } catch (e) { brott.push('provet kastade: ' + e.message.split('\n')[0]); }
  logg.forEach(l => brott.push('konsol: ' + l));
  if (brott.length) {
    fall++;
    for (const b of new Set(brott.map(x => x.replace(/[0-9a-z_-]+\/(effekt|kostnad)|exempel \S+/g, '…').slice(0, 60)))) {
      (brottPerSlag[b] ||= []).push(andringar.join(' + '));
    }
  }
  await ctx.close();
}
const slag = Object.entries(brottPerSlag).sort((a, b) => b[1].length - a[1].length);
rad('K19', `förvanskad datafil: ${ANTAL} slumpade fall (frö ${FRO})`, fall ? `${fall} fall bröt en invariant, ${slag.length} slag` : 'alla invarianter höll', fall === 0);
for (const [b, exempel] of slag.slice(0, 8)) console.log(`          ${String(exempel.length).padStart(3)} × ${b}   t.ex. ${exempel[0].slice(0, 90)}`);

/* ---------- 5. Snabba klick med övergångar ---------- */
{
  const { ctx, page, logg } = await oppna();
  await page.locator('.skiss').scrollIntoViewIfNeeded();
  for (let v = 0; v < 3; v++) {
    for (const n of [1, 2, 3, 4]) await page.click(`#val-${n} summary`, { delay: 0 });
    for (const s of ['kostnad', 'effekt', 'kostnad']) await page.check(`input[name="sortering"][value="${s}"]`);
  }
  // Byten i listan "Exempel för" görs av besökaren och sker alltid med övergång.
  for (const id of ['nis2', 'krav', 'inkop', 'incident', 'grund', 'incident']) await page.selectOption('#skiss-profil', id);
  await page.waitForTimeout(800);
  const s = await las(page);
  const ex = DATA.exempel.find(e => e.id === 'incident');
  const slut = konsekvent(s, ex, 'kostnad');
  const avbrutna = logg.filter(l => /Transition was skipped|AbortError|InvalidStateError/.test(l));
  rad('K22', 'arton snabba byten med övergångar', `ohanterade fel: ${avbrutna.length}${avbrutna[0] ? ' (' + avbrutna[0].slice(0, 70) + ')' : ''}; slutläget ${slut.length ? 'FEL: ' + slut[0] : 'rätt'}`, VARIANT === 'före' || (avbrutna.length === 0 && slut.length === 0 && logg.length === 0));
  await ctx.close();
}

/* ---------- 5b. Ett verkligt fel i en ändring under övergång ---------- */
{
  const { ctx, page, logg } = await oppna();
  await page.locator('.skiss').scrollIntoViewIfNeeded();
  // Sorteringen flyttar rader med appendChild. Låt det kasta en gång.
  await page.evaluate(() => {
    const orig = HTMLTableSectionElement.prototype.appendChild;
    HTMLTableSectionElement.prototype.appendChild = function (n) {
      if (window.__kasta) { window.__kasta = false; throw new Error('INJICERAT FEL I ÄNDRINGEN'); }
      return orig.call(this, n);
    };
    window.__kasta = true;
  });
  await page.check('input[name="sortering"][value="kostnad"]');
  await page.waitForTimeout(800);
  const syns = logg.filter(l => l.includes('INJICERAT FEL'));
  rad('K22', 'verkligt fel i ändringen under en övergång', syns.length ? `syns i konsolen: ${syns[0].slice(0, 70)}` : 'SYNS INTE: felet försvann', syns.length > 0);
  await ctx.close();
}

/* ---------- 6. Utan JavaScript ---------- */
{
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage(); const logg = [];
  page.on('console', m => { if (m.type() === 'error') logg.push(m.text().split('\n')[0]); });
  await page.goto(B, { waitUntil: 'load' });
  await page.click('#val-2 summary');
  const u = await page.evaluate(() => ({
    panel: document.getElementById('val-2').open,
    dolda: [...document.querySelectorAll('.kraver-js')].every(e => getComputedStyle(e).display === 'none'),
    antalDolda: document.querySelectorAll('.kraver-js').length,
    // Raderna har ingen bokstav i namnet sedan 5ea9e7b; ordningen läses ur data-a.
    rader: [...document.querySelectorAll('#prio-rader tr')].map(tr => tr.dataset.a).join('').toUpperCase(),
    status: document.getElementById('skiss-status').textContent.startsWith('Störst effekt först: ' + document.querySelector('#prio-rader th').firstChild.nodeValue.trim() + ' görs först.'),
    mejl: document.getElementById('k-skicka').getAttribute('href'),
  }));
  const ok = u.panel && u.dolda && u.rader === 'ABCDE' && u.status && u.mejl === 'mailto:info@portalcs.se' && logg.length === 0;
  rad('K21', 'utan JavaScript', `panel öppnas: ${u.panel}, ${u.antalDolda} skriptdelar dolda: ${u.dolda}, skissen ${u.rader} med statusrad: ${u.status}, mejl: ${u.mejl}${logg.length ? ', ' + logg[0] : ''}`, ok);
  await ctx.close();
}

await browser.close();
console.log(fel ? `\n${fel} FEL` : '\nallt gick igenom');
process.exit(fel ? 1 : 0);
