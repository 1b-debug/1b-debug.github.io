const assert = require('node:assert/strict')
for (const f of ['core', 'estimation', 'planning', 'sensing']) require('./' + f)
const { seq, dist, search, gap } = Lab
const run = Object.fromEntries(Lab.demos.map((d) => [d.id, d.run]))
assert.equal(Lab.demos.length, 8)
for (const d of Lab.demos) {
  const def = d.params.map((p) => p[4])
  const base = d.run()
  assert.deepEqual(base.metrics, d.run().metrics)
  for (let bit = 0; bit < 2 ** def.length; bit++) {
    const v = d.params.map((p, i) => p[1 + ((bit >> i) & 1)])
    const result = d.run(v)
    assert.ok(!/NaN|Infinity/.test(JSON.stringify(result.metrics)))
    result.draw(
      new Proxy(
        {},
        {
          get:
            () =>
            (...args) =>
              assert(
                args
                  .flat(4)
                  .every((x) => typeof x !== 'number' || Number.isFinite(x)),
              ),
        },
      ),
    )
  }
  for (let i = 0; i < def.length; i++) {
    for (const invalid of [
      NaN,
      d.params[i][1] - 1,
      d.params[i][2] + 1,
      d.params[i][1] + d.params[i][3] * 0.5,
    ]) {
      const bad = def.slice()
      bad[i] = invalid
      assert.throws(() => d.run(bad), RangeError)
    }
  }
}
assert(
  Math.abs(
    run.kalman().P -
      (-(0.24 ** 2) / 2 + Math.sqrt(0.24 ** 4 / 4 + 0.24 ** 2 * 0.8 ** 2)),
  ) < 1e-9,
)
assert(run.kalman([0.24, 0.4]).P < run.kalman([0.24, 0.9]).P)
const pf = run.particles()
assert(pf.neff >= 1 && pf.neff <= 300 && pf.error < 0.5)
assert(run.particles([300, 1, 10]).count === 9)
assert.equal(run.astar().path.length, 46)
const map = Lab.map()
map.walls = new Set(seq(18, (i) => i * 30 + 15))
assert(!run.astar([], map).path.length)
assert.deepEqual(search(3, 3, 0, 8, new Set([1, 4])).path, [0, 3, 6, 7, 8])
const tree = run.rrt()
assert(tree.path.length && tree.length >= 26)
assert(tree.length >= run.rrt([24, 1200]).length - 1e-9)
assert(!run.rrt([24, 10]).path.length)
let sum = 0
tree.path.slice(1).forEach((p, i) => {
  assert(tree.obstacles.every((o) => gap(tree.path[i], p, o) > 0))
  sum += dist(tree.path[i], p)
})
assert(Math.abs(sum - tree.length) < 1e-8)
assert(run.icp([0, 0, 0, 10]).error < 1e-10)
const icp = run.icp()
assert(icp.history.every((x, i) => !i || x <= icp.history[i - 1] + 1e-10))
assert(run.icp([90, 6, 60, 40]).warning)
const grid = run.grid()
assert(
  grid.p.every((p, i) => p > 0 && p < 1 && (grid.seen.has(i) || p === 0.5)),
)
assert(run.grid([0, 360]).seen.size > run.grid([0, 10]).seen.size)
assert(run.drive().success && run.drive().error < 0.3)
assert(run.drive([4, 0.3]).peak <= 1.6)
assert(!run.drive([4, 0.3]).success)
const risk = run.risk()
assert(
  risk.adaptive.clearance > risk.fixed.clearance &&
    risk.adaptive.time > risk.fixed.time,
)
assert.deepEqual(run.risk([0, 0.3]).fixed, run.risk([0, 0.3]).adaptive)
assert(!run.risk([1.5, 2]).adaptive.path.length)
console.log('八项计算、参数边界及异常测试通过')
