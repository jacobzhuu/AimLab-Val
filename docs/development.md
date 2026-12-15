# 本地开发

[返回首页](../README.md) · [外观对照](../scripts/audit/README.md) · [动作回放](../scripts/skills/README.md)

## 运行入口

| 用途 | 入口 |
| --- | --- |
| 开发调试 | `npm run dev` 输出的本地地址 |
| 离线运行 | `npm run build` 生成的 `dist/IndoorRange.html` |
| Windows 独立 Chrome 窗口 | 在 Windows 上构建后，双击 `dist/Play-Windows.cmd`，保留同目录下的 HTML |

首次安装和换机步骤见[首页](../README.md)。清理构建输出时可移除 `dist/`，下一次构建会重新生成。请在仓库内维护唯一一份源码。

## 工作区

本机的 Git 仓库位于 `AimLab-Val/app/`。从外层工作区执行 `git -C app status`，或进入 `app/` 再运行 Git 和 npm 命令。其他位置克隆的仓库直接以包含 `package.json` 的目录为根目录。以下路径均相对于仓库根目录。

| 路径 | 内容 |
| --- | --- |
| `dist/IndoorRange.html` | 构建后的离线单文件。外层 `IndoorRange.html` 链接到这里，分发时复制文件本体 |
| `../media/` | 当前版本的实时预览、外观对照、购买页复核和验收结果 |
| `../media/素材核验/` | 录屏逐帧检查页、动作和声音清单。CSV 中的静态图路径相对于清单所在目录 |
| `../media/原皮手持/` | 本地全画幅透明 PNG，供参考对照和素材检查使用 |
| `../media/技能回放/` | 技能演示视频与离线回放 |
| `../media/参考素材/` | 本地参考视频和图片 |
| `../media/历史预览/` | 旧版预览与对照页，其中的 `Riot-References` 是相对链接 |
| `../archive/` | 历史页面、源码压缩包和迁移前的备份 |

独立克隆后可直接安装依赖、测试、构建并生成实时预览和录屏检查页。购买页复核需要本地购买截图，重新提取素材需要原始录屏。迁移前的工程可从 `../archive/pre-git.tar.xz` 解压至空目录。

## 版本管理

日常开发使用提交，试验使用分支，发布时打标签。v1 到 v15 从历史目录导入，提交时间是导入时间。旧标签保留当时的脚本位置和目录约定。用标签名比较历史，可以避免依赖曾经变更的提交哈希。

```sh
git log --oneline --decorate
git diff --stat v18 v19
git show v19:src/main.js
```

## 源码索引

[src/main.js](../src/main.js) 负责启动、事件分发与主循环。[scene.js](../src/scene.js) 管理场景和渲染，[sound.js](../src/sound.js) 合成和播放音效，[imports.js](../src/imports.js) 处理本地模型导入。[style.css](../src/style.css) 定义页面和训练界面的样式。

| 模块 | 主要职责 | 常用文件 |
| --- | --- | --- |
| [arena](../src/arena/) | 大厅、屋顶、庭院、栈桥、控制台与通行边界 | `layout.js`、`arena.js`、`structure.js`、`walk.js` |
| [gameplay](../src/gameplay/) | 训练规则、装备参数、后坐力、开镜、移动、技能时序与命中判定 | `training.js`、`arsenal.js`、`handling.js`、`recoil.js`、`sights.js`、`locomotion.js`、`controller.js`、`cover.js`、`damage.js` |
| [input](../src/input/) | 键盘、鼠标锁定、Windows 输入和渲染优化 | `gameKeys.js`、`mouseLock.js`、`windows.js` |
| [targets](../src/targets/) | 练习机器人、靶车、空中目标及命中特效 | `field.js`、`shotRay.js`、`bots.js`、`board.js`、`outdoorTargets.js` |
| [ui](../src/ui/) | 训练面板、准星、设置、装备目录、图标和俯视图 | `hud.js`、`reticle.js`、`reticle.css`、`shop.js`、`shop.css`、`silhouettes.js`、`catalog.js`、`map.js` |
| [viewmodel](../src/viewmodel/) | 第一人称手部、装备模型、动作与技能特效 | `viewmodel.js`、`graphite.js`、`compactShells.js`、`fieldKit.js`、`equipMotion.js`、`shotMotion.js`、`skyKit.js` |
| [assets](../src/assets/) | [运行时音频](../src/assets/first-person/audio/)、展示顺序和录屏核验数据 | 逐帧 WebP、姿势与光流数据供离线核验和回归测试使用，不打包进游戏 |
| [art](../src/art/) | 运行时引用的场景纹理和菜单图片 | WebP 文件 |

场景维护细节见[场景校准](range.md#维护位置)。外观与技能的逐帧测量表分别位于 [audit/data](../scripts/audit/data/) 和 [skills/data](../scripts/skills/data/)。文件名中的版本号对应测量时所用的历史预览。

## 提交前检查

在仓库根目录运行以下命令。测试覆盖输入、技能、第一人称姿态、控制台、目标、碰撞、计分、音效和 GLB 校验。

```sh
npm test
npm run build
git diff --check
git status --short
```

构建产物、依赖、原始视频和个人备份留在本地。提交时只选择本次相关的源码、测试、文档和必要资源。
