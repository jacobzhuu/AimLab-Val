# 本地开发

[返回首页](../README.md) · [外观对照](../scripts/audit/README.md) · [动作回放](../scripts/skills/README.md)

## 工作区

本机的 Git 仓库位于 `AimLab-Val/app/`。从外层工作区执行 `git -C app status`，或进入 `app/` 再运行 Git 和 npm 命令。其他位置克隆的仓库直接以包含 `package.json` 的目录为根目录。以下路径均相对于仓库根目录。

| 路径 | 内容 |
| --- | --- |
| `dist/IndoorRange.html` | 构建后的离线单文件。外层 `IndoorRange.html` 链接到这里，分发时复制文件本体 |
| `../media/` | 动作预览、动作回放、外观对照和材质对照 |
| `../media/参考素材/` | 本地参考视频和图片 |
| `../media/历史预览/` | 旧版预览与对照页，其中的 `Riot-References` 是相对链接 |
| `../archive/` | 历史页面、源码压缩包和迁移前的备份 |

独立克隆后可直接安装依赖、测试和构建。只有复查预览需要另备本地素材。迁移前的工程可从 `../archive/pre-git.tar.xz` 解压至空目录。

## 版本管理

日常开发使用提交，试验使用分支，发布时打标签。v1 到 v15 从历史目录导入，提交时间是导入时间。旧标签保留当时的脚本位置和目录约定。用标签名比较历史，可以避免依赖曾经变更的提交哈希。

```sh
git log --oneline --decorate
git diff --stat v18 v19
git show v19:src/main.js
```

## 源码索引

鼠标锁定流程位于 `src/mouseLock.js`，网页默认行为屏蔽位于 `src/gameKeys.js`，输入事件与模拟时钟位于 `src/main.js`，移动和碰撞位于 `src/locomotion.js`，误差、反馈与校准位于 `src/handling.js`，反应测试位于 `src/reaction.js`。技能状态和输入衔接位于 `src/controller.js`、`src/skillSequence.js`，烟幕、气流及技能手势分别位于 `src/wind.js`、`src/gust.js`、`src/skyKit.js`。主副装备的切换姿态和声音节点在 `src/equipMotion.js`，插值在 `src/curves.js`。双刃动作时序和轨迹分别位于 `src/actionTrack.js` 和 `src/tideMotion.js`。手部和装备位于 `src/viewmodel.js`、`src/fieldKit.js`、`src/grove.js`、`src/grips.js` 和 `src/tides.js`，命中特效和声音位于 `src/contactFx.js` 和 `src/sound.js`，机器人位于 `src/bots.js`。

构建会生成多文件网页及单文件 `dist/IndoorRange.html`。测试覆盖视野换算、输入、技能、装备、第一人称姿态、控制台投影、机器人、场地碰撞、计分、环靶、音效和 GLB 校验。
