> **AGY Dock 托管适配版 (`haoan33.agy-beautify` v2.2.2)**
>
> 本仓库基于 [hongyanmo/agy-beautify](https://github.com/hongyanmo/agy-beautify)（`v2.2.1`，MIT License）Fork 并适配 **AGY Dock** 插件规范：
> - 新增 `agy-plugin.json`、`agy-dock-entry.mjs`（支持 `--daemon` / `--stop` / `--status` 与 `--cdp-port`）及内置设置页 `settings.html`；
> - 完整保留 `v2.2.1` 新增的 **飞书 / 企业微信智能机器人交互卡片与后台静默远程控制（Module #14）**、**全链路任务完成防抢跑门控**、**Antigravity `2.37.0` 适配**、**6 套氛围主题与赛博霓虹高清夜城/森屿自然壁纸**、**8 档主题排版字体包**、**Issue #8 纯解码速度（tok/s）精准统计**、**Linux 全链路防代理加固**，以及 11 项模块化 DIY 开关、首次欢迎向导、插件冲突检测中心、全屏监控台调用明细（含 `tok/s` 与首字延迟 TTFT）、运行中实时思维链与子智能体防重复压缩等全部核心功能；
> - 移除与 AGY Dock 生命周期冲突或受安全扫描限制的独立自更新器、免 TUN 桌面快捷方式接管、进程重启、独立自卸载及外部 CLI 子代理编排（`ext_subagent` / `hooks` / `mcp`）模块（代理、安装、启停与更新均由 AGY Dock 统一托管）；
> - 兼容无侧边栏环境变量下的 `daemon/hub_*.json` 配额发现与 CDP 注入。

---

<div align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="AGY Beautify Logo" />
  <h1>AGY Beautify</h1>
  <p><strong>Google Antigravity 2.0 全能美化、液态玻璃、自动压缩上下文与 Token/美元监控插件</strong></p>
  <p>
    <a href="README.md">简体中文</a> ·
    <a href="README_EN.md">English</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Antigravity-2.0%2B-6366f1?style=flat-square" alt="Antigravity 2.0+" />
    <img src="https://img.shields.io/badge/Version-2.2.2%20(upstream%202.2.1)-10b981?style=flat-square" alt="Version 2.2.2" />
    <img src="https://img.shields.io/badge/Platform-Win%20%7C%20macOS%20%7C%20Linux-0ea5e9?style=flat-square" alt="Windows | macOS | Linux" />
    <img src="https://img.shields.io/badge/Dependencies-Zero-38bdf8?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" />
  </p>
</div>

---

**AGY Beautify v2.2.2（基于上游 v2.2.1）** 是一款专为 **Google Antigravity 2.0** 打造的纯原生、零侵入模块化美化与效率套件：支持 **Windows / macOS / Linux** 全平台，零第三方依赖，不修改客户端 `app.asar` 与任何程序文件，**零封号风险**；全部 **11 项 AGY Dock 模块化功能**均可按需自由勾选 DIY，关闭即零残留。

## v2.2.1 核心更新同步（AGY Dock 托管适配）

- **📱 飞书 / 企微交互式项目与对话切换卡片（Module #14）**：支持扫码配对与长连接、点击卡片切换项目/对话或后台静默新建，并附带审批放行/截屏/状态按钮与数字直选兜底（默认关闭，可在设置或侧边栏开启）；
- **✅ 全链路任务完成门控防抢跑**：联合校验官方 `runState`、SQLite 步骤流、后台命令与内置子代理状态，配合 2 次连续空闲与 WAL 落盘复检，防止任务未完成时提前推送；
- **🛡️ 稳定性与兼容加固**：修复 `injector.mjs` 初始化 TDZ 问题、收紧审批探测与后台会话作用域隔离，并同步 Antigravity `2.37.0` 适配验证。

| 变更维度 | v2.0.3 | v2.1.1 升级内容 |
| --- | --- | --- |
| **氛围主题与壁纸** | 5 套基础预设 | 重构为 **6 套高完成度氛围预设**：新增 **⚡ 赛博霓虹 · 夜城**（内置高清雨夜轻轨壁纸 `assets/wallpapers/cyberpunk-neon-city.jpg`）与 **🌿 森屿自然 · 浅色**；旧版设置平滑迁移 |
| **主题排版字体** | 仅系统默认字体 | 新增 **8 档主题排版字体包**（`跟随主题自动配对` / 原生默认 / 赛博机甲 / 森屿人文 / 霞鹜文楷 / 书卷衬线 / 极客等宽 / 本机自定义字体含 CSS 注入清洗） |
| **输出速度统计（ref #8）** | 短步工具调用与 TTFT 易拉低至个位数 | 重写 `computeDecodeSpeed()`：扣除首字等待（TTFT）、剔除 `<50 tok` 或 `<0.35s` 短步工具调用及 `>800 tok/s` 缓冲突刺，按有效输出加权计算各模型真实纯解码 `tok/s` 与 TTFT |
| **Linux / 环回加固** | 基础支持 | 引入 `loopback_fetch.mjs` 绕过 `HTTP_PROXY` + `NODE_USE_ENV_PROXY=1` 与 Undici `BAD_PORTS`；`/proc` 进程树 CDP 端口发现与多终端启动 |

## 核心功能一览

| 分类 | 模块 | 功能亮点 |
| --- | --- | --- |
| **远程控制** | **📱 飞书 & 企微智能机器人远程桥接** | 免公网 IP 长连接打通飞书与企业微信智能机器人，支持交互式项目/对话切换卡片、扫码配对、审批放行、查状态/截屏及任务完成门控推送（默认关闭） |
| **视觉美学** | **🎨 液态玻璃与壁纸美化** | `跟随系统 / 浅色 / 深色` 一键切换，6 套精选氛围预设（含赛博霓虹高清夜城壁纸、森屿自然与 8 档自动配对字体包）；`液态玻璃 / 轻柔磨砂 / 纯净实体` 材质、宽表防溢出、支持选图/拖拽/`Ctrl+V / ⌘V` 与 `~/` 路径导入；关闭即 100% 零样式残留 |
| **视觉美学** | **🔤 全界面自动汉化** | 覆盖顶部菜单、设置全分页、自定义与自动化任务的实时简体中文汉化（跳过对话正文与代码块，关闭即刻还原英文） |
| **交互增强** | **✦ Gemini 星尘模型滑条** | 输入框正上方悬浮星尘滑条切思考深度与模型家族（`Shift+点击` 开原生菜单） |
| **交互增强** | **🧠 运行中实时思维链** | 长任务执行时实时展示思考摘要、当前调用工具与心跳计时，防止误判掉线 |
| **效率控制** | **⚡ 上下文自动压缩** | 手动一键 `/compact` + 可拖拽阈值自动压缩，内置子智能体与排队队列四层防重 |
| **效率控制** | **📊 左下角配额与状态卡** | 固定在左侧栏「设置」上方（可折叠），展示上下文占用、醒目 **`tok/s` 纯解码速率条**与 `5 小时 / 周额度` 重置倒计时 |
| **效率控制** | **📈 左侧全屏监控台** | 四视图：**总览 / 调用明细（时间·速度·首字 TTFT） / 工具与耗时 / 全部会话**，全本地只读解析 SQLite |
| **效率控制** | **💊 底栏快捷胶囊** | 底栏 `✦ xx% · tok/s` 浮窗，快切深浅色/液态玻璃/壁纸，内置 `🧩 模块 / ⚠ 冲突` 直达入口 |
| **办公文档** | **📄 侧边栏 Office 实时预览** | 零依赖纯原生渲染 Word (`.docx`) / Excel (`.xlsx`) / PowerPoint (`.pptx`) / `.csv` / `.tsv`，支持三线表、多工作表搜索与改动自动刷新 |
| **系统工具** | **📂 文件右键定位** | 跨平台右键打开所在文件夹（Win Explorer / macOS Finder / Linux D-Bus 与多文件管理器回退）、默认程序打开、复制路径与多终端打开目录 |

---

## 🤖 外部 CLI 子代理编排（DeepSeek Harness CLI）：进阶说明、接入教程、编排原理与实测对比

> [!WARNING]
> **⚠️ 进阶实验性功能 · 新手 / 小白强烈建议保持关闭（本功能默认关闭）！**
> - **新手 / 小白请勿开启**：接入外部 CLI 涉及本地客户端登录态、模型通道选择、沙箱读写权限与多智能体任务拆解，不熟悉 AI Agent / CLI 工具链很容易因为权限误设、模型通道异常或编排不当踩坑出各种 Bug，甚至耽误正常干活。
> - **适用人群**：仅推荐给**熟悉 AI 编程与 Agent 编排的进阶用户**——特别是**本身就在同时使用 DeepSeek Harness (DSH) 与 Antigravity 的玩家**，或有强烈**节省主模型 Token / 成本**需求的用户（可直接白嫖/复用你在 DSH 中反代接入的 **WorkBuddy 免费/低倍率模型池**）。
> - **速度与稳定性预期（叠甲说明）**：本功能目前仅处于**早期初步阶段（Early Preview）**，核心目标是**先把 Antigravity ↔ DeepSeek Harness CLI 的零侵入通道、会话硬开关与基础多角色编排打通**。开启后根据所选子模型速度、网络状态和任务拆解情况，**可能导致部分任务运行变慢、总耗时变长**，也可能出现子代理不触发或主模型编排走偏的情况。
> - **最佳实践建议**：若要用于正式任务，**强烈建议自己在 Prompt 提示词中明确编排子 Agent 的分工**（见下方第 2 节模板），不要完全依赖主模型盲猜，避免子代理不干活或主模型派错活耽误任务！

### 1. 零侵入接入 DeepSeek Harness CLI (`dsh`) 的完整原理

1. **自动探测桌面端内置 CLI（免全局安装、零黑窗弹窗）**：
   - 插件在 Windows 下自动检索运行进程、桌面/开始菜单快捷方式与常见盘符；在 macOS 下检索 `/Applications` 与 `~/Applications`；在 Linux 下检索 `/opt` 与 `PATH`（也支持面板手动填写自定义安装路径）。
   - 发现 DeepSeek Harness 桌面端 Bundle 后，通过 `ELECTRON_RUN_AS_NODE=1` + `--expose-internals` 直接加载其内置 `resources/app.asar` 中的 `cli.js`（同时兼容独立安装的 `dsh` CLI），全程 `shell: false` + `windowsHide: true`，彻底告别命令行黑窗闪烁。
2. **直接复用 DSH 中反代接入的 WorkBuddy 等模型目录与登录态（零凭据复制）**：
   - 只读解析 `~/.dsh/profiles/desktop/config.yaml`，自动识别你在 DeepSeek Harness 桌面端中**已反代 / 接入的全部模型通道**——包括 **WorkBuddy 反代模型池**（`workbuddy` 国内直连 / `workbuddy-global` 国际通道下的 `0x` 免费模型与低倍率 Flash 模型）、Qoder、DeepSeek 官方账号或自定义 OpenAI 兼容网关；
   - 每次派发时在本地配置目录生成动态 LF `--patch` 临时覆写（`dsh-headless-overlay.yml`），按选定模型按需挂载对应桌面连接器，**全程不读取或外传 `~/.dsh/.credentials.yaml` 中的明文密钥**（也支持无桌面端登录态时在面板单独配置本地 `DEEPSEEK_API_KEY`）。
3. **网络通道隔离 & 120s 防风控自动熔断**：
   - 国内直连通道（如 `workbuddy`）子进程自动剥离外部代理，避免绕道境外代理导致超时；本地回环网关自动补齐 `NO_PROXY`；
   - 一旦某通道返回 `401 / 403 / 429` 或限流风控信号，自动触发 **120 秒通道级熔断**，严禁高频循环重试。

---

### 2. 主模型如何编排多角色外部子代理？（三层架构 + 编码/单测并行实战）

```text
用户发出普通任务（无需在提示词中提子代理）
   │
   ▼
[Layer 1 · PreInvocation / PreToolUse Hook] (hooks/ext_subagent_hook.mjs)
   ├─ 开关 OFF ──▶ PreToolUse + MCP 双层硬拦截，100% 退回 Antigravity 原生工具/内置子代理
   └─ 开关 ON  ──▶ 自动向主模型注入直连 Lazy MCP 调用语法、4 角色策略、权限规则与并行协议
   │
   ▼
[Layer 2 · 主模型拆解与定契约] (Architect + Verifier)
   ├─ 仅做任务拆分、接口契约设计与最终验收，不亲自通读数千行大文件或手敲大段样板代码
   └─ 同一轮以 "async": true 并发派发最多 2 路 dsh_run（绕开 Antigravity 同步 MCP 串行锁）
   │
   ▼
[Layer 3 · MCP Server + Sidecar 桥接调度] (mcp/dsh_mcp_server.mjs + ext_subagent.mjs)
   ├─ 原子并发槽位 (cap=2) + 2 秒防风控错峰，两个 dsh 子进程在后台真正同时开跑
   ├─ 热会话自动粘性续接（同 role+model+permission 15 分钟内复用 session_id，KV 缓存命中 75%–95%）
   ├─ 140s 安全提前返回（早于宿主 180s MCP 硬超时）+ 软超时/步数上限热会话自动收口
   └─ 内联结果 >5.5KB 自动归档至 dsh-outputs/<jobId>.md，保持主模型上下文轻盈
```

#### 典型多子代理实战案例（以「编码实现 + 单元测试」为例）

当你需要新建一个多模块 CLI 工具并配套完整测试套件时，开启 **`workspace-write`** 或 **`danger-full-access`** 权限后，整个多智能体协作流程如下：

1. **主模型定契约（Architect）**：主模型先统一定义目录结构、模块边界、导出函数名与 CLI 参数契约（例如 `sanitizer.mjs` / `aggregator.mjs` / `cli.mjs` + `verify.test.mjs` 的精确接口），保证两个子代理写出来的代码与测试严丝合缝。
2. **双子代理真·并行分工（`coder` + `tester`）**：主模型在同一轮发出 2 个带 `"async": true` 的 `dsh_run`：
   - **子代理 #1（`🛠️ coder · 编码实现员`）**：在目标工作目录直接落盘编写 `sanitizer.mjs`、`aggregator.mjs`、`cli.mjs` 三个业务模块；
   - **子代理 #2（`🧪 tester · 单测审查员`）**：同步依据同一份接口契约，直接落盘编写覆盖边界用例的 `verify.test.mjs`；
   - 两路任务在 `<2s` 内即返回各自的 `job_id`，并在 Sidecar 内经 2 秒错峰真正同时执行，耗时从串行叠加 `t1 + t2` 压至并行 `max(t1, t2)`。
3. **写盘优先 + 紧凑回收**：`Write-Mode Disk-First` 纪律要求两个子代理直接在磁盘写文件并运行验证，**禁止把几十 KB 完整源码贴回正文**，只通过 `dsh_status(job_id, wait_seconds=60)` 回传 `<2,500` 字的文件清单、核心实现与测试输出。
4. **主模型一键验收（Verifier）**：主模型收到摘要后直接执行 `node --test` 跑通全套测试（若遇到细微边界差异由主模型精准修补），无需把全部代码重敲一遍；而在**多文件只读调研 / 安全审计**场景中，主模型则拆分成两路 `🔍 research` 子代理分组通读源码，并在终稿前对上榜的**每一条**高危风险并行做 45–60 行（含目标行前 ≥20 行守卫逻辑）小窗抽查，既大幅省流又杜绝断章取义误判。

#### 强烈推荐：用自己的 Prompt 显式编排子 Agent（防不触发 / 防编排跑偏）

虽然本插件支持自动触发，但在正式工程任务中，**强烈建议你在自己的提示词末尾直接写明子代理的分工边界**，避免子代理没启动或主模型编排错误耽误时间。可直接参考以下两段模板：

- **编码 + 单测双代理编排模板（记得先切 `workspace-write` / `danger-full-access`）**：
  ```text
  请你先定好目录结构与导出接口契约，然后用 dsh_run(async=true) 并行派发两个子代理：
  1. coder 子代理在目标目录直接落盘编写核心业务模块，只返回 <2000 字实现摘要（不要把完整源码贴回来）；
  2. tester 子代理按同一套接口契约直接落盘编写单元测试。
  两路完成后由你用 dsh_status 回收并亲自运行测试验收修复边界问题。
  ```
- **多文件源码调研编排模板（保持 `read-only`）**：
  ```text
  请将这批文件分成 2 组，用 dsh_run(async=true, role="research") 并行做只读调研，要求子代理只返回精简表格与带行号的证据摘录；你不要重复全文通读这些文件，仅对最终报告要列出的高危风险各做 1 次小范围代码抽查后汇总输出。
  ```

---

### 3. 真实双会话 A/B 省流与提速对比（零提示词引导子代理）

以下两组测试均在 **相同提示词（完全不提及子代理）** 下分别开启两个全新会话实测（对照组 A：关闭 DSH，纯主模型；实验组 B：开启 DSH，主模型自主决定拆解与派发，外部子代理使用 DeepSeek Harness 桌面端 `deepseek-v4.1-flash`）：

#### 场景一：多文件深度代码调研（只读分析 4 个核心模块，4,240+ 行源码）

| 指标 | 对照组 A（纯主模型） | 实验组 B（主模型 + DSH） | 实测变化 |
| --- | ---: | ---: | ---: |
| 🧠 主模型总 Token | `1.05M` | **`129.0K`** | **省 `921.7K` (`-87.7%`)** |
| 🧠 主模型新输入（非缓存） | `150.0K` | **`40.4K`** | **省 `109.6K` (`-73.0%`)** |
| 🧠 主模型输出 Token | `39.6K` | **`22.4K`** | **省 `17.2K` (`-43.4%`)** |
| 💵 主模型预估费用 | `$1.1839` | **`$0.4539`** | **省 `$0.7300` (`-61.7%`)** |
| ⏱ 端到端活跃用时 | `465.8s` | **`377.2s`** | **快 `88.6s` (`-19.0%`)** |
| 🔁 主模型请求 / 直调工具 | `10 次 / 24 工具` | **`3 次 / 2 工具`** | `-7 请求 / -22 工具` |
| 🤖 DSH 外部承担 | `0` | `2 任务 · 282.8K tok · 11 内部工具` | 输入缓存命中 **`75%`** |

#### 场景二：零依赖工程编码实现 + 单元测试（新建 4 个模块文件并跑通 `node --test`，开启可写/自动权限）

| 指标 | 对照组 A（纯主模型） | 实验组 B（主模型 + DSH） | 实测变化 |
| --- | ---: | ---: | ---: |
| 🧠 主模型总 Token | `751.9K` | **`584.7K`** | **省 `167.3K` (`-22.2%`)** |
| 🧠 主模型输出 Token | `49.7K` | **`24.3K`** | **省 `25.4K` (`-51.1%`)** |
| 💵 主模型预估费用 | `$1.0640` | **`$0.6639`** | **省 `$0.4001` (`-37.6%`)** |
| ⏱ 端到端活跃用时 | `917.1s` | **`701.5s`** | **快 `215.6s` (`-23.5%`)** |
| 🔁 主模型请求 / 直调工具 | `11 次 / 13 工具` | **`11 次 / 8 工具`** | `-5 直调工具` |
| 🤖 DSH 外部承担 | `0` | `2 任务 · 223.1K tok · 10 内部工具` | 输入缓存命中 **`86%`** |

> 💡 **为什么场景二必须切可写权限？** 若停留在 `read-only`（只读）权限做新建代码任务，DSH 无法落盘写文件与跑测试，只能把源码当纯文本返回再由主模型重敲一遍（反而倒亏 Token 与时间）；切到 `workspace-write` / `danger-full-access` 后，DSH 直接在磁盘编写文件并执行测试，只回传精简摘要，即可同时实现 **省费 `-37.6%` + 提速 `-23.5%`**。

---

### 4. 保姆级接入教程：如何连接 DeepSeek Harness CLI？（4 步打通）

> ❓ **为什么部分电脑安装完 AGY Beautify 就能直接连上？**  
> 因为如果这台电脑**本身已经安装并登录了 DeepSeek Harness 桌面端**，AGY Beautify 会自动探测桌面内置 CLI（免全局 `npm install`、零弹窗直调），并直接复用本机 `~/.dsh/` 里已经登录好的桌面端模型目录（含你通过 DSH 反代接入的 **WorkBuddy 模型池**）与鉴权态，所以无需再次登录。

如果你是首次接入，请严格按以下 **4 步**操作（**务必先确保 DeepSeek Harness 桌面端自己能对话**）：

1. **第 1 步：安装并登录 DeepSeek Harness 桌面端（前置条件）**
   - 在本机（Windows / macOS / Linux）下载安装并打开 **DeepSeek Harness 桌面应用**，完成账号登录；
   - 在 DeepSeek Harness 桌面端中配置/接入至少一个可用模型通道——例如**在 DSH 里反代接入的 WorkBuddy 免费/低倍率模型池**、DeepSeek 官方账号或自定义 OpenAI 兼容网关；
   - **关键验证**：先在 DeepSeek Harness 桌面端窗口里随便发一句“你好”，确认你准备调用的那个模型**在桌面端本身能正常回复**（桌面端连不通时，AGY Beautify 也无法调用）。
   - *无桌面端备选方案*：也可以单独安装 `dsh` CLI，然后在 AGY Beautify 面板的「🤖 子代理」页填写本机 `DEEPSEEK_API_KEY` 走 `deepseek-official` 官方通道（纯本地受限权限保存，绝不外传）。
2. **第 2 步：在 AGY Beautify 中确认 CLI 路径与模型目录**
   - 打开 Antigravity 右侧 **AGY Beautify →「🤖 子代理」** 页，查看顶部 **「CLI 检测状态」**：
     - 显示已检测到内置 CLI 即自动就绪；
     - 若桌面端装在自定义盘符/目录导致未自动找到，把 **DeepSeek Harness 安装目录** 或 **`resources/runtime/cli/bin/dsh.cmd`**（macOS / Linux 为 `dsh`）路径粘进 **「CLI 路径」** 后点刷新。
   - 在模型列表中选择你要使用的子模型（推荐筛选并选用 **DSH 反代的 WorkBuddy 0x 免费模型** 或高速低倍率 Flash 模型）。
3. **第 3 步：开启开关并执行「🧪 测试连通 (Ping)」**
   - 在侧边栏或当前对话底栏的 **`🤖 DSH`** 抽屉打开总开关 / 本会话开关；
   - 点击 **「🧪 测试连通 (Ping)」**，看到返回 **`PONG`** 且耗时正常，即表示 Antigravity ↔ DeepSeek Harness CLI 通道已完全打通！
   - *常见排查*：若 Ping 报鉴权/401/429，请先回到 DeepSeek Harness 桌面端刷新登录态或更换其他 WorkBuddy/免费模型（注意 401/429 会触发 120s 防风控冷却，可在面板手动点「重置熔断」）。
4. **第 4 步：按任务选好沙箱权限 + 用 Prompt 明确分工**
   - **代码调研 / 排错分析 / 代码审查**：保持默认 **`read-only`（只读）** 最安全；
   - **编码实现 / 编写单元测试**：务必切换为 **`workspace-write`（工作区可写）** 或 **`danger-full-access`（完全自动，可自跑 `node --test`）**，避免只读模式下出现“代码写两遍”导致反耗 Token 与耗时暴增；
   - 日常不再需要子代理时，在底栏 **`🤖 DSH`** 抽屉一键关闭即可 100% 物理拦截、恢复纯主模型模式。

---

## 实机预览

### 1. 深色 / 浅色液态玻璃主题

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/01_dark_liquid_glass.png" alt="深海液态 · 暗夜模式" />
      <p align="center">深海液态 · 暗夜模式</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/04_light_liquid_glass.png" alt="液态琉璃 · 浅色模式" />
      <p align="center">液态琉璃 · 浅色模式</p>
    </td>
  </tr>
</table>

### 2. 底栏快捷美化浮窗、配额重置倒计时 & 上下文自动压缩

所有外观开关、材质切换、预设与壁纸均实时生效；下方内置 **上下文压缩卡片**，支持手动 `⚡ 立即压缩` 以及左右拖动圆点设定触发阈值（例如拖到 `70%`，上下文超过 `70%` 且本轮对话结束后自动执行 `/compact`）。切到 **「用量速览」** 标签可实时查看 5 小时/周模型配额、精确重置倒计时，并在底部一键检测 GitHub 新版本。

<table>
  <tr>
    <td width="54%">
      <img src="docs/screenshots/03_quick_studio_compact.png" alt="快捷美化浮窗与上下文自动压缩进度条" />
      <p align="center">快捷美化 & 自动压缩进度条</p>
    </td>
    <td width="46%">
      <img src="docs/screenshots/08_quick_usage_updater.png" alt="用量速览、实时配额重置倒计时与一键更新" />
      <p align="center">用量速览、配额重置倒计时 & 检查更新</p>
    </td>
  </tr>
</table>

### 3. Gemini 星尘模型与思考强度滑条

<p align="center">
  <img src="docs/screenshots/02_gemini_starlight_picker.png" width="560" alt="Gemini 星尘模型滑条" />
</p>

### 4. 左侧全屏「Token 与美元监控台」（三视图）

#### 总览（6 指标卡 + 14 天趋势 + 环形图 + 20 周热力图 + 模型费用排行）
<img src="docs/screenshots/05_monitor_overview.png" alt="监控台总览视图" />

#### 工具与耗时（Token/耗时双环形图 + 工具调用 / 命令执行 / 技能调用排行）
<img src="docs/screenshots/06_monitor_insights.png" alt="监控台工具与耗时视图" />

#### 全部会话（实时搜索 + 工作区筛选 + 排序 + 上下文环形图 + 点击直达会话）
<img src="docs/screenshots/07_monitor_sessions.png" alt="监控台全部会话视图" />

---

## 快速安装

### 方式一：Git Clone 直接安装（推荐）

**Windows (PowerShell)：**
```powershell
git clone https://github.com/hongyanmo/agy-beautify.git "$env:USERPROFILE\.gemini\config\plugins\agy-beautify"
```

**macOS / Linux：**
```bash
git clone https://github.com/hongyanmo/agy-beautify.git ~/.gemini/config/plugins/agy-beautify
```

### 方式二：下载 Release 压缩包手动安装

1. 前往本仓库 **Releases** 页面下载最新安装包 **`haoan33.agy-beautify-v2.2.2.zip`**。
2. 通过 AGY Dock 插件市场一键安装，或手动解压导入（含 `agy-plugin.json`）。
   - Windows: `%USERPROFILE%\.gemini\config\plugins\agy-beautify\plugin.json`
   - macOS / Linux: `~/.gemini/config/plugins/agy-beautify/plugin.json`
3. 重启或打开 Antigravity，在左侧 **「自定义 / 插件」** 中启用 **AGY Beautify** 即可生效。

---

## 免 TUN 代理助手（Windows & macOS 均支持，告别 TUN 虚拟网卡）

Antigravity 底层 `language_server` 默认不读取系统代理（Windows WinINet / macOS 系统网络代理），导致很多用户必须开着 Clash / Mihomo / Surge 的 TUN（增强）模式。**AGY Beautify `v1.6.0+`** 内置了零侵入的跨平台免 TUN 代理助手：

- **自动生成桌面启动图标（推荐，零操作）**：
  - **Windows**：首次启用插件会自动在桌面生成 **`Antigravity (免 TUN).lnk`**（无黑框静默启动器，**不修改**原程序与原快捷方式），并在右下角弹出引导卡片；
  - **macOS**：首次启用插件会自动在桌面生成原生 **`Antigravity (免 TUN).app`** 应用包（自动继承 Antigravity 原生图标、零终端弹窗、纯原生 `scutil --proxy` 实时读取系统代理，兼容 ClashX / Clash Verge / Surge `6152` / V2Box 等），同样弹出引导卡片。
- **日常使用只需 2 步**：
  1. 代理软件只需开启普通 **「系统代理」**，**可以放心关闭 TUN / 增强模式**；
  2. 点击弹窗/面板里的 **「⚡ 重启进入免 TUN 模式」**，或以后直接双击桌面 **`Antigravity (免 TUN)`** 图标启动即可畅连。
- **首次启动前就想免 TUN？（未打开 Antigravity 时一键生成桌面图标）**：
  - **Windows (PowerShell)**：
    ```powershell
    node "$env:USERPROFILE\.gemini\config\plugins\agy-beautify\sidecars\beautify_hub\setup_notun.mjs"
    ```
  - **macOS (Terminal)**：
    ```bash
    node ~/.gemini/config/plugins/agy-beautify/sidecars/beautify_hub/setup_notun.mjs
    ```
- **两种模式 & 随时一键还原**：
  - **模式一（默认推荐）**：专属免 TUN 启动器（Windows 生成 `.lnk` 并可选备份接管官方快捷方式；macOS 生成原生 `.app`），仅对 Antigravity 生效、零污染其他软件；
  - **模式二（可选）**：同步用户级/会话级环境变量（Windows 写入用户级环境变量；macOS 通过 `launchctl setenv` 同步，让 Dock / 聚焦搜索直接启动原图标也能免 TUN）；
  - 在 `AGY Beautify 侧边栏 → 代理功能` 中随时可点击 **「🖥 生成/修复桌面图标」**、**「🔍 测试代理连通性」**（同时显示真实往返 RTT 与冷建连耗时）或 **「↩ 一键还原」**。

### 后续如何更新（v1.5.0+）

- **自动一键更新（推荐）**：从 `v1.5.0` 起内置 GitHub Release 更新器。有新版本发布时，底栏快捷浮窗、监控台顶栏与侧边栏 **「代理功能」** 面板底部都会出现更新提示，点击 **「一键更新」** 即可自动下载、SHA-256 校验、覆盖并热重载生效，**你的个人配置与自定义壁纸完全保留**。
- **手动检查更新**：点开底栏 `✦` 浮窗 →「用量速览」底部的 **「检查更新」**，或在侧边栏控制台中点击 **「检查更新」**。

---

## 目录结构

```text
agy-beautify/
├── plugin.json                      # Antigravity 插件清单
├── hooks.json & hooks/              # 外部 CLI 子代理 PreInvocation / PreToolUse 硬开关与编排钩子
├── mcp_config.json & mcp/           # agy-dsh-subagent 本地 MCP 服务（dsh_run/status/stop/info）
├── assets/
│   ├── logo.svg                     # 插件图标
│   └── wallpapers/cyberpunk-neon-city.jpg  # 赛博霓虹夜城内置高清壁纸
├── skills/agy-beautify/SKILL.md     # Agent 技能描述
├── sidecars/beautify_hub/
│   ├── sidecar.json                 # Sidecar 注册配置
│   ├── server.mjs                   # 侧边栏服务、安全模式、远程桥接与 AGY Dock 生命周期运行时
│   ├── injector.mjs                 # 页面实时注入引擎（11 模块 DIY/向导/液态玻璃/字体/调用明细/思维链/防重压缩/汉化/右键）
│   ├── im_bridge.mjs                # 飞书 & 企业微信长连接、扫码绑定、交互卡片与后台静默遥控桥接
│   ├── qr_svg.mjs                   # 纯原生零依赖 ISO 二维码 SVG 生成器
│   ├── loopback_fetch.mjs           # 回环直连代理免疫层（绕过 HTTP_PROXY 与 Undici BAD_PORTS）
│   ├── conflict_detector.mjs        # 双层插件冲突检测与官方客户端版本/DOM 锚点健康自检
│   ├── telemetry.mjs                # 本地只读 SQLite 解析（Token/美元/纯解码速度/TTFT/任务完成门控/工作区与思维链）
│   ├── settings.mjs                 # 模块开关持久化、6 套预设方案、字体包与壁纸管理
│   ├── i18n_dict.mjs                # 简体中文界面词典
│   ├── office_preview.mjs           # 零依赖 Office 文档实时解析引擎（Word/Excel/PPT/CSV）
│   ├── path_utils.mjs               # 三端本地路径解析、文件定位与多终端启动
│   ├── ui_html.mjs & ui_script.mjs  # 侧边栏控制台界面（外观/模块冲突/用量仪表/界面功能/远程/右键定位）
│   └── beautify.test.mjs            # Node 原生单元测试
└── docs/screenshots/                # README 预览截图
```

---

## 运行单元测试

本插件使用 Node.js 内置测试模块，无需安装任何依赖：

```bash
node --test sidecars/beautify_hub/beautify.test.mjs
```

---

## 隐私与安全说明

- **100% 本地离线**：监控台展示的所有 Token、美元费用、工具调用、命令统计与会话记录，均直接只读解析自你本机的 Antigravity SQLite 文件，**不会向任何第三方服务器发送数据**。
- **零侵入可逆**：不修改 Antigravity 客户端安装目录或 `app.asar`；关闭插件开关或删除插件文件夹即可完全恢复原生界面。
- **费用说明**：监控台中的美元费用基于主流模型公开 API 单价结合本机真实 Token 消耗记录计算，便于直观感知用量与缓存节省。

---

## License

[MIT License](LICENSE)
