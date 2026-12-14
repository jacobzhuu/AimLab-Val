# AimLab-Val

一个基于 Three.js 和 Vite 的浏览器训练场，支持自由练习、反应测试、移动目标与限时挑战。设置和成绩保存在本机浏览器中。

## 快速运行

使用 Node.js 22.12 或更高版本。在包含 `package.json` 的仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

用支持 WebGL 2 的桌面浏览器打开终端显示的本地地址。按 **Enter** 进入练习，按 **F3** 选择模式，按 **O** 调整操作和画质。更多按键见[操作指南](docs/guide.md)。

## 测试与离线构建

```sh
npm test
npm run build
```

构建后可直接打开 `dist/IndoorRange.html`。页面内嵌代码、字体和许可文本，运行时无需本地参考视频。

### Windows 双显卡电脑

如果转动视角时掉帧，Windows 构建后可双击 `dist/Play-Windows.cmd`。请将它和 `IndoorRange.html` 放在一起。它用本机 Google Chrome 单独启动靶场，请求使用高性能显卡。实际使用的显卡取决于浏览器、驱动和系统配置。

此入口用独立的 Chrome 配置保存设置和成绩，不会同步普通窗口的数据。首次启动默认选用原始输入，按 **O** 可核对灵敏度或切换输入方式，之后会沿用已保存的选择。直接打开 HTML 仍沿用原来的启动方式。

此入口还会向 WebGL 请求低延迟画布。如果想用相同显卡和设置对照普通画布，在这个窗口的地址栏删掉末尾的 `#raw`，回车后按 **Ctrl+R** 重新加载。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [src](src/) | 场景、交互、界面和运行时资源 |
| [tests](tests/) | 自动化测试 |
| [scripts](scripts/) | 单文件构建、[外观对照](scripts/audit/README.md)、[动作回放](scripts/skills/README.md) |
| [docs](docs/) | [操作指南](docs/guide.md)、[版本记录](docs/history.md)、[开发与目录说明](docs/development.md) |

通过 Git 标签查看历史版本。录屏、对照页和历史压缩包保存在仓库外。
