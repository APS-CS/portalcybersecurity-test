/* =================================================================
   PORTAL CYBERSECURITY — INTERAKTION
   Sidhuvud, sidfot och artikellistor står direkt i HTML och fungerar
   utan skript. Det här skriptet lägger till det som går att röra vid.
   Delarna i ordning:
     Ramskydd                 sidan visas aldrig inramad
     Situationer              förifyllda mejl, öppna panel från #val-n
     NIS2-guiden              tre frågor, svar ur js/nis2-regler.js
     Prioriteringsskissen     sortera åtgärderna efter effekt eller kostnad,
                              exempel ur js/prioriteringar.js efter det
                              besökaren gjort på sidan
     Mejlförberedaren         fälten fyller i en mailto-länk
     Artikelfilter            visa en kategori i artikelöversikten
     Aktuell sektion          menyn markerar var på sidan man är
     Rubrik vid sidbyte       artikelrubriken glider till nästa sida
     Rullberättelsen          ritytan under Arbetssätt
     Årtal                    i sidfoten
   Ingen HTML skrivs till DOM (CSP:n har trusted-types 'none'),
   ingenting skickas och ingenting sparas i webbläsaren. Varje del körs
   i modul(), så att ett fel i en del inte stoppar de andra.
   ================================================================= */

/* Sidan ska aldrig visas i en ram. Den döljs alltid; utbrytningen är
   ett försök, inte en förutsättning (den kan nekas tyst i en sandlåda). */
if (window.top !== window.self) {
  document.documentElement.hidden = true;
  try { window.top.location = window.self.location; } catch (e) { /* förblir dold */ }
}

(function () {
  'use strict';

  var mindreRorelse = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* En mailto-länk till samma adress från alla delar. Ämne och text
     kodas, så att inget i dem kan lägga till fält som cc eller bcc. */
  var ADRESS = 'mailto:info@portalcs.se';
  function mejllank(amne, rader) {
    return ADRESS + '?subject=' + encodeURIComponent(amne)
      + '&body=' + encodeURIComponent(rader.join('\r\n'));
  }

  /* Kör en ändring av ordningen. Där webbläsaren kan glider raderna
     till sin nya plats, annars byts de direkt. */
  function flytta(andring) {
    if (typeof document.startViewTransition === 'function' && !mindreRorelse.matches) {
      var overgang = document.startViewTransition(andring);
      /* En övergång som avbryts av nästa (snabba klick) är väntad och ska
         inte bli ett ohanterat fel. Ett fel i själva ändringen ska däremot
         synas, precis som i modul(). */
      var avbruten = function (fel) { return fel && fel.name === 'AbortError'; };
      var visa = function (fel) { if (!avbruten(fel) && window.console && console.error) { console.error(fel); } };
      ['ready', 'finished'].forEach(function (k) {
        if (overgang && overgang[k] && overgang[k].catch) { overgang[k].catch(function () {}); }
      });
      if (overgang && overgang.updateCallbackDone && overgang.updateCallbackDone.catch) {
        overgang.updateCallbackDone.catch(visa);
      }
    } else {
      andring();
    }
  }

  /* Formkontroll av datafilerna. every() och forEach() hoppar över
     luckor i en lista; ett dubbelt kommatecken i en datafil ([a, , c])
     skulle då godkännas. varje() prövar varje plats, även en lucka. */
  function text(v) { return typeof v === 'string' && v.trim() !== ''; }
  function valfriText(v) { return v === null || v === undefined || text(v); }
  function varje(lista, fn) {
    if (!Array.isArray(lista) || !lista.length) { return false; }
    for (var i = 0; i < lista.length; i++) { if (!fn(lista[i])) { return false; } }
    return true;
  }

  /* Delarna talar med varandra här, inne i skriptet, och inte genom
     händelser på document. En händelse på document kan skickas och läsas
     av vilken annan kod som helst på sidan: den kunde både lägga egen
     text i skissen och läsa besökarens svar i NIS2-guiden. Ett fel hos
     en mottagare stoppar inte avsändaren. */
  var mottagare = [];
  function lyssna(fn) { mottagare.push(fn); }
  function meddela(meddelande) {
    mottagare.forEach(function (fn) {
      try { fn(meddelande); }
      catch (fel) { if (window.console && console.error) { console.error(fel); } }
    });
  }

  /* Varje del körs för sig. Ett fel i en del (en spärrad rityta, en
     datafil som inte laddats, en webbläsare utan stöd) får inte stoppa
     de andra: mejllänken, filtret och årtalet ska fungera ändå. Felet
     skrivs till konsolen så att det syns vid provning. */
  function modul(del) {
    try { del(); }
    catch (fel) { if (window.console && console.error) { console.error(fel); } }
  }

  /* ---------- Situationer (startsidan) ----------
     Panelerna är <details> och fungerar utan skript. Här läggs bara
     till: mejlet får besökarens val förifyllt, valet följer med till
     kontaktdelen och en länk till #val-n öppnar rätt panel. */
  modul(function () {
    var paneler = Array.prototype.slice.call(document.querySelectorAll('details.panel'));
    if (!paneler.length) { return; }
    var data = (typeof SITUATIONER !== 'undefined' && Array.isArray(SITUATIONER)) ? SITUATIONER : [];
    var arende = document.getElementById('k-arende');

    function valText(id) {
      for (var i = 0; i < data.length; i++) {
        if (data[i] && data[i].id === id && text(data[i].val)) { return data[i].val; }
      }
      /* Slås upp på id, inte genom att sätta in värdet i en selektor. */
      var panel = document.getElementById(id);
      var s = panel && panel.querySelector('.panel-val');
      return s ? s.textContent.trim() : '';
    }

    /* "Boka ett samtal" i en panel: ett vanligt mejl med valet ifyllt.
       Besökaren ser allt och kan ändra innan hen skickar. */
    document.querySelectorAll('a[data-boka]').forEach(function (a) {
      var val = valText(a.dataset.boka);
      if (!val) { return; }
      var rader = ['Hej!', '', 'Vi vill boka ett samtal.', '', 'Vår situation: ' + val, ''];
      a.setAttribute('href', mejllank('Boka ett samtal: ' + val, rader));
    });

    paneler.forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (d.open && arende) { arende.value = d.id; arende.dispatchEvent(new Event('change')); }
      });
    });

    if (/^#val-[1-4]$/.test(window.location.hash)) {
      var mal = document.getElementById(window.location.hash.slice(1));
      if (mal) { mal.open = true; }
    }
  });

  /* ---------- NIS2-guiden (panel 1) ----------
     Tre frågor ger en fingervisning ur js/nis2-regler.js. Guiden ger
     aldrig ett besked: svaret är alltid "sannolikt" eller "behöver
     bedömas". Ingenting skickas eller sparas. */
  modul(function () {
    var plats = document.getElementById('nis2-guide');
    if (!plats || typeof NIS2_REGLER === 'undefined' || !NIS2_REGLER) { return; }
    var R = NIS2_REGLER;
    /* Guiden visas bara om reglerna har väntad form. Hellre ingen guide
       än en som svarar fel för att en lista saknas. */
    var idOchEtikett = function (x) { return x && text(x.id) && text(x.etikett); };
    if (!varje(R.sektorer, function (x) { return idOchEtikett(x) && valfriText(x.tillsyn); })
        || !varje(R.storlek, idOchEtikett)
        || !varje(R.utfall, function (u) {
          return u && u.om && typeof u.om === 'object' && text(u.status) && valfriText(u.vidare);
        })
        || !text(R.förbehåll) || !text(R.vidare_text)) { return; }

    function el(tagg, klass, innehall) {
      var n = document.createElement(tagg);
      if (klass) { n.className = klass; }
      if (innehall !== undefined) { n.textContent = String(innehall); }
      return n;
    }
    function falt(id, etikett, alternativ) {
      var ruta = el('div', 'falt');
      var l = el('label', '', etikett); l.setAttribute('for', id);
      var s = el('select'); s.id = id;
      var tom = el('option', '', 'Välj'); tom.value = ''; s.appendChild(tom);
      alternativ.forEach(function (a) { var o = el('option', '', a.etikett); o.value = a.id; s.appendChild(o); });
      ruta.append(l, s);
      return { ruta: ruta, val: s };
    }

    var sektor = falt('g-sektor', 'Vilken sektor verkar ni i?', R.sektorer);
    var storlek = falt('g-storlek', 'Hur stora är ni?', R.storlek);
    var koncern = falt('g-koncern', 'Ingår ni i en koncern?', [
      { id: 'nej', etikett: 'Nej' }, { id: 'ja', etikett: 'Ja' }, { id: 'osaker', etikett: 'Vet inte' }
    ]);
    var fragor = el('div', 'guide-fragor');
    fragor.setAttribute('role', 'group');
    fragor.setAttribute('aria-label', 'Tre frågor om er verksamhet');
    fragor.append(sektor.ruta, storlek.ruta, koncern.ruta);

    var svar = el('div', 'guide-svar');
    svar.setAttribute('aria-live', 'polite');
    svar.appendChild(el('p', 'guide-vantar', 'Svara på de tre frågorna, så visas en fingervisning här.'));

    function utfall(s) {
      for (var i = 0; i < R.utfall.length; i++) {
        var om = R.utfall[i].om, ok = true;
        for (var k in om) {
          if (Object.prototype.hasOwnProperty.call(om, k) && om[k] !== s[k]) { ok = false; }
        }
        if (ok) { return R.utfall[i]; }
      }
      return { status: 'Behöver bedömas' };
    }

    function visa() {
      if (!sektor.val.value || !storlek.val.value || !koncern.val.value) { return; }
      var sek = null;
      R.sektorer.forEach(function (x) { if (x.id === sektor.val.value) { sek = x; } });
      var u = utfall({ sektor: sektor.val.value, storlek: storlek.val.value, koncern: koncern.val.value, bilaga: sek ? sek.bilaga : null });
      var delar = [el('p', 'guide-status', u.status)];
      if (sek && sek.tillsyn && !u.vidare) { delar.push(el('p', '', 'Tillsynsmyndighet: ' + sek.tillsyn)); }
      delar.push(el('p', 'guide-forbehall', R.förbehåll));
      if (R.verifierad !== true) { delar.push(el('p', 'guide-utkast', 'Utkast: reglerna i guiden är inte slutkontrollerade.')); }
      if (u.vidare) {
        var vidare = el('button', 'guide-vidare', R.vidare_text);
        vidare.type = 'button';
        vidare.addEventListener('click', function () {
          var d = document.getElementById(u.vidare);
          if (!d) { return; }
          d.open = true;
          var s = d.querySelector('summary');
          if (s) { s.focus(); }
        });
        delar.push(vidare);
      }
      svar.replaceChildren.apply(svar, delar);
      /* Skissen under Arbetssätt följer svaret: "inte direkt omfattad" ger
         exemplet för leverantörer som får krav, allt annat exemplet för lagen. */
      meddela({ val: u.vidare || 'val-1', skal: 'Visas eftersom NIS2-guiden svarade ”' + u.status + '”.' });
    }
    [sektor.val, storlek.val, koncern.val].forEach(function (s) { s.addEventListener('change', visa); });
    plats.append(fragor, svar);
  });

  /* ---------- Prioriteringsskissen (startsidan) ----------
     Exemplen står i js/prioriteringar.js; standardexemplet står också i
     HTML, så att skissen går att läsa utan skript. Vilket exempel som
     visas följer det besökaren själv gjort på sidan:
       1. eget val i "Exempel för" låser exemplet,
       2. annars svaret i NIS2-guiden (meddela() ovan),
       3. annars ärendet i kontaktdelen, som följer den öppnade panelen.
     Det senaste av 2 och 3 gäller. Ett byte medan skissen inte syns sker
     tyst: utan uppläsning och utan rörelse. Ingenting sparas eller skickas.
     Har datafilen fel form står HTML kvar som den är. */
  modul(function () {
    var skiss = document.querySelector('.skiss');
    var kropp = document.getElementById('prio-rader');
    var status = document.getElementById('skiss-status');
    var radios = document.querySelectorAll('input[name="sortering"]');
    if (!skiss || !kropp || !radios.length) { return; }

    var BOKSTAV = ['a', 'b', 'c', 'd', 'e'];
    var ORD = ['', 'Mycket låg', 'Låg', 'Medel', 'Hög', 'Mycket hög'];
    var ADJ = ['', 'mycket låg', 'låg', 'medelhög', 'hög', 'mycket hög'];
    function har(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function heltal(v) { return typeof v === 'number' && v % 1 === 0 && v >= 1 && v <= 5; }

    /* Exemplen används bara om de har väntad form. Hellre det fasta
       exemplet i HTML än ett som är halvt utbytt. */
    var P = (typeof PRIORITERINGAR !== 'undefined' && PRIORITERINGAR) ? PRIORITERINGAR : null;
    var EX = Object.create(null), ordning = [];
    var giltig = !!(P && Array.isArray(P.exempel) && P.exempel.length
      && P.från_val && typeof P.från_val === 'object' && !Array.isArray(P.från_val));
    if (giltig) {
      giltig = varje(P.exempel, function (e) {
        var ok = e && text(e.id) && !har(EX, e.id) && text(e.etikett)
          && valfriText(e.not) && valfriText(e.alternativ)
          && Array.isArray(e.åtgärder) && e.åtgärder.length === BOKSTAV.length
          && varje(e.åtgärder, function (x) { return x && text(x.namn) && heltal(x.effekt) && heltal(x.kostnad); });
        if (ok) { EX[e.id] = e; ordning.push(e.id); }
        return ok;
      });
      /* Allt som pekar på ett exempel ska peka på ett som finns. Bara egna
         nycklar räknas, så att ett ärvt värde aldrig blir ett val. */
      giltig = giltig && text(P.standard) && har(EX, P.standard)
        && ordning.every(function (id) { var a = EX[id].alternativ; return a === null || a === undefined || har(EX, a); })
        && Object.keys(P.från_val).every(function (k) { return text(P.från_val[k]) && har(EX, P.från_val[k]); });
    }
    /* Markupen ska ha alla fem rader och punkter innan något byts ut.
       Annars kunde ett exempel bli halvt inskrivet. */
    giltig = giltig && BOKSTAV.every(function (b) {
      var r = kropp.querySelector('[data-a="' + b + '"]');
      return r && r.querySelector('th') && r.querySelectorAll('td').length >= 3
        && skiss.querySelector('.karta .pkt-' + b + ' text');
    });
    var nu = giltig ? P.standard : '';
    var sortering = 'effekt';
    var last = false;

    /* Synlighet styr om ett byte får synas och höras. Utan stöd för
       IntersectionObserver räknas skissen som osynlig tills besökaren
       rör vid den. */
    var synlig = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (p) {
        synlig = p[0].isIntersecting;
        if (synlig) { horbar(); }
      }).observe(skiss);
    }
    function horbar() { if (status) { status.removeAttribute('aria-live'); } }
    function tyst() { if (status) { status.setAttribute('aria-live', 'off'); } }
    skiss.addEventListener('focusin', function () { synlig = true; horbar(); });

    function sorterad(lista, nyckel) {
      return lista.map(function (x, i) { return { x: x, i: i }; })
        .sort(function (p, q) { return (q.x[nyckel] - p.x[nyckel]) || (p.i - q.i); })
        .map(function (p) { return p.x; });
    }
    function xy(x) { return [8 + 46 * x.kostnad, 26 + 36 * (5 - x.effekt)]; }
    /* Byter bara den första textnoden, så att märkningen i cellen bevaras. */
    function sattText(nod, innehall) {
      for (var n = nod.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { n.nodeValue = innehall; return; }
      }
      nod.insertBefore(document.createTextNode(innehall), nod.firstChild);
    }
    /* Texten byggs ur tabellen, så att den stämmer även när datafilen
       inte gick att använda. */
    function statustext() {
      var rader = Array.prototype.slice.call(kropp.children).map(function (r) {
        var th = r.querySelector('th');
        var namn = (th && th.firstChild && th.firstChild.nodeType === 3) ? th.firstChild.nodeValue.trim() : '';
        return { namn: namn, effekt: Number(r.dataset.effekt), kostnad: Number(r.dataset.kostnad), a: r.dataset.a };
      }).sort(function (p, q) { return BOKSTAV.indexOf(p.a) - BOKSTAV.indexOf(q.a); });
      var f = sorterad(rader, sortering)[0];
      if (!f || !heltal(f.effekt) || !heltal(f.kostnad)) { return ''; }
      return sortering === 'kostnad'
        ? 'Dyrast först: ' + f.namn + ' görs först. Den kostar mest men ger bara ' + ADJ[f.effekt] + ' effekt.'
        : 'Störst effekt först: ' + f.namn + ' görs först. Den ger ' + ADJ[f.effekt] + ' effekt till ' + ADJ[f.kostnad] + ' kostnad.';
    }

    function sortera() {
      var rader = Array.prototype.slice.call(kropp.children);
      rader.sort(function (a, b) {
        return (Number(b.dataset[sortering]) - Number(a.dataset[sortering]))
          || BOKSTAV.indexOf(a.dataset.a) - BOKSTAV.indexOf(b.dataset.a);
      });
      rader.forEach(function (r) { kropp.appendChild(r); });
      /* Ringen i kartan går till den åtgärd som tas först. */
      var forst = rader[0] ? rader[0].dataset.a : '';
      skiss.querySelectorAll('.karta-pkt').forEach(function (g) {
        g.classList.toggle('forst', g.classList.contains('pkt-' + forst));
      });
      if (status) { status.textContent = statustext(); }
      skiss.dataset.sort = sortering;
    }

    /* Skriver in ett exempel i tabellen och kartan. Raderna behåller sina
       platser (data-a), så att rörelsen mellan platserna fungerar. */
    function skrivIn() {
      var punkter = [];
      EX[nu].åtgärder.forEach(function (x, i) {
        var b = BOKSTAV[i];
        var rad = kropp.querySelector('[data-a="' + b + '"]');
        var punkt = skiss.querySelector('.karta .pkt-' + b);
        if (!rad || !punkt) { return; }
        rad.dataset.effekt = String(x.effekt);
        rad.dataset.kostnad = String(x.kostnad);
        sattText(rad.querySelector('th'), b.toUpperCase() + '. ' + x.namn + ' ');
        var celler = rad.querySelectorAll('td');
        [[celler[1], x.effekt], [celler[2], x.kostnad]].forEach(function (c) {
          if (!c[0]) { return; }
          var m = c[0].querySelector('.matare');
          if (m) { m.dataset.v = String(c[1]); }
          var n = c[0].lastChild;
          if (n && n.nodeType === 3) { n.nodeValue = ORD[c[1]]; }
        });
        var p = xy(x);
        punkt.querySelectorAll('circle').forEach(function (c) { c.setAttribute('cx', String(p[0])); c.setAttribute('cy', String(p[1])); });
        punkter.push({ effekt: x.effekt, kostnad: x.kostnad, p: p, text: punkt.querySelector('text') });
      });
      var linjer = [];
      [['.vag-effekt', 'effekt'], ['.vag-kostnad', 'kostnad']].forEach(function (v) {
        var s = sorterad(punkter, v[1]);
        for (var i = 1; i < s.length; i++) { linjer.push([s[i - 1].p, s[i].p]); }
        var linje = skiss.querySelector('.karta ' + v[0]);
        if (linje) { linje.setAttribute('points', s.map(function (q) { return q.p.join(','); }).join(' ')); }
      });
      placeraBokstaver(punkter, linjer);
    }

    /* Bokstaven vid varje punkt får den första av sex platser där den
       inte korsar en linje (någon av de två), en annan punkt, en tidigare
       placerad bokstav eller kanten. Båda linjerna räknas, så att
       bokstäverna står still när sorteringen byts. */
    var PLATSER = [[10, -8, 'start'], [10, 4.5, 'start'], [-10, -8, 'end'],
                   [-10, 4.5, 'end'], [10, 17, 'start'], [-10, 17, 'end']];
    function placeraBokstaver(punkter, linjer) {
      var upptagna = [];
      function fri(r) {
        if (r[0] < 37 || r[2] > 262 || r[1] < -6 || r[3] > 188) { return false; }
        var traff = function (x, y) { return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; };
        for (var i = 0; i < linjer.length; i++) {
          var a = linjer[i][0], b = linjer[i][1];
          for (var t = 0; t <= 1; t += 0.02) {
            if (traff(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) { return false; }
          }
        }
        for (var j = 0; j < punkter.length; j++) {
          var q = punkter[j].p;
          if (q[0] + 5 >= r[0] && q[0] - 5 <= r[2] && q[1] + 5 >= r[1] && q[1] - 5 <= r[3]) { return false; }
        }
        return upptagna.every(function (u) { return u[2] < r[0] || u[0] > r[2] || u[3] < r[1] || u[1] > r[3]; });
      }
      punkter.forEach(function (q) {
        if (!q.text) { return; }
        var val = PLATSER[0], ruta = null;
        for (var i = 0; i < PLATSER.length; i++) {
          var x = q.p[0] + PLATSER[i][0], y = q.p[1] + PLATSER[i][1];
          var r = PLATSER[i][2] === 'start' ? [x - 1, y - 11, x + 10, y + 1] : [x - 10, y - 11, x + 1, y + 1];
          if (fri(r)) { val = PLATSER[i]; ruta = r; break; }
        }
        if (ruta) { upptagna.push(ruta); }
        q.text.setAttribute('x', String(q.p[0] + val[0]));
        q.text.setAttribute('y', String(q.p[1] + val[1]));
        q.text.setAttribute('text-anchor', val[2]);
      });
    }

    /* Raden under bildtexten: varför exemplet visas, exemplets egen not
       och vägar till ett annat exempel. Byggs med textContent. */
    var anpassat = document.getElementById('skiss-anpassat');
    var profilfalt = skiss.querySelector('.skiss-profil');
    var profilval = document.getElementById('skiss-profil');
    function forstLiten(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
    function knapp(etikett, mal) {
      var k = document.createElement('button');
      k.type = 'button'; k.className = 'skiss-byt'; k.textContent = etikett;
      k.addEventListener('click', function () { last = true; byt(mal, '', true); });
      return k;
    }
    function visaSkal(skal) {
      if (!anpassat) { return; }
      var delar = [];
      if (skal) {
        var p = document.createElement('p');
        p.textContent = skal;
        delar.push(p);
      }
      if (EX[nu].not) {
        var n = document.createElement('p');
        n.className = 'skiss-exempelnot';
        n.textContent = EX[nu].not;
        delar.push(n);
      }
      var alt = EX[nu].alternativ;
      if (alt && EX[alt]) { delar.push(knapp('Visa i stället: ' + forstLiten(EX[alt].etikett), alt)); }
      if (nu !== P.standard) { delar.push(knapp('Visa det allmänna exemplet', P.standard)); }
      anpassat.replaceChildren.apply(anpassat, delar);
      anpassat.hidden = !delar.length;
    }

    function byt(id, skal, avBesokaren) {
      if (!giltig || !EX[id]) { return; }
      var andring = function () {
        nu = id;
        skrivIn();
        sortera();
        if (profilval && profilval.value !== id) { profilval.value = id; }
        visaSkal(skal);
      };
      if (avBesokaren || synlig) { horbar(); flytta(andring); }
      else { tyst(); andring(); }
    }

    radios.forEach(function (r) {
      r.addEventListener('change', function () {
        if (!r.checked || (r.value !== 'effekt' && r.value !== 'kostnad')) { return; }
        sortering = r.value;
        horbar();
        flytta(sortera);
      });
    });
    var vald = document.querySelector('input[name="sortering"]:checked');
    if (vald && vald.value === 'kostnad') { sortering = 'kostnad'; sortera(); }

    if (!giltig) { return; }
    skrivIn();   // bokstävernas plats räknas fram även för standardexemplet
    sortera();

    if (profilval && profilfalt) {
      ordning.forEach(function (id) {
        var o = document.createElement('option');
        o.value = id; o.textContent = EX[id].etikett;
        profilval.appendChild(o);
      });
      profilval.value = nu;
      profilfalt.hidden = false;
      profilval.addEventListener('change', function () {
        if (!EX[profilval.value]) { return; }
        last = true;
        byt(profilval.value, '', true);
      });
    }

    /* Signaler från resten av sidan. Ett okänt värde ändrar ingenting,
       och efter ett eget val i skissen ändrar de ingenting alls. */
    function signal(val, skal) {
      if (last || typeof val !== 'string' || !har(P.från_val, val)) { return; }
      var id = P.från_val[val];
      if (id !== nu || skal) { byt(id, skal, false); }
    }
    lyssna(function (d) {
      if (d && typeof d === 'object') { signal(d.val, typeof d.skal === 'string' ? d.skal : ''); }
    });
    var arende = document.getElementById('k-arende');
    if (arende) {
      arende.addEventListener('change', function () {
        var o = arende.options[arende.selectedIndex];
        signal(arende.value, o ? 'Visas eftersom ni valde ”' + o.textContent.trim() + '”.' : '');
      });
    }
  });

  /* ---------- Mejlförberedaren (startsidan) ----------
     Fälten fyller i ämne och text i en vanlig mailto-länk. Uppgifterna
     stannar i sidan tills besökaren själv skickar mejlet från sitt eget
     e-postprogram. Ingenting skickas härifrån. */
  modul(function () {
    var lank = document.getElementById('k-skicka');
    if (!lank) { return; }
    var falt = {
      namn: document.getElementById('k-namn'),
      org: document.getElementById('k-org'),
      arende: document.getElementById('k-arende'),
      tel: document.getElementById('k-tel')
    };
    if (!falt.namn || !falt.org || !falt.arende || !falt.tel) { return; }

    /* En rad per fält. Rensningen går på Unicode-kategori i stället för
       en uppräknad lista, så att nya osynliga tecken täcks utan ändring:
         Cc, Zl, Zp  styrtecken och alla radbrytare    -> mellanslag
         Cf          riktningsstyrning, nollbredd,
                     taggtecken (dold text) m.m.       -> tas bort
         Cs          ensamma surrogat                  -> tas bort
       ZWNJ och ZWJ (U+200C, U+200D) behålls: de behövs i vissa skriftsystem
       och i sammansatta emoji. Längden kapas per tecken, annars kan ett
       kluvet surrogatpar få encodeURIComponent att kasta fel.
       Uttrycken byggs med new RegExp: en webbläsare utan stöd för \p{…}
       ska falla tillbaka på listan, inte sluta läsa hela filen. */
    var RADBRYT, OSYNLIGT;
    try {
      RADBRYT = new RegExp('[\\p{Cc}\\p{Zl}\\p{Zp}]+', 'gu');
      OSYNLIGT = new RegExp('(?![\\u200c\\u200d])[\\p{Cf}\\p{Cs}]', 'gu');
    } catch (e) {
      RADBRYT = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g;
      OSYNLIGT = /[\u00ad\u0600-\u0605\u061c\u06dd\u070f\u0890\u0891\u08e2\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g;
    }
    function ren(v) {
      var s = String(v || '').replace(RADBRYT, ' ').replace(OSYNLIGT, '');
      /* Ensamma surrogat tas bort här också, så att reservgrenen inte
         behöver ett eget uttryck för dem. */
      var tecken = Array.from(s.trim()).filter(function (c) {
        return !(c.length === 1 && c >= '\ud800' && c <= '\udfff');
      });
      return tecken.slice(0, 120).join('').trim();
    }

    function uppdatera() {
      var namn = ren(falt.namn.value), org = ren(falt.org.value), tel = ren(falt.tel.value);
      var val = falt.arende.options[falt.arende.selectedIndex];
      var arende = (val && val.value) ? ren(val.textContent) : '';
      if (!namn && !org && !tel && !arende) { lank.setAttribute('href', ADRESS); return; }

      var rader = ['Hej!', '', 'Vi vill boka ett samtal.', ''];
      if (namn)   { rader.push('Namn: ' + namn); }
      if (org)    { rader.push('Organisation: ' + org); }
      if (arende) { rader.push('Ärende: ' + arende); }
      if (tel)    { rader.push('Telefon: ' + tel); }
      var amne = 'Boka ett samtal' + (org ? ' – ' + org : '');
      lank.setAttribute('href', mejllank(amne, rader));
    }

    [falt.namn, falt.org, falt.tel].forEach(function (f) { f.addEventListener('input', uppdatera); });
    falt.arende.addEventListener('change', uppdatera);
    uppdatera();
  });

  /* ---------- Artikelfilter (artikelöversikten) ----------
     Knapparna står i HTML, en per kategori i listan. */
  modul(function () {
    var hallare = document.querySelector('[data-filters]');
    var rader = Array.prototype.slice.call(document.querySelectorAll('[data-all-articles] [data-kategori]'));
    var status = document.getElementById('filter-status');
    if (!hallare || !rader.length) { return; }

    var knappar = Array.prototype.slice.call(hallare.querySelectorAll('.filter-btn'));
    knappar.forEach(function (b) {
      var k = b.dataset.kat;
      b.addEventListener('click', function () {
        knappar.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var antal = 0;
        rader.forEach(function (r) {
          var syns = (k === 'Alla' || r.dataset.kategori === k);
          r.hidden = !syns;
          if (syns) { antal += 1; }
        });
        if (status) { status.textContent = antal + (antal === 1 ? ' artikel visas.' : ' artiklar visas.'); }
      });
    });
  });

  /* ---------- Menyn markerar aktuell sektion (startsidan) ---------- */
  modul(function () {
    if (!('IntersectionObserver' in window)) { return; }
    var lankar = Object.create(null);
    document.querySelectorAll('.nav-links a[href^="#"]').forEach(function (a) {
      lankar[a.getAttribute('href').slice(1)] = a;
    });
    var io = new IntersectionObserver(function (poster) {
      poster.forEach(function (p) {
        var a = lankar[p.target.id];
        if (!a) { return; }
        if (p.isIntersecting) { a.setAttribute('aria-current', 'location'); }
        else { a.removeAttribute('aria-current'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(lankar).forEach(function (id) {
      var sektion = document.getElementById(id);
      if (sektion) { io.observe(sektion); }
    });
  });

  /* ---------- Artikelns rubrik följer med vid sidbyte ----------
     Rubriken i listan får samma namn som rubriken på artikelsidan, så
     webbläsaren kan låta den glida dit. Utan stöd händer ingenting. */
  modul(function () {
    document.querySelectorAll('.article-row').forEach(function (rad) {
      rad.addEventListener('click', function () {
        var rubrik = rad.querySelector('h2, h3');
        if (rubrik && !mindreRorelse.matches) { rubrik.style.viewTransitionName = 'artikel-titel'; }
      });
    });
  });

  /* ---------- Rullberättelsen under Arbetssätt (startsidan) ----------
     En rityta med 60 punkter som följer rullningen genom tre steg:
       0 -> 1  Tydlighet: utspridda punkter ställer upp sig i rader
       1 -> 2  Det viktigaste först: raderna sorteras, viktigast överst
       2 -> 3  Grundat i riktlinjer: raka linjer läggs under punkterna
     Utan skript, eller om ritytan är spärrad, visas bara texten. */
  modul(function () {
    var yta = document.getElementById('rull-yta');
    var steg = Array.prototype.slice.call(document.querySelectorAll('.rull-steg [data-steg]'));
    if (!yta || !yta.getContext || !steg.length) { return; }
    var ctx = yta.getContext('2d');
    if (!ctx) { return; }

    var ANTAL = 60, KOL = 10, RADER = 6;

    /* Samma "slump" varje gång, så bilden är densamma vid varje besök. */
    var fro = 7;
    function slump() { fro = (fro * 16807) % 2147483647; return fro / 2147483647; }

    var punkter = [];
    for (var i = 0; i < ANTAL; i++) {
      punkter.push({ vikt: 0.25 + slump() * 0.75, kx: 0.06 + slump() * 0.88, ky: 0.06 + slump() * 0.88, nr: i });
    }
    function plats(index) {
      return { x: 0.1 + (index % KOL) * (0.8 / (KOL - 1)), y: 0.2 + Math.floor(index / KOL) * (0.6 / (RADER - 1)) };
    }
    var sorterad = punkter.slice().sort(function (a, b) { return b.vikt - a.vikt; });
    punkter.forEach(function (p) {
      var rad = plats(p.nr), ord = plats(sorterad.indexOf(p));
      p.lagen = [{ x: p.kx, y: p.ky }, rad, ord, ord];
      p.topp = sorterad.indexOf(p) < KOL;   // översta raden efter sortering
    });

    function mjuk(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function kläm(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

    var farg = {};
    function lasFarger() {
      var cs = window.getComputedStyle(yta);
      farg.ink = cs.getPropertyValue('--ink').trim() || '#0b1524';
      farg.mark = cs.getPropertyValue('--mark').trim() || '#b8431c';
      farg.line = cs.getPropertyValue('--line').trim() || '#6b7480';
    }

    function rita(t) {
      var w = yta.width, h = yta.height;
      ctx.clearRect(0, 0, w, h);
      var s = Math.min(Math.floor(t), 2), f = mjuk(kläm(t - s));
      var sorterat = kläm(t - 1), linjer = kläm(t - 2);

      /* Riktlinjerna: en ram och en linje under varje rad. */
      if (linjer > 0) {
        ctx.globalAlpha = linjer;
        ctx.strokeStyle = farg.line;
        ctx.lineWidth = w / 400;
        for (var r = 0; r < RADER; r++) {
          var y = (0.2 + r * (0.6 / (RADER - 1)) + 0.05) * h;
          ctx.beginPath(); ctx.moveTo(0.06 * w, y); ctx.lineTo((0.06 + 0.88 * linjer) * w, y); ctx.stroke();
        }
        ctx.strokeRect(0.03 * w, 0.1 * h, 0.94 * w, 0.82 * h);
        ctx.globalAlpha = 1;
      }

      punkter.forEach(function (p) {
        var a = p.lagen[s], b = p.lagen[s + 1];
        var x = (a.x + (b.x - a.x) * f) * w, y = (a.y + (b.y - a.y) * f) * h;
        var radie = (0.008 + p.vikt * 0.02) * w;
        ctx.beginPath();
        ctx.arc(x, y, radie, 0, Math.PI * 2);
        ctx.fillStyle = farg.ink;
        ctx.fill();
        /* De viktigaste får en ring. Skillnaden bärs av formen, inte bara av färgen. */
        if (p.topp && sorterat > 0) {
          ctx.globalAlpha = sorterat;
          ctx.fillStyle = farg.mark;
          ctx.fill();
          ctx.lineWidth = w / 220;
          ctx.strokeStyle = farg.mark;
          ctx.beginPath(); ctx.arc(x, y, radie + w / 110, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });
    }

    /* Hur långt rullningen har kommit: 0–3, ett heltal per avklarat steg. */
    function lage() {
      var vh = window.innerHeight, t = 0;
      steg.forEach(function (el) {
        var r = el.getBoundingClientRect();
        t += kläm((vh * 0.9 - r.top) / r.height);
      });
      return t;
    }

    var senast = -1, vantar = false;
    function uppdatera() {
      vantar = false;
      var t = lage();
      if (mindreRorelse.matches) { t = Math.round(t); }   // inga mellanlägen
      if (Math.abs(t - senast) < 0.002) { return; }
      senast = t;
      rita(t);
      var aktivt = Math.min(Math.max(Math.ceil(t - 0.15) - 1, 0), steg.length - 1);
      steg.forEach(function (el, n) { el.classList.toggle('aktiv', t > 0.05 && n === aktivt); });
    }
    function begar() { if (!vantar) { vantar = true; window.requestAnimationFrame(uppdatera); } }

    lasFarger();
    uppdatera();
    window.addEventListener('scroll', begar, { passive: true });
    window.addEventListener('resize', begar);
    var morkt = window.matchMedia('(prefers-color-scheme: dark)');
    if (morkt.addEventListener) {
      morkt.addEventListener('change', function () { lasFarger(); senast = -1; begar(); });
    }
  });

  /* ---------- Årtal i sidfoten ---------- */
  modul(function () {
    document.querySelectorAll('[data-year]').forEach(function (n) {
      n.textContent = String(new Date().getFullYear());
    });
  });
})();
