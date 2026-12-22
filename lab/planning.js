'use strict'
;(() => {
  const { register, dist, seq, random, search } = Lab
  Lab.map = () => ({
    walls: new Set([
      ...seq(13, (i) => 30 * i + 10),
      ...seq(13, (i) => 30 * (i + 5) + 20),
    ]),
    start: 242,
    end: 327,
  })
  const center = (i) => [(i % 30) + 0.5, Math.floor(i / 30) + 0.5]
  register(
    'astar',
    'A* 网格搜索',
    '封住一条通道后，最短路径会怎样改变？',
    [],
    ['最短路径', '终点', '障碍', '已扩展'],
    '四邻域移动，每步代价为 1。使用曼哈顿距离，扩展数含终点。单击或拖动编辑墙体，也可在图上用方向键移动光标，按空格操作。起点和终点不能放进墙内。',
    (values, state) => {
      const { walls, start, end } = state.walls ? state : Lab.map()
      const { path, closed } = search(30, 18, start, end, walls)
      return {
        path,
        metrics: {
          扩展节点: closed.size,
          路径代价: path.length ? path.length - 1 : '无解',
          障碍格: walls.size,
        },
        warning: path.length ? '' : '无解，擦除部分墙体或移动端点。',
        draw: (g) => {
          for (const i of closed) g.cell(i, 3, 0.34)
          for (const i of walls) g.cell(i, 2)
          g.line(path.map(center), 0)
          g.dot(center(start), 0, 0.43)
          g.dot(center(end), 1, 0.43)
          if (state.cursor != null) g.ring(center(state.cursor), 1, 0.5)
        },
      }
    },
  )
  // 线段与圆盘的最短有符号距离
  function gap(a, b, [x, y, r]) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1]
    const t = Math.max(
      0,
      Math.min(
        1,
        ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    )
    return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) - r
  }
  Lab.gap = gap
  register(
    'rrt',
    'RRT* 采样规划',
    '同一颗随机种子，增加迭代会缩短路径吗？',
    [
      ['随机种子', 1, 100, 1, 24],
      ['迭代次数', 10, 1200, 10, 550],
    ],
    ['最优可行路径', '目标', '障碍', '搜索树'],
    '点机器人，步长上限 1.5 米。固定邻域 3 米内择优连接和重接，线段碰撞检测。仅报告本次树中能直连终点的最短路线，不保证全局最优。',
    ([seed, it]) => {
      const obstacles = [
        [8, 5, 4.7],
        [15, 13, 4.6],
        [22, 5, 4.3],
      ]
      const clear = (a, b) => obstacles.every((o) => gap(a, b, o) > 0)
      const u = random(seed),
        goal = [28, 9],
        nodes = [{ p: [2, 9], parent: null, cost: 0 }]
      function rewire(node, parent) {
        node.parent = parent
        node.cost = parent.cost + dist(node.p, parent.p)
        for (const child of nodes)
          if (child.parent === node) rewire(child, node)
      }
      for (let i = 0; i < it; i++) {
        const target = [30 * u(), 18 * u()]
        const near = nodes.reduce((a, b) =>
          dist(a.p, target) < dist(b.p, target) ? a : b,
        )
        const scale = Math.min(1, 1.5 / dist(near.p, target))
        const p = near.p.map((x, j) => x + (target[j] - x) * scale)
        const options = nodes.filter((n) => dist(n.p, p) <= 3 && clear(n.p, p))
        if (!options.length) continue
        const cost = (n) => n.cost + dist(n.p, p)
        const parent = options.reduce((a, b) => (cost(a) < cost(b) ? a : b))
        const node = { p, parent, cost: cost(parent) }
        nodes.push(node)
        for (const n of options)
          if (n.cost > node.cost + dist(n.p, p) + 1e-9) rewire(n, node)
      }
      let best = null,
        length = Infinity
      for (const n of nodes) {
        const d = dist(n.p, goal)
        if (d <= 3 && d + n.cost < length && clear(n.p, goal)) {
          best = n
          length = n.cost + d
        }
      }
      const path = best ? [goal] : []
      while (best) {
        path.unshift(best.p)
        best = best.parent
      }
      return {
        path,
        length,
        obstacles,
        metrics: {
          树节点: nodes.length,
          可行路径: path.length ? length.toFixed(2) + ' 米' : '尚未找到',
        },
        warning: path.length ? '' : '未连到终点，尝试增加迭代次数。',
        draw: (g) => {
          obstacles.forEach((o) => g.dot(o, 2, o[2]))
          nodes.slice(1).forEach((n) => g.line([n.parent.p, n.p], 3, 0.95))
          g.line(path, 0)
          g.dot(nodes[0].p, 0, 0.32)
          g.dot(goal, 1, 0.32)
        },
      }
    },
  )
  register(
    'risk',
    '不确定性导航',
    '定位质量下降时，绕行能换来多少净空？',
    [
      ['观测标准差 / 米', 0, 1.5, 0.05, 0.5],
      ['安全距离 / 米', 0, 2, 0.1, 0.3],
    ],
    ['自适应', '固定', '障碍', '自适应禁区'],
    '机器人半径 0.3 米。固定策略只留安全距离，自适应策略再留 2σ。以 0.5 米网格规划，额外预留半格防止线段切角。图边界仅限制搜索，净空为车体到圆形障碍的最短距离。耗时按匀速 1 米/秒换算，忽略转弯、跟踪误差与动态风险。路径重合时显示双色。',
    ([sigma, margin]) => {
      const obs = [
          [15, 6, 1.8],
          [15, 12, 1.8],
        ],
        w = 60
      const point = (i) => [(i % w) / 2, Math.floor(i / w) / 2]
      function plan(extra) {
        const blocked = new Set(),
          r = 0.3 + margin + extra + 0.25
        for (let i = 0; i < w * 36; i++)
          if (obs.some((o) => dist(point(i), o) < o[2] + r)) blocked.add(i)
        const path = search(w, 36, w * 18 + 4, w * 18 + 56, blocked).path.map(
          point,
        )
        if (!path.length) return { path, desc: '无解' }
        const clearance =
          Math.min(
            ...path
              .slice(1)
              .flatMap((p, i) => obs.map((o) => gap(path[i], p, o))),
          ) - 0.3
        const time = (path.length - 1) / 2
        return {
          path,
          clearance,
          time,
          desc: clearance.toFixed(2) + ' 米 · ' + time + ' 秒',
        }
      }
      const fixed = plan(0),
        adaptive = plan(2 * sigma)
      return {
        fixed,
        adaptive,
        metrics: {
          '固定 · 净空与耗时': fixed.desc,
          '自适应 · 净空与耗时': adaptive.desc,
        },
        warning: adaptive.path.length
          ? ''
          : '自适应安全带封闭通道，当前地图内无法通过。',
        draw: (g) => {
          obs.forEach((o) => {
            g.dot(o, 3, o[2] + 0.55 + margin + 2 * sigma, 0.25)
            g.dot(o, 2, o[2])
          })
          g.line(adaptive.path, 0, 6)
          g.line(fixed.path, 1, 3, true)
        },
      }
    },
  )
})()
