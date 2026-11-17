// Gemensamt för provskripten i Node.
//
// Importen av natvakt.mjs aktiverar nätvakten innan något annat laddas.
// kravNatvakt() kastar om den ändå inte är aktiv, så ett prov kan inte
// köras utan vakt, oavsett hur det startas.
//
// Webbläsaren startas med en regel som pekar ALLA värdnamn till 127.0.0.1.
// Playwrights route.fetch() och APIRequestContext hämtar från Node-sidan
// och följer inte den regeln; de stoppas av nätvakten. Använd route.fulfill,
// route.continue eller lokal() nedan.
import { kravNatvakt } from './natvakt.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';

kravNatvakt();

export const ROT = new URL('../..', import.meta.url).pathname;
export const B = 'https://portalcs.se/';

/** Incheckningarna i referenser.env, till exempel REF.FORE_HARDNING. */
export const REF = Object.freeze(Object.fromEntries(
  fs.readFileSync(new URL('./referenser.env', import.meta.url), 'utf8').split('\n')
    .map(rad => rad.replace(/#.*/, '').trim())
    .filter(rad => /^[A-Z_]+=\S+$/.test(rad))
    .map(rad => rad.split('='))));

/** En fil ur en incheckning. */
export const git = (ref, fil) => execFileSync('git', ['-C', ROT, 'show', `${ref}:${fil}`]).toString();

/** Startar headless Chromium med alla värdnamn pekade till 127.0.0.1. */
export async function webblasare() {
  let playwright;
  try { playwright = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core'); }
  catch (e) { throw new Error('playwright-core hittades inte. Ange PLAYWRIGHT_CORE=…/playwright-core/index.mjs (se infor-nasta-granskning.md, avsnitt 3).'); }
  return playwright.chromium.launch({ args: ['--host-resolver-rules=MAP * 127.0.0.1', '--ignore-certificate-errors'] });
}

/** Hämtar en adress på portalcs.se från den lokala servern, aldrig från nätet. */
export function lokal(url, metod = 'GET') {
  return new Promise((klar, fel) => {
    const u = new URL(url);
    if (u.hostname !== 'portalcs.se') return fel(new Error('lokal() hämtar bara portalcs.se: ' + url));
    const r = https.request({
      host: '127.0.0.1', port: 443, path: u.pathname + u.search, method: metod,
      servername: 'portalcs.se', rejectUnauthorized: false,
      headers: { host: 'portalcs.se', 'accept-encoding': 'identity' },
    }, svar => {
      const delar = [];
      svar.on('data', d => delar.push(d));
      svar.on('end', () => {
        const headers = {};
        for (const [k, v] of Object.entries(svar.headers)) headers[k] = Array.isArray(v) ? v.join(', ') : String(v);
        klar({ status: svar.statusCode, headers, body: Buffer.concat(delar) });
      });
    });
    r.on('error', fel);
    r.end();
  });
}
