// Run: node tools/test_monitor.js — checks the live-monitoring parsers on small samples.
const assert = require('assert');
const M = require('../lib/monitor');
const now = Date.parse('2026-11-30T04:10:00+05:45');

// River status: the stricter of DHM's label and the numbers wins.
assert.strictEqual(M.riverStatus(1.5, 6, 7.8, 'BELOW WARNING LEVEL'), 'normal');
assert.strictEqual(M.riverStatus(6.2, 6, 7.8, 'BELOW WARNING LEVEL'), 'warning');
assert.strictEqual(M.riverStatus(8, 6, 7.8, ''), 'danger');
assert.strictEqual(M.riverStatus(1, null, null, 'ABOVE DANGER LEVEL'), 'danger');
assert.strictEqual(M.riverStatus(null, null, null, ''), 'unknown');

// Rivers: newest row per station wins; bad coordinates and old readings handled.
const rivers = M.parseRivers([
  { station: 36, title: 'West Rapti at Kusum', basin: 'West Rapti', point: { coordinates: [82.09, 28.0] }, waterLevel: 1.497, warningLevel: 6, dangerLevel: 7.8, waterLevelOn: '2026-11-30T03:50:00+05:45', status: 'BELOW WARNING LEVEL', steady: 'STEADY' },
  { station: 36, title: 'older row', point: { coordinates: [82.09, 28.0] }, waterLevel: 9, waterLevelOn: '2026-11-29T03:50:00+05:45' },
  { station: 7, title: 'Off the map', point: { coordinates: [0, 0] }, waterLevel: 1 },
  { station: 8, title: 'Stale gauge', point: { coordinates: [85.3, 27.7] }, waterLevel: 2, warningLevel: 3, waterLevelOn: '2026-11-29T20:00:00+05:45', status: 'BELOW WARNING LEVEL' }
], now);
assert.strictEqual(rivers.length, 2);
assert.deepStrictEqual([rivers[0].name, rivers[0].level, rivers[0].status, rivers[0].trend, rivers[0].old], ['West Rapti at Kusum', 1.5, 'normal', 'steady', false]);
assert.strictEqual(rivers[1].old, true);

// Rain: interval totals and the alert flags.
const rain = M.parseRain([
  { station: 582, title: 'Yangjakot', point: { coordinates: [84.1, 28.26] }, measuredOn: '2026-11-30T04:00:00+05:45', status: 'BELOW WARNING LEVEL',
    averages: [{ interval: 1, value: 0.2, status: {} }, { interval: 3, value: 1, status: {} }, { interval: 24, value: 61.23, status: { warning: true } }] }
], now);
assert.deepStrictEqual([rain[0].h1, rain[0].h3, rain[0].h24, rain[0].status], [0.2, 1, 61.2, 'warning']);

// NSC table row → one earthquake, with the instant built from Nepal time.
const html = `<table><tbody><tr><td>1</td>
  <td><strong>वि.सं.:</strong> 2083-08-08<br><strong>ई.सं.:</strong> 2026-11-24</td>
  <td><strong>स्थानीय:</strong> 18:31:00<br><strong>UTC:</strong> 12:46:00</td>
  <td> 29.94° </td><td> 80.53° </td><td><strong> 4.0 ML </strong></td>
  <td><a href="javascript:void(0);" onclick="showMap()"> Darchula - India border </a></td>
  <td><a href="https://seismonepal.gov.np/ne/earthquakes/form/1385" class="btn">Did you feel it?</a></td></tr></tbody></table>`;
const q = M.parseNSC(html);
assert.strictEqual(q.length, 1);
assert.strictEqual(new Date(q[0].t).toISOString(), '2026-11-24T12:46:00.000Z');
assert.deepStrictEqual([q[0].mag, q[0].place, q[0].lat, q[0].lng, q[0].bs], [4, 'Darchula - India border', 29.94, 80.53, '2083-08-08']);
assert.strictEqual(q[0].feel, 'https://seismonepal.gov.np/ne/earthquakes/form/1385');
assert.deepStrictEqual(M.parseNSC('<html>maintenance</html>'), []);

console.log('monitor parsers: all checks passed');
