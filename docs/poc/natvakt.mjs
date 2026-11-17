// Nätvakt för provskripten: stoppar varje TCP- och TLS-anslutning från Node
// som inte går till den egna datorn (127.0.0.1, ::1, localhost) eller till
// en lokal socketfil.
//
// Vakten sitter på net.Socket.prototype.connect, som all TCP i Node
// passerar: net.connect, net.createConnection, tls.connect, http, https,
// fetch och Playwrights hämtningar från Node-sidan. En tidigare version
// satt bara på net.connect och tls.connect och släppte igenom
// net.createConnection, new net.Socket().connect och vanlig http
// (rapporten avsnitt 6).
//
// Skripten importerar vakten själva (via gemensamt.mjs) och vägrar köra om
// den inte är aktiv. Den kan också laddas med node --import.
import net from 'node:net';

const LOKALA = new Set(['127.0.0.1', '::1', 'localhost', '::ffff:127.0.0.1']);
const MARKERING = Symbol.for('portalcs.natvakt');

function mal(args) {
  let a = args;
  if (Array.isArray(a[0])) a = a[0];               // Node skickar ibland argumenten som en lista
  const forsta = a[0];
  if (forsta && typeof forsta === 'object') {
    if (forsta.path) return { lokal: true };      // socketfil
    return { vard: forsta.host || 'localhost' };
  }
  if (typeof forsta === 'string' && !/^\d+$/.test(forsta)) return { lokal: true };   // socketfil
  return { vard: typeof a[1] === 'string' ? a[1] : 'localhost' };
}

if (!globalThis[MARKERING]) {
  const original = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const m = mal(args);
    if (!m.lokal && !LOKALA.has(m.vard)) {
      const fel = new Error('NÄTVAKT: anslutning till ' + m.vard + ' stoppad');
      process.nextTick(() => this.destroy(fel));
      return this;
    }
    return original.apply(this, args);
  };
  globalThis[MARKERING] = true;
}

/** Kastar om vakten inte är aktiv. Anropas av varje provskript. */
export function kravNatvakt() {
  if (!globalThis[MARKERING]) throw new Error('nätvakten är inte aktiv');
}
