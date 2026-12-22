'use strict'
;(() => {
  const { register, dist, seq, mean, rms, random } = Lab
  register(
    'icp',
    'ICP 点云配准',
    '残差很小，是否一定对齐了正确位置？',
    [
      ['初始转角 / 度', -90, 90, 5, 15],
      ['水平偏移 / 米', -6, 6, 0.5, 1],
      ['离群点数', 0, 60, 1, 3],
      ['迭代次数', 0, 40, 1, 12],
    ],
    ['当前点云', '初始位置', '目标点云', '离群点'],
    '平面点到点 ICP。每轮取最近邻，利用点集质心和二维闭式旋转更新位姿。所有离群点都参与拟合。配对残差和已知对应点的真值误差含义不同，出现局部极小值时请比较两者。',
    ([angle, offset, n, it]) => {
      const u = random(),
        target = seq(70, (i) =>
          i < 30
            ? [7 + i * 0.5, 5]
            : i < 50
              ? [7, 5 + (i - 29) * 0.4]
              : [17 + (i - 50) * 0.35, 10 + 2 * Math.sin(i * 0.2)],
        )
      const center = (points) =>
        [0, 1].map((k) => mean(points.map((p) => p[k])))
      function transform([x, y], a, b, theta) {
        x -= a[0]
        y -= a[1]
        return [
          b[0] + x * Math.cos(theta) - y * Math.sin(theta),
          b[1] + x * Math.sin(theta) + y * Math.cos(theta),
        ]
      }
      const initial = target.map((p) =>
        transform(p, [15, 9], [15 + offset, 9], (angle * Math.PI) / 180),
      )
      let points = initial.concat(seq(n, () => [2 + 26 * u(), 2 + 14 * u()]))
      const history = []
      for (let k = 0; k <= it; k++) {
        const matches = points.map((p) =>
          target.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b)),
        )
        history.push(rms(points.map((p, j) => dist(p, matches[j]))))
        if (k === it) break
        const a = center(points),
          b = center(matches)
        let dot = 0,
          cross = 0
        points.forEach(([x, y], j) => {
          const dx = matches[j][0] - b[0],
            dy = matches[j][1] - b[1]
          dot += (x - a[0]) * dx + (y - a[1]) * dy
          cross += (x - a[0]) * dy - (y - a[1]) * dx
        })
        points = points.map((p) => transform(p, a, b, Math.atan2(cross, dot)))
      }
      const error = rms(target.map((p, i) => dist(p, points[i])))
      return {
        history,
        error,
        metrics: {
          初始残差: history[0].toFixed(3) + ' 米',
          当前残差: history[it].toFixed(3) + ' 米',
          真值误差: error.toFixed(3) + ' 米',
        },
        warning:
          error > 0.45
            ? '配准未达标，真值误差超过 0.45 米。可减小偏移或减少离群点。'
            : '',
        draw: (g) => {
          g.dots(initial, 1, 0.1)
          g.dots(target, 2, 0.21)
          g.dots(points.slice(0, 70), 0, 0.12)
          g.dots(points.slice(70), 3, 0.16)
        },
      }
    },
  )
  register(
    'grid',
    '占据栅格',
    '扫描范围以外，哪些格子仍然未知？',
    [
      ['测距标准差 / 米', 0, 2, 0.1, 0.3],
      ['视场角 / 度', 10, 360, 5, 180],
    ],
    ['空闲', '传感器', '占据', '未知'],
    '传感器朝右。对圆形障碍进行射线检测，量程 18 米。每束经过的格子只更新一次，命中格与穿过格分别累积 +0.85 和 −0.4 对数几率，截断到 ±4。颜色深浅表示置信度，虚线为真值。点击地图查询概率。',
    ([noise, fov], state) => {
      const u = random(),
        obs = [
          [7, 4, 1.6],
          [17, 5, 2],
          [23, 13, 2.5],
          [5, 14, 2.3],
          [13, 14, 1.1],
        ]
      const odds = Array(540).fill(0),
        seen = new Set()
      for (let i = 0; i < fov; i++) {
        const a = ((i - fov / 2) * Math.PI) / 180,
          dx = Math.cos(a),
          dy = Math.sin(a)
        let d = 18
        for (const [x, y, r] of obs) {
          const proj = (x - 11.5) * dx + (y - 9.5) * dy
          const disc = r * r - ((x - 11.5) * dy - (y - 9.5) * dx) ** 2
          if (proj > 0 && disc >= 0) d = Math.min(d, proj - Math.sqrt(disc))
        }
        const measured =
          d < 18 ? Math.max(0.1, Math.min(18, d + noise * u.normal())) : 18
        const ray = new Set()
        for (let j = 0; j <= Math.ceil(measured * 20); j++) {
          const t = Math.min(measured, j / 20),
            x = Math.floor(11.5 + t * dx),
            y = Math.floor(9.5 + t * dy)
          if (x < 0 || x >= 30 || y < 0 || y >= 18) break
          const k = x + 30 * y
          ray.add(k)
          if (t === measured && measured < 18) {
            ray.delete(k)
            seen.add(k)
            odds[k] += 0.85
          }
        }
        for (const k of ray) {
          seen.add(k)
          odds[k] -= 0.4
        }
      }
      const p = odds.map(
        (v) => 1 / (1 + Math.exp(-Math.max(-4, Math.min(4, v)))),
      )
      const k = state.cursor ?? 165
      return {
        p,
        seen,
        metrics: {
          未知格: 540 - seen.size,
          '占据概率 > 70%': p.filter((x) => x > 0.7).length,
          选中格占据率: seen.has(k)
            ? (100 * p[k]).toFixed(1) + '%'
            : '未知 · 先验 50%',
        },
        warning: seen.size < 100 ? '可见范围有限，未知格不能视为空闲。' : '',
        draw: (g) => {
          p.forEach((v, i) =>
            g.cell(
              i,
              seen.has(i) ? (v > 0.5 ? 2 : 0) : 3,
              seen.has(i) ? 0.15 + 1.6 * Math.abs(v - 0.5) : 0.25,
            ),
          )
          obs.forEach((o) => g.ring(o, 2, o[2], true))
          g.dot([11.5, 9.5], 1, 0.35)
          g.ring([(k % 30) + 0.5, Math.floor(k / 30) + 0.5], 1, 0.48)
        },
      }
    },
  )
  register(
    'drive',
    '差速路径跟踪',
    '速度和前视距离如何影响转弯误差？',
    [
      ['线速度 / 米每秒', 0.5, 4, 0.1, 1.5],
      ['前视距离 / 米', 0.3, 6, 0.1, 1.8],
    ],
    ['实际轨迹', '终点', '参考线', '起点'],
    '纯追踪控制，角速度限幅 ±1.6 弧度/秒。以 0.05 秒步长积分理想差速运动学。横向误差用到最近参考采样点的距离近似。距离终点小于 0.25 米视为到达，超出视图或行驶 55 米停止。',
    ([v, L]) => {
      const path = seq(521, (i) => [
        2 + i / 20,
        9 + 4 * Math.sin((i / 20) * 0.42),
      ])
      let p = [2, 11],
        theta = 0,
        success = false
      const actual = [],
        errors = [],
        rates = []
      for (let t = 0; t * v * 0.05 <= 55; t++) {
        actual.push(p)
        let j = 0
        for (let k = 1; k < path.length; k++)
          if (dist(path[k], p) < dist(path[j], p)) j = k
        errors.push(dist(path[j], p))
        if (dist(p, path.at(-1)) < 0.25) {
          success = true
          break
        }
        if (p[0] < 0 || p[0] > 30 || p[1] < 0 || p[1] > 18) break
        while (j < 520 && dist(p, path[j]) < L) j++
        const alpha = Math.atan2(path[j][1] - p[1], path[j][0] - p[0]) - theta
        const omega = Math.max(
          -1.6,
          Math.min(1.6, (2 * v * Math.sin(alpha)) / dist(p, path[j])),
        )
        rates.push(Math.abs(omega))
        p = [
          p[0] + 0.05 * v * Math.cos(theta),
          p[1] + 0.05 * v * Math.sin(theta),
        ]
        theta += omega * 0.05
      }
      const error = rms(errors),
        peak = Math.max(...rates)
      return {
        success,
        error,
        peak,
        metrics: {
          横向均方根误差: error.toFixed(2) + ' 米',
          峰值角速度: peak.toFixed(2) + ' 弧度/秒',
          状态: success ? '到达' : '未到达',
        },
        warning: success ? '' : '未到达目标，尝试降低速度或增大前视距离。',
        draw: (g) => {
          g.line(path, 2, 2, true)
          g.line(actual, 0)
          g.dot(path.at(-1), 1, 0.3)
          g.dot(actual[0], 3, 0.3)
        },
      }
    },
  )
})()
