# AimLab-Val

- 在含有 `package.json` 的 Git 仓库中维护唯一一份源码。从外层工作区开始时运行 `cd app`，也可以使用 `git -C app`。
- 用 Git 提交记录迭代，分支用于试验，版本标签用于发布。避免新建 v16、v17 之类的工程副本。提交时只包含本次相关改动。
- 在仓库中运行 `npm test` 和 `npm run build`。外层 `IndoorRange.html` 链接到 `dist/IndoorRange.html`，构建后自动更新。
- 当前预览和对照页保存在 `../media/`，参考素材放在 `../media/参考素材/`，旧预览放在 `../media/历史预览/`。历史导出件在 `../archive/`。日常开发无需重复打包源码。
