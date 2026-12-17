"use strict";
const firstCounts = (async () => {
  const labels = {
    clean: t("正常", "Clean"),
    dark: t("低照度", "Dark"),
    sparse: t("雷达稀疏", "Sparse"),
    joint: t("联合退化", "Combined"),
  };
  const titles = [
    t("相机候选", "Camera candidates"),
    t("雷达候选", "LiDAR candidates"),
    t("可见确认轨迹", "Visible confirmed tracks"),
  ];
  const tools = $("countTools");
  try {
    const { series } = await fetchData("counts");
    tools.innerHTML =
      pick("mode", t("输入", "Input"), labels) +
      '<input id="countFrame" type="range" min="0" max="153" aria-label="KITTI 0000"><output id="countLabel"></output>';
    const mode = $("mode"),
      cursor = $("countFrame");
    mode.value = Object.hasOwn(labels, p.get("mode")) ? p.get("mode") : "joint";
    cursor.value = p.get("tick") || "60";
    const update = () => {
      const j = +cursor.value;
      $("countLabel").textContent = "#" + j + " · " + fixed(j / 10, 1) + " s";
      $("countCharts").innerHTML = titles
        .map((title, k) => {
          const raw = series[mode.value],
            a = k === 2 ? raw.F.values : series.clean.F.values,
            b = raw.QI.values;
          const hi = Math.max(
            ...Object.values(series).flatMap((x) =>
              [x.F, x.QI].flatMap((m) => m.values.map((v) => v[k])),
            ),
            1,
          );
          const point = (v, i) => [
            22 + (302 * i) / 153,
            143 - (v[k] / hi) * 83,
          ];
          const left = k === 2 ? "F" : labels.clean,
            right = k === 2 ? "QI" : labels[mode.value];
          const selected = point(b[j], j);
          return (
            '<svg viewBox="0 0 340 170" role="img" aria-label="' +
            title +
            '">' +
            txt(13, 22, title) +
            txt(13, 44, left + "  " + a[j][k], gold) +
            txt(325, 44, right + "  " + b[j][k], mint, "end") +
            txt(3, 65, hi, gray) +
            txt(3, 145, 0, gray) +
            path(
              [
                [22, 60],
                [22, 143],
                [324, 143],
              ],
              grid,
            ) +
            path(a.map(point), gold, 1.3) +
            path(b.map(point), mint, 1.6) +
            path(
              [
                [selected[0], 57],
                [selected[0], 145],
              ],
              white,
            ) +
            dot(selected, white) +
            txt(22, 160, "0 s", gray) +
            txt(324, 160, "15.3 s", gray, "end") +
            "</svg>"
          );
        })
        .join("");
      if (clips.length) sync();
    };
    mode.onchange = cursor.oninput = update;
    update();
  } catch (error) {
    tools.textContent = t("计数不可用。", "Counts unavailable.");
    console.error(error);
  }
})();
