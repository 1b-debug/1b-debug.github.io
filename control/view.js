'use strict';

const $ = id => document.getElementById(id);
const set = (id, value) => { $(id).textContent = value; };
const last = 119;
const time = i => (i + 1) / 10;
const fixed = (v, n = 3) => Number(v.toFixed(n)).toFixed(n);
const classes = ['base', 'adapt'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const theme = $('theme');
function setDark(dark) {
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  theme.textContent = dark ? '切换浅色' : '切换深色';
}
setDark(matchMedia('(prefers-color-scheme: dark)').matches);
theme.hidden = false;
theme.onclick = () => setDark(document.documentElement.dataset.mode !== 'dark');

for (const video of document.querySelectorAll('video')) {
  const fail = () => {
    if (video.hidden) return;
    video.hidden = true;
    const note = document.createElement('p');
    note.textContent = '无法播放，请检查网络或使用下方链接。';
    video.after(note);
  };
  video.addEventListener('error', fail);
  if (video.error) fail();
}

const fields = 'i x y yaw rx ry ryaw cross heading along v u rv ru sent_v sent_u left right dy est_y cycle_ms fallback late saturation turn_gain rate_limit'.split(' ');
const metricRows = [
  ['横向均方根 / m', 'cross_rms'], ['横向峰值 / m', 'cross_peak'],
  ['航向均方根 / rad', 'heading_rms'], ['平均速度 / m/s', 'v_avg'],
  ['周期 P95 / ms', 'cycle_ms95'], ['超时 / 帧', 'late', 0],
  ['静态触限 / 帧', 'saturation', 0], ['变化率触限 / 帧', 'rate_limit', 0],
  ['回退 / 帧', 'fallback', 0]
];

function validate(data) {
  const finite = Number.isFinite;
  if (data.version !== 1 || data.dt !== 0.1 || data.seed !== 301 ||
      typeof data.source !== 'string' || !Array.isArray(data.fields) ||
      !fields.every(key => data.fields.includes(key))) throw Error('schema');
  for (const kind of ['car', 'diff']) {
    const m = data.models[kind];
    const required = ['length', 'vmax', 'umax', 'dv', 'du'];
    if (kind === 'diff') required.push('wheel_max', 'wheel_rate');
    if (!required.every(key => finite(m[key]) && m[key] > 0)) throw Error('model');
    for (const w of [1, 3]) for (const h of [6, 10]) for (const g of [0, 15])
      for (const d of [0, 3]) for (const method of ['mpc', 'adaptive']) {
        const run = data.runs[[kind, w, h, g, d, method].join('-')];
        if (run.rows.length !== last + 1 || run.status.length !== last + 1 ||
            !run.rows.every(row => row.length === data.fields.length && row.every(finite)) ||
            !run.status.every(s => typeof s === 'string') ||
            !metricRows.every(([, key]) => finite(run.metrics[key]))) throw Error('trace');
      }
  }
}

let archive, pair, car, model, events, peak, sample;
let frame = 0, animation = 0, moveMarkers = [];
const channel = $('channel');
const form = $('settings');
const parameters = ['model', 'weight', 'horizon', 'geometry', 'delay'];
let example;
const unit = () => car ? 'rad' : 'rad/s';
const angleName = () => car ? '转角' : '角速度';
const field = name => form.elements.namedItem(name).value;

function table(id, rows) {
  const body = $(id).tBodies[0];
  body.replaceChildren();
  const cells = rows.map(([label, key, digits = 3]) => {
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    tr.append(th);
    return classes.map(cls => {
      const cell = tr.insertCell();
      cell.className = cls;
      return r => { cell.textContent = fixed(r[key], digits); };
    });
  });
  return records => cells.forEach(row => row.forEach((f, j) => f(records[j])));
}

function configure() {
  pause();
  const kind = field('model'), geometry = +field('geometry');
  car = kind === 'car';
  model = archive.models[kind];
  pair = ['mpc', 'adaptive'].map(method => {
    const key = [kind, field('weight'), field('horizon'), geometry, field('delay'), method].join('-');
    const run = archive.runs[key];
    const rows = run.rows.map(row => Object.fromEntries(archive.fields.map((k, i) => [k, row[i]])));
    return {rows, metrics: run.metrics, status: run.status};
  });
  const [a, b] = pair;
  const lengthName = car ? '轴距' : '轮距';
  set('geometryLabel', lengthName + '偏差');
  channel.options[0].textContent = angleName() + ' · ' + unit();
  if (car && channel.selectedIndex > 1) channel.value = 'u';
  for (const item of [...channel.options].slice(2)) item.hidden = item.disabled = car;
  const m = model;
  set('conditions', '高曲率路径，目标速度 ' + a.rows[0].rv + ' m/s。名义' + lengthName + ' ' + m.length +
    ' m，仿真值 ' + fixed(m.length * (1 + geometry / 100)) + ' m。第 3 至 9 秒沿世界 Y 轴叠加 ' +
    fixed(a.rows[30].dy, 2) + ' m/s 漂移。延迟 ' + field('delay') + ' 拍，每拍 100 ms。');
  set('limits', '速度 0 至 ' + m.vmax + ' m/s，' + angleName() + ' ±' + m.umax + ' ' + unit() +
    '。变化率上限分别为 ' + m.dv + ' m/s² 和 ' + m.du + (car ? ' rad/s。' : ' rad/s²。左右轮线速度 ±' +
    m.wheel_max + ' m/s，轮速变化率上限 ' + m.wheel_rate + ' m/s²。轮速参考按名义轮距换算。'));
  table('metrics', metricRows)(pair.map(run => run.metrics));
  const delta = b.metrics.cross_rms - a.metrics.cross_rms;
  const diff = Math.abs(delta) < 0.0005 ? '相差不到 0.001' : (delta < 0 ? '低 ' : '高 ') + fixed(Math.abs(delta));
  set('contrast', '当前条件下，自适应与名义 MPC 相比，横向误差均方根' + diff + ' m。');
  sample = table('sample', [
    ['X / m', 'x'], ['Y / m', 'y'], ['航向 / rad', 'yaw'], ['横向误差 / m', 'cross'],
    ['纵向误差 / m', 'along'], ['航向误差 / rad', 'heading'], ['请求速度 / m/s', 'sent_v'],
    ['执行速度 / m/s', 'v'], ['请求' + angleName() + ' / ' + unit(), 'sent_u'],
    ['执行' + angleName() + ' / ' + unit(), 'u'],
    ...(car ? [] : [['左轮 / m/s', 'left'], ['右轮 / m/s', 'right']]),
    ['转向增益', 'turn_gain'], ['估计 Y 漂移 / m/s', 'est_y'], ['控制周期 / ms', 'cycle_ms']
  ]);
  events = [];
  let largest = -1;
  for (let i = 0; i <= last; i++) {
    if (pair.some(run => run.rows[i].fallback)) events.push(i);
    const error = Math.max(Math.abs(a.rows[i].cross), Math.abs(b.rows[i].cross));
    if (error > largest) { largest = error; peak = i; }
  }
  $('jump').disabled = !events.length;
  $('example').hidden = events.length > 0 || !example;
  set('eventsInfo', (events.length ? '共 ' + events.length + ' 帧有回退，可循环定位。' : '这组记录没有回退。') +
    '触限按整组执行输入判断，含速度' + (car ? '与转角。' : '、角速度与轮速。') + '周期超过 100 ms 记为超时。');
  redraw();
  show(frame);
}

function show(i) {
  frame = i;
  $('frame').value = i;
  $('prev').disabled = i === 0;
  $('next').disabled = i === last;
  const clock = time(i).toFixed(1) + ' 秒';
  $('frame').setAttribute('aria-valuetext', clock + '，第 ' + (i + 1) + ' 帧');
  set('clock', time(i).toFixed(1) + ' / 12.0 秒');
  set('eventClock', clock + ' · 第 ' + (i + 1) + ' 帧');
  const rows = pair.map(r => r.rows[i]);
  const a = rows[0];
  set('phase', a.dy ? 'Y 轴漂移 ' + fixed(a.dy, 2) + ' m/s' : i < 30 ? '扰动前' : '扰动结束');
  $('phase').classList.toggle('active', !!a.dy);
  set('poses', '参考 (' + fixed(a.rx, 2) + ', ' + fixed(a.ry, 2) + ')　' +
    rows.map((r, j) => (j ? '自适应' : '名义') + ' (' + fixed(r.x, 2) + ', ' + fixed(r.y, 2) + ')').join('　'));
  rows.forEach((r, j) => {
    const id = j ? 'B' : 'A', name = j ? '自适应 ' : '名义 ';
    set('cross' + id, name + fixed(r.cross) + ' m');
    set('act' + id, name + fixed(r[channel.value]) + (channel.value === 'u' ? ' ' + unit() : ' m/s'));
    const flags = [r.fallback ? '回退 (' + pair[j].status[i] + ')' : '求解正常'];
    if (r.saturation) flags.push('静态触限');
    if (r.rate_limit) flags.push('变化率触限');
    if (r.late) flags.push('超时');
    set('event' + id, name + flags.join(' · '));
    $('event' + id).classList.toggle('issue', !!(r.fallback || r.late));
  });
  sample(rows);
}

// Layout and trace creation happen only on parameter, channel or viewport changes.
function svg(parent, tag, attrs, label) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (label !== undefined) node.textContent = label;
  parent.append(node);
  return node;
}
function plot(id) {
  const el = $(id);
  const {width: w, height: h} = el.getBoundingClientRect();
  el.replaceChildren();
  const line = (x1, y1, x2, y2, cls) => svg(el, 'line', {x1, y1, x2, y2, class: cls});
  const text = (x, y, label, anchor = 'middle') => svg(el, 'text', {x, y, 'text-anchor': anchor}, label);
  const trace = (points, cls) => svg(el, 'polyline', {points: points.join(' '), class: 'trace ' + cls});
  return {el, w, h, line, text, trace};
}

function plane() {
  const {el, w, h, line, text, trace} = plot('map');
  if (w < 100 || h < 100) return;
  const paths = [pair[0].rows.map(r => [r.rx, r.ry, r.ryaw]),
    ...pair.map(run => run.rows.map(r => [r.x, r.y, r.yaw]))];
  const all = paths.flat();
  const bounds = j => {
    const values = all.map(row => row[j]), lo = Math.min(...values), hi = Math.max(...values);
    return [(hi + lo) / 2, Math.max(hi - lo, 0.01)];
  };
  const [cx, dx] = bounds(0), [cy, dy] = bounds(1);
  const scale = Math.min((w - 78) / dx, (h - 76) / dy);
  const X = v => 12 + w / 2 + scale * (v - cx);
  const Y = v => h / 2 - scale * (v - cy);
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find(s => s * scale > 42) || 200;
  for (let n = Math.ceil((34 - X(0)) / scale / step); X(n * step) <= w - 23; n++) {
    const x = X(n * step);
    line(x, 14, x, h - 23, n ? 'grid' : 'axis');
    text(x, h - 6, n * step);
  }
  for (let n = Math.ceil((Y(0) - h + 24) / scale / step); Y(n * step) >= 24; n++) {
    const y = Y(n * step);
    line(32, y, w - 7, y, n ? 'grid' : 'axis');
    text(27, y + 4, n * step, 'end');
  }
  text(18, 12, 'Y');
  text(w - 7, h - 6, 'X');
  const names = ['ref', ...classes];
  // Keep both traces visible at overlaps with a dotted foreground.
  for (const j of [0, 2, 1]) trace(paths[j].map(([x, y]) => [X(x), Y(y)]), names[j]);
  paths.forEach((path, j) => {
    const marker = j === 0
      ? svg(el, 'rect', {x:-7, y:-7, width:14, height:14, class:'marker ref'})
      : svg(el, 'path', {d:j === 1 ? 'M14 0 -10 9 -6 0 -10 -9Z' : 'M10 0 -7 6 -4 0 -7 -6Z', class:'marker ' + names[j]});
    moveMarkers.push((i, f) => {
      const [x, y, a] = path[i], [x1, y1, a1] = path[Math.min(last, i + 1)];
      const yaw = a + f * Math.atan2(Math.sin(a1 - a), Math.cos(a1 - a));
      marker.setAttribute('transform', 'translate(' + X(x + f * (x1 - x)) + ' ' +
        Y(y + f * (y1 - y)) + ') rotate(' + (-yaw * 180 / Math.PI) + ')');
    });
  });
}

function signal(id, key) {
  const {el, w, h, line, text, trace} = plot(id);
  if (w < 100 || h < 80) return;
  const cross = key === 'cross';
  const values = pair.map(run => run.rows.map(r => r[key]));
  const ref = pair[0].rows.map(r => {
    if (key === 'u') return r.ru;
    if (key === 'v') return r.rv;
    return r.rv + (key === 'left' ? -1 : 1) * model.length * r.ru / 2;
  });
  const limit = key === 'u' ? model.umax : key === 'v' ? model.vmax : model.wheel_max;
  const upper = cross ? Math.max(0.01, ...values.flat().map(Math.abs)) : Math.max(limit, ...ref.map(Math.abs));
  const high = cross ? Math.ceil(upper * 100) / 100 : upper;
  const low = key === 'v' ? 0 : -high;
  const x = t => 48 + (w - 65) * t / 12;
  const y = v => 17 + (h - 45) * (high - v) / (high - low);
  const bottom = h - 28;
  svg(el, 'rect', {x:x(3), y:9, width:x(9) - x(3), height:bottom - 3, class:'slab'});
  for (const t of [0, 3, 6, 9, 12]) {
    line(x(t), 9, x(t), bottom + 5, 'grid');
    text(x(t), h - 6, t === 12 ? '12 s' : t);
  }
  line(x(0), y(0), x(12), y(0), 'axis');
  text(41, y(0) + 4, '0', 'end');
  const labelMax = cross ? high : limit;
  for (const val of low === 0 ? [labelMax] : [-labelMax, labelMax]) {
    line(x(0), y(val), x(12), y(val), cross ? 'grid' : 'limit');
    text(41, y(val) + 4, Number(val.toFixed(2)), 'end');
  }
  const draw = (arr, cls) => trace(arr.map((v, i) => [x(time(i)), y(v)]), cls);
  if (!cross) draw(ref, 'ref');
  for (const j of [1, 0]) draw(values[j], classes[j]);
  if (cross) for (const i of events) {
    svg(el, 'path', {d:'M' + x(time(i)) + ' 11l-5 -9h10Z', class:'warning'});
  }
  if (!cross) pair[0].rows.forEach((r, i) => {
    if (r.saturation || pair[1].rows[i].saturation) {
      svg(el, 'rect', {x:x(time(i)) - 1, y:bottom + 4, width:2, height:5, class:'warning'});
    }
  });
  const cursor = line(0, 10, 0, bottom + 6, 'ruler');
  const dots = classes.map((cls, j) => svg(el, 'circle', {class:'point ' + cls, r:j ? 2.5 : 4.5}));
  moveMarkers.push((i, f) => {
    const px = x(time(i + f));
    cursor.setAttribute('transform', 'translate(' + px + ')');
    values.forEach((arr, j) => {
      const val = arr[i] + f * (arr[Math.min(i + 1, last)] - arr[i]);
      dots[j].setAttribute('transform', 'translate(' + px + ' ' + y(val) + ')');
    });
  });
  el.onclick = e => seek(Math.round(120 * (e.clientX - el.getBoundingClientRect().left - x(0)) / (x(12) - x(0))) - 1);
}

function redraw() {
  if (!pair) return;
  moveMarkers = [];
  plane();
  signal('error', 'cross');
  signal('input', channel.value);
  paint(frame);
}
function paint(position) {
  const i = Math.floor(position);
  if (i !== frame) show(i);
  const fraction = reduced.matches ? 0 : position - i;
  for (const update of moveMarkers) update(i, fraction);
}
function pause() {
  cancelAnimationFrame(animation);
  animation = 0;
  set('play', frame === last ? '重播' : '播放');
  paint(frame);
}
function seek(i) {
  paint(Math.max(0, Math.min(last, i)));
  pause();
}
function play() {
  if (animation) return pause();
  if (frame === last) seek(0);
  set('play', '暂停');
  let position = frame, previous = performance.now();
  function tick(now) {
    position += Math.max(0, now - previous) / 100 * Number($('speed').value);
    previous = now;
    if (position >= last) return seek(last);
    paint(position);
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
}

async function load() {
  $('waiting').hidden = false;
  if (location.protocol === 'file:') {
    set('status', '直接打开本地文件可能阻止数据读取。请访问在线回放，或用本地静态服务器打开本站。');
    return;
  }
  $('retry').hidden = true;
  set('status', '正在读取 32 组仿真条件…');
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 30000);
  try {
    const response = await fetch('records.json', {signal:abort.signal, cache:'no-cache'});
    if (!response.ok) throw Error('fetch');
    const data = await response.json();
    validate(data);
    archive = data;
    example = Object.keys(data.runs).find(key => data.runs[key].metrics.fallback > 0);
    set('source', '数据来源　' + data.source);
    $('waiting').hidden = true;
    $('bench').hidden = false;
    configure();
  } catch {
    $('bench').hidden = true;
    $('waiting').hidden = false;
    $('retry').hidden = false;
    set('status', '回放数据未能加载或格式不符。可重试，或查看下方独立视频及复现材料。');
  } finally {
    clearTimeout(timeout);
  }
}

$('play').onclick = play;
$('prev').onclick = () => seek(frame - 1);
$('next').onclick = () => seek(frame + 1);
$('reset').onclick = () => seek(0);
$('defaults').onclick = () => { form.reset(); configure(); };
$('jump').onclick = () => seek(events.find(i => i > frame) ?? events[0]);
$('example').onclick = () => {
  const parts = example.split('-');
  parameters.forEach((name, j) => { form.elements.namedItem(name).value = parts[j]; });
  configure();
  seek(events[0]);
  $('jump').focus();
};
$('peak').onclick = () => seek(peak);
$('frame').oninput = e => seek(+e.target.value);
channel.onchange = () => { pause(); redraw(); show(frame); };
form.onchange = configure;
$('retry').onclick = load;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
if (window.ResizeObserver) {
  const observer = new ResizeObserver(redraw);
  for (const id of ['map', 'error', 'input']) observer.observe($(id));
} else {
  window.addEventListener('resize', redraw);
}
load();
