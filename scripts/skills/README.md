# V19 技能校准与复查

[官方技能页](https://playvalorant.com/en-us/agents/jett/)提供以下四段演示。每段从第 0 帧开始，分别按原视频时间戳计算相邻帧的画面变化。总计 1,193 帧。下表选取便于看清动作的区间。原片没有显示按键时刻，不能直接读出输入延迟。

| 参考演示 | 帧数 / 帧率 | 画面观察 | 项目处理 |
| --- | --- | --- | --- |
| [瞬云](https://cmsassets.rgpub.io/sanity/files/dsfx7636/game_data/3353597819f0c032d56ff947d9762368b4ee6c6b.mp4?accountingTag=VAL) | 312 / 30 | 第 25 帧附近看雾球展开，第 131 帧附近看第二次引导 | 0.15 秒后离手，手腕保留引导姿势。接触场景后 0.6 秒展开，展开计入总共 2.5 秒的烟幕时间。 |
| [凌空](https://cmsassets.rgpub.io/sanity/files/dsfx7636/game_data/4cbc968f05713579aae9464c5a16dc3f6863f943.mp4?accountingTag=VAL) | 73 / 30 | 第 18–30 帧看手臂交叉与背景下移 | 起势 0.045 秒，按下后约 0.54 秒到达最高点，无遮挡时净上升约 5 米。 |
| [逐风](https://cmsassets.rgpub.io/sanity/files/dsfx7636/game_data/ec6b3cf1f8ac09d597b0193de1d7bb81335b40e4.mp4?accountingTag=VAL) | 563 / 60 | 第 88–104 帧观察风迹起始，比较第 162–188 和 373–398 帧的前冲与侧移 | 准备 1 秒，在随后 7.5 秒内再次按下触发冲刺。无遮挡时用 0.23 秒移动约 11 米，手部在触发后 0.43 秒回稳。 |
| [飓刃](https://cmsassets.rgpub.io/sanity/files/dsfx7636/game_data/667770571300e065b332617e5c8f2e009ed88928.mp4?accountingTag=VAL) | 245 / 30 | 第 4–14 帧看右掌起转，第 16–23 帧看左臂横扫，第 24–37 帧看交腕和回稳 | 首次唤出 1.02 秒，重新唤出 0.5 秒。单发间隔 0.167 秒，齐发动作 0.43 秒。 |

[7.04 版本说明](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-7-04/)记录逐风准备时间、可用窗口与瞬云时长。动作分段另参考[公开参数](https://valorant.gs/agents/jett/)、[逐风资料](https://wiki.playvalorant.com/en-us/Tailwind)和[凌空资料](https://wiki.playvalorant.com/en-us/Updraft)。画面中的风迹、实际位移与恢复姿势持续时间不同。表中项目数值是本次的实现选择，尤其是位移距离、输入缓冲和镜头曲线，无法据此证明与某一版本客户端逐帧一致。四段音轨没有可用的技能声音，项目声音由程序合成。

## 查看本版

打开 `../media/技能回放/动作回放.html`。选择片段或动作节点，按左右方向键逐帧移动，空格切换播放。页面内嵌本项目的 60 帧预览，只有打开官方链接才需要联网。下表为项目视频全局帧号，与上表的原片帧号相互独立。

| 片段 | 帧号 | 关键节点 |
| --- | --- | --- |
| 瞬云 | 0–239 | 24 起手，33 离手，62 松开，72 接触，108 展开，222 消散 |
| 凌空 | 240–431 | 280 起势，283 上升，313 最高点，369 松开空格，400 落地 |
| 逐风 | 432–1223 | 450 准备，510 就绪，960 超时。1000 重新准备，1080 左冲，1098 再次准备，1161 右冲 |
| 双向连招 | 1224–1559 | 1230 准备，1308 按 E，1311 按 Q，1386 落地。1395 准备，1473 按 Q，1476 按 E，1548 落地 |
| 飓刃 | 1560–1847 | 1581 唤出，1594 右掌起转，1613 左手扫入，1635 交腕，1653 回稳，1669 单发，1696 击破，1740 齐发，1746 双臂交叉，1766 开始切回 |
| 旋转跳 | 1848–1997 | 1888 起跳，1903 转过 90°，1918 转过 180°，1929 落地 |
| 蹲跳上箱 | 1998–2219 | 2038 起跳，2058 最高点，2079 落地。2143 再起跳，2152 收腿，2163 最高点，2172 落在箱顶，2200 站起 |
| 八向冲刺 | 2220–3083 | 从前方开始顺时针，每段 108 帧。第 2294 帧首次冲刺，之后依次右前、右、右后、后、左后、左、左前 |
| 侧面练习 | 3084–3563 | 3120 命中“开始”，3164 右移，3324 向前，3504 转向靶区 |

逐风原片有前冲与侧冲。项目用自制手部姿态补足后撤和斜向，再按输入方向连续过渡。场景透视、采光和材质另参考本地 `../media/参考素材/无畏契约靶场实机视频.mp4`。侧面练习按实际命中坐标启动 100 靶计时，走到右侧后转向。

预览使用固定输入和镜头，按片段重置场景。组合片段用来检查本项目动作衔接。预览共用游戏的运动、技能、手部与特效代码，使用简化状态提示和单独混音。浏览器帧率、音频延迟和鼠标输入会影响实际体验。

## 复算原片数据

源码包不含官方视频。若已取得上述四份参考视频，按表格顺序将它们放入同一文件夹，依次命名为 `CLOUDBURST.mp4`、`UPDRAFT.mp4`、`TAILWIND.mp4`、`BLADE-STORM.mp4`。在源码根目录使用 Python 3、NumPy、FFmpeg 和 ffprobe 运行以下命令，输出到新的文件夹。

```sh
python scripts/skills/analyze.py /path/to/clips /path/to/results
```

[data/](data/) 保存四段演示的测量结果。CSV 的 frame 为原片帧号，t 为时间戳（秒）。将每帧按面积采样至 320 × 180，delta 为全画面 RGB 通道相邻帧绝对差均值。world、periphery、bottom 分别取中上部、左边缘与下部横带。cyan 记录亮青色像素数量。背景、切镜和界面都会影响读数，这些数据只用于定位变化区间。

## 重新生成项目预览

在源码根目录运行 `npm ci`，再运行 `node scripts/skills/render.mjs`。在支持 WebGL 2 的桌面浏览器中打开终端打印的本机地址一次。显示渲染完成后停止服务。将下方 FRAMES 设为终端打印的输出目录，生成的 MP4 和 HTML 存放在仓库旁的 `../media/技能回放/` 目录。

```sh
FRAMES=/path/to/frames
mkdir -p ../media/技能回放
node scripts/skills/audio.mjs "$FRAMES/skills.f32"
ffmpeg -framerate 60 -i "$FRAMES/%04d.jpg" -f f32le -ar 32000 -ac 2 -i "$FRAMES/skills.f32" \
  -vf 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p' \
  -c:v libx264 -preset fast -crf 16 -g 30 -color_range tv -colorspace bt709 -color_trc bt709 \
  -color_primaries bt709 -c:a aac -b:a 192k -ar 48000 -movflags +faststart ../media/技能回放/动作预览.mp4
node scripts/skills/review.mjs
```
