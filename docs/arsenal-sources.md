# 靶场装备数据

[返回首页](../README.md) · [数值表](../src/gameplay/arsenal.js) · [校验测试](../tests/arsenalData.test.js)

采用《无畏契约》PC 版 13.11 的可购买装备范围，共 20 款。版本核对日期为 2026 年 12 月 15 日。近战与技能单独处理。页面直接读取本地表，离线运行时无需访问以下网站。

## 购买页参考

[esports.gg 的实机截图](https://media.esports.gg/uploads/2026/09/warden-valorant-2.webp)来自[悍狼上线报道](https://esports.gg/guides/valorant/warden-what-we-know/)。截图用于核对分类、价格和右侧信息的位置。截图早于 13.11，对应数值以更新后的版本为准。靶场保留无限信用点、持握方向、轮廓和自定义模型选项。界面、剪影和深灰色基础模型均为独立设计，未嵌入截图或官方模型。

## 数据来源和取舍

[VALORANT Wiki 装备目录](https://wiki.playvalorant.com/en-us/Weapons)链接到每款的独立条目。价格、弹匣与备弹、常规装备时间、移动、倍率、分段伤害和散布主要取自这些条目。中文名称对照[国服社区百科](https://wiki.biligame.com/valorant/)。当页面摘要、详细表格和官方更新记录有差异时，优先采用对应版本的官方改动。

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

## 数值约定

- 距离分段的下界包含在该段内，每行按起始距离、头部、身体、腿部排列。多弹丸的面板伤害按单颗计。
- 时间用秒表示，散布用角度表示。移动偏移依次对应蹲移、步行、跑动和腾空。
- 组内射速与包含组间停顿的平均射速分开记录。蜂刺、獠犬的恢复值见 [2.03](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-2-03/) 和 [4.0](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-4-0/)，对应开镜连发模式。
- 公开资料只给出了部分采样点。连续动作、视角回弹、散布插值、音色和场景遮挡衰减采用本项目的近似实现。表中省略的恢复时间由本地逻辑估算。奥丁的加速时长、握持和装填动作、镜头过渡时间也由本项目调校。
