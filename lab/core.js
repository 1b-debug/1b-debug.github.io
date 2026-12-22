'use strict'
// 平面坐标使用米，向右、向下为正；网格搜索使用线性格号。
const Lab = (() => {
  const demos = [],
    dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length
  const rms = (v) => Math.sqrt(mean(v.map((x) => x * x)))
  function random(seed = 418) {
    let s = seed
    const u = () =>
      ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) + 0.5) / 4294967296
    u.normal = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())
    return u
  }
  function register(id, title, question, params, legend, note, compute) {
    function run(values = params.map((p) => p[4]), state = {}) {
      if (
        values.length !== params.length ||
        params.some(([, lo, hi, step], i) => {
          const v = values[i],
            k = (v - lo) / step
          return (
            !Number.isFinite(v) ||
            v < lo ||
            v > hi ||
            Math.abs(k - Math.round(k)) > 1e-6
          )
        })
      )
        throw RangeError('参数超出范围，请重置')
      return compute(values, state)
    }
    demos.push({ id, title, question, params, legend, note, run })
  }
  // 四邻域，一致的曼哈顿启发。开放集按 f、h 和插入顺序打破平局。
  function search(width, height, start, end, blocked) {
    const xy = (i) => [i % width, Math.floor(i / width)]
    const h = (i) =>
      Math.abs(xy(i)[0] - xy(end)[0]) + Math.abs(xy(i)[1] - xy(end)[1])
    const open = new Set([start]),
      closed = new Set(),
      g = [],
      parent = []
    g[start] = 0
    if (!blocked.has(start) && !blocked.has(end))
      while (open.size) {
        let i
        for (const j of open) {
          if (
            i === undefined ||
            g[j] + h(j) < g[i] + h(i) ||
            (g[j] + h(j) === g[i] + h(i) && h(j) < h(i))
          )
            i = j
        }
        closed.add(i)
        open.delete(i)
        if (i === end) {
          const path = []
          while (i !== undefined) {
            path.push(i)
            i = parent[i]
          }
          return { path: path.reverse(), closed }
        }
        for (const j of [i - 1, i + 1, i - width, i + width]) {
          if (
            j < 0 ||
            j >= width * height ||
            dist(xy(i), xy(j)) !== 1 ||
            blocked.has(j) ||
            closed.has(j)
          )
            continue
          if (g[j] === undefined || g[j] > g[i] + 1) {
            g[j] = g[i] + 1
            parent[j] = i
            open.add(j)
          }
        }
      }
    return { path: [], closed }
  }
  return { demos, register, dist, seq, mean, rms, random, search }
})()
globalThis.Lab = Lab
