'use strict'
;(() => {
  const $ = (s) => document.querySelector(s)
  const canvas = $('canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true })
  const colors = ['#007e72', '#ce5d18', '#223d51', '#778fbb']
  ctx.scale(40, 40)
  function paint(c, alpha = 1) {
    ctx.strokeStyle = ctx.fillStyle = colors[c]
    ctx.globalAlpha = alpha
  }
  function curve(points) {
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  }
  const g = {
    line(points, c, w = 3, dash = false) {
      paint(c)
      ctx.lineWidth = w / 20
      ctx.setLineDash(dash ? [0.34, 0.22] : [])
      curve(points)
      ctx.stroke()
    },
    dot([x, y], c, r = 0.115, a = 1) {
      paint(c, a)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 2 * Math.PI)
      ctx.fill()
    },
    dots(points, c, r) {
      points.forEach((p) => g.dot(p, c, r))
    },
    area(points) {
      paint(0, 0.16)
      curve(points)
      ctx.fill()
    },
    cell(i, c, a) {
      paint(c, a)
      ctx.fillRect((i % 30) + 0.02, Math.floor(i / 30) + 0.02, 0.96, 0.96)
    },
    ring([x, y], c, r, dash = false) {
      paint(c)
      ctx.lineWidth = 0.095
      ctx.setLineDash(dash ? [0.28, 0.15] : [])
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 2 * Math.PI)
      ctx.stroke()
    },
  }
  let demo, state, mode, values
  function render() {
    ctx.clearRect(0, 0, 30, 18)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#d6e3e3'
    ctx.lineWidth = 0.022
    ctx.setLineDash([])
    for (let i = 0; i <= 30; i++) {
      curve([
        [i, 0],
        [i, 18],
      ])
      ctx.stroke()
      curve([
        [0, i],
        [30, i],
      ])
      ctx.stroke()
    }
    $('#metrics').replaceChildren()
    try {
      const result = demo.run(values, state)
      result.draw(g)
      if (demo.id === 'kalman') {
        paint(2)
        ctx.font = '.64px system-ui'
        for (let i = 0; i <= 100; i += 20)
          ctx.fillText(i + '', 0.65 + 0.28 * i, 17.7)
        for (let i = 3; i <= 15; i += 3) ctx.fillText(i + '', 0.1, i)
      }
      for (const [key, value] of Object.entries(result.metrics)) {
        const row = document.createElement('div'),
          b = document.createElement('b')
        b.textContent = value
        row.append(key, b)
        $('#metrics').append(row)
      }
      $('#warning').textContent = result.warning || ''
      canvas.setAttribute(
        'aria-label',
        demo.title + '。' + $('#metrics').innerText,
      )
    } catch (e) {
      $('#warning').textContent = '计算失败，请重置实验。'
      console.error(e)
    }
  }
  function select(d) {
    demo = d
    state = d.id === 'astar' ? Lab.map() : {}
    mode = '画墙'
    values = d.params.map((p) => p[4])
    document
      .querySelectorAll('nav button')
      .forEach((b, i) => b.setAttribute('aria-pressed', Lab.demos[i] === d))
    $('h2').textContent = d.title
    $('#question').textContent = d.question
    $('#note').textContent = d.note
    $('ul').replaceChildren()
    d.legend.forEach((s, i) => {
      const li = document.createElement('li')
      li.style.setProperty('--color', colors[i])
      li.textContent = s
      $('ul').append(li)
    })
    const controls = $('#controls')
    controls.replaceChildren()
    const interactive = ['astar', 'grid'].includes(d.id)
    canvas.tabIndex = interactive ? 0 : -1
    if (d.id === 'astar') {
      for (const m of ['画墙', '擦除', '起点', '终点']) {
        const b = document.createElement('button')
        b.textContent = m
        b.setAttribute('aria-pressed', m === mode)
        b.onclick = () => {
          mode = m
          controls
            .querySelectorAll('button')
            .forEach((t) => t.setAttribute('aria-pressed', t === b))
        }
        controls.append(b)
      }
      const help = document.createElement('p')
      help.textContent = '选择工具后在图上操作。绿色为起点，橙色为终点。'
      controls.append(help)
    }
    d.params.forEach(([title, min, max, step, value], i) => {
      const label = document.createElement('label'),
        out = document.createElement('output'),
        input = document.createElement('input')
      Object.assign(input, {
        type: 'range',
        min,
        max,
        step,
        value,
        id: 'v' + i,
      })
      label.htmlFor = input.id
      out.textContent = value
      label.append(title, out)
      input.oninput = () => {
        out.textContent = input.value
        values[i] = input.valueAsNumber
        render()
      }
      controls.append(label, input)
    })
    render()
  }
  function edit(i) {
    state.cursor = i
    if (demo.id === 'astar' && i !== state.start && i !== state.end) {
      if (mode === '画墙') state.walls.add(i)
      if (mode === '擦除') state.walls.delete(i)
      if (!state.walls.has(i) && mode === '起点') state.start = i
      if (!state.walls.has(i) && mode === '终点') state.end = i
    }
    render()
  }
  function pointer(e) {
    const r = canvas.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) * 30) / r.width),
      y = Math.floor(((e.clientY - r.top) * 18) / r.height)
    if (x >= 0 && x < 30 && y >= 0 && y < 18) edit(30 * y + x)
  }
  canvas.onpointerdown = (e) => {
    if (canvas.tabIndex === 0) {
      canvas.setPointerCapture(e.pointerId)
      pointer(e)
    }
  }
  canvas.onpointermove = (e) => {
    if (
      canvas.hasPointerCapture(e.pointerId) &&
      !['起点', '终点'].includes(mode)
    )
      pointer(e)
  }
  canvas.onkeydown = (e) => {
    if (canvas.tabIndex !== 0) return
    const i = state.cursor ?? 165
    const steps = {
      ArrowRight: i % 30 === 29 ? 0 : 1,
      ArrowLeft: i % 30 === 0 ? 0 : -1,
      ArrowDown: 30,
      ArrowUp: -30,
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      edit(i)
    }
    if (Object.hasOwn(steps, e.key)) {
      e.preventDefault()
      const next = i + steps[e.key]
      if (next >= 0 && next < 540) {
        state.cursor = next
        render()
      }
    }
  }
  Lab.demos.forEach((d, i) => {
    const b = document.createElement('button'),
      num = document.createElement('span')
    num.textContent = String(i + 1).padStart(2, '0')
    b.append(num, d.title)
    b.onclick = () => {
      history.replaceState(null, '', '#' + d.id)
      select(d)
    }
    $('nav').append(b)
  })
  $('#reset').onclick = () => select(demo)
  window.onhashchange = () =>
    select(
      Lab.demos.find((d) => d.id === location.hash.slice(1)) || Lab.demos[0],
    )
  window.onhashchange()
})()
