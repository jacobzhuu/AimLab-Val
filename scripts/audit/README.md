# 第一人称视图的逐帧检查

## 狙击枪与机枪对照

运行 `node scripts/audit/feedback.mjs --long`，脚本将 Git 中的 `2c1c8e0` 与当前工作区一起打包到 `../media/狙击枪与机枪对照.html`。在支持 WebGL 2 的浏览器中打开，切换开镜、连续点射或持续开火，拖动进度或选择四分之一速度。下方可单独试听两版声音。测量方法和视频时间点见 [long-feedback.md](../../docs/long-feedback.md)。

## 手枪与音效对照

在包含 `97f744c` 历史的仓库根目录运行 `node scripts/audit/feedback.mjs`。脚本直接从 Git 读取该版本的相关模块，在 `../media/手枪与音效对照.html` 生成离线对照页，不切换工作区。用支持 WebGL 2 的浏览器打开，左右画面共用机位与场景，可切换六款手枪、调整连续输入间隔、慢放和拖动时间。音效按钮先播放一次，再连续播放三次。

## 购买界面

商店使用由用户截图提取的透明 WebP，与第一人称模型分开维护。日常开发直接运行 `npm run build`。重新提取时安装 libwebp 的 `dwebp` 和 `cwebp`，在仓库根目录运行 `node scripts/shop-art.mjs`。默认读取 `../media/参考素材/购买界面.webp`，也可传入同一原图的实际路径。脚本会先校验原图，再更新 `src/art/shop/`。

## 基础外观对照

1. 修改外观前，在仓库根目录运行 `node scripts/audit/render.mjs --shells`，用支持 WebGL 2 的浏览器打开终端输出的本机地址。页面提示检查完成后，记录截图目录为 `BEFORE`，按 Ctrl+C 停止服务。
2. 修改后用同一浏览器重复操作，记录目录为 `AFTER`。采样顺序跟随装备表，两个版本的顺序应一致。每组包含 20 张手持图和 20 张检视图，编号分别从 0 和 100 起，分辨率均为 1600 × 900。检视进度固定为 31%。
3. 运行 `node scripts/audit/shell-report.mjs "$BEFORE" "$AFTER"`，打开 `../media/基础外观对照.html`。左右方向键切换款式，局部视图放大原图右下的 800 × 480 区域。页面内嵌两组截图，离线可用。

## V17 八图对照

运行 `node scripts/audit/render.mjs --looks`。用支持 WebGL 2 的浏览器打开打印出的本机网址一次。页面完成 30 帧采样后，复制命令行中输出的临时目录路径并按 Ctrl+C 停止服务。采样包含 1600 × 900 的手持、检视、居中视图、18 帧切出序列与 4 张原生比例菜单图。旧版没有斜视图，旧侧视图用于两个视角的对照。

将两个版本的截图目录分别设为 BEFORE 和 AFTER，运行 `node scripts/audit/appearance.mjs "$BEFORE" "$AFTER" 117`。脚本读取 `../media/参考素材/外观参考/` 中的八张上传图，将图片和实机截图嵌入 `../media/外观对照.html`。117 对应 60 Hz 下切出后第 17 个时间步，选取依据为双刃位置，原图没有附带时间戳。

## V16 材质截图

打开 `../media/材质对照.html`，选择待机、检视或翻面，放大检查同阶段的表面细节。五组图左侧取自 `../media/参考素材/Riot-References/` 中的两段演示，中间取自 V14 预览，右侧是当前游戏的离屏渲染。V15 沿用了 V14 这两套装备的材质。原片与项目的持握位置、投影和环境光有差异。

在仓库根目录运行 `node scripts/audit/render.mjs`，在输出地址的 `#` 前插入 `?stills` 后用浏览器打开。截图完成后停止服务，运行 `node scripts/audit/materials.mjs /path/to/stills`，将最后一个参数换成渲染时打印的临时目录。需安装 FFmpeg 并保留同级媒体目录中的 V14 预览和参考演示。

## 历史装备分析的画面证据

[data/](data/) 内每个 CSV 文件对应一部同名 MP4，按原始时间戳解码，帧号从 0 起算。程序处理所有帧，人工复核持握、交叉、检视、回收等关键画面。不同场地、角色、视角和光照使整帧像素差无法单独说明模型差异。

| 输入 | 帧数 | 帧率 | 对照重点 |
| --- | ---: | ---: | --- |
| Gaia-Vandal | 912 | 60 | 切出后的倾斜、第一面宽度与第二面高度 |
| Prime-Classic | 223 | 30 | 掌心展开、两面展示和翻腕，原片缺完整切出 |
| Kuronami-No-Yaiba | 1,254 | 60 | 交叉高度、静置姿态、旋转范围与链条 |
| IndoorRange-v12-Preview | 1,710 | 60 | 调整前 |
| IndoorRange-v14-Preview | 1,710 | 60 | 调整后，使用相同动作时刻和原有合成音轨 |

## 读数

- 先将各帧等比例缩为 640 × 360。根据装备分别统计红、紫或蓝色像素。顶部角标和最外层边缘留出，具体阈值在 measure.py。像素数少于 6 时位置栏留空。
- `frame`、`pts`、`code` 分别记录帧号、时间（秒）和片段类别。G、P、K 分别指主装备、副装备和双刃。两部预览的第 0 到 5 帧为切换前的引入，归入首段，不计入下面的固定窗口。
- `change` 为整帧相对上一帧的平均绝对亮度差，0 到 255。另有上部和下方左右区域的变化量。不同帧率下的数值不能直接当作运动速度。
- `pixels` 为满足色域条件的像素数，`cx` 和 `cy` 为重心，`x03`、`x97`、`y03`、`y97` 为对应轴上的第 3 与第 97 百分位。所有位置以画面左上角为原点，按全幅宽、高归一化。L_ 和 R_ 分别限定在左半屏、右半屏。
- 下表每行先计算每帧的色域中心，再取指定帧段的中位数。坐标从左向右、从上向下递增。色域包含部分背景、手套或特效。三项只描述选定动作中的画面位置，不能作为逐像素相似率或三维模型精度。

| 读数 | 演示帧（含首尾） | V12 和 V14 帧（含首尾） | 演示 | V12 | V14 |
| --- | --- | --- | ---: | ---: | ---: |
| 主装备第二面 cy | 770–808 | 1154–1193 | 50.1% | 68.2% | 55.6% |
| 副装备第一面 cx | 129–146 | 1522–1556 | 76.4% | 63.6% | 78.6% |
| 双刃旋转 L_cy | 890–1105 | 516–710 | 87.9% | 78.8% | 85.9% |

另用 60° 垂直视场角和 16∶9 画幅投影模型端点，在双刃稳定检视的首档速度下等相位采样 240 次。V12 右侧尖端有 75 次超出画面，V14 为 0 次。测试只涵盖静止视角的一圈，不保证所有屏幕比例、切换或移动状态都不出框。主装备检视按 60 帧/秒检查 217 个时点的袖管中心线与模型纵轴间距。该检查用于防止先前的穿插回归，不能替代所有网格的精确碰撞检测。

## 复查方法

在包含 `package.json` 的仓库根目录执行。测量脚本会更新 [data/](data/) 中的同名 CSV，对照页脚本从这里读取数据。测试依赖 Node.js，视频分析另需 Python、NumPy、FFmpeg 和 ffprobe。对照页生成脚本从 `../media/历史预览/` 读取两部项目预览，生成的 HTML 也保存在该目录。原始参考片保存在 `../media/参考素材/Riot-References/`。为兼容旧对照页，历史预览目录保留了指向该目录的相对链接 `Riot-References`。

```sh
npm ci
npm test
npm run build
python3 scripts/audit/measure.py ../media/参考素材/Riot-References ../media/历史预览/IndoorRange-v12-Preview.mp4 ../media/历史预览/IndoorRange-v14-Preview.mp4
python3 scripts/audit/report.py
```

如需重绘本版的 1,710 帧，可运行 `node scripts/audit/render.mjs` 并在支持 WebGL 2 的桌面浏览器中打开打印的本机地址一次。临时输出目录约占 500 MB，导出完成后用 Ctrl+C 关闭。预览的相机朝向固定，动作使用与游戏相同的三维渲染逻辑，画面上的分段文字只出现在预览里。以下示例用 V12 预览的原有合成音轨生成新文件。请将 FRAMES 设为刚才输出的临时目录。

```sh
ffmpeg -framerate 60 -i "$FRAMES/%04d.jpg" -i ../media/历史预览/IndoorRange-v12-Preview.mp4 -map 0:v -map 1:a \
  -vf 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p' \
  -c:v libx264 -preset fast -crf 16 -g 30 -color_range tv -colorspace bt709 -color_trc bt709 \
  -color_primaries bt709 -c:a copy -movflags +faststart ../media/历史预览/IndoorRange-v14-Preview.mp4
```
