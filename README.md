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

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [src](src/) | 场景、交互、界面和运行时资源 |
| [tests](tests/) | 自动化测试 |
| [scripts](scripts/) | 单文件构建、[外观对照](scripts/audit/README.md)、[动作回放](scripts/skills/README.md) |
| [docs](docs/) | [操作指南](docs/guide.md)、[版本记录](docs/history.md)、[开发与目录说明](docs/development.md) |

通过 Git 标签查看历史版本。录屏、对照页和历史压缩包保存在仓库外。
