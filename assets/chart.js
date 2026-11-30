/* =========================================================================
   NDChart — small SVG charts for station readings. No dependencies.

   NDChart.river(el, data, opts)  water level line + warning / danger marks
   NDChart.rain(el, data, opts)   rain per hour as bars

   data: { points: [{t, v}], warning?, danger? }   (t = ms, oldest first)
   opts: { digits: fn(str) → str (e.g. Nepali digits), labels: {...} }

   Built for phones on slow networks: one SVG, no library, redraws on resize,
   follows the site's colour tokens (light and dark), works with touch, mouse
   and keyboard, and skips the draw-in motion when reduced motion is on.
   ========================================================================= */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var H = 190, PAD = { t: 14, r: 12, b: 26, l: 44 };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function nptParts(t) {
    var d = new Date(t + (5 * 60 + 45) * 60000);   // shift to Nepal time, read as UTC
    return { h: d.getUTCHours(), m: d.getUTCMinutes(), day: d.getUTCDate(), mon: d.getUTCMonth() };
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var p = nptParts(t); return pad(p.h) + ':' + pad(p.m); }
  function dayLabel(t) { var p = nptParts(t); return p.day + ' ' + MON[p.mon]; }
  function reduced() { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* "Nice" tick values between lo and hi. */
  function ticks(lo, hi, n) {
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / n)));
    var err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = [], v = Math.ceil(lo / step) * step;
    for (; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(6));
    return { list: out, step: step };
  }
  function decimals(step) { return step >= 1 ? 0 : step >= 0.1 ? 1 : 2; }

  function draw(box, data, opts, kind) {
    var pts = (data && data.points) || [];
    box.innerHTML = '';
    if (!pts.length) return null;
    var W = Math.max(260, Math.round(box.clientWidth || 320));
    var dg = (opts && opts.digits) || function (s) { return s; };
    var L = (opts && opts.labels) || {};
    var unit = kind === 'river' ? ' m' : ' mm';

    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    if (t1 === t0) t1 = t0 + 3600000;
    var vs = pts.map(function (p) { return p.v; });
    var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    var marks = [];
    if (kind === 'river') {
      if (data.warning != null) marks.push({ v: data.warning, cls: 'warn', label: L.warning || 'Warning' });
      if (data.danger != null) marks.push({ v: data.danger, cls: 'danger', label: L.danger || 'Danger' });
      marks.forEach(function (m) { lo = Math.min(lo, m.v); hi = Math.max(hi, m.v); });
      var padY = (hi - lo) * 0.08 || 0.5; lo -= padY; hi += padY;
    } else {
      lo = 0; hi = Math.max(hi, 5) * 1.1;   // never stretch a dry day into a scary bar
    }
    var x = function (t) { return PAD.l + (t - t0) / (t1 - t0) * (W - PAD.l - PAD.r); };
    var y = function (v) { return PAD.t + (hi - v) / (hi - lo) * (H - PAD.t - PAD.b); };

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, class: 'ndc ndc--' + kind, role: 'img', tabindex: '0' }, box);

    // Grid and value labels
    var tk = ticks(lo, hi, 4), dec = decimals(tk.step);
    tk.list.forEach(function (v) {
      if (v < lo || v > hi) return;
      el('line', { x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v), class: 'ndc__grid' }, svg);
      el('text', { x: PAD.l - 6, y: y(v) + 4, class: 'ndc__ylab', 'text-anchor': 'end' }, svg).textContent = dg(v.toFixed(dec));
    });
    // Time labels: every 6 h for a day, every 12 h up to 3 days, daily after.
    var span = t1 - t0, stepH = span <= 30 * 3600000 ? 6 : span <= 80 * 3600000 ? 12 : 24;
    var first = Math.ceil((t0 + (5 * 60 + 45) * 60000) / (stepH * 3600000)) * stepH * 3600000 - (5 * 60 + 45) * 60000;
    var lastLab = -Infinity;
    for (var tt = first; tt <= t1; tt += stepH * 3600000) {
      var p = nptParts(tt), lab = (p.h === 0 || stepH === 24) ? dayLabel(tt) : pad(p.h) + ':00';
      el('line', { x1: x(tt), x2: x(tt), y1: PAD.t, y2: H - PAD.b, class: 'ndc__grid ndc__grid--v' }, svg);
      // Labels need ~52 px each; on a narrow phone skip the ones that would touch.
      if (x(tt) - lastLab < 52 || x(tt) < PAD.l + 18 || x(tt) > W - PAD.r - 18) continue;
      el('text', { x: x(tt), y: H - 8, class: 'ndc__xlab', 'text-anchor': 'middle' }, svg).textContent = dg(lab);
      lastLab = x(tt);
    }

    // Warning / danger marks
    marks.forEach(function (m) {
      el('line', { x1: PAD.l, x2: W - PAD.r, y1: y(m.v), y2: y(m.v), class: 'ndc__mark ndc__mark--' + m.cls }, svg);
      el('text', { x: W - PAD.r - 2, y: y(m.v) - 5, class: 'ndc__marklab ndc__marklab--' + m.cls, 'text-anchor': 'end' }, svg)
        .textContent = m.label + ' ' + dg(String(m.v)) + unit;
    });

    // The data
    var status = 'normal';
    if (kind === 'river') {
      var last = vs[vs.length - 1];
      if (data.danger != null && last >= data.danger) status = 'danger';
      else if (data.warning != null && last >= data.warning) status = 'warn';
      var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
      el('path', { d: d + ' L' + x(t1).toFixed(1) + ' ' + (H - PAD.b) + ' L' + x(t0).toFixed(1) + ' ' + (H - PAD.b) + ' Z', class: 'ndc__area ndc__area--' + status }, svg);
      var line = el('path', { d: d, class: 'ndc__line ndc__line--' + status }, svg);
      if (!(opts && opts.noAnim) && !reduced() && line.getTotalLength) {
        var len = line.getTotalLength();
        line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
        line.getBoundingClientRect();
        line.style.transition = 'stroke-dashoffset 280ms cubic-bezier(.22,.61,.36,1)';
        line.style.strokeDashoffset = '0';
      }
    } else {
      var bw = Math.max(1.5, (W - PAD.l - PAD.r) / Math.max(pts.length, 24) - 1.5);
      pts.forEach(function (p) {
        if (p.v <= 0) return;
        el('rect', { x: (x(p.t) - bw / 2).toFixed(1), y: y(p.v).toFixed(1), width: bw.toFixed(1), height: (H - PAD.b - y(p.v)).toFixed(1), rx: 1, class: 'ndc__bar' }, svg);
      });
    }

    // Read-out: touch, mouse and arrow keys move a cursor to the nearest reading.
    var cur = el('g', { class: 'ndc__cur', visibility: 'hidden' }, svg);
    var cl = el('line', { y1: PAD.t, y2: H - PAD.b, class: 'ndc__curline' }, cur);
    var cd = el('circle', { r: 4, class: 'ndc__curdot' }, cur);
    var tip = document.createElement('p');
    tip.className = 'ndc__tip';
    box.insertBefore(tip, svg);
    var idx = pts.length - 1;
    function show(i) {
      idx = Math.max(0, Math.min(pts.length - 1, i));
      var pt = pts[idx], cx = x(pt.t), cy = y(pt.v);
      cl.setAttribute('x1', cx); cl.setAttribute('x2', cx);
      cd.setAttribute('cx', cx); cd.setAttribute('cy', kind === 'river' ? cy : y(pt.v));
      cur.setAttribute('visibility', 'visible');
      readout(idx, idx !== pts.length - 1);
    }
    // Shows the latest reading at rest, and the one under the cursor while reading.
    function readout(i, picked) {
      var pt = pts[i];
      tip.textContent = (picked ? '' : (L.latest || 'Latest') + ': ') +
        dg(pt.v.toFixed(kind === 'river' ? 2 : 1)) + unit + ' · ' + dg(dayLabel(pt.t) + ' ' + hhmm(pt.t)) + ' NPT';
    }
    function hide() { cur.setAttribute('visibility', 'hidden'); readout(pts.length - 1, false); }
    readout(pts.length - 1, false);
    function nearest(clientX) {
      var r = svg.getBoundingClientRect(), px = (clientX - r.left) / r.width * W;
      var t = t0 + (px - PAD.l) / (W - PAD.l - PAD.r) * (t1 - t0), best = 0, bd = Infinity;
      for (var i = 0; i < pts.length; i++) { var dd = Math.abs(pts[i].t - t); if (dd < bd) { bd = dd; best = i; } }
      return best;
    }
    svg.addEventListener('pointermove', function (e) { show(nearest(e.clientX)); });
    svg.addEventListener('pointerdown', function (e) { show(nearest(e.clientX)); });
    svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
    svg.addEventListener('focus', function () { show(idx); });
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { show(idx - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { show(idx + 1); e.preventDefault(); }
      else if (e.key === 'Home') { show(0); e.preventDefault(); }
      else if (e.key === 'End') { show(pts.length - 1); e.preventDefault(); }
    });

    // Plain-language summary for screen readers.
    var minV = Math.min.apply(null, vs), maxV = Math.max.apply(null, vs);
    var sum = (L.summary || (kind === 'river' ? 'River level from {min} to {max}' : 'Rain per hour, highest {max}'))
      .replace('{min}', dg(minV.toFixed(2)) + unit).replace('{max}', dg(maxV.toFixed(kind === 'river' ? 2 : 1)) + unit);
    marks.forEach(function (m) { sum += '. ' + m.label + ' ' + dg(String(m.v)) + unit; });
    svg.setAttribute('aria-label', sum + '. ' + (L.keys || 'Use the arrow keys to read values.'));
    return { status: status };
  }

  /* Redraw when the box changes width (rotation, resize), at most once a frame. */
  function mount(box, data, opts, kind) {
    var res = draw(box, data, opts, kind);
    if (box._ndcRO) box._ndcRO.disconnect();
    if (root.ResizeObserver) {
      var w = box.clientWidth, raf = 0;
      box._ndcRO = new ResizeObserver(function () {
        if (Math.abs(box.clientWidth - w) < 2) return;
        w = box.clientWidth; cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { draw(box, data, Object.assign({}, opts, { noAnim: true }), kind); });
      });
      box._ndcRO.observe(box);
    }
    return res;
  }

  root.NDChart = {
    river: function (box, data, opts) { return mount(box, data, opts, 'river'); },
    rain: function (box, data, opts) { return mount(box, data, opts, 'rain'); },
    _ticks: ticks
  };
})(typeof window !== 'undefined' ? window : this);
