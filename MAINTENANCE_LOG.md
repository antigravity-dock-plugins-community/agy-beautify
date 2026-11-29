# Maintenance Log — haoan33.agy-beautify

## [v1.7.1] - 2026-11-29 21:21

### Summary
- 基于上游开源仓库 `hongyanmo/agy-beautify`（`v1.7.0`，MIT License）拉取代码并在独立目录 `haoan33.agy-beautify/` 内完成 AGY Dock 外置插件规范化改造（方案 A：保留全部外观/监控/自动压缩/汉化/右键定位/Office 预览功能，并可在设置页按需开关避免与现有插件冲突）。
- 严格遵循 `AGY-Dock/PLUGIN_INTEGRATION.md` 第 2 部分剥离清单：移除独立免 TUN 快捷方式/进程重启模块（`proxy_bridge.mjs`、`setup_notun.mjs`）、内置 GitHub Release 自动更新器（`updater.mjs`）及原版侧边栏声明（`sidecar.json`），并清理 `server.mjs`、`injector.mjs`、`settings.mjs`、`ui_html.mjs`、`ui_script.mjs`、`path_utils.mjs` 中对应入口与引用。
- 新增 AGY Dock 托管入口 `agy-dock-entry.mjs`（支持 `--daemon`、`--stop`、`--status`、`--cdp-port`、`127.0.0.1:12412/health` 与单实例 PID 保护）、`agy-plugin.json`（`schemaVersion: 1`、`id: "haoan33.agy-beautify"`）、`package.json`、`settings.html`（集成 `window.AGYPluginSettings` 与亮/暗主题变量，支持与现有插件共存开关）及打包脚本 `scripts/package.py`。
- 适配 AGY Dock 无侧边栏环境变量的运行模式：在 `telemetry.mjs` 与 `injector.mjs` 中新增 `daemon/hub_*.json` 活体发现与端口匹配逻辑，同时支持 `--cdp-port` 与 `DevToolsActivePort` 回退，并将 `settings.json` 读写默认对齐至插件根目录以支持 AGY Dock 跨升级保留配置。

### Files Changed
- `agy-plugin.json`、`package.json`、`agy-dock-entry.mjs`、`settings.html`、`scripts/package.py`、`test/agy-dock.test.mjs` — 新增 AGY Dock 清单、生命周期守护入口、内置设置页、ZIP 打包校验脚本与自动化测试。
- `sidecars/beautify_hub/proxy_bridge.mjs`、`sidecars/beautify_hub/setup_notun.mjs`、`sidecars/beautify_hub/updater.mjs`、`sidecars/beautify_hub/sidecar.json` — 已删除（避免与 AGY Dock 生命周期冲突及触发安全扫描高危拦截）。
- `sidecars/beautify_hub/injector.mjs`、`sidecars/beautify_hub/server.mjs`、`sidecars/beautify_hub/telemetry.mjs`、`sidecars/beautify_hub/settings.mjs`、`sidecars/beautify_hub/path_utils.mjs`、`sidecars/beautify_hub/ui_html.mjs`、`sidecars/beautify_hub/ui_script.mjs`、`sidecars/beautify_hub/beautify.test.mjs` — 移除更新与免 TUN 代码，新增 `hub_*.json` 发现与 `cdpPort` 接入，调整 `settings.json` 存储位置并更新单元测试。
- `README.md`、`.gitignore` — 补充 AGY Dock 适配说明与原作者署名，忽略本地运行时临时文件。
- `dist/haoan33.agy-beautify-v1.7.1.zip` — 构建生成本地分发安装包（`17` 个文件，`150279` 字节）。

### Verification
- `Get-ChildItem -Path agy-dock-entry.mjs, sidecars\beautify_hub\*.mjs, test\*.mjs | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }; Write-Output "SYNTAX_OK"` -> `SYNTAX_OK`（全部脚本语法检查通过）。
- `node --test sidecars/beautify_hub/beautify.test.mjs test/agy-dock.test.mjs` -> `12/12` 全部通过（0 失败，含 `--daemon`/`/health`/`--status`/`--stop` 守护进程生命周期、清单与 `settings.html` 校验、汉化/壁纸/Office 预览/遥测/压缩计算单元测试）。
- `python scripts/package.py` -> `[OK] haoan33.agy-beautify-v1.7.1.zip | v1.7.1 | files=17 | size=150279 | sha256=9b56263a767d633cee3d7ff484e699f181ad84ef12d5936f2d4bdf607f8b8d59`。
- `node "D:\Documents\codex\agy plugins mannager\scripts\scan-plugin.mjs" "dist\haoan33.agy-beautify-v1.7.1.zip" --json` -> `riskLevel: "none"`，`blocked: false`，`findings: []`，`scannedFiles: 12`（安全筛查零告警通过）。
- 未验证项说明：当前本机无运行中的带调试端口 Antigravity 实例（`DevToolsActivePort` 端口 `11215` 不可达），因此未做真实 Antigravity 窗口内的界面注入端到端实测。
