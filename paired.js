"use strict";
const firstScores = (async () => {
  const labels = {
    primary: "11 项平均",
    clean: "正常",
    dark: "亮度 × 0.25",
    half: "点云保留 50%",
    sparse: "点云保留 25%",
    joint: "联合退化",
    occlusion: "图像遮挡",
  };
  for (const [sensor, label] of Object.entries({
    camera: "相机",
    lidar: "雷达",
    both: "双路",
  })) {
    for (const n of [5, 10, 20])
      labels[sensor + n] = label + "中断 " + n / 10 + " s";
  }
  try {
    const { hota, primary } = await fetchData(
      "paired",
      "52a6fc447228ad499b6978324d2cfa975f66ffdc3083549fa4c313195e8d3c3c",
    );
    const seqs = Object.keys(hota).sort(),
      keys = ["F", "Q", "I", "QI"];
    const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
    const values = (seq, mode) => {
      const selected = mode === "primary" ? primary : [mode];
      const scores = keys.map((m) =>
        mean(selected.map((c) => hota[seq][c][m])),
      );
      return scores.concat(scores[3] - scores[0]);
    };
    const signed = (v) => (v > 0 ? "+" : "") + fixed(v, 3);
    $("primary").innerHTML =
      path(
        [
          [0, 64],
          [340, 64],
        ],
        gray,
      ) +
      seqs
        .map((seq, i) => {
          const d = values(seq, "primary")[4],
            x = 25 + 48 * i,
            y = 64 - 36 * d,
            color = d > 0 ? mint : gold;
          return (
            path(
              [
                [x, 64],
                [x, y],
              ],
              color,
              13,
            ) +
            txt(x, d > 0 ? y - 6 : y + 13, signed(d), color, "middle") +
            txt(x, 110, seq, white, "middle")
          );
        })
        .join("");
    $("trialTools").innerHTML = pick("trial", "条件", labels);
    const trial = $("trial");
    trial.value = Object.hasOwn(labels, p.get("trial"))
      ? p.get("trial")
      : "primary";
    const render = () => {
      const rows = seqs.map((seq) => values(seq, trial.value));
      rows.push(rows[0].map((_, j) => mean(rows.map((row) => row[j]))));
      $("trialTable").innerHTML =
        "<table><thead><tr><th>" +
        "序列" +
        "</th><th>F</th><th>Q</th><th>I</th><th>QI</th><th>QI − F</th></tr></thead><tbody>" +
        rows
          .map(
            (row, i) =>
              "<tr><td>" +
              (seqs[i] || "平均") +
              "</td>" +
              row
                .slice(0, 4)
                .map((v) => "<td>" + fixed(v) + "</td>")
                .join("") +
              '<td class="' +
              (row[4] > 0 ? "positive" : "negative") +
              '">' +
              signed(row[4]) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>";
      if (clips.length) sync();
    };
    trial.onchange = render;
    render();
  } catch (e) {
    $("trialTools").textContent = "序列表加载失败，请查看下方数据文件。";
    console.error(e);
  }
})();

// Layout above the replay changes when the paired table arrives.
const entry = location.hash;
if (entry) {
  Promise.allSettled([
    firstReplay,
    firstCounts,
    firstScores,
    document.fonts.ready,
  ]).then(() => {
    if (location.hash === entry)
      $(entry.slice(1))?.scrollIntoView({ behavior: "instant" });
  });
}
