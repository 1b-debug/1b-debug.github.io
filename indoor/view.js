'use strict';

(() => {
  const el = id => document.getElementById(id);
  const put = (id, value) => { el(id).textContent = value; };
  const val = id => el(id).value;
  const textNode = (tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  };
  const media = query => window.matchMedia ? window.matchMedia(query) : { matches: false };
  const reduced = media('(prefers-reduced-motion: reduce)');
  function theme(dark) {
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    put('theme', dark ? '切换浅色' : '切换深色');
  }
  theme(media('(prefers-color-scheme: dark)').matches);
  el('theme').hidden = false;
  el('theme').onclick = () => theme(document.documentElement.dataset.mode !== 'dark');
  el('retry').onclick = () => location.reload();
  const movies = Array.from(document.querySelectorAll('video'));
  for (const movie of movies) {
    function unavailable() {
      if (movie.hidden) return;
      movie.hidden = true;
      const note = textNode('p', '视频未能加载，可使用下方 MP4 链接重试。');
      note.className = 'failed';
      note.setAttribute('role', 'status');
      movie.after(note);
    }
    movie.addEventListener('error', unavailable);
    if (movie.error) unavailable();
    movie.addEventListener('play', () => {
      movies.filter(other => other !== movie).forEach(other => other.pause());
      if (playing) pause('视频播放中，已暂停样本回放。');
    });
  }

  const models = ['nano', 'tiny'];
  const modes = ['torch-cpu', 'torch-cuda', 'ort-cpu', 'ort-cuda', 'trt'];
  const seeds = [0, 1701, 2903, 4307];
  const thresholds = ['0.1', '0.25', '0.5', '0.75'];
  const stages = ['pre', 'infer', 'post', 'total'];
  const stageLabels = ['预处理', '推理及复制', '后处理', '端到端'];
  const metricLabels = {ap: 'AP', ap50: 'AP50', person: '人 AP', chair: '椅子 AP', small: '小目标 AP'};
  const names = {nano: 'YOLOX Nano', tiny: 'YOLOX Tiny'};
  const modeName = mode => Array.from(el('mode').options).find(o => o.value === mode).textContent;
  const fmt = (x, n = 2) => x == null ? '—' : x.toFixed(n);
  const signed = (x, n = 2) => {
    if (x == null) return '—';
    return (Number(x.toFixed(n)) > 0 ? '+' : '') + Number(x.toFixed(n)).toFixed(n);
  };
  const data = window.INDOOR_DATA;
  el('loading').hidden = true;
  const paths = new Map();
  const results = new Map();
  let selected, reference, sample = 0, playing = false, animation, startTime, startAt;
  let marker, shape, lastPosition = 0, resizeToken;
  const key = (model, mode, bits) => [model, mode, bits].join('/');
  function assert(ok) {
    if (!ok) throw new Error('Invalid indoor experiment record');
  }
  function countsOK(counts) {
    return Array.isArray(counts) && counts.length === 2 && counts.every(row =>
      Array.isArray(row) && row.length === 3 && row.every(n => Number.isSafeInteger(n) && n >= 0));
  }
  function checkAP(row, full) {
    for (const metric of Object.keys(metricLabels)) {
      if (metric === 'small' && (!full || row.ap.small === null)) continue;
      const v = row.ap[metric];
      assert(Number.isFinite(v) && v >= 0 && v <= 100.000001);
    }
  }
  function quantile(frames, stage, q) {
    const sorted = frames.map(f => f.ms[stage]).sort((a,b) => a-b);
    const index = (sorted.length - 1) * q;
    const lo = Math.floor(index);
    return sorted[lo] + (sorted[Math.ceil(index)] - sorted[lo]) * (index - lo);
  }
  function ingest() {
    assert(Array.isArray(data?.deploy) && data.deploy.length === 20);
    assert(Array.isArray(data.full) && data.full.length === 8);
    for (const row of data.deploy) {
      const id = key(row.model, row.mode, row.bits);
      assert(models.includes(row.model) && modes.includes(row.mode) && [16,32].includes(row.bits));
      assert(!paths.has(id) && Array.isArray(row.frames) && row.frames.length === 100);
      checkAP(row, false);
      assert(Number.isFinite(row.ram) && row.ram > 0);
      assert(row.gpu === null || (Number.isFinite(row.gpu) && row.gpu >= 0));
      for (const frame of row.frames) {
        assert(countsOK(frame.counts));
        assert(stages.every(stage => Number.isFinite(frame.ms[stage]) && frame.ms[stage] >= 0));
        assert(frame.ms.total > 0);
        const {pre, infer, post, total} = frame.ms;
        assert(Math.abs(pre + infer + post - total) <= 0.025 + total * 0.0001);
      }
      paths.set(id, {...row, p95: quantile(row.frames, 'total', .95)});
    }
    for (const row of data.full) {
      const id = row.model + '/' + row.seed;
      assert(models.includes(row.model) && seeds.includes(row.seed) && !results.has(id));
      for (const part of [row.indoor, row.general]) {
        checkAP(part, true);
        assert(thresholds.every(t => countsOK(part.counts[t])));
      }
      results.set(id, row);
    }
  }

  function cellRow(target, name, values) {
    const tr = document.createElement('tr');
    const th = textNode('th', name);
    th.scope = 'row';
    tr.append(th, ...values.map(v => textNode('td', v)));
    target.append(tr);
    return tr;
  }
  function reading(id, value, unit) {
    el(id).replaceChildren(document.createTextNode(value), textNode('small', ' ' + unit));
  }
  function svgNode(tag, attrs, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function chart() {
    const panel = el('plot');
    const w = Math.max(230, panel.clientWidth);
    const h = Math.max(188, panel.clientHeight);
    const x0 = w < 400 ? 43 : 54, x1 = w - 15, y0 = 14, y1 = h - 26;
    const limit = Number(val('budget'));
    const values = [limit, ...selected.frames.map(f => f.ms.total), ...reference.frames.map(f => f.ms.total)];
    const min = Math.log10(Math.min(...values)), max = Math.log10(Math.max(...values));
    const extra = Math.max(.04, (max - min) * .065);
    const low = min - extra, high = max + extra;
    const x = index => x0 + (x1-x0) * index / 99;
    const y = value => y1 - (y1-y0) * (Math.log10(value)-low) / (high-low);
    const svg = svgNode('svg', {
      viewBox:'0 0 '+w+' '+h, role:'img', 'aria-labelledby':'plotTitle plotSummary'
    });
    svg.append(svgNode('title', {id:'plotTitle'}, '100 张图的端到端时延，对数纵轴'),
      svgNode('desc', {id:'plotSummary'}, '当前路径 P95 为 '+fmt(selected.p95)+' 毫秒，基准为 '+
        fmt(reference.p95)+' 毫秒。下方进度条可逐张读取。'));
    const ticks = [];
    for (let power = Math.floor(low); power <= Math.ceil(high); power++) {
      for (const m of [1, 1.5, 2, 3, 5, 7]) {
        const n = m * 10 ** power;
        if (y(n) > y1 || y(n) < y0 || (ticks.length && y(ticks.at(-1)) - y(n) < 31)) continue;
        ticks.push(n);
      }
    }
    if (ticks.length < 2) {
      ticks.length = 0;
      for (let i=0; i<=3; i++) ticks.push(10 ** (low+(high-low)*i/3));
    }
    const tickLabel = n => n >= 1000 ? (+(n/1000).toFixed(1))+'k' : String(+n.toFixed(n < 1 ? 3 : 1));
    for (const n of ticks) {
      svg.append(svgNode('line', {x1:x0,y1:y(n),x2:x1,y2:y(n),class:'grid'}),
        svgNode('text', {x:x0-8,y:y(n)+4,'text-anchor':'end'}, tickLabel(n)));
    }
    for (const i of (w < 400 ? [1,25,50,75,100] : [1,10,20,30,40,50,60,70,80,90,100])) {
      svg.append(svgNode('line',{x1:x(i-1),y1:y0,x2:x(i-1),y2:y1,class:'grid'}),
        svgNode('text',{x:x(i-1),y:h-5,'text-anchor':'middle'},i));
    }
    const series = row => row.frames.map((f,i) => (i ? 'L' : 'M') + x(i).toFixed(2)+' '+y(f.ms.total).toFixed(2)).join(' ');
    svg.append(svgNode('line',{x1:x0,y1:y(limit),x2:x1,y2:y(limit),class:'target'}),
      svgNode('path',{d:series(reference),class:'lineRef'}),
      svgNode('path',{d:series(selected),class:'lineNow'}));
    marker = {
      guide:svgNode('line',{x1:0,x2:0,y1:y0,y2:y1,class:'guide'}),
      base:svgNode('circle',{class:'markerRef',r:5}),
      now:svgNode('circle',{class:'marker',r:4})
    };
    svg.append(marker.guide, marker.base, marker.now);
    shape = {x,y};
    panel.replaceChildren(svg);
    svg.addEventListener('click', event => {
      const rect = svg.getBoundingClientRect();
      const pixel = (event.clientX - rect.left) / rect.width * w;
      seek(Math.max(0, Math.min(99, Math.round((pixel-x0)*99/(x1-x0)))));
    });
    move(lastPosition);
  }

  function move(position) {
    lastPosition = position;
    const x = shape.x(position);
    const left = Math.floor(position), right = Math.ceil(position);
    const at = row => {
      const a = shape.y(row.frames[left].ms.total);
      return a + (shape.y(row.frames[right].ms.total)-a) * (position-left);
    };
    marker.guide.setAttribute('transform', 'translate('+x+',0)');
    marker.base.setAttribute('cx', x);
    marker.base.setAttribute('cy', at(reference));
    marker.now.setAttribute('cx', x);
    marker.now.setAttribute('cy', at(selected));
  }
  function showSample(index) {
    sample = index;
    const f = selected.frames[index];
    put('sample', String(index+1).padStart(3,'0')+' / 100');
    reading('total', fmt(f.ms.total), 'ms');
    put('baseline','基准 '+fmt(reference.frames[index].ms.total)+' ms');
    for (const [i, node] of ['barPre', 'barInfer', 'barPost'].entries()) {
      const stage = stages[i];
      put(stage,fmt(f.ms[stage], 3)+' ms');
      el(node).style.width = (100*f.ms[stage]/f.ms.total)+'%';
    }
    const tbody = el('frameCounts');
    tbody.replaceChildren();
    f.counts.forEach((row,k) => cellRow(tbody, ['人','椅子'][k], row));
    el('seek').value = String(index+1);
    el('seek').setAttribute('aria-valuetext', '第 '+(index+1)+' 张，当前 '+fmt(f.ms.total)+
      ' 毫秒，基准 '+fmt(reference.frames[index].ms.total)+' 毫秒');
  }
  function pause(message) {
    playing = false;
    cancelAnimationFrame(animation);
    put('play', sample === 99 ? '从头回放' : (sample === 0 ? '开始回放' : '继续回放'));
    if (shape) move(sample);
    if (message) put('runStatus', message);
  }
  function seek(index) {
    pause();
    showSample(index);
    move(index);
    pause('已定位第 '+(sample+1)+' 张。可用进度条方向键逐张核对。');
  }
  function frame(now) {
    if (!playing) return;
    const raw = Math.max(startAt, startAt + (now-startTime)*Number(val('pace'))/1000);
    const position = Math.min(99,raw);
    const next = Math.floor(position);
    if (sample !== next) showSample(next);
    move(reduced.matches ? next : position);
    if (raw >= 100) {
      pause('已回放 100 张样本。可从头回放或拖动进度条。');
      return;
    }
    animation = requestAnimationFrame(frame);
  }
  function start() {
    movies.forEach(movie => movie.pause());
    if (sample === 99) showSample(0);
    playing = true;
    startAt = sample;
    startTime = performance.now();
    put('play', '暂停');
    put('runStatus', '按每秒 '+val('pace')+' 张回放预录数据。播放速度与推理吞吐相互独立。');
    animation = requestAnimationFrame(frame);
  }
  function deployment() {
    pause();
    const model = val('model'), mode = val('mode'), bits = Number(val('bits'));
    selected = paths.get(key(model,mode,bits));
    reference = paths.get(key(model,'torch-cpu',32));
    const limit = Number(val('budget'));
    const all = selected.frames;
    const within = all.filter(f => f.ms.total <= limit).length;
    const average = all.reduce((sum,f) => sum+f.ms.total, 0)/all.length;
    reading('p95',fmt(selected.p95),'ms');
    put('delta','较基准 '+signed(selected.p95-reference.p95)+' ms');
    reading('within', String(within), '/ 100 张');
    put('verdict',selected.p95 <= limit ? 'P95 在预算内' : 'P95 超出预算');
    el('verdict').classList.toggle('over', selected.p95 > limit);
    reading('fps',fmt(1000/average, average > 100 ? 2 : 1),'张/秒');
    reading('ap',fmt(selected.ap.ap),'点');
    const deltaAP = selected.ap.ap-reference.ap.ap;
    put('apDelta','较基准 '+signed(deltaAP)+' 点'+(deltaAP < -1 ? ' · 降幅超 1 点' : ''));
    el('apDelta').classList.toggle('over',deltaAP < -1);
    el('stageRows').replaceChildren();
    stages.forEach((stage,i) => cellRow(el('stageRows'),stageLabels[i],
      [.5,.95,.99].map(q => fmt(quantile(all,stage,q),3))));
    const gpu = selected.gpu == null ? (mode.includes('cpu') ? 'CPU 路径不计显存' : '未取得进程显存读数')
      : 'GPU 专用显存采样峰值 '+fmt(selected.gpu,1)+' MiB';
    put('resources','进程峰值工作集 '+fmt(selected.ram,1)+' MiB。'+gpu+'。');
    put('deployAP','部署子集 AP50 为 '+fmt(selected.ap.ap50)+' 点，人 AP 为 '+fmt(selected.ap.person)+
      ' 点，椅子 AP 为 '+fmt(selected.ap.chair)+' 点。');
    put('compareTitle', names[model]+' · FP'+bits+' · 同一百张图');
    const body = el('modeRows');
    if (!body.children.length) {
      modes.forEach(m => {
        const tr = cellRow(body, '', ['', '']);
        const b = textNode('button',modeName(m));
        b.onclick = () => { el('mode').value=m; deployment(); };
        tr.cells[0].append(b);
      });
    }
    modes.forEach((m,i) => {
      const tr = body.rows[i], r = paths.get(key(model,m,bits));
      tr.classList.toggle('active',m === mode);
      tr.querySelector('button').setAttribute('aria-pressed', String(m === mode));
      tr.cells[1].textContent = fmt(r.p95);
      tr.cells[2].textContent = fmt(r.ap.ap);
    });
    lastPosition = sample;
    chart();
    showSample(sample);
    pause((selected === reference ? '当前路径与基准相同，两条曲线重合。' : '基准 P95 为 '+fmt(reference.p95)+' ms。')+
      '回放和预算统计均基于这 100 张图，修改预算仅重算达标数。');
  }
  function transfer() {
    const model = val('tModel'), split = val('split'), seed = Number(val('seed'));
    const threshold = val('threshold'), category = Number(val('category'));
    const get = s => results.get(model+'/'+s)[split];
    const base = get(0), tuned = get(seed);
    const bars = el('apBars');
    bars.replaceChildren();
    for (const [metric,name] of Object.entries(metricLabels)) {
      const row = document.createElement('div');
      row.className = 'apRow';
      row.append(textNode('span',name));
      [base,tuned].forEach((item,i) => {
        const score = item.ap[metric];
        const track = document.createElement('div'), bar = document.createElement('i');
        track.className = 'strip'+(i ? ' current' : '');
        track.setAttribute('aria-hidden','true');
        bar.style.width = (score ?? 0)+'%';
        track.append(bar);
        const reading = textNode('em',fmt(score));
        const sr = textNode('span',i ? '微调 ' : '原始 ');
        sr.className = 'sr';
        reading.prepend(sr);
        row.append(track, reading);
      });
      bars.append(row);
    }
    const expand = ([tp,fp,fn]) => [tp,fp,fn,tp+fp ? 100*tp/(tp+fp) : null,tp+fn ? 100*tp/(tp+fn) : null];
    const a = expand(base.counts[threshold][category]), b = expand(tuned.counts[threshold][category]);
    el('counts').replaceChildren();
    ['命中','误检','漏检','精确率','召回率'].forEach((metric,i) => {
      const value = n => n == null ? '—' : (i<3 ? String(n) : fmt(n,1)+'%');
      const delta = a[i] == null || b[i] == null ? '—' : signed(b[i]-a[i], i<3 ? 0 : 1) + (i<3 ? '' : ' pp');
      cellRow(el('counts'),metric,[value(a[i]),value(b[i]),delta]);
    });
    const name = category ? '椅子' : '人';
    put('countNote','阈值 '+threshold+'，'+name+'的有效标注共 '+(a[0]+a[2])+' 个。变化为微调减原始，pp 表示百分点。分母为零时显示横线。');
    const diff = b[2]-a[2], apChange = tuned.ap.ap-base.ap.ap;
    const impact = diff ? (diff>0 ? '增加 ' : '减少 ')+Math.abs(diff)+' 个' : '不变';
    put('transferResult', names[model]+' 在'+(split==='indoor'?'室内留出集':'COCO 子集')+'上使用种子 '+seed+
      ' 微调后，总 AP 变化 '+signed(apChange)+' 点。阈值为 '+threshold+' 时，'+name+'的漏检数'+impact+'。');
    put('seedTitle',names[model]+' · '+(split==='indoor'?'室内留出 331 张':'COCO 子集 857 张')+' · AP 点');
    el('seedRows').replaceChildren();
    seeds.forEach(s => {
      const row = cellRow(el('seedRows'),s ? '种子 '+s : '原始', ['ap','person','chair'].map(k=>fmt(get(s).ap[k])));
      row.classList.toggle('active',s===seed);
    });
  }

  try {
    ingest();
    el('deploy').hidden = el('transfer').hidden = false;
    ['model','mode','bits','budget'].forEach(id => el(id).addEventListener('change',deployment));
    ['tModel','seed','category','threshold','split'].forEach(id => el(id).addEventListener('change',transfer));
    el('play').onclick = () => playing ? pause('回放暂停在第 '+(sample+1)+' 张。') : start();
    el('reset').onclick = () => {
      pause();
      el('model').value='nano';
      el('mode').value='ort-cuda';
      el('bits').value='32';
      el('budget').value='50';
      el('pace').value='5';
      sample=0;
      deployment();
      put('runStatus','部署回放已重置为 Nano、ONNX Runtime GPU、FP32 与 50 ms 预算。');
    };
    el('seek').oninput = () => seek(Number(val('seek'))-1);
    el('pace').onchange = () => {
      if (playing) { pause(); start(); }
    };
    el('slow').onclick = () => {
      const values = selected.frames.map(f=>f.ms.total);
      seek(values.indexOf(Math.max(...values)));
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) pause('页面离开前台，已暂停。');
    });
    const resize = () => {
      cancelAnimationFrame(resizeToken);
      resizeToken = requestAnimationFrame(() => { if (!el('deploy').hidden) chart(); });
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el('plot'));
    else window.addEventListener('resize',resize);
    deployment();
    transfer();
  } catch (error) {
    cancelAnimationFrame(animation);
    el('deploy').hidden = el('transfer').hidden = true;
    el('fault').hidden = false;
    document.querySelector('a[href="#transfer"]').hidden = true;
  }
})();
