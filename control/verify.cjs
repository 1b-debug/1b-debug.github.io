'use strict';

// node control/verify.cjs [expected SHA-256]. No dependencies or network access.
const assert = require('node:assert/strict');
const raw = require('node:fs').readFileSync(require.resolve('./records.json'));
const hash = require('node:crypto').createHash('sha256').update(raw).digest('hex');
if (process.argv[2]) assert.equal(hash, process.argv[2]);
const data = JSON.parse(raw);
const {dt, fields, models, runs} = data;
assert.equal(data.version, 1);
assert.equal(data.seed, 301);
assert.equal(dt, 0.1);
assert.equal(typeof data.source, 'string');
assert(data.source.trim().length);
assert.equal(Object.keys(runs).length, 64);
assert.deepEqual(fields, ('i x y yaw rx ry ryaw cross heading along v u rv ru sent_v sent_u left right ' +
  'dx dy dh est_x est_y est_h solver_ms cycle_ms iterations projected fallback late saturation violation ' +
  'turn_gain rate_limit request_violation').split(' '));

let context = '';
function near(a, b, name) {
  assert(Math.abs(a - b) <= 1e-8, context + ' ' + name + ' ' + a + ' vs ' + b);
}
const {abs, sin, cos, tan, atan2, min, max} = Math;
const wrap = a => atan2(sin(a), cos(a));
const sum = a => a.reduce((x, y) => x + y, 0);

// Recover the preceding state by undoing the drift and exact circular arc.
function invert(x, y, yaw, v, omega, dy) {
  const half = omega * dt / 2;
  const distance = v * dt * (half ? sin(half) / half : 1);
  return [x - distance * cos(yaw - half), y - dy * dt - distance * sin(yaw - half), wrap(yaw - omega * dt)];
}
function compare(actual, expected, name) {
  near(actual[0], expected[0], name + '.x');
  near(actual[1], expected[1], name + '.y');
  near(wrap(actual[2] - expected[2]), 0, name + '.yaw');
}
function clearance(m, v, u, prevV, prevU) {
  const stat = [m.vmax - v, v, m.umax - abs(u)];
  const slew = [dt * m.dv - abs(v - prevV), dt * m.du - abs(u - prevU)];
  if (m.wheel_max > 0) for (const h of [-m.length / 2, m.length / 2]) {
    stat.push(m.wheel_max - abs(v + h * u));
    slew.push(dt * m.wheel_rate - abs(v - prevV + h * (u - prevU)));
  }
  return [min(...stat), min(...slew)];
}
function metrics(rows, result) {
  const col = key => rows.map(r => r[key]);
  const check = (key, expected) => near(result[key], expected, key);
  for (const key of ['cross', 'heading', 'along']) {
    check(key + '_rms', Math.sqrt(sum(col(key).map(x => x * x)) / rows.length));
    check(key + '_peak', max(...col(key).map(abs)));
  }
  for (const key of ['v', 'u']) {
    const values = col(key);
    check(key + '_avg', sum(values) / rows.length);
    check(key + '_variation', sum(values.slice(1).map((v, i) => abs(v - values[i]))));
  }
  for (const key of ['solver_ms', 'cycle_ms']) {
    const values = col(key).sort((a, b) => a - b);
    for (const p of [50, 95, 99, 100]) {
      const rank = (values.length - 1) * p / 100;
      const lower = Math.floor(rank), upper = Math.ceil(rank);
      check(key + p, values[lower] + (rank - lower) * (values[upper] - values[lower]));
    }
  }
  for (const key of ['projected', 'fallback', 'late', 'saturation', 'rate_limit']) check(key, sum(col(key)));
  for (const key of ['violation', 'request_violation']) check(key, max(...col(key)));
  check('steps', rows.length);
  check('distance', sum(col('v')) * dt);
  check('terminal', Math.hypot(rows.at(-1).along, rows.at(-1).cross));
}

let fallback = 0;
for (const kind of ['car', 'diff']) {
  const m = models[kind], car = kind === 'car';
  assert.deepEqual([m.length, m.vmax, m.umax, m.dv, m.du, m.wheel_max, m.wheel_rate],
    car ? [2.7, 10, 0.47, 3, 0.8, 0, 0] : [0.48, 1.6, 2, 1, 3, 1.7, 1.25]);
  const speed = car ? 6 : 1;
  const omega = (v, u) => car ? v * tan(u) / m.length : u;
  let origin, baseline;
  for (const w of [1, 3]) for (const h of [6, 10]) for (const g of [0, 15])
    for (const d of [0, 3]) for (const method of ['mpc', 'adaptive']) {
      const key = [kind, w, h, g, d, method].join('-');
      const run = runs[key];
      assert(run, key);
      assert.equal(run.rows.length, 120);
      assert.equal(run.status.length, 120);
      const rows = run.rows.map(row => {
        assert.equal(row.length, fields.length);
        assert(row.every(Number.isFinite));
        return Object.fromEntries(fields.map((k, j) => [k, row[j]]));
      });
      baseline ??= rows;
      const gust = rows[30].dy;
      near(abs(gust), car ? 0.46 : 0.11, 'gust');
      rows.forEach((r, i) => {
        context = key + '[' + i + ']';
        const prev = rows[i - 1], queued = rows[i - d];
        const prevV = prev?.v ?? speed, prevU = prev?.u ?? 0;
        const anchorV = prev?.sent_v ?? speed, anchorU = prev?.sent_u ?? 0;
        assert.equal(r.i, i, context);
        for (const k of ['rx', 'ry', 'ryaw', 'rv', 'ru', 'dy']) near(r[k], baseline[i][k], k);
        near(r.rv, speed, 'target');
        near(r.dx, 0, 'dx');
        near(r.dy, i >= 30 && i < 90 ? gust : 0, 'dy');
        near(r.dh, 0, 'dh');
        near(r.v, queued?.sent_v ?? speed, 'queue.v');
        near(r.u, queued?.sent_u ?? 0, 'queue.u');
        near(r.left, car ? 0 : r.v - r.u * m.length / 2, 'left');
        near(r.right, car ? 0 : r.v + r.u * m.length / 2, 'right');
        const ref = invert(r.rx, r.ry, r.ryaw, r.rv, omega(r.rv, r.ru), 0);
        compare(ref, i ? [prev.rx, prev.ry, prev.ryaw] : [0, 0, r.ryaw], 'reference');
        const state = invert(r.x, r.y, r.yaw, r.v, omega(r.v, r.u) / (1 + g / 100), r.dy);
        origin ??= state;
        compare(state, i ? [prev.x, prev.y, prev.yaw] : origin, 'plant');
        const dx = r.x - r.rx, dy = r.y - r.ry;
        near(r.cross, -sin(r.ryaw) * dx + cos(r.ryaw) * dy, 'cross');
        near(r.along, cos(r.ryaw) * dx + sin(r.ryaw) * dy, 'along');
        near(r.heading, wrap(r.yaw - r.ryaw), 'heading');
        const [stat, rate] = clearance(m, r.v, r.u, prevV, prevU);
        const request = min(...clearance(m, r.sent_v, r.sent_u, anchorV, anchorU));
        near(r.violation, max(0, -stat, -rate), 'violation');
        near(r.request_violation, max(0, -request), 'request_violation');
        assert(min(stat, rate, request) >= -1e-8, context);
        assert.equal(r.saturation, +(stat < 1e-6), context);
        assert.equal(r.rate_limit, +(rate < 1e-6), context);
        assert.equal(r.late, +(r.cycle_ms > dt * 1000), context);
        assert(r.solver_ms >= 0 && r.cycle_ms >= r.solver_ms, context);
        assert.match(run.status[i], /^(ok$|fallback:)/, context);
        assert.equal(r.fallback, +(run.status[i] !== 'ok'), context);
        if (r.fallback) {
          near(r.sent_v, anchorV, 'fallback.v');
          near(r.sent_u, anchorU, 'fallback.u');
          fallback++;
        }
      });
      metrics(rows, run.metrics);
    }
}
console.log('Verified 64 runs, 7680 frames, ' + fallback + ' fallback requests. SHA-256 ' + hash);
