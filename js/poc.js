/* =================================================================
   POC — rullberättelsen under Arbetssätt (bara poc.html).
   En rityta med 60 punkter som följer rullningen genom tre steg:
     0 → 1  Tydlighet: utspridda punkter ställer upp sig i rader
     1 → 2  Det viktigaste först: raderna sorteras, de viktigaste överst
     2 → 3  Grundat i riktlinjer: raka linjer läggs under punkterna
   Ingenting hämtas, skickas eller sparas. Utan skript visas bara texten.
   ================================================================= */
(function () {
  'use strict';

  var yta = document.getElementById('rull-yta');
  var steg = Array.prototype.slice.call(document.querySelectorAll('.rull-steg [data-steg]'));
  if (!yta || !yta.getContext || !steg.length) { return; }
  var ctx = yta.getContext('2d');
  if (!ctx) { return; }   // ritytan kan vara spärrad; då visas bara texten
  var mindreRorelse = window.matchMedia('(prefers-reduced-motion: reduce)');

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
})();
