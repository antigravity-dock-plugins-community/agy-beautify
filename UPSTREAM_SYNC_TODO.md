# 上游同步待办（v2.2.1）

- 上游仓库：[hongyanmo/agy-beautify](https://github.com/hongyanmo/agy-beautify)
- 最新版本：[v2.2.1](https://github.com/hongyanmo/agy-beautify/releases/tag/v2.2.1)
- 检测时间：2026-12-06 05:11 UTC

以下文件与 AGY Dock 适配版存在合并冲突，需要人工或 AI 协助合并并剥离独立免 TUN / 自更新 / 自卸载模块：

```
README.md
plugin.json
sidecars/beautify_hub/beautify.test.mjs
sidecars/beautify_hub/conflict_detector.mjs
sidecars/beautify_hub/injector.mjs
sidecars/beautify_hub/server.mjs
sidecars/beautify_hub/settings.mjs
sidecars/beautify_hub/sidecar.json
sidecars/beautify_hub/telemetry.mjs
sidecars/beautify_hub/ui_html.mjs
```

本地执行参考：
```bash
git fetch upstream --no-tags "+refs/tags/*:refs/upstream-tags/*"
git merge refs/upstream-tags/v2.2.1
```
