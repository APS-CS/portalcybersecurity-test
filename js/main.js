/* =================================================================
   PORTAL CYBERSECURITY — INTERAKTION
   Sidhuvud, sidfot och artikellistor står direkt i HTML. Skriptet
   lägger bara till det som går att röra vid: situationsväljaren,
   prioriteringsskissen, mejlförberedaren och artikelfiltret. Allt
   byggs med createElement och textContent. Ingen HTML skrivs till
   DOM, ingenting skickas och ingenting sparas i webbläsaren.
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

  /* Kör en ändring av ordningen. Där webbläsaren kan glider raderna
     till sin nya plats, annars byts de direkt. */
  function flytta(andring) {
    if (typeof document.startViewTransition === 'function' && !mindreRorelse.matches) {
      document.startViewTransition(andring);
    } else {
      andring();
    }
  }

  /* ---------- Situationsväljaren (startsidan) ---------- */
  (function () {
    var rek = document.getElementById('rek');
    var listaRek = document.getElementById('lista-rek');
    var listaAlla = document.getElementById('lista-alla');
    var status = document.getElementById('tjanst-status');
    var radios = document.querySelectorAll('input[name="situation"]');
    if (!rek || !listaRek || !listaAlla || !radios.length) { return; }

    /* Vilka tjänster som passar varje situation, i den ordning de bör tas. */
    var SITUATIONER = {
      nis2:     ['nis2', 'genomgang', 'policyer'],
      krav:     ['inkop', 'genomgang', 'policyer'],
      ordning:  ['policyer', 'klassning', 'genomgang'],
      incident: ['kontinuitet', 'genomgang']
    };
    var GRUNDORDNING = ['genomgang', 'nis2', 'klassning', 'kontinuitet', 'policyer', 'inkop'];
    var tjanst = Object.create(null);
    document.querySelectorAll('[data-t]').forEach(function (li) { tjanst[li.dataset.t] = li; });
    var ovrigtRubrik = document.getElementById('ovriga-rubrik');
    var arende = document.getElementById('k-arende');

    function etikett(varde) {
      var r = document.querySelector('input[name="situation"][value="' + varde + '"]');
      var l = r && r.closest('label');
      return l ? l.textContent.trim() : '';
    }

    function visa(varde) {
      var valda = Object.prototype.hasOwnProperty.call(SITUATIONER, varde) ? SITUATIONER[varde] : [];
      valda.forEach(function (id) { if (tjanst[id]) { listaRek.appendChild(tjanst[id]); } });
      GRUNDORDNING.forEach(function (id) {
        if (valda.indexOf(id) === -1 && tjanst[id]) { listaAlla.appendChild(tjanst[id]); }
      });
      rek.hidden = valda.length === 0;
      if (ovrigtRubrik) { ovrigtRubrik.hidden = valda.length === 0; }
      listaAlla.classList.toggle('ovriga-utan-nummer', valda.length > 0);
      if (status) {
        status.textContent = valda.length
          ? valda.length + ' tjänster visas först för: ' + etikett(varde)
          : 'Alla sex tjänster visas.';
      }
    }

    function valj(varde, medRorelse) {
      radios.forEach(function (r) { r.checked = (r.value === varde); });
      if (medRorelse) { flytta(function () { visa(varde); }); } else { visa(varde); }
      if (arende && varde !== 'alla') { arende.value = varde; arende.dispatchEvent(new Event('change')); }
    }

    radios.forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) { valj(r.value, true); } });
    });

    /* Länkarna i hero väljer situation och hoppar sedan till tjänsterna
       som en vanlig ankarlänk. */
    document.querySelectorAll('a[data-situation]').forEach(function (a) {
      a.addEventListener('click', function () { valj(a.dataset.situation, false); });
    });

    /* Webbläsaren kan ha kommit ihåg ett val vid omladdning. */
    var forvald = document.querySelector('input[name="situation"]:checked');
    if (forvald && forvald.value !== 'alla') { visa(forvald.value); }
  })();

  /* ---------- Prioriteringsskissen (startsidan) ---------- */
  (function () {
    var kropp = document.getElementById('prio-rader');
    var status = document.getElementById('skiss-status');
    var radios = document.querySelectorAll('input[name="sortering"]');
    if (!kropp || !radios.length) { return; }

    var TEXT = {
      effekt:  'Störst effekt först: åtgärd A görs först. Den ger mycket hög effekt till låg kostnad.',
      kostnad: 'Dyrast först: åtgärd C görs först. Den kostar mest men ger bara medelhög effekt.'
    };

    function sortera(nyckel) {
      var rader = Array.prototype.slice.call(kropp.children);
      rader.sort(function (a, b) { return Number(b.dataset[nyckel]) - Number(a.dataset[nyckel]); });
      rader.forEach(function (r) { kropp.appendChild(r); });
      if (status) { status.textContent = TEXT[nyckel] || ''; }
      var skiss = kropp.closest('.skiss');
      if (skiss) { skiss.dataset.sort = nyckel; }
    }

    radios.forEach(function (r) {
      r.addEventListener('change', function () {
        if (!r.checked || !Object.prototype.hasOwnProperty.call(TEXT, r.value)) { return; }
        flytta(function () { sortera(r.value); });
      });
    });
    var vald = document.querySelector('input[name="sortering"]:checked');
    if (vald && vald.value !== 'effekt' && Object.prototype.hasOwnProperty.call(TEXT, vald.value)) { sortera(vald.value); }
  })();

  /* ---------- Mejlförberedaren (startsidan) ----------
     Fälten fyller i ämne och text i en vanlig mailto-länk. Uppgifterna
     stannar i sidan tills besökaren själv skickar mejlet från sitt eget
     e-postprogram. Ingenting skickas härifrån. */
  (function () {
    var lank = document.getElementById('k-skicka');
    if (!lank) { return; }
    var ADRESS = 'mailto:info@portalcs.se';
    var falt = {
      namn: document.getElementById('k-namn'),
      org: document.getElementById('k-org'),
      arende: document.getElementById('k-arende'),
      tel: document.getElementById('k-tel')
    };
    if (!falt.namn || !falt.org || !falt.arende || !falt.tel) { return; }

    /* En rad per fält: styrtecken och alla radbrytare (även NEL, U+2028
       och U+2029) blir mellanslag. Riktningsstyrning och osynliga tecken
       tas bort så att ämnesraden inte kan förvanskas. Ensamma surrogat
       kastas och längden kapas per tecken, annars kan ett kluvet
       surrogatpar få encodeURIComponent att kasta fel. */
    function ren(v) {
      var s = String(v || '')
        .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
        .replace(/[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g, '');
      var tecken = Array.from(s).filter(function (c) {
        return !(c.length === 1 && c >= '\ud800' && c <= '\udfff');
      });
      return Array.from(tecken.join('').trim()).slice(0, 120).join('');
    }

    function uppdatera() {
      var namn = ren(falt.namn.value), org = ren(falt.org.value), tel = ren(falt.tel.value);
      var val = falt.arende.options[falt.arende.selectedIndex];
      var arende = (val && val.value) ? ren(val.textContent) : '';
      if (!namn && !org && !tel && !arende) { lank.setAttribute('href', ADRESS); return; }

      var rader = ['Hej!', '', 'Jag vill boka ett samtal.', ''];
      if (namn)   { rader.push('Namn: ' + namn); }
      if (org)    { rader.push('Organisation: ' + org); }
      if (arende) { rader.push('Ärende: ' + arende); }
      if (tel)    { rader.push('Telefon: ' + tel); }
      var amne = 'Boka ett samtal' + (org ? ' – ' + org : '');
      lank.setAttribute('href', ADRESS
        + '?subject=' + encodeURIComponent(amne)
        + '&body=' + encodeURIComponent(rader.join('\r\n')));
    }

    [falt.namn, falt.org, falt.tel].forEach(function (f) { f.addEventListener('input', uppdatera); });
    falt.arende.addEventListener('change', uppdatera);
    uppdatera();
  })();

  /* ---------- Artikelfilter (artikelöversikten) ----------
     Knapparna står i HTML, en per kategori i listan. */
  (function () {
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
  })();

  /* ---------- Menyn markerar aktuell sektion (startsidan) ---------- */
  (function () {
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
  })();

  /* ---------- Artikelns rubrik följer med vid sidbyte ----------
     Rubriken i listan får samma namn som rubriken på artikelsidan, så
     webbläsaren kan låta den glida dit. Utan stöd händer ingenting. */
  document.querySelectorAll('.article-row').forEach(function (rad) {
    rad.addEventListener('click', function () {
      var rubrik = rad.querySelector('h2, h3');
      if (rubrik && !mindreRorelse.matches) { rubrik.style.viewTransitionName = 'artikel-titel'; }
    });
  });

  /* ---------- Årtal i sidfoten ---------- */
  document.querySelectorAll('[data-year]').forEach(function (n) {
    n.textContent = String(new Date().getFullYear());
  });
})();
