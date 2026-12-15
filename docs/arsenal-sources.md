# 靶场装备数据

[返回首页](../README.md) · [数值表](../src/gameplay/arsenal.js) · [校验测试](../tests/arsenalData.test.js)

采用《无畏契约》PC 版 13.11 的可购买装备范围，共 20 款。版本核对日期为 2026 年 12 月 15 日。近战与技能单独处理。页面直接读取本地表，离线运行时无需访问以下网站。

## 中文目录与图标

[Valorant-API](https://valorant-api.com/) 的简体中文目录已保存为[本地快照](../src/gameplay/catalogData.js)。本次版本为 13.11.00.6022148。运行 `npm run sync:catalog` 时，[更新脚本](../scripts/sync-catalog.mjs)请求 version、weapons、gear 和 agents 四个端点，按 UUID 对应装备、护甲、外观和特工，按技能槽位对应图标。日常测试和构建使用已提交的快照，不联网。更新后核对差异并运行测试。训练参数仍由项目维护。

本版的短炮和雄鹿缺少 `gridPosition`，鬼魅与追猎、飞将与莽侠的坐标分别重复。商店按用户截图排布，步枪列内的具体分类显示在详情区。20 款装备的商店图和快捷栏共用本地透明图。C、Q、E、X 的图标和顶部头像取自用户提供的《靶场视频.mp4》第 1 秒，可用 FFmpeg、libwebp 和 `node scripts/hud-art.mjs` 重新生成。被动图标来自购买页截图。三张彩色预览与外观图库共用原图。网页不请求 API 媒体文件。

## 购买页参考

[esports.gg 的实机截图](https://media.esports.gg/uploads/2026/09/warden-valorant-2.webp)来自[悍狼上线报道](https://esports.gg/guides/valorant/warden-what-we-know/)。截图用于核对分类、价格和右侧信息的位置。截图早于 13.11，对应数值以更新后的版本为准。靶场保留无限信用点、持握方向、轮廓和自定义模型选项。

当前购买页以用户提供的 900 × 506 截图为基准。[离线提取脚本](../scripts/shop-art.mjs)按每个图标的实际范围扣除背景，保留 20 款装备、护甲和技能的浅色轮廓，并单独处理两个带绿色高亮的图标。截图的分辨率决定了可还原的细节。构建时内嵌独立的 WebP 素材，游戏场景、文字和面板均由项目实时渲染。

卡片顺序由购买页控制。数值来自本地装备表，条形长度仅用于相对展示。对照图中没有装备主武器，靶场则会同时标出当前的主副装备。护甲可用靶场的无限信用点购买，技能始终已满。玩家护甲与机器人护甲分开设置。

## 基础外观与取景

默认右手的实机手持和动作见[第一人称素材核验](first-person.md)。以下记录检视、瞄准等场景继续使用的三维模型来源。三维基础外观由项目内的几何代码和材质生成。[Riot 装备页](https://playvalorant.com/en-gb/arsenal/)用于比较不同款式的侧面轮廓。第一人称的画面占比、上沿高度和明暗层次参考了 [GameLeap 实机截图](https://www.gameleap.com/articles/how-to-improve-your-aim-in-valorant-guide)、[PC Gamer 图集](https://www.pcgamer.com/valorant-guns-damage-recoil-guide/)和 [GameDaily 的悍狼展示](https://gamedaily.com/games/valorant-warden-revealed)。

本地的《靶场视频.mp4》和《无畏契约靶场实机视频.mp4》主要展示特殊外观，用于校准手持位置和透视。公开画面无法确定所有背面细节和精确尺寸，未展示的部分采用独立设计。所有款式共享一张程序生成的细纹贴图，镜片用曲面、顶点色和高光表现。基础外观无需加载外部图片或模型。

可通过[外观检查脚本](../scripts/audit/README.md#基础外观对照)对比同一机位、同一动作时刻下的两个项目版本。

## 数据来源和取舍

[VALORANT Wiki 装备目录](https://wiki.playvalorant.com/en-us/Weapons)链接到每款的独立条目。弹匣与备弹、常规装备时间、移动、倍率、分段伤害和散布主要取自这些条目。中文名称另行对照[国服社区百科](https://wiki.biligame.com/valorant/)。当页面摘要、详细表格和官方更新记录有差异时，优先采用对应版本的官方改动。

| 相关装备 | 核对依据 |
| --- | --- |
| 标配、鬼魅、狂怒、幻影 | [6.11](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-6-11/) 和 [9.10](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-9-10/) 调整了散布、弹量和距离分段。狂怒首发偏移取 0.65°。 |
| 特殊右键 | [标配](https://wiki.playvalorant.com/en-us/Classic)按剩余弹量结算齐射。[雄鹿](https://wiki.playvalorant.com/en-us/Bucky)的空爆模式将分裂前后的判定分开。 |
| 追猎 | [12.00](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-12-00/) 的弹匣为 8 发，备弹为 24 发。[13.00](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-00/) 将恢复时间调整为 0.4 秒。 |
| 蜂刺、獠犬 | [蜂刺](https://wiki.playvalorant.com/en-us/Stinger)与[獠犬](https://wiki.playvalorant.com/en-us/Bulldog)分别按四发和三发一组计算。[4.07](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-4-07/) 修改开镜过渡。[5.06](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-5-06/) 将蜂刺开镜首发偏移改为 0.35°。 |
| 短炮、雄鹿、判官 | [12.09](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-12-09/) 调整了短炮射速、雄鹿第一段伤害及三者的散布。雄鹿、判官初始偏移分别取 3° 和 2.5°。 |
| 狂徒、幻影、戍卫 | [0.50](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-0-50/) 与 [1.08](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-1-08/) 给出部分恢复时间。戍卫数据对应连续三发之后的情况。 |
| 悍狼 | [13.06](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-06/) 公布基础数值，[13.09](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-1309/) 调整前几发散布，[13.11](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-11/) 将射速提高到每秒 7 发，穿透改为高。开镜沿用[条目](https://wiki.playvalorant.com/en-us/Warden)的 100% 系数，按更新后的射速计算。 |
| 莽侠 | [条目](https://wiki.playvalorant.com/en-us/Outlaw)列出补充一发和两发的时长，表中换弹时间取完整换弹值。[13.01](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-01/) 更新了第二发的散布和恢复时间。 |
| 战神、奥丁 | [9.05](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-9-05/) 和 [9.10](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-9-10/) 给出蹲姿与移动精度调整。[战神](https://wiki.playvalorant.com/en-us/Ares)的连续散布会收窄，[奥丁](https://wiki.playvalorant.com/en-us/Odin)的常规射速会逐步增加。 |

## 后坐力和精度校准

按 PC 版更新记录核对。表里的发数按实际射击间隔计算，首发计作第 1 发。可在[校准测试](../tests/aimResponse.test.js)中复查连续输入下的结果。

| 项目 | 公开依据与本地取值 |
| --- | --- |
| 横向换向 | [11.08](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-11-08/) 给出的前期换向保护为狂徒 6 发、幻影 8 发、骇灵 5 发。狂徒、幻影、獠犬的换向概率为 10%，换向过程持续 0.6 秒。骇灵的换向过程为 0.28 秒。保护期内仍有横向偏移。 |
| 连发散布 | [6.11](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-6-11/) 中狂怒在第 5 发达到最大散布和最大上扬。[11.08](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-11-08/) 中蜂刺在第 6 发达到 1.5°。骇灵采用同版的 1.3°，[社区条目](https://wiki.playvalorant.com/en-us/Spectre)所列 1.4° 与之有出入。悍狼第 2、3 发采用 [13.09](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-1309/) 的 0.2°、0.5°。 |
| 移动和姿态 | [1.09](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-1-09/) 给出冥驹 15% 的移动误差阈值和落地后 0.225 秒的 7° 额外误差。常规阈值按 [3.0](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-3-0/) 取 27.5%。跑动上扬倍率参照 [6.11](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-6-11/)。战神的持续收窄和蹲姿修正见 [4.01](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-4-01/) 和 [9.05](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-9-05/)。 |
| 标配右键 | [2.0](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-2-0/) 的输入缓冲为 0.225 秒，散布峰值为 6°。结合[标配条目](https://wiki.playvalorant.com/en-us/Classic)，本地拟合的最快连续第三次齐射约为 5.78°。 |
| 莽侠 | [8.0](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-8-0/) 说明首发后保留开镜。[13.01](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-01/) 的首发后散布峰值为 2.25°，后坐力为 4，恢复段为 0.15 秒。结合[莽侠条目](https://wiki.playvalorant.com/en-us/Outlaw)拟合恢复起点，最快第二发约为 2.14°。 |

[后坐力曲线](../src/gameplay/recoil.js)和[动作响应](../src/viewmodel/shotMotion.js)由本项目编写。未公开的逐发上扬、横摆幅度、镜头瞬时震动、手部回弹和点射效率换算均为近似值。测试能检查公开采样点和不同帧率下的行为，无法证明完整随机分布与客户端一致。

### 手枪的镜头位移和抬手动作

在 1920 × 1080、每秒 30 帧的实机片段中跟踪固定背景，排除手部、火光和界面，测量画面中心附近的垂直位移。按水平视场角 103° 将像素换算成视角。以下时间从第一帧明显变化算起，时间分辨率约为 33 毫秒。镜头回正只表示背景回到初始位置。

| 实机片段与起点 | 单次上跳峰值 | 镜头回正 |
| --- | ---: | ---: |
| [正义](https://www.bilibili.com/video/BV1T64y1Y72a/?p=1) 14.57 秒，另见追猎介绍右侧 92.93 秒 | 51–53 像素 | 367 毫秒 |
| [追猎](https://www.bilibili.com/video/BV1W4iCBnEPx/) 左侧 89.37 秒 | 21–22 像素 | 300 毫秒 |
| [标配](https://www.bilibili.com/video/BV1JQ4y1h7q5/) 14.43 秒，右键 16.60 秒 | 9–10 像素 | 233 毫秒，右键 533 毫秒 |
| [鬼魅](https://www.bilibili.com/video/BV1Sf4y1N7Hb/) 14.80 秒 | 约 15 像素 | 233 毫秒 |
| [短炮](https://www.bilibili.com/video/BV1bQ4y1h7At/) 15.30 秒 | 约 47 像素 | 300 毫秒 |
| [狂怒](https://www.bilibili.com/video/BV1sy4y1G7Vq/) 17.00 秒，仅参考首发 | 5–6 像素 | 200 毫秒 |

手部动作单独投影。正义前端在约 67 至 100 毫秒时抬高约 22% 画面高度，随后有小幅回摆。追猎的明显变化发生得更早，靠近视点的一端向右移约 8% 画面宽度、向下移约 9% 画面高度。

游戏输入按[正义](https://wiki.playvalorant.com/en-us/Sheriff)每秒 4 发、[追猎](https://wiki.playvalorant.com/en-us/Bandit)每秒 5.1 发限制。再次触发时保留尚未消退的镜头位移和精度误差。正义连续三次的实机背景位移约为 49、57、63 像素，最后一次约 533 毫秒后回正。本地将正义的精度恢复时间从单次的 480 毫秒逐渐延长至连续输入的 535 毫秒，这是手感拟合值。追猎采用 [13.00](https://playvalorant.com/en-gb/news/game-updates/valorant-patch-notes-13-00/) 公布的 400 毫秒。旧演示仅用于观察动态，未公开的精度曲线由项目估计。

### 戍卫和幻影的声音

采用[戍卫基础外观演示](https://www.bilibili.com/video/BV1rU4y117Cg/?p=1)约 28.97、33.23、34.00 秒和[幻影基础外观演示](https://www.bilibili.com/video/BV1hZ4y1S7Gy/?p=1)约 24.92、25.29、28.75、29.18 秒的声音作对照。将多个片段的起音对齐，以前 90 毫秒的均方根电平为基准，比较不同时段的相对强度。项目取第一种合成音色，不含额外场景混响。

| 测量段 | 演示 | 修改前 | 修改后 |
| --- | ---: | ---: | ---: |
| 戍卫 220–350 毫秒的尾声 | −8.0 dB | −32.3 dB | −8.7 dB |
| 幻影 50–90 毫秒的主体 | +0.8 dB | −7.3 dB | +0.4 dB |

以上比较反映声音随时间的强弱变化。视频压缩、环境回声和播放设备仍会影响听感。项目在本地合成两种声音，每种轮换三个变体，不包含演示录音。可生成[手枪与音效对照页](../scripts/audit/README.md#手枪与音效对照)试听。

## 开镜画面与准星

- [3.03](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-3-03/) 将普通开镜准星、霰弹主准星选项和狙击镜中心点分开设置。镜框由本项目绘制，悍狼的圆镜和外围可见范围参考[实机画面](https://news.17173.com/content/09282026/175422217.shtml)。各镜框共用画面中心，完整开镜后视角已包含的后坐力不再重复计入落点。
- 在 16∶9 下，以 103° 除以标称倍率计算水平视场角，参见[视场角与灵敏度换算](https://tsuiha.com/valorant_sensi_fov/)。狂徒 1.25× 对应 82.4°，画面中心附近的物体显示为原来的约 1.436 倍。
- 用项目素材 `../media/参考素材/Riot-References/Gaia-Vandal.mp4` 的 7.000 秒画面作基准，跟踪 18 处固定背景。7.200 至 7.267 秒的 5 帧相对缩放约为 1.000、1.102、1.212、1.338、1.436。普通开镜采用约 67 毫秒的末段变焦。其他装备的抬手时长和过渡曲线仍为本地估计。

## 数值约定

- 距离分段的下界包含在该段内，每行按起始距离、头部、身体、腿部排列。多弹丸的面板伤害按单颗计。
- 时间用秒表示，散布用角度表示。移动偏移依次对应蹲移、步行、跑动和腾空。
- 组内射速与包含组间停顿的平均射速分开记录。蜂刺、獠犬的恢复值见 [2.03](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-2-03/) 和 [4.0](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-4-0/)，对应开镜连发模式。
- 公开资料只给出了部分采样点。连续动作、视角回弹、散布插值、音色和场景遮挡衰减采用本项目的近似实现。表中省略的恢复时间由本地逻辑估算。奥丁的加速时长、握持和装填动作、镜头过渡时间也由本项目调校。
