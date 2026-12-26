# 1b-debug · 移动机器人感知与控制

[定位误差实验台](https://1b-debug.github.io/localization/) 提供 32 组条件、9 种方法与两段中文仿真视频。数据来自状态估计 formal02 的首个种子 8201。页面按保存的轨迹计算误差，未在浏览器中重新运行估计器。坐标为米，采样周期 0.1 秒。复核数据可执行 `node localization/verify.cjs`。[研究稿与复算](https://github.com/1b-debug/robotics-state-estimation/tree/v1.2.0/docs/study) 给出全样本统计和失败分母。

[中文首页](https://1b-debug.github.io/) · [八项在线实验](https://1b-debug.github.io/lab/) · [真实序列逐帧对照](https://1b-debug.github.io/?road=both20&scan=40#sequence) · [汇入失败回放](https://1b-debug.github.io/?frame=31&scene=merge&condition=normal&a=O&b=F#demo) · [技术报告](https://1b-debug.github.io/#publications)

## 仿真导航与在线实验

首页展示 Rover-01 在 M01 办公室的[三条真值轨迹](data/m01.json)。正式运行版本 b10bee0，种子 101，起点 (−2.5, 0)，目标 (2.4, 0)。横纵坐标单位为米，偏航角为弧度，按客户端仿真秒插值，偏航角按最短方向插值。客户端时钟滞后影响第一、第三次时长，前两次从发送目标起均约 11.71 秒。两条 MPPI 轨迹到达，DWB 未确认到达。仅限单组对照。机器人为示意，墙体截低显示。与导航仓库并列检出后执行 `python tools/navigation.py` 从[公开记录](https://github.com/1b-debug/autonomous-robot-navigation/blob/v1.0.0/media/replay.json)重建。办公家具高度沿用原场景，导出时逐项核对平面几何。

拖动旋转，滚轮或加减按钮缩放。聚焦三维视图后方向键旋转，加减键缩放，空格播放或暂停。系统开启减少动态效果时默认暂停。无 WebGL 可用二维回放。在线实验在浏览器本地计算，与仿真回放、KITTI 离线结果分开。

## 读图与边界

KITTI Tracking 0010 的第 0–50 帧取自预注册案例窗口。仅导出车辆跟踪器估计，显示范围为相机右向 ±16 米、前向 0–50 米。位置按毫米舍入。各方法的历史轨迹连接各帧相机系的相对位置，不能解释为世界系运动。图中不提供原始图像、激光点、标注或位姿。

两个案例、每例两种方法，共 204 个方法帧。跟踪器可能在首次匹配计分之前已分配编号。[导出脚本](tools/sequence.py)核验原始压缩文件摘要。

研究方向板块显示 [KITTI 正式对照](data/paired.json)。按[冻结协议](https://github.com/1b-debug/robust-multisensor-tracking/blob/v1.1.0/docs/tracking-v1.md)计算车辆内部三维 HOTA。11 项退化下 QI−F 为 +0.157 点，5 个地理块的 95% 重采样区间为 [−0.204, +0.436]，7 个序列中 3 个改善。对 0010，联合退化下首次诊断分歧在帧 2，双路中断 20 帧的首个共同恢复样例从帧 20 开始，按序列、帧、目标排序。查验用融合仓库的结果表与协议，页面只公开统计量、来源摘要和跟踪器输出编号。

H4 是两类运动脚本上的闭环框级仿真。每个场景三个种子，O 只跑正常条件，V、F、QI 分别覆盖正常、联合退化、雷达中断、双路遮挡。共 78 条轨迹。页面按需加载并检查 SHA-256，浏览器只重绘，不运行网络或改变模型。蓝色为自车，灰色为脚本车，绿色为估计与恒速预测，橙色为规划。相机图把脚本车简化为投影矩形，显示已记录的框。雷达图显示以观测中心为原点的三维框八个顶点。没有模拟原始点数。SVG 视图无需 WebGL。

每个脚本只有一辆目标车。两组内部轨迹编号不可直接对齐。自动选择先看规划器采用的轨迹，之后依次选择已确认或首个可用轨迹。平面误差取所选轨迹相对脚本车的世界坐标距离，σ 来自位置协方差对角线。丢失和未确认轨迹也可查看。轨迹 ID、状态和关联数随方法而变。TTC 无定义时标为横线。时轴超过某组结束时刻时保留缺帧提示。

主结果为 18 组退化配对中最小分离轴间距的平均差 QI − F，实测 +0.0033 米，低于预设 +0.25 米。首个失败是 merge-101-O-normal 在 3.1 秒碰撞。另两个探索案例取首个制动场景 101 的联合退化和雷达中断。中断后第一帧为 29。时间基准为 10 Hz，视频以半速呈现。脚本少，未据此声称道路安全性。

[真实数据开发曲线](data/counts.json) 仅展示 [KITTI Tracking](https://www.cvlibs.net/datasets/kitti/) 0000 的候选计数和可见确认轨迹数。输入为正常、图像乘以 0.25、点保留概率 0.25 及二者叠加。观察数包含误报。网站不发布传感器数组、真值框或原图。KITTI 数据按原站 CC BY-NC-SA 3.0 条款使用。

[闭环短片](replay.mp4)和[碰撞静帧](contact.png)均来自自有脚本框级仿真，来源见[清单](data/index.json)。焦点在文档正文时左右键逐帧，空格播放。图中回放均为静态站点的前端绘制，帧率不能用于推断 ROS 性能。

## [项目演示与下载](https://1b-debug.github.io/#projectMaterials)

以下是 1b-debug 的演示副本，按原文件提供下载。来源、复核命令、摘要和适用许可见各仓的版本记录。视频展示仿真或已定稿的统计结果，未附原始数据集或模型权重。

|演示|来源仓及版本记录|仓内文件|
|---|---|---|
|[室内导航](media/navigation.mp4)|[autonomous-robot-navigation](https://github.com/1b-debug/autonomous-robot-navigation/blob/v1.0.0/CHANGELOG.md)|`media/demo.mp4`|
|[融合与三维跟踪](media/fusion.mp4)|[robust-multisensor-tracking](https://github.com/1b-debug/robust-multisensor-tracking/blob/v1.1.0/CHANGELOG.md)|`talk/fusion.mp4`|
|[观测噪声与状态估计](media/estimation.mp4)|[robotics-state-estimation](https://github.com/1b-debug/robotics-state-estimation/blob/v1.1.0/CHANGELOG.md)|`results/demo.mp4`|
|[车辆路径跟踪](media/vehicle.webm)|[vehicle-path-tracking](https://github.com/1b-debug/vehicle-path-tracking/blob/v1.1.0/CHANGELOG.md)|`results/vehicle.webm`|
|[小目标检测](media/detection.mp4)|[coco2017-scratch-detector](https://github.com/1b-debug/coco2017-scratch-detector/blob/v1.1.0/CHANGELOG.md)|`results/demo.mp4`|
|[遮挡与轨迹恢复](media/recovery.mp4)|[mot17-kalman-tracker](https://github.com/1b-debug/mot17-kalman-tracker/blob/v1.1.0/CHANGELOG.md)|`results/recovery.mp4`|

将导航仓库的 v1.0.0、其余五个仓库的 v1.1.0 与网站仓库放在同一父目录，执行 `python tools/materials.py` 核对文件与链接。安装 Edge 和可由 Node.js 加载的 playwright-core 后，执行 `node tools/run.cjs materials` 检查延迟加载、连续加速播放和下载。

## 复现

Python 3.11 或更高版本直接运行以下命令，打开[本机页面](http://127.0.0.1:8427/)。

```sh
python tools/verify.py
node lab/numeric.test.cjs
python -m http.server 8427 --bind 127.0.0.1
```

浏览器回归需要 Edge 和可由 Node 解析的 playwright-core。以下命令依次运行，每项站点测试自行启动本机服务，截图写入 output/。回归用例包含故意损坏摘要、断网和表格解析失败的检查。

```sh
node lab/browser.test.cjs
node tools/run.cjs navigation
node tools/run.cjs browser-check
node tools/run.cjs capture
ffmpeg -framerate 5 -i output/playwright/movie%03d.png -vf tpad=stop_mode=clone:stop_duration=1 -c:v libx264 -pix_fmt yuv420p -preset fast -crf 17 -movflags +faststart replay.mp4
```

录制脚本生成 109 张视图，编码后保留末帧一秒。将 movie031.png 复制为 contact.png。若有原始实验目录，可以在干净副本中重建数据。保留 JSON 原始字节以验证摘要。

```sh
python tools/navigation.py
python tools/export.py MATRIX_DIRECTORY
python tools/check.py MATRIX_DIRECTORY
python tools/counts.py DEVELOPMENT_SEQUENCE_DIRECTORY
python tools/paired.py
```

独立校验以种子 10127 每文件抽三帧。开发序列目录下应有 clean、dark、sparse 和 joint。配对表从同级 robust-multisensor-tracking 的 results/tracking-v1 和 configs 读取，逐一核对 105 个差值。更新实验后应同步更新结论、摘要、链接和视频。

## 来源

[KITTI Tracking](https://www.cvlibs.net/datasets/kitti/eval_tracking.php)，Geiger 等，[CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。仅提供衍生预测、计数、分数与摘要。本站未分发第三方模型，未额外授予许可。
