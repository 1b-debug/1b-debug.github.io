# 1b-debug · 机器人感知与控制 / Robotics portfolio

[中文](https://1b-debug.github.io/?lang=zh) · [English](https://1b-debug.github.io/?lang=en) · [汇入失败回放 / Merge](https://1b-debug.github.io/?lang=en&frame=31&scene=merge&condition=normal&a=O&b=F#demo) · [短片 / Video](replay.mp4) · [静帧 / Still](contact.png)

## 读图与边界

[真实序列逐帧对照 / Paired Car predictions](https://1b-debug.github.io/?road=both20&scan=40#sequence) · [双语报告与汇报 / Reports and slides](https://1b-debug.github.io/#publications)

KITTI Tracking 0010 的第 0–50 帧取自预注册案例窗口。仅导出车辆跟踪器估计，显示范围为相机右向 ±16 米、前向 0–50 米。位置按毫米舍入。各方法的历史轨迹连接各帧相机系的相对位置，不能解释为世界系运动。图中不提供原始图像、激光点、标注或位姿。

The 204 frames of predictions for sequence 0010 cover the first joint disagreement and the first 20-frame dropout. Trails show relative positions in each camera frame, rounded to millimetres, within ±16 m lateral and 0–50 m forward. The tracker can create an ID before that track matches for scoring. [Export and verification](tools/sequence.py) uses the original compressed track digests. Source data © KITTI authors, [CC BY-NC-SA 3.0](https://www.cvlibs.net/datasets/kitti/). No original sensor records or annotations included.

首屏显示 [KITTI 正式对照](data/paired.json)。按[冻结协议](https://github.com/1b-debug/robust-multisensor-tracking/blob/f60baff7aeffbafc3cfc023e30a395694d94c87e/docs/tracking-v1.md)计算车辆内部三维 HOTA。11 项退化下 QI−F 为 +0.157 点，5 个地理块的 95% 重采样区间为 [−0.204, +0.436]，7 个序列中 3 个改善。对 0010，联合退化下首次诊断分歧在帧 2，双路中断 20 帧的首个共同恢复样例从帧 20 开始，按序列、帧、目标排序。查验用旗舰仓库的结果表与协议，页面只公开统计量、来源摘要和跟踪器输出编号。

H4 是两类运动脚本上的闭环框级仿真。每个场景三个种子，O 只跑正常条件，V、F、QI 分别覆盖正常、联合退化、雷达中断、双路遮挡。共 78 条轨迹。页面按需加载并检查 SHA-256，浏览器只重绘，不运行网络或改变模型。蓝色为自车，灰色为脚本车，绿色为估计与恒速预测，橙色为规划。相机图把脚本车简化为投影矩形，显示已记录的框。雷达图显示以观测中心为原点的三维框八个顶点。没有模拟原始点数。SVG 视图无需 WebGL。

每个脚本只有一辆目标车。两组内部轨迹编号不可直接对齐。自动选择先看规划器采用的轨迹，之后依次选择已确认或首个可用轨迹。平面误差取所选轨迹相对脚本车的世界坐标距离，σ 来自位置协方差对角线。丢失和未确认轨迹也可查看。轨迹 ID、状态和关联数随方法而变。TTC 无定义时标为横线。时轴超过某组结束时刻时保留缺帧提示。

主结果为 18 组退化配对中最小分离轴间距的平均差 QI − F，实测 +0.0033 米，低于预设 +0.25 米。首个失败是 merge-101-O-normal 在 3.1 秒碰撞。另两个探索案例取首个制动场景 101 的联合退化和雷达中断。中断后第一帧为 29。时间基准为 10 Hz，视频以半速呈现。脚本少，未据此声称道路安全性。

[真实数据开发曲线](data/counts.json) 仅展示 [KITTI Tracking](https://www.cvlibs.net/datasets/kitti/) 0000 的候选计数和可见确认轨迹数。输入为正常、图像乘以 0.25、点保留概率 0.25 及二者叠加。观察数包含误报。网站不发布传感器数组、真值框或原图。KITTI 数据按原站 CC BY-NC-SA 3.0 条款使用。

## Reading the replay

The primary result uses local Car 3D HOTA. Across 11 degradations, QI−F was +0.157 points, with a five-block 95% interval of [−0.204, +0.436]. Only three of seven sequences improved. The first joint-degradation match discrepancy occurs in 0010 at frame 2. The first common 20-frame outage example starts at frame 20. Order is by sequence, frame and object. These real-data diagnostics are independent of the interactive simulation.

The [frozen simulation protocol](https://github.com/1b-debug/robust-multisensor-tracking/blob/b6116dfca1e16edfa108f288189f4d816a3c4abc/simulation/protocol.md) specifies 78 box-level runs, two scripts and three seeds. QI minus F gained 0.0033 m across 18 degraded pairs, below the 0.25 m threshold. The first failed run is merge-101-O-normal at 3.1 s. Brake/101 joint and outage links are exploratory. A single actor links the runs. Track IDs are local. Position error compares the selected estimate with that actor. Sigma is the square root of diagonal position variance. LiDAR geometry shows eight box corners, with no raw returns. Video is half speed. SVG works without WebGL. Real KITTI development counts are separate and include false positives.

## 复现 / Reproduce

Python 3.11, static HTTP, no runtime packages. Run from this directory.

```sh
python tools/verify.py
python -m http.server 8427 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8427/). Use the controls or focus the document and press Space or the arrow keys. To rebuild in a clean copy, pass the verified simulation output directory and the development study directory whose children are clean, dark, sparse and joint.

```sh
python tools/export.py MATRIX_DIRECTORY
python tools/check.py MATRIX_DIRECTORY
python tools/counts.py DEVELOPMENT_SEQUENCE_DIRECTORY
python tools/paired.py
```

The second command independently samples three frames per file with seed 10127. [Manifest](data/index.json) lists original and compact SHA-256 values. Keep data files byte-exact. A new experiment also requires updating the narrative, version links and video.

For browser checks, use Playwright CLI 0.1.26 with Edge installed. Test output is written under output/playwright. The two error-path injections intentionally trigger a digest mismatch and aborted requests. Capture writes 109 screenshots of the live BEV and state charts. FFmpeg encodes them at 5 fps, holding the last frame for a second. Copy movie031.png to contact.png for the still.

```sh
npx --yes --package @playwright/cli@0.1.26 playwright-cli open http://127.0.0.1:8427/ --browser msedge
npx --yes --package @playwright/cli@0.1.26 playwright-cli run-code --filename=tools/browser-check.js
npx --yes --package @playwright/cli@0.1.26 playwright-cli goto http://127.0.0.1:8427/
npx --yes --package @playwright/cli@0.1.26 playwright-cli run-code --filename=tools/capture.js
ffmpeg -framerate 5 -i output/playwright/movie%03d.png -vf tpad=stop_mode=clone:stop_duration=1 -c:v libx264 -pix_fmt yuv420p -preset fast -crf 17 -movflags +faststart replay.mp4
```

The paired table builder reads the sibling robust-multisensor-tracking repository's results/tracking-v1 and configs directories. It checks all 105 condition-by-sequence differences against the summary. The browser test additionally injects an invalid paired table to verify the written report remains usable.

## 来源 / Sources

2026-12-17 · [KITTI Tracking](https://www.cvlibs.net/datasets/kitti/eval_tracking.php), Geiger et al., [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Only study counts, scores and hashes are exported. No KITTI pixels, point clouds, coordinates, identities or annotation files are included. The embedded video, still and replay clips come from the project's own scripted box simulator. Their frame sources are listed in data/index.json. No third-party model is served. No additional license is granted here.

本人确定方向与验收目标，Codex 参与实现、数据导出、文字和浏览器检查。The owner set the scope and acceptance criteria. Codex assisted with implementation, data export, writing and browser checks.
