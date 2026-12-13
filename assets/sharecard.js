/* =========================================================================
   Share cards (13 Dec 2026): one district's status as a square picture.
   Used by the district card in the browser (window.NDShareCard) and by
   tools/test_sharecard.js in Node, so the layout is tested where it is built.

   Why: people in Nepal pass news on in WhatsApp, Viber and Facebook groups,
   mostly as pictures. A picture with the district, its status, the time of
   the reading and the address of the district page can be checked by whoever
   it reaches, and brings them to the live page instead of an old screenshot.

   layout(o, measure) returns a list of drawing steps (no canvas needed), and
   draw(canvas, o) runs them. o holds only words already in the page's
   language:
     { level: 'calm'|'warning'|'danger'|'unknown', levelWord, district, head,
       facts: [..], actionH, action, asOf, source, url, font }
   Every card names the district, the level, the reading time and the
   address, so a forwarded copy is not mistaken for a newer one. Nothing is
   sent anywhere: the person sharing chooses where it goes.
   ========================================================================= */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDShareCard = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SIZE = 1080, PAD = 72, W = SIZE - PAD * 2;
  var BG = '#0F1720', PANEL = '#1B2430', INK = '#F8FAFC', INK2 = '#D5DCE5', MUTED = '#94A3B8', RED = '#E11D48';
  var LEVEL = { calm: '#47CD89', warning: '#F5B544', danger: '#FF6B6B', unknown: '#94A3B8' };
  var FOOT_TOP = SIZE - 150;   // the footer (time, source, address) always sits here

  function font(o, size, weight) { return (weight || 400) + ' ' + size + 'px ' + (o.font || 'system-ui, sans-serif'); }

  /* Break text into lines no wider than max. A word longer than a line is cut by characters.
     At most `most` lines; the last one ends in "…" when text is left over. */
  function wrap(text, max, most, measure) {
    var words = String(text || '').replace(/\s+/g, ' ').trim().split(' '), lines = [], cur = '';
    function push(s) { lines.push(s); }
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!w) continue;
      while (measure(w) > max) {   // one word wider than the line
        var cut = w.length - 1;
        while (cut > 1 && measure(w.slice(0, cut)) > max) cut--;
        if (cur) { push(cur); cur = ''; }
        push(w.slice(0, cut)); w = w.slice(cut);
      }
      var next = cur ? cur + ' ' + w : w;
      if (measure(next) <= max) cur = next;
      else { push(cur); cur = w; }
    }
    if (cur) push(cur);
    if (lines.length > most) {
      lines = lines.slice(0, most);
      var last = lines[most - 1];
      while (last.length > 1 && measure(last + '…') > max) last = last.slice(0, -1).trim();
      lines[most - 1] = last + '…';
    }
    return lines;
  }

  /* measure(text, font) → width in px. */
  function layout(o, measure) {
    var ops = [], color = LEVEL[o.level] || LEVEL.unknown;
    function m(f) { return function (s) { return measure(s, f); }; }
    function text(s, x, y, f, c, align) { ops.push({ t: 'text', s: s, x: x, y: y, font: f, color: c, align: align || 'left' }); }

    ops.push({ t: 'rect', x: 0, y: 0, w: SIZE, h: SIZE, r: 0, color: BG });
    ops.push({ t: 'rect', x: 0, y: 0, w: SIZE, h: 16, r: 0, color: color });

    // Brand: the red ND tile and the name.
    ops.push({ t: 'rect', x: PAD, y: 64, w: 60, h: 60, r: 12, color: RED });
    text('ND', PAD + 30, 106, font(o, 28, 800), '#FFFFFF', 'center');
    var fb = font(o, 34, 800);
    text('NEPALDISASTER', PAD + 80, 106, fb, INK);
    text('.com', PAD + 80 + measure('NEPALDISASTER', fb), 106, fb, RED);

    // Level pill.
    var fl = font(o, 30, 700), lw = measure(o.levelWord, fl);
    ops.push({ t: 'rect', x: PAD, y: 176, w: lw + 64, h: 58, r: 29, color: color, alpha: 0.18 });
    ops.push({ t: 'dot', x: PAD + 28, y: 205, r: 8, color: color });
    text(o.levelWord, PAD + 46, 216, fl, color);

    // District name, shrunk until it fits one line; a very long one goes onto two.
    var ds = 104;
    while (ds > 60 && measure(o.district, font(o, ds, 800)) > W) ds -= 4;
    var fd = font(o, ds, 800), y = 254;
    wrap(o.district, W, 2, m(fd)).forEach(function (l) { y += Math.round(ds * 1.08); text(l, PAD, y, fd, INK); });

    // Headline.
    var fh = font(o, 42, 600), lh = 54;
    y += 28;
    wrap(o.head, W, 3, m(fh)).forEach(function (l) { y += lh; text(l, PAD, y, fh, INK2); });

    // Facts, while they fit above the "what to do" box.
    var ff = font(o, 32, 400), flh = 44, facts = (o.facts || []).slice(0, 3);
    var fa = font(o, 36, 600), alh = 48, aLines = o.action ? wrap(o.action, W - 56, 3, m(fa)) : [];
    var boxH = aLines.length ? 76 + aLines.length * alh : 0;
    var room = FOOT_TOP - 36 - (boxH ? boxH + 28 : 0);
    y += 18;
    facts.forEach(function (fact) {
      var ls = wrap(fact, W - 28, 2, m(ff));
      if (y + ls.length * flh + 8 > room) return;
      ops.push({ t: 'dot', x: PAD + 7, y: y + flh - 12, r: 5, color: MUTED });
      ls.forEach(function (l) { y += flh; text(l, PAD + 28, y, ff, INK2); });
      y += 8;
    });

    // What to do.
    if (boxH) {
      var by = FOOT_TOP - 36 - boxH;
      ops.push({ t: 'rect', x: PAD, y: by, w: W, h: boxH, r: 20, color: PANEL });
      ops.push({ t: 'rect', x: PAD, y: by, w: 8, h: boxH, r: 4, color: color });
      text(o.actionH, PAD + 32, by + 46, font(o, 26, 700), MUTED);
      aLines.forEach(function (l, i) { text(l, PAD + 32, by + 46 + (i + 1) * alh, fa, INK); });
    }

    // Footer: time and source, then the address.
    ops.push({ t: 'rect', x: PAD, y: FOOT_TOP, w: W, h: 2, r: 0, color: '#2B3644' });
    var fs = font(o, 26, 400);
    text(wrap(o.asOf + (o.source ? ' · ' + o.source : ''), W, 1, m(fs))[0], PAD, FOOT_TOP + 50, fs, MUTED);
    var fu = font(o, 34, 700);
    text(wrap(o.url, W, 1, m(fu))[0], PAD, FOOT_TOP + 104, fu, INK);
    return ops;
  }

  function draw(canvas, o) {
    canvas.width = SIZE; canvas.height = SIZE;
    var ctx = canvas.getContext('2d');
    var measure = function (s, f) { ctx.font = f; return ctx.measureText(s).width; };
    layout(o, measure).forEach(function (op) {
      ctx.globalAlpha = op.alpha == null ? 1 : op.alpha;
      if (op.t === 'rect') {
        ctx.fillStyle = op.color; ctx.beginPath();
        if (op.r && ctx.roundRect) ctx.roundRect(op.x, op.y, op.w, op.h, op.r); else ctx.rect(op.x, op.y, op.w, op.h);
        ctx.fill();
      } else if (op.t === 'dot') {
        ctx.fillStyle = op.color; ctx.beginPath(); ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.font = op.font; ctx.fillStyle = op.color; ctx.textAlign = op.align; ctx.textBaseline = 'alphabetic';
        ctx.fillText(op.s, op.x, op.y);
      }
    });
    ctx.globalAlpha = 1;
    return canvas;
  }

  return { SIZE: SIZE, LEVEL: LEVEL, wrap: wrap, layout: layout, draw: draw };
});
