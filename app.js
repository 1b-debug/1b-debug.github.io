"use strict";
const $ = (id) => document.getElementById(id),
  p = new URLSearchParams(location.search);
const base = "https://github.com/1b-debug/",
  repo = "robust-multisensor-tracking",
  mint = "#65efc5",
  gold = "#ffb36c",
  blue = "#84c4ff",
  white = "#edf6fa",
  gray = "#a2bfc9",
  grid = "#27434f";
const projects = [
  [repo,"多传感器融合跟踪"],
  ["robotics-state-estimation","状态估计"],
  ["vehicle-path-tracking","路径跟踪与延迟补偿"],
  ["coco2017-scratch-detector","从零训练目标检测器"],
  ["mot17-kalman-tracker","遮挡与轨迹管理"],
];
$("links").innerHTML += projects.map(([id,title]) =>
  '<a href="'+base+id+'">'+title+'<span>'+id+' ↗</span></a>').join("");
const scenes = {
    merge: "车辆汇入",
    brake: "前车制动",
  },
  conditions = {
    normal: "正常",
    joint: "联合退化",
    outage: "雷达中断",
    occlusion: "双路遮挡",
  },
  methods = {
    O: "O 理想",
    V: "V 视觉",
    F: "F 固定",
    QI: "QI 自适应",
  };
const opt = (obj) =>
  Object.entries(obj)
    .map(([k, v]) => '<option value="' + k + '">' + v + "</option>")
    .join("");
const pick = (id, label, choices) =>
  "<label>" +
  label +
  '<select id="' +
  id +
  '">' +
  opt(choices) +
  "</select></label>";
const flag = (id, label) =>
  '<label><input type="checkbox" id="' + id + '">' + label + "</label>";
$("controls").innerHTML =
  pick("scene", "场景", scenes) +
  pick("seed", "种子", { 101: 101, 202: 202, 303: 303 }) +
  pick("condition", "条件", conditions) +
  pick("a", "A", methods) +
  pick("b", "B", { off: "关闭", ...methods }) +
  flag("truth", "真值") +
  flag("trail", "轨迹");
$("transport").innerHTML =
  '<button id="play"></button><button id="prev" aria-label="' +
  "上一帧" +
  '">◁</button><button id="next" aria-label="' +
  "下一帧" +
  '">▷</button><input id="seek" aria-label="' +
  "帧" +
  '" type="range" min="0" max="0"><span id="clock"></span>' +
  pick("speed", "速度", {
    0.25: "¼×",
    0.5: "½×",
    1: "1×",
    2: "2×",
  });
const defaults = {
  scene: "merge",
  seed: "101",
  condition: "normal",
  a: "O",
  b: "F",
  speed: "1",
};
for (const [k, v] of Object.entries(defaults))
  $(k).value = Array.from($(k).options).some((o) => o.value === p.get(k))
    ? p.get(k)
    : v;
for (const k of ["truth", "trail"]) $(k).checked = p.get(k) !== "0";
const fixed = (n, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : "—");
const txt = (x, y, s, c = white, anchor = "start") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  c +
  '" text-anchor="' +
  anchor +
  '">' +
  s +
  "</text>";
const path = (points, c, w = 1, dash = "") =>
  '<polyline points="' +
  points.map((v) => v.join(",")).join(" ") +
  '" fill="none" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" stroke-dasharray="' +
  dash +
  '"/>';
const dot = ([x, y], c, r = 3) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const box = (x, y, w, h, c, fill = "none") =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  fill +
  '" stroke="' +
  c +
  '" stroke-width="1.7"/>';
const range = (n) => Array.from({ length: n }, (_, i) => i);
let catalog,
  clips = [],
  frame = 0,
  max = 0,
  timer,
  generation = 0,
  angle = 0.53,
  zoom = 1,
  drag = null;
const cases = {
  impact: ["merge", "normal", "O", "F", 31],
  gain: ["brake", "joint", "F", "QI", 23],
  recovery: ["brake", "outage", "F", "QI", 29],
};
function sync() {
  const q = new URLSearchParams({ frame });
  for (const k of ["road", "scan"]) if (p.has(k)) q.set(k, p.get(k));
  if ($("trial")) q.set("trial", $("trial").value);
  else if (p.has("trial")) q.set("trial", p.get("trial"));
  if ($("mode")) {
    q.set("mode", $("mode").value);
    q.set("tick", $("countFrame").value);
  }
  for (const k of Object.keys(defaults)) q.set(k, $(k).value);
  for (const k of ["truth", "trail"]) q.set(k, +$(k).checked);
  clips.forEach((c, i) => q.set("id" + i, c.target));
  history.replaceState(null, "", "?" + q + location.hash);
}
function stop() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "播放";
}
function step(n) {
  if (!clips.length) return;
  frame = Math.max(0, Math.min(max, n));
  if (frame === max) stop();
  draw();
  sync();
}
function play() {
  if (timer) return stop();
  if (!clips.length) return;
  if (frame === max) step(0);
  $("play").textContent = "暂停";
  timer = setInterval(() => step(frame + 1), 100 / +$("speed").value);
}
$("play").onclick = play;
$("prev").onclick = () => {
  stop();
  step(frame - 1);
};
$("next").onclick = () => {
  stop();
  step(frame + 1);
};
$("seek").oninput = (e) => {
  stop();
  step(+e.target.value);
};
$("speed").onchange = () => {
  if (timer) {
    stop();
    play();
  }
  sync();
};
for (const k of ["truth", "trail"]) $(k).onchange = () => step(frame);
for (const k of ["scene", "seed", "condition", "a", "b"])
  $(k).onchange = () => load(frame);
document.querySelectorAll("[data-case]").forEach(
  (b) =>
    (b.onclick = () => {
      const [s, c, a, d, f] = cases[b.dataset.case];
      $("scene").value = s;
      $("condition").value = c;
      $("a").value = a;
      $("b").value = d;
      $("seed").value = "101";
      load(f);
    }),
);
window.onkeydown = (e) => {
  if (
    e.target.closest("button,input,select,a,summary,canvas,video") ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey
  )
    return;
  const key = { ArrowLeft: "prev", ArrowRight: "next", " ": "play" }[e.key];
  if (key) {
    e.preventDefault();
    $(key).click();
  }
};
async function fetchData(name, sha) {
  const response = await fetch("data/" + name + ".json");
  if (!response.ok) throw Error("HTTP " + response.status);
  const bytes = await response.arrayBuffer();
  if (sha && crypto.subtle) {
    const arr = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (
      Array.from(arr, (n) => n.toString(16).padStart(2, "0")).join("") !== sha
    )
      throw Error("SHA-256");
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function load(at, initial = false) {
  const token = ++generation;
  stop();
  clips = [];
  $("stage").replaceChildren();
  $("meta").replaceChildren();
  $("status").textContent = "正在加载…";
  try {
    if (!catalog) {
      catalog = await fetchData("index");
      report();
    }
    const allowOracle = $("condition").value === "normal";
    for (const id of ["a", "b"]) {
      $(id).querySelector('[value="O"]').disabled = !allowOracle;
      if (!allowOracle && $(id).value === "O")
        $(id).value = id === "a" ? "QI" : "F";
    }
    if ($("a").value === $("b").value) $("b").value = "off";
    const found = await Promise.all(
      [$("a").value, $("b").value]
        .filter((x) => x !== "off")
        .map(async (method, i) => {
          const name = [
              $("scene").value,
              $("seed").value,
              method,
              $("condition").value,
            ].join("-"),
            info = catalog.clips[name];
          const rows = await fetchData(name, info.digest);
          if (
            !rows.length ||
            rows.length !== info.n ||
            rows.some((r, j) => r.t !== j / 10)
          )
            throw Error("Frame count");
          const ids = [
            ...new Set(rows.flatMap((r) => r.tracks.map((x) => x.id))),
          ];
          const target =
            initial && ids.map(String).includes(p.get("id" + i))
              ? p.get("id" + i)
              : "auto";
          return { method, name, info, rows, target, ids };
        }),
    );
    if (token !== generation) return;
    clips = found;
    max = Math.max(...clips.map((c) => c.rows.length)) - 1;
    $("seek").max = max;
    $("stage").className = clips.length === 2 ? "double" : "";
    $("stage").innerHTML = clips
      .map(
        (c, i) =>
          '<div class="board"><div class="row"><b>' +
          methods[c.method] +
          "</b>" +
          pick("target" + i, "跟踪", {
            auto: "自动",
            ...Object.fromEntries(c.ids.map((id) => [id, "#" + id])),
          }) +
          '</div><div class="views">' +
          ["cam", "cloud", "bev", "state"]
            .map(
              (k) =>
                '<div class="view"><svg class="' +
                k +
                '" id="' +
                k +
                i +
                '" viewBox="0 0 480 244" role="img" aria-label="' +
                k +
                '"></svg>' +
                (k === "cloud"
                  ? '<div class="toolbar"><button data-op="l">↶</button><button data-op="r">↷</button><button data-op="+">+</button><button data-op="-">−</button><button data-op="reset">' +
                    "复位" +
                    "</button></div>"
                  : "") +
                "</div>",
            )
            .join("") +
          '</div><p id="stats' +
          i +
          '"></p></div>',
      )
      .join("");
    clips.forEach((c, i) => {
      const s = $("target" + i);
      s.value = c.target;
      s.onchange = () => {
        c.target = s.value;
        step(frame);
      };
      const panel = $("cloud" + i);
      panel.onpointerdown = (e) => {
        drag = e.clientX;
        panel.setPointerCapture(e.pointerId);
      };
      panel.onpointermove = (e) => {
        if (drag !== null) {
          angle += (e.clientX - drag) / 100;
          drag = e.clientX;
          draw();
        }
      };
      panel.onlostpointercapture = () => (drag = null);
    });
    document.querySelectorAll("[data-op]").forEach(
      (el) =>
        (el.onclick = () => {
          let op = el.dataset.op;
          if (op === "reset") {
            angle = 0.53;
            zoom = 1;
          } else if (op === "l" || op === "r")
            angle += op === "l" ? -0.32 : 0.32;
          else
            zoom = Math.min(
              2,
              Math.max(0.45, zoom * (op === "+" ? 1.15 : 1 / 1.15)),
            );
          draw();
        }),
    );
    $("meta").innerHTML =
      "<details><summary>" +
      "数据来源与运行摘要" +
      "</summary>" +
      clips
        .map(
          (c) =>
            "<p>" +
            c.name +
            " · " +
            c.info.n +
            " " +
            "帧" +
            "<br>SHA-256 " +
            c.info.sha +
            "</p>",
        )
        .join("") +
      '<a href="data/index.json">' +
      "版本清单" +
      "</a></details>";
    step(at);
  } catch (err) {
    if (token === generation) {
      $("status").textContent = "回放不可用，请刷新或阅读下方报告。";
      console.error(err);
    }
  }
}

function camera(r, track) {
  const [x, y, z] = r.relative,
    project = (x, y, z) => [240 + (345 * x) / z, 120 + (345 * y) / z];
  let s = box(0, 120, 480, 124, grid, "#182f39");
  for (let j = -4; j <= 4; j++)
    s += path(
      [project(j * 1.8, 1.73, 4), project(j * 1.8, 1.73, 90)],
      Math.abs(j) === 1 ? gray : grid,
      1,
      "5 4",
    );
  for (let j = 5; j < 50; j += 4)
    s += path([project(-20, 1.73, j), project(20, 1.73, j)], grid);
  if ($("truth").checked && z > 0.1) {
    const [u, v] = project(x, y, z),
      w = (345 * 1.84) / z,
      h = (345 * 1.5) / z;
    s +=
      box(u - w / 2, v - h / 2, w, h, gray, "#45646f") +
      box(u - w * 0.38, v - h * 0.38, w * 0.76, h * 0.33, gray, "#172c37");
  }
  const obs = r.obs.find((o) => o.sensor === "camera");
  if (obs) {
    const [a, b, c, d] = obs.bbox.map((n) => n * 0.75);
    s +=
      box(a, b, c - a, d - b, mint) +
      txt(
        Math.min(375, Math.max(8, a)),
        Math.max(48, b - 8),
        "Car " + fixed(obs.score),
        mint,
      );
  } else s += txt(15, 58, "无相机观测", gold);
  return (
    s +
    txt(14, 22, "01  相机 · 几何示意") +
    txt(465, 22, track ? "ID " + track.id : "ID —", mint, "end") +
    txt(
      14,
      233,
      "灰色为脚本车，绿框为相机观测",
      gray,
    )
  );
}
function cloud(r) {
  const obs = r.obs.find((o) => o.sensor === "lidar"),
    co = Math.cos(angle),
    si = Math.sin(angle);
  const project = ([x, y, z]) => [
    235 + zoom * 37 * (x * co - z * si),
    127 + zoom * 37 * (y * 0.87 + 0.42 * (x * si + z * co)),
  ];
  let s = txt(14, 22, "02  雷达 · 框几何");
  for (let j = -5; j <= 5; j++)
    for (const k of [-1, 1])
      s += path(
        (k === 1
          ? [
              [j, 0.75, -5],
              [j, 0.75, 5],
            ]
          : [
              [-5, 0.75, j],
              [5, 0.75, j],
            ]
        ).map(project),
        grid,
      );
  if (!obs)
    return (
      s + txt(240, 117, "无雷达观测", gold, "middle")
    );
  const [l, w, h] = obs.dimensions,
    pts = range(8).map((i) =>
      project([
        ((i & 1 ? 1 : -1) * w) / 2,
        ((i & 2 ? 1 : -1) * h) / 2,
        ((i & 4 ? 1 : -1) * l) / 2,
      ]),
    );
  for (let i = 0; i < 8; i++) {
    for (let bit of [1, 2, 4])
      if (!(i & bit)) s += path([pts[i], pts[i | bit]], blue, 1.8);
    s += dot(pts[i], mint);
  }
  return (
    s +
    txt(465, 22, fixed(Math.hypot(...obs.center)) + " m", blue, "end") +
    txt(
      14,
      46,
      "8 个框顶点 · 无原始点云",
      gray,
    ) +
    txt(14, 228, "q " + fixed(obs.quality), blue)
  );
}
function bev(c, r, track) {
  const [x, y, yaw] = r.ego,
    project = ([a, b]) => [85 + 9 * (a - x), 148 - 9 * b];
  let s = "";
  for (let i = -5; i < 45; i += 5) {
    s +=
      path(
        [
          [85 + i * 9, 32],
          [85 + i * 9, 212],
        ],
        grid,
      ) + txt(85 + i * 9, 232, i + "", gray, "middle");
  }
  for (let i = -5; i <= 10; i += 5)
    s +=
      path(
        [
          [22, 148 - i * 9],
          [470, 148 - i * 9],
        ],
        grid,
      ) + txt(9, 152 - i * 9, i + "", gray);
  s += path([project([x - 6, 0]), project([x + 44, 0])], gray, 1, "5 4");
  function car(a, b, l, w, rot, color) {
    const [u, v] = project([a, b]);
    return (
      '<g transform="translate(' +
      u +
      "," +
      v +
      ") rotate(" +
      (-rot * 180) / Math.PI +
      ')">' +
      box(-l * 4.5, -w * 4.5, l * 9, w * 9, color, grid) +
      path(
        [
          [-4, -4],
          [5, 0],
          [-4, 4],
        ],
        color,
        2,
      ) +
      "</g>"
    );
  }
  if ($("trail").checked) {
    const rows = c.rows.slice(Math.max(0, frame - 30), frame + 1);
    s += path(
      rows.map((v) => project(v.ego)),
      blue,
      2,
    );
    if (track)
      s += path(
        rows
          .map((v) => v.tracks.find((a) => a.id === track.id))
          .filter(Boolean)
          .map((a) => project(a.x)),
        mint,
        2,
      );
  }
  s +=
    path(r.plan.path.map(project), gold, 2.6) +
    car(
      x + 1.35 * Math.cos(yaw),
      y + 1.35 * Math.sin(yaw),
      4.3,
      1.84,
      yaw,
      blue,
    );
  if ($("truth").checked) s += car(...r.actor.slice(0, 2), 4, 1.84, 0, gray);
  if (track)
    s +=
      dot(project(track.x), mint, 4) +
      path([project(track.x), project(track.next)], mint, 2.8, "4 2") +
      dot(project(track.next), mint);
  return (
    s +
    txt(
      14,
      22,
      "03  俯视 · 前向 → 左向 ↑ (m)",
    ) +
    txt(
      465,
      22,
      r.plan.risk ? "风险 #" + r.plan.risk.id : "风险 —",
      gold,
      "end",
    ) +
    txt(200, 199, "自车", blue) +
    txt(258, 199, "规划", gold) +
    txt(315, 199, "估计 / 1 秒预测", mint)
  );
}
function state(c, r, track) {
  const gap = c.rows.map((a) => a.separation),
    low = Math.min(...gap, 0),
    hi = Math.max(...gap, 1);
  const point = (g, i) => [
    30 + (i * 433) / (c.rows.length - 1),
    167 - (74 * (g - low)) / (hi - low),
  ];
  const error = track
    ? Math.hypot(r.actor[0] - track.x[0], r.actor[1] - track.x[1])
    : null;
  let s =
    txt(14, 22, "04  状态 · 间距曲线 (m)") +
    txt(
      466,
      22,
      fixed(r.separation) + " m",
      r.separation <= 0 ? gold : mint,
      "end",
    );
  for (const j of [hi, 0])
    s +=
      path([point(j, 0), point(j, gap.length - 1)], grid) +
      txt(4, point(j, 0)[1] + 3, fixed(j, 0), gray);
  s +=
    path(gap.map(point), gray, 1) +
    path(gap.slice(0, frame + 1).map(point), mint, 2) +
    dot(point(r.separation, frame), gold, 4);
  const v = track?.variance;
  s +=
    txt(14, 49, "平面误差 " + fixed(error) + " m", mint) +
    txt(
      465,
      49,
      "σx / σy  " +
        fixed(v && Math.sqrt(v[0])) +
        " / " +
        fixed(v && Math.sqrt(v[1])) +
        " m",
      gray,
      "end",
    );
  return (
    s +
    txt(30, 188, "0 s", gray) +
    txt(462, 188, fixed(c.rows.at(-1).t, 1) + " s", gray, "end") +
    txt(14, 213, "自车 " + fixed(r.ego[3]) + " m/s", blue) +
    txt(
      465,
      213,
      "目标车速 " + fixed(r.plan.speed) + " m/s",
      gold,
      "end",
    ) +
    txt(14, 236, "TTC " + fixed(r.ttc) + " s", gray) +
    txt(
      465,
      236,
      "加速度指令 " + fixed(r.plan.accel) + " m/s²",
      white,
      "end",
    )
  );
}
function draw() {
  $("clock").textContent =
    "#" + frame + " / " + max + " · " + fixed(frame / 10, 1) + " s";
  $("seek").value = frame;
  const label = {
    joint: "1.0–4.0 秒联合噪声与丢包",
    outage: "1.4–2.9 秒雷达中断",
    occlusion: "1.4–2.4 秒双路遮挡",
    normal: "正常条件",
  };
  $("status").textContent =
    label[$("condition").value] +
    " · " +
    clips
      .map((c) => c.method + " " + fixed(c.rows[frame]?.separation) + " m")
      .join("   /   ");
  clips.forEach((c, i) => {
    const r = c.rows[frame],
      missing = txt(
        240,
        120,
        "已结束 · 无此帧",
        gray,
        "middle",
      );
    const track =
      r &&
      (c.target === "auto"
        ? r.tracks.find((a) => a.id === r.plan.risk?.id) ||
          r.tracks.find((a) => a.state === "confirmed") ||
          r.tracks[0]
        : r.tracks.find((a) => a.id === +c.target));
    for (const [j, k] of ["cam", "cloud", "bev", "state"].entries())
      $(k + i).innerHTML = !r
        ? missing
        : [
            () => camera(r, track),
            () => cloud(r),
            () => bev(c, r, track),
            () => state(c, r, track),
          ][j]();
    const q = (s) => fixed(r.obs.find((o) => o.sensor === s)?.quality);
    $("stats" + i).textContent =
      (r
        ? "当前帧 " +
          (track
            ? "#" +
              track.id +
              " · " +
              ({confirmed:"已确认",tentative:"待确认",lost:"丢失",oracle:"理想"}[track.state] || track.state) +
              " · " +
              (c.method === "O"
                ? "精确状态"
                : "关联 " + track.links.length)
            : "无对应轨迹") +
          " · q(C/L) " +
          q("camera") +
          " / " +
          q("lidar") +
          " · " +
          "累计最小 " +
          fixed(
            Math.min(...c.rows.slice(0, frame + 1).map((v) => v.separation)),
          ) +
          " m · "
        : "") +
      "全程最小 " +
      fixed(c.info.min_separation) +
      " m" +
      (c.info.collision ? " · 碰撞" : "");
  });
}
function report() {
  const rows = [];
  for (const scene of Object.keys(scenes))
    for (const seed of [101, 202, 303])
      for (const condition of Object.keys(conditions)) {
        const [f, q] = ["F", "QI"].map(
          (m) =>
            catalog.clips[[scene, seed, m, condition].join("-")].min_separation,
        );
        rows.push({ scene, seed, condition, f, q, d: q - f });
      }
  const bad = rows.filter((r) => r.condition !== "normal"),
    limit = Math.max(0.5, ...bad.map((r) => Math.abs(r.d))),
    x = (d) => 170 + (145 * d) / limit;
  $("dots").innerHTML =
    path(
      [
        [25, 62],
        [315, 62],
      ],
      gray,
    ) +
    path(
      [
        [170, 1],
        [170, 62],
      ],
      gray,
    ) +
    path(
      [
        [x(0.25), 1],
        [x(0.25), 62],
      ],
      gold,
      1,
      "4 2",
    ) +
    txt(170, 81, "0", white, "middle") +
    txt(x(0.25), 81, "+.25", gold) +
    txt(25, 81, fixed(-limit), gray, "middle") +
    txt(315, 81, fixed(limit), gray, "middle") +
    bad
      .map((r, i) =>
        dot([x(r.d), 8 + (i % 6) * 9], r.d >= 0 ? mint : gold, 3.5),
      )
      .join("");
  $("pairs").innerHTML =
    "<table><tr><th>" +
    "场景" +
    "</th><th>F</th><th>QI</th><th>Δ</th></tr>" +
    rows
      .map(
        (r) =>
          "<tr><td>" +
          scenes[r.scene] +
          " " +
          r.seed +
          " · " +
          conditions[r.condition] +
          "</td><td>" +
          fixed(r.f, 3) +
          "</td><td>" +
          fixed(r.q, 3) +
          "</td><td>" +
          fixed(r.d, 3) +
          "</td></tr>",
      )
      .join("") +
    "</table>";
  document.querySelector(".code").href =
    base + repo + "/blob/" + catalog.commits[repo] + "/simulation/protocol.md";
}
const firstReplay = load(
  p.has("frame") ? Math.max(0, parseInt(p.get("frame")) || 0) : 31,
  true,
);
