# 上游同步待办（v2.3.4）

- 上游仓库：[hongyanmo/agy-beautify](https://github.com/hongyanmo/agy-beautify)
- 最新版本：[v2.3.4](https://github.com/hongyanmo/agy-beautify/releases/tag/v2.3.4)
- 检测时间：2026-12-23 20:36 UTC
- 自动化测试：**skipped** · 打包校验：**skipped**

以下文件或检查在自动解决常规冲突后仍需人工或 AI 协助处理：

```
sidecars/beautify_hub/beautify.test.mjs
sidecars/beautify_hub/injector.mjs
sidecars/beautify_hub/server.mjs
sidecars/beautify_hub/settings.mjs
sidecars/beautify_hub/telemetry.mjs
sidecars/beautify_hub/ui_html.mjs
sidecars/beautify_hub/ui_script.mjs
```

本地执行参考：
```bash
git fetch upstream --no-tags "+refs/tags/*:refs/upstream-tags/*"
git merge --no-commit --no-ff refs/upstream-tags/v2.3.4
node scripts/sync-auto-resolve.mjs --upstream-tag "v2.3.4"
```
