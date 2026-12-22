'use strict'
;(() => {
  const { register, dist, seq, mean, rms, random } = Lab
  register(
    'kalman',
    '卡尔曼滤波',
    '传感器读数起伏时，应该多相信新观测？',
    [
      ['过程标准差 / 米', 0.01, 1, 0.01, 0.24],
      ['观测标准差 / 米', 0.1, 2, 0.1, 0.8],
    ],
    ['估计', '观测', '真值', '估计 ±2σ'],
    '一维随机游走模型，横轴为采样步，纵轴为位置（向下为正）。过程参数只改变滤波器假设，观测参数同步改变模拟噪声与滤波方差。阴影表示模型不确定性，真实轨迹含周期运动。',
    ([q, r]) => {
      const u = random(),
        truth = [],
        obs = [],
        est = [],
        upper = [],
        lower = [],
        err = []
      let x = 9,
        P = 1,
        K
      for (let i = 0; i <= 100; i++) {
        const t = 1 + i * 0.28,
          y = 9 + 3 * Math.sin(i / 11) + 1.4 * Math.sin(i / 5)
        const z = y + r * u.normal()
        P += q * q
        K = P / (P + r * r)
        x += K * (z - x)
        P *= 1 - K
        truth.push([t, y])
        obs.push([t, z])
        est.push([t, x])
        err.push(x - y)
        upper.push([t, x + 2 * Math.sqrt(P)])
        lower.unshift([t, x - 2 * Math.sqrt(P)])
      }
      const error = rms(err)
      return {
        error,
        P,
        metrics: {
          均方根误差: error.toFixed(2) + ' 米',
          '末步 σ': Math.sqrt(P).toFixed(2) + ' 米',
          末步增益: K.toFixed(3),
        },
        warning: error > 1 ? '估计偏差较大，检查滤波滞后或噪声放大。' : '',
        draw: (g) => {
          g.area(upper.concat(lower))
          g.dots(obs, 1)
          g.line(truth, 2, 2, true)
          g.line(est, 0)
        },
      }
    },
  )
  register(
    'particles',
    '粒子定位',
    '粒子越多，定位结果一定越准吗？',
    [
      ['粒子数', 10, 1000, 10, 300],
      ['重采样阈值 / 比例', 0.05, 1, 0.05, 0.55],
      ['更新步', 1, 20, 1, 10],
    ],
    ['粒子', '加权估计', '真实轨迹', '信标'],
    '初始位置均匀分布。每步按已知位移和过程噪声传播，用三个信标的测距似然更新。有效粒子数低于阈值乘以总数时系统重采样。图示最后一次重采样前的分布，深色权重较高。',
    ([n, threshold, t]) => {
      const u = random(),
        v = random(91),
        beacons = [
          [2, 2],
          [28, 3],
          [14, 17],
        ]
      const truth = seq(t + 1, (i) => [4 + i, 10 + 3 * Math.sin(i / 4)])
      let particles = seq(n, () => [30 * u(), 18 * u()]),
        w = seq(n, () => 1 / n),
        neff,
        count = 0,
        estimate
      for (let i = 1; i <= t; i++) {
        const obs = beacons.map((b) => dist(b, truth[i]) + 0.85 * v.normal())
        particles = particles.map((p) =>
          p.map(
            (x, k) => x + truth[i][k] - truth[i - 1][k] + 0.32 * u.normal(),
          ),
        )
        const log = particles.map(
          (p, j) =>
            Math.log(w[j]) -
            beacons.reduce(
              (a, b, k) => a + ((dist(b, p) - obs[k]) / 0.85) ** 2 / 2,
              0,
            ),
        )
        const max = Math.max(...log)
        w = log.map((l) => Math.exp(l - max))
        const sum = w.reduce((a, b) => a + b)
        w = w.map((x) => x / sum)
        neff = 1 / w.reduce((a, b) => a + b * b, 0)
        estimate = [0, 1].map((k) =>
          particles.reduce((a, p, j) => a + p[k] * w[j], 0),
        )
        if (neff < n * threshold && i < t) {
          count++
          let j = 0,
            c = w[0],
            offset = u()
          particles = seq(n, (k) => {
            while (c < (k + offset) / n && j < n - 1) c += w[++j]
            return particles[j]
          })
          w.fill(1 / n)
        }
      }
      const error = dist(estimate, truth[t])
      return {
        error,
        neff,
        count,
        metrics: {
          有效粒子数: neff.toFixed(1),
          定位误差: error.toFixed(2) + ' 米',
          已重采样: count + ' 次',
        },
        warning:
          error > 2
            ? '定位偏离真值超过 2 米，初始粒子可能没有覆盖真实位置。'
            : '',
        draw: (g) => {
          g.dots(beacons, 3, 0.32)
          g.line(truth, 2)
          g.dot(truth[t], 2, 0.24)
          particles.forEach((p, i) =>
            g.dot(p, 0, 0.14, Math.min(1, 0.12 + n * w[i] * 0.32)),
          )
          g.ring(estimate, 1, 0.46)
        },
      }
    },
  )
})()
