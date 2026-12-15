# AimLab-Val

一个基于 Three.js 和 Vite 的浏览器训练场，支持自由练习、反应测试、移动目标与限时挑战。设置和成绩保存在本机浏览器中。

## 在另一台电脑上运行

安装 Node.js 22.12 或更高版本。克隆后进入包含 `package.json` 的目录。已克隆的项目从 `npm ci` 开始。

```sh
git clone https://github.com/jacobzhuu/AimLab-Val.git
cd AimLab-Val
npm ci
npm run build
```

**双击 `dist/IndoorRange.html` 进入靶场。** 这个文件由构建生成，内嵌代码、三维材质、音效、字体和许可文本，可以单独复制到另一台电脑上。仓库根目录的 `index.html` 是 Vite 开发入口，需要通过开发服务器打开。

用支持 WebGL 2 的桌面浏览器打开页面。按 **Enter** 进入练习，按 **B** 从六类共 20 款装备中选择主副武器，按 **F3** 选择模式，按 **O** 调整操作和画质。更多按键见[操作指南](docs/guide.md)。装备参数参照 PC 版 13.11，见[截图、数值来源和近似范围](docs/arsenal-sources.md)。

### 第一人称动作预览

20 款默认外观各自使用同一个三维模型完成持枪、检视、切换、开火和换弹。手部沿用原有三维手套。飞将保留原有外观，其他 19 款更新了主体轮廓与局部细节。追猎、悍狼、莽侠缺少录屏参考。游戏及实时预览不加载视频裁片，原有 29 条录音继续使用。

每款都有独立的切入轨迹。雄鹿与飞将在每次有效开火后自动播放各自的回位动作，无需按 R。有限弹药模式下按 R 会逐发补充，自由练习开启无限弹药时按 R 会播放完整的五拍演示。动画沿用现有训练计时、弹药和计分规则。

运行 `npm run review:live` 生成 `../media/第一人称动态预览.html`。按 **S / W / Y / E / R / F** 依次查看待机、移动、检视、切入、换弹和开火。空格暂停，拖动时间轴定位，使用前后帧按钮每次移动 1/60 秒。暂停时用左右方向键可在同一动作进度对比不同款式。

已有本地验收资料时，可打开 `../media/全武器外观对照.html` 对比参考帧与新旧模型，或播放 `../media/九款外观与检视.mp4`。这两份文件单独保存在开发工作区。新克隆的仓库可用上面的命令生成实时预览。

游戏单文件约 17.4 MiB。日常开发用 `npm run dev`。运行 `npm run review:motion` 可在 `../media/素材核验/` 生成录屏逐帧检查页和清单。有本地购买截图时，运行 `npm run review:shop` 可生成商店对照页。具体路径、测试记录与还原范围见[第一人称画面与素材核验](docs/first-person.md)。

### Windows 双显卡电脑

如果转动视角时掉帧，Windows 构建后可双击 `dist/Play-Windows.cmd`。请将它和 `IndoorRange.html` 放在一起。它用本机 Google Chrome 单独启动靶场，请求使用高性能显卡。实际使用的显卡取决于浏览器、驱动和系统配置。

此入口用独立的 Chrome 配置保存设置和成绩，不会同步普通窗口的数据。首次启动默认选用原始输入，按 **O** 可核对灵敏度或切换输入方式，之后会沿用已保存的选择。直接打开 HTML 仍沿用原来的启动方式。

此入口还会向 WebGL 请求低延迟画布。如果想用相同显卡和设置对照普通画布，在这个窗口的地址栏删掉末尾的 `#raw`，回车后按 **Ctrl+R** 重新加载。

## 本地开发

安装依赖后执行 `npm run dev`，用浏览器打开终端显示的本地地址。修改后执行 `npm test` 和 `npm run build`，更新离线网页。另一台电脑同步时，在工作区干净的 `main` 上运行以下命令。

```sh
git pull --ff-only
npm ci
npm run build
```

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [src](src/) | [入口](src/main.js)、[渲染](src/scene.js)、[声音](src/sound.js)、[功能模块索引](docs/development.md#源码索引) |
| [tests](tests/) | 自动化测试 |
| [scripts](scripts/) | 离线构建、Windows 启动器、[外观对照](scripts/audit/README.md)、[动作回放](scripts/skills/README.md) |
| [docs](docs/) | [操作指南](docs/guide.md)、[场景校准](docs/range.md)、[版本记录](docs/history.md)、[开发说明](docs/development.md) |

Git 提交和标签保存历史版本。原始录屏、对照页和历史压缩包保存在仓库外。克隆内容包含回归测试所需的逐帧素材，游戏离线版只打包运行所需的资源。详见[工作区目录](docs/development.md#工作区)。
