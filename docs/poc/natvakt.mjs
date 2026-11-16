// Körs före klient.mjs: stoppar varje utgående anslutning från Node som inte går till 127.0.0.1.
import net from 'node:net'; import tls from 'node:tls';
const tillat = h => !h || h === '127.0.0.1' || h === 'localhost' || h === '::1';
for (const [mod, namn] of [[net, 'connect'], [tls, 'connect']]) {
  const orig = mod[namn];
  mod[namn] = function (...a) {
    const o = typeof a[0] === 'object' ? a[0] : { port: a[0], host: a[1] };
    if (!tillat(o.host)) throw new Error('NÄTVAKT: anslutning till ' + o.host + ' stoppad');
    return orig.apply(this, a);
  };
}
