export function createSidebarHtml() {
  return `<!doctype html>
<html lang="zh-CN" data-ui-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>AGY Beautify</title>
  <script src="/preload.js"></script>
  <style>
    /* Use --agy-* prefixed tokens so Antigravity preload.js shadcn variables (like --muted: rgba(255,255,255,0.05)) NEVER collide with text colors */
    :root,
    html[data-ui-theme="dark"] {
      --agy-bg: #0b101d;
      --agy-card: #141c2f;
      --agy-card-alt: rgba(255, 255, 255, 0.06);
      --agy-border: rgba(148, 163, 184, 0.24);
      --agy-text: #f8fafc;
      --agy-text-sub: #cbd5e1;
      --agy-text-muted: #9fb0c7;
      --agy-accent: #6366f1;
      --agy-accent-text: #ffffff;
      --agy-input-bg: rgba(15, 23, 42, 0.65);
      --agy-ok: #4ade80;
      --agy-warn: #fbbf24;
      --agy-err: #f87171;
    }
    html[data-ui-theme="light"] {
      --agy-bg: #f3f6fc;
      --agy-card: #ffffff;
      --agy-card-alt: #eef2f9;
      --agy-border: rgba(15, 23, 42, 0.13);
      --agy-text: #0f172a;
      --agy-text-sub: #334155;
      --agy-text-muted: #475569;
      --agy-accent: #4f46e5;
      --agy-accent-text: #ffffff;
      --agy-input-bg: #ffffff;
      --agy-ok: #16a34a;
      --agy-warn: #d97706;
      --agy-err: #dc2626;
    }
    html[data-ui-skin="cyberpunk"] {
      --agy-bg: #05060c;
      --agy-card: #0c0e1c;
      --agy-card-alt: rgba(0, 245, 255, 0.08);
      --agy-border: rgba(0, 245, 255, 0.28);
      --agy-text: #eef6ff;
      --agy-text-sub: #d7c7ff;
      --agy-text-muted: #8ea6c8;
      --agy-accent: #d946ef;
      --agy-accent-text: #ffffff;
      --agy-input-bg: #070914;
      --agy-ok: #4ade80;
      --agy-warn: #facc15;
      --agy-err: #ff3366;
    }
    html[data-ui-skin="cyberpunk"] .card,
    html[data-ui-skin="cyberpunk"] .preset-card,
    html[data-ui-skin="cyberpunk"] .btn { border-radius: 6px; }
    html[data-ui-skin="organic-biophilic"] {
      --agy-bg: #f5f1e8;
      --agy-card: #fcf9f2;
      --agy-card-alt: #ebe3d2;
      --agy-border: #d8ceba;
      --agy-text: #2c3623;
      --agy-text-sub: #465339;
      --agy-text-muted: #5d6b4d;
      --agy-accent: #5d6b4d;
      --agy-accent-text: #faf8f2;
      --agy-input-bg: #ffffff;
      --agy-ok: #3e6b3a;
      --agy-warn: #a66c1f;
      --agy-err: #b54534;
    }
    html[data-ui-skin="organic-biophilic"] .card { border-radius: 18px; }
    html[data-ui-skin="organic-biophilic"] .preset-card { border-radius: 14px; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      min-height: 100%;
      background: var(--agy-bg) !important;
      color: var(--agy-text) !important;
    }
    .app {
      min-height: 100vh;
      padding: 13px;
      font-family: var(--agy-font-body, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif);
      background: var(--agy-bg);
      color: var(--agy-text);
      font-size: 12.5px;
      line-height: 1.45;
    }
    .app button, .app input, .app select, .app textarea {
      font-family: inherit;
    }
    .brand-title, .card h3 {
      font-family: var(--agy-font-display, var(--agy-font-body, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif));
    }
    .font-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .font-pill {
      border: 1.5px solid var(--agy-border); background: var(--agy-card-alt); color: var(--agy-text);
      border-radius: 10px; padding: 7px 6px; text-align: center; cursor: pointer;
      font-size: 11.5px; font-weight: 600; transition: all .14s ease;
      display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;
    }
    .font-pill:hover { border-color: rgba(99,102,241,0.58); transform: translateY(-1px); }
    .font-pill.active {
      border-color: var(--agy-accent);
      background: linear-gradient(135deg, rgba(37,99,235,0.22), rgba(124,58,237,0.24));
      color: var(--agy-text);
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 11px;
    }
    .brand { display: flex; align-items: center; gap: 9px; }
    .brand-icon {
      width: 30px; height: 30px; border-radius: 9px;
      background: linear-gradient(135deg, #2563eb, #7c3aed, #06b6d4);
      display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 14px;
      box-shadow: 0 4px 14px rgba(79,70,229,0.36);
      flex-shrink: 0;
    }
    .brand-title { font-weight: 700; font-size: 14.5px; color: var(--agy-text); }
    .badge {
      font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px;
      border: 1px solid var(--agy-border); background: var(--agy-card);
      color: var(--agy-text-sub); white-space: nowrap;
    }
    .badge.ok { color: var(--agy-ok); border-color: rgba(74,222,128,0.45); }
    .badge.warn { color: var(--agy-warn); border-color: rgba(251,191,36,0.45); }
    .badge.err { color: var(--agy-err); border-color: rgba(248,113,113,0.45); }
    .tabs {
      display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px;
      margin-bottom: 12px; padding: 3px; border-radius: 12px;
      background: var(--agy-card); border: 1px solid var(--agy-border);
    }
    .tab {
      border: 0; background: transparent; color: var(--agy-text-sub);
      padding: 6px 1px; border-radius: 9px; cursor: pointer;
      font-size: 10.5px; font-weight: 600; transition: all .14s ease;
      display: inline-flex; align-items: center; justify-content: center; gap: 2px; white-space: nowrap; min-width: 0;
    }
    .tab-dot {
      display: none; background: #ef4444; color: #fff;
      font-size: 8.5px; font-weight: 800; padding: 0 3.5px; border-radius: 999px; line-height: 1.35;
    }
    .tab-dot.show { display: inline-block; }
    .tab-dot.ok { background: #10b981; }
    .dsh-meta-box {
      padding: 8px 10px; border-radius: 10px; background: var(--agy-card-alt);
      border: 1px solid var(--agy-border); font-size: 11px; color: var(--agy-text-sub); line-height: 1.55;
    }
    .dsh-job {
      padding: 9px 10px; border-radius: 11px; margin-bottom: 8px;
      border: 1px solid var(--agy-border); background: var(--agy-card-alt);
    }
    .dsh-job.running { border-color: rgba(56,189,248,0.62); box-shadow: 0 0 0 1px rgba(56,189,248,0.18); }
    .dsh-job.error { border-color: rgba(248,113,113,0.52); }
    .dsh-job.completed { border-color: rgba(74,222,128,0.38); }
    .dsh-job-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-weight: 700; font-size: 11.5px; }
    .dsh-job-sub { font-size: 10.5px; color: var(--agy-text-muted); margin-top: 3px; word-break: break-word; }
    .dsh-log-box {
      margin-top: 6px; padding: 6px 8px; border-radius: 8px;
      background: var(--agy-input-bg); border: 1px solid var(--agy-border);
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10.5px;
      max-height: 150px; overflow-y: auto; line-height: 1.45; white-space: pre-wrap; word-break: break-word;
    }
    .dsh-ev { margin-bottom: 3px; }
    .dsh-ev-kind { font-weight: 700; color: var(--agy-accent); margin-right: 4px; }
    .dsh-ev-err { color: var(--agy-err); }
    .dsh-final {
      margin-top: 6px; padding: 7px 9px; border-radius: 8px;
      background: var(--agy-card); border: 1px solid var(--agy-border);
      font-size: 11px; color: var(--agy-text); max-height: 160px; overflow-y: auto;
      white-space: pre-wrap; word-break: break-word; line-height: 1.45;
    }
    .dsh-select {
      width: 100%; border: 1px solid var(--agy-border); background: var(--agy-input-bg);
      color: var(--agy-text); border-radius: 9px; padding: 7px 9px; font-size: 11.5px;
      outline: none;
    }
    .dsh-select:focus { border-color: var(--agy-accent); }
    .dsh-role-row {
      display: grid; grid-template-columns: 96px 1fr; gap: 6px; align-items: center;
      margin-bottom: 6px;
    }
    .dsh-breaker {
      display: none; padding: 8px 10px; border-radius: 10px; margin-top: 8px;
      background: rgba(239,68,68,0.12); border: 1px solid rgba(248,113,113,0.48);
      font-size: 11px; color: var(--agy-text); line-height: 1.45;
    }
    .dsh-breaker.show { display: block; }
    .mod-item {
      display: flex; align-items: flex-start; gap: 8px;
      padding: 8px 9px; border-radius: 10px;
      border: 1px solid var(--agy-border); background: var(--agy-card-alt);
      cursor: pointer; margin-bottom: 6px;
    }
    .mod-item.conflict { border-color: rgba(248,113,113,0.55); background: rgba(239,68,68,0.08); }
    .mod-item-main { flex: 1; min-width: 0; }
    .mod-item-top { display: flex; align-items: center; gap: 5px; font-weight: 600; font-size: 12px; color: var(--agy-text); flex-wrap: wrap; }
    .mod-cat {
      font-size: 9.5px; padding: 1px 6px; border-radius: 999px;
      background: var(--agy-card); border: 1px solid var(--agy-border); color: var(--agy-text-muted);
    }
    .cf-box {
      padding: 9px 10px; border-radius: 11px; margin-bottom: 7px;
      border: 1px solid var(--agy-border); background: var(--agy-card-alt);
    }
    .cf-box.active { border-color: rgba(248,113,113,0.55); background: rgba(239,68,68,0.09); }
    .cf-box.avoided { border-color: rgba(52,211,153,0.45); background: rgba(16,185,129,0.08); }
    .cf-tag {
      display: inline-block; font-size: 10px; font-weight: 700; padding: 1.5px 6px; border-radius: 999px;
    }
    .cf-tag.err { background: rgba(239,68,68,0.2); color: var(--agy-err); }
    .cf-tag.warn { background: rgba(245,158,11,0.2); color: var(--agy-warn); }
    .cf-tag.ok { background: rgba(16,185,129,0.2); color: var(--agy-ok); }
    .cf-tag.muted { background: var(--agy-card); color: var(--agy-text-muted); }
    .ev-mini {
      display: inline-block; font-size: 10px; padding: 1px 5px; border-radius: 5px;
      background: var(--agy-card); border: 1px solid var(--agy-border); color: var(--agy-text-muted);
      margin: 2px 3px 0 0; font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    .mod-off-banner {
      display: none; align-items: center; justify-content: space-between; gap: 8px;
      padding: 9px 11px; border-radius: 11px; margin-bottom: 10px;
      background: rgba(245,158,11,0.12); border: 1px solid rgba(251,191,36,0.42);
      font-size: 11.5px; color: var(--agy-text);
    }
    .mod-off-banner.show { display: flex; }
    .tab:hover { color: var(--agy-text); background: var(--agy-card-alt); }
    .tab.active {
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      color: #ffffff;
      box-shadow: 0 2px 10px rgba(79,70,229,0.28);
    }
    .panel { display: none; }
    .panel.active { display: block; }
    .card {
      background: var(--agy-card); border: 1px solid var(--agy-border);
      border-radius: 14px; padding: 12px 13px; margin-bottom: 10px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.08);
    }
    .card h3 {
      margin: 0 0 9px; font-size: 12.5px; font-weight: 700;
      color: var(--agy-text); letter-spacing: 0.01em;
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
    }
    .seg {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
      padding: 3px; border-radius: 11px; background: var(--agy-card-alt); border: 1px solid var(--agy-border);
    }
    .seg button {
      border: 0; background: transparent; color: var(--agy-text-sub);
      padding: 7px 6px; border-radius: 8px; cursor: pointer;
      font-size: 12px; font-weight: 500; transition: all .14s ease;
    }
    .seg button:hover { color: var(--agy-text); background: rgba(99,102,241,0.12); }
    .seg button.active {
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      color: #ffffff; font-weight: 600;
      box-shadow: 0 2px 10px rgba(79,70,229,0.3);
    }
    .preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .preset-card {
      border: 1.5px solid var(--agy-border); background: var(--agy-card-alt); color: var(--agy-text);
      border-radius: 11px; padding: 9px 10px; text-align: left; cursor: pointer;
      transition: all .15s ease;
    }
    .preset-card:hover { border-color: rgba(99,102,241,0.6); transform: translateY(-1px); }
    .preset-card.active {
      border-color: var(--agy-accent);
      background: linear-gradient(135deg, rgba(37,99,235,0.2), rgba(124,58,237,0.22));
    }
    .preset-top { display: flex; align-items: center; gap: 5px; font-weight: 600; font-size: 12px; color: var(--agy-text); }
    .preset-desc { font-size: 11px; color: var(--agy-text-muted); margin-top: 3px; line-height: 1.38; }
    .filter-pills { display: flex; gap: 5px; margin-bottom: 9px; flex-wrap: wrap; }
    .f-pill {
      border: 1px solid var(--agy-border); background: var(--agy-card-alt); color: var(--agy-text-sub);
      border-radius: 999px; padding: 4px 10px; font-size: 11.5px; font-weight: 500; cursor: pointer;
    }
    .f-pill:hover { color: var(--agy-text); border-color: rgba(99,102,241,0.5); }
    .f-pill.active {
      border-color: var(--agy-accent); color: #ffffff; font-weight: 600;
      background: linear-gradient(135deg, #2563eb, #7c3aed);
    }
    .dropzone {
      border: 1.5px dashed var(--agy-border); border-radius: 11px; padding: 11px;
      text-align: center; color: var(--agy-text-sub); font-size: 12px;
      margin-bottom: 9px; transition: all .15s ease; background: var(--agy-card-alt);
      cursor: pointer;
    }
    .dropzone b { color: var(--agy-text); }
    .dropzone:hover, .dropzone.dragover {
      border-color: var(--agy-accent); background: rgba(99,102,241,0.14); color: var(--agy-text);
    }
    .wp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .wp-card {
      position: relative; border-radius: 11px; overflow: hidden;
      border: 2px solid var(--agy-border); cursor: pointer; background: var(--agy-card-alt);
      transition: border-color .15s ease, transform .15s ease;
    }
    .wp-card:hover { transform: translateY(-1px); border-color: rgba(99,102,241,0.55); }
    .wp-card.active { border-color: #38bdf8; box-shadow: 0 0 0 1px #38bdf8; }
    .wp-thumb {
      height: 76px; width: 100%; background-size: cover; background-position: center;
      display: grid; place-items: center; color: var(--agy-text-sub); font-size: 11.5px; position: relative;
    }
    .wp-tone {
      position: absolute; top: 5px; left: 5px;
      padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 600;
      background: rgba(15,23,42,0.72); color: #f8fafc; backdrop-filter: blur(8px);
    }
    .wp-name {
      padding: 6px 8px; font-size: 11.5px; font-weight: 600; color: var(--agy-text);
      display: flex; align-items: center; justify-content: space-between; gap: 4px;
    }
    .wp-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .wp-del {
      border: 0; background: transparent; color: var(--agy-text-muted);
      cursor: pointer; padding: 0 3px; font-size: 12px;
    }
    .wp-del:hover { color: var(--agy-err); }
    details.advanced {
      border-top: 1px solid var(--agy-border); margin-top: 10px; padding-top: 9px;
    }
    details.advanced summary {
      cursor: pointer; font-size: 12px; font-weight: 600; color: var(--agy-text-sub);
      list-style: none; display: flex; align-items: center; justify-content: space-between;
    }
    details.advanced summary:hover { color: var(--agy-text); }
    details.advanced summary::after { content: '展开微调 ▾'; font-size: 11px; color: var(--agy-text-muted); }
    details.advanced[open] summary::after { content: '收起微调 ▴'; color: var(--agy-text-muted); }
    .gauge-row { display: flex; align-items: center; gap: 12px; }
    .gauge-meta { flex: 1; min-width: 0; }
    .big-num { font-size: 18px; font-weight: 700; color: var(--agy-text); }
    .sub-txt { font-size: 11.5px; color: var(--agy-text-muted); }
    .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
    .stat-box {
      padding: 8px 10px; border-radius: 10px;
      background: var(--agy-card-alt); border: 1px solid var(--agy-border);
    }
    .stat-label { font-size: 11px; color: var(--agy-text-muted); }
    .stat-val { font-size: 14px; font-weight: 700; margin-top: 2px; color: var(--agy-text); }
    .bar-row { margin-top: 6px; }
    .bar-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 3px; color: var(--agy-text-sub); }
    .bar-track { height: 6px; border-radius: 999px; background: var(--agy-card-alt); overflow: hidden; border: 1px solid var(--agy-border); }
    .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #2563eb, #7c3aed, #06b6d4); }
    .daily-chart { display: flex; align-items: flex-end; gap: 3px; height: 74px; padding: 6px 2px 0; }
    .d-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; }
    .d-bar { width: 100%; min-height: 3px; border-radius: 3px 3px 0 0; background: linear-gradient(180deg, #38bdf8, #6366f1); }
    .d-lbl { font-size: 9.5px; color: var(--agy-text-muted); margin-top: 3px; }
    .slider-row { margin: 9px 0; }
    .slider-head { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 3px; color: var(--agy-text-sub); }
    input[type="range"] { width: 100%; accent-color: var(--agy-accent); cursor: pointer; }
    .toggle-row {
      display: flex; align-items: center; justify-content: space-between;
      gap: 10px; padding: 8px 0;
    }
    .toggle-row + .toggle-row { border-top: 1px solid var(--agy-border); }
    .toggle-title { font-weight: 600; color: var(--agy-text); font-size: 12.5px; }
    .toggle-sub { font-size: 11px; color: var(--agy-text-muted); margin-top: 1px; }
    input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--agy-accent); cursor: pointer; flex-shrink: 0; }
    .row-actions { display: flex; gap: 6px; margin-top: 7px; }
    input[type="text"], input[type="password"] {
      flex: 1; min-width: 0; padding: 7px 10px; border-radius: 8px;
      border: 1px solid var(--agy-border); background: var(--agy-input-bg);
      color: var(--agy-text); font-size: 12px; outline: none;
    }
    input[type="text"]:focus, input[type="password"]:focus { border-color: var(--agy-accent); }
    input[type="text"]::placeholder, input[type="password"]::placeholder { color: var(--agy-text-muted); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      border: 1px solid var(--agy-border); background: var(--agy-card-alt); color: var(--agy-text);
      border-radius: 8px; padding: 6px 11px; font-size: 11.5px; font-weight: 600;
      cursor: pointer; white-space: nowrap; text-decoration: none;
    }
    .btn:hover { border-color: rgba(99,102,241,0.55); }
    .btn.primary {
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      border-color: transparent; color: #ffffff;
      box-shadow: 0 2px 10px rgba(79,70,229,0.28);
    }
    .preview-strip {
      margin-top: 8px; padding: 10px 12px; border-radius: 15px;
      border: 1px solid rgba(139,92,246,0.38);
      background: linear-gradient(135deg, rgba(37,99,235,0.16), rgba(124,58,237,0.16));
      color: var(--agy-text);
    }
    .preview-bar {
      height: 18px; border-radius: 999px; margin-top: 7px; position: relative;
      background: linear-gradient(90deg, #2563eb, #4f46e5, #7c3aed);
    }
    .preview-thumb {
      position: absolute; right: 2px; top: 2px; width: 14px; height: 14px;
      border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }
    .hist-item {
      display: flex; align-items: center; justify-content: space-between;
      gap: 6px; padding: 7px 0; border-top: 1px solid var(--agy-border);
    }
    .hist-item:first-child { border-top: 0; padding-top: 0; }
    .hist-main { min-width: 0; flex: 1; }
    .hist-name { font-size: 12px; color: var(--agy-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hist-dir { font-size: 10.5px; color: var(--agy-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .muted { color: var(--agy-text-muted); font-weight: 500; }
    .attr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 8px; }
    .attr-box {
      padding: 8px 9px; border-radius: 10px; background: var(--agy-card-alt);
      border: 1px solid var(--agy-border); font-size: 11px; line-height: 1.45;
    }
    .attr-box.main { border-color: rgba(99,102,241,0.42); }
    .attr-box.dsh { border-color: rgba(52,211,153,0.42); }
    .attr-title { font-weight: 700; font-size: 11.5px; color: var(--agy-text); margin-bottom: 4px; display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .attr-num { font-size: 14px; font-weight: 700; color: var(--agy-text); }
    .attr-sub { font-size: 10.2px; color: var(--agy-text-sub); margin-top: 2px; }
    .attr-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
    .attr-chip {
      font-size: 10px; padding: 1.5px 6px; border-radius: 999px;
      background: rgba(148,163,184,0.14); color: var(--agy-text-sub); border: 1px solid var(--agy-border);
    }
    .attr-bar-wrap { height: 7px; border-radius: 999px; overflow: hidden; display: flex; background: rgba(148,163,184,0.2); margin: 6px 0 4px; }
    .attr-bar-main { background: linear-gradient(90deg, #6366f1, #8b5cf6); height: 100%; transition: width .2s; }
    .attr-bar-dsh { background: linear-gradient(90deg, #10b981, #34d399); height: 100%; transition: width .2s; }
    .attr-tl { max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; margin-top: 6px; }
    .attr-item {
      padding: 6px 8px; border-radius: 8px; background: var(--agy-card-alt);
      border-left: 3px solid #6366f1; font-size: 10.8px; line-height: 1.4;
    }
    .attr-item.actor-dsh { border-left-color: #10b981; background: rgba(16,185,129,0.08); }
    .attr-item.actor-user { border-left-color: #38bdf8; background: rgba(56,189,248,0.08); }
    .attr-item-h { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-weight: 600; color: var(--agy-text); }
    .attr-item-d { font-size: 10.2px; color: var(--agy-text-sub); margin-top: 2px; word-break: break-word; }
    .ab-table { width: 100%; border-collapse: collapse; font-size: 10.8px; margin-top: 8px; }
    .ab-table th, .ab-table td { padding: 5px 6px; border-bottom: 1px solid var(--agy-border); text-align: right; }
    .ab-table th:first-child, .ab-table td:first-child { text-align: left; }
    .ab-table th { color: var(--agy-text-muted); font-weight: 600; font-size: 10.2px; }
    .ab-good { color: #34d399; font-weight: 700; }
    .ab-warn { color: #fbbf24; font-weight: 700; }
    .recipe-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
    .recipe-btn {
      border: 1px solid var(--agy-border); background: var(--agy-card-alt); color: var(--agy-text);
      border-radius: 9px; padding: 7px 6px; font-size: 11px; font-weight: 600; cursor: pointer;
      text-align: center; transition: all .14s ease; font-family: inherit;
    }
    .recipe-btn:hover { border-color: var(--agy-accent); background: rgba(99,102,241,0.12); }
    .pair-box {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 12px; border-radius: 10px; margin-top: 8px;
      background: rgba(99,102,241,0.11); border: 1px solid rgba(99,102,241,0.34);
    }
    .pair-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 20px; font-weight: 800; letter-spacing: 3px; color: var(--agy-text);
    }
    .im-log-box {
      max-height: 150px; overflow-y: auto; padding: 7px 8px; border-radius: 8px;
      background: rgba(0,0,0,0.22); border: 1px solid var(--agy-border);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 10.2px; line-height: 1.45; color: var(--agy-text-sub);
    }
    .qr-btn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin: 9px 0 8px; }
    .qr-cta-btn {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
      padding: 10px 8px; border-radius: 11px; border: 1px solid rgba(99,102,241,0.45);
      background: linear-gradient(135deg, rgba(37,99,235,0.22), rgba(124,58,237,0.24));
      color: var(--agy-text); cursor: pointer; font-family: inherit; transition: all .15s ease;
    }
    .qr-cta-btn:hover { transform: translateY(-1px); border-color: var(--agy-accent); box-shadow: 0 4px 14px rgba(79,70,229,0.28); }
    .qr-cta-btn.wecom {
      border-color: rgba(16,185,129,0.45);
      background: linear-gradient(135deg, rgba(16,185,129,0.18), rgba(6,182,212,0.20));
    }
    .qr-cta-btn.wecom:hover { border-color: #10b981; box-shadow: 0 4px 14px rgba(16,185,129,0.25); }
    .qr-cta-title { font-size: 12px; font-weight: 700; }
    .qr-cta-sub { font-size: 10px; color: var(--agy-text-sub); }
    .qr-status-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
    .qr-status-pill {
      display: flex; align-items: center; justify-content: space-between; gap: 5px;
      padding: 6px 8px; border-radius: 9px; background: var(--agy-card-alt);
      border: 1px solid var(--agy-border); font-size: 11px;
    }
    .qr-stage {
      display: none; flex-direction: column; align-items: center; text-align: center;
      padding: 12px; margin: 8px 0; border-radius: 12px;
      background: rgba(99,102,241,0.09); border: 1px solid rgba(99,102,241,0.34);
    }
    .qr-stage.show { display: flex; }
    .qr-stage.ok { background: rgba(16,185,129,0.10); border-color: rgba(52,211,153,0.42); }
    .qr-stage.err { background: rgba(239,68,68,0.10); border-color: rgba(248,113,113,0.42); }
    .qr-frame {
      background: #ffffff; padding: 8px; border-radius: 12px;
      box-shadow: 0 6px 20px rgba(0,0,0,0.26); margin: 8px 0;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .qr-frame svg { display: block; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="app">
    <div class="header">
      <div class="brand">
        <div class="brand-icon">✦</div>
        <div>
          <div class="brand-title">AGY Beautify <span id="hdrVer" class="muted" style="font-size:11px;font-weight:600;"></span></div>
          <div class="sub-txt">液态玻璃 · 主题壁纸 · 效率套件</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <div id="cdpBadge" class="badge">连接中...</div>
      </div>
    </div>

    <div class="tabs">
      <button type="button" class="tab active" data-tab="wallpaper">外观壁纸</button>
      <button type="button" class="tab" data-tab="modules">模块冲突<span id="tabConflictDot" class="tab-dot"></span></button>
      <button type="button" class="tab" data-tab="dashboard">用量仪表</button>
      <button type="button" class="tab" data-tab="ui">界面功能</button>
      <button type="button" class="tab" data-tab="remote">远程<span id="tabImDot" class="tab-dot ok"></span></button>
      <button type="button" class="tab" data-tab="reveal">右键定位</button>
    </div>

    <!-- Tab 1: Humanized Appearance, Liquid Glass & Wallpapers -->
    <section id="tab-wallpaper" class="panel active">
      <div id="appearanceOffBanner" class="mod-off-banner">
        <span>🎨 <b>外观美化模块已禁用</b>（当前零样式注入，完美兼容其他美化插件）</span>
        <button type="button" class="btn primary" id="btnEnableAppearance">一键启用</button>
      </div>
      <div class="card">
        <h3>界面深浅色 & 表面材质</h3>
        <div class="sub-txt" style="margin-bottom:6px;">界面配色（一键在浅色柔光 / 深色暗夜之间切换）</div>
        <div id="segTheme" class="seg">
          <button type="button" data-theme="auto">跟随系统</button>
          <button type="button" data-theme="light">☀ 浅色</button>
          <button type="button" data-theme="dark">🌙 深色</button>
        </div>
        <div class="sub-txt" style="margin:10px 0 6px;">玻璃材质风格</div>
        <div id="segGlass" class="seg">
          <button type="button" data-glass="liquid">💧 液态玻璃</button>
          <button type="button" data-glass="frosted">🧊 轻柔磨砂</button>
          <button type="button" data-glass="solid">■ 纯净实体</button>
        </div>
        <div class="toggle-row" style="margin-top:6px;">
          <div>
            <div class="toggle-title">阅读护眼玻璃底板</div>
            <div class="toggle-sub">为 AI 回复文字垫一层柔透玻璃，配任意高清壁纸都清晰不费眼</div>
          </div>
          <input type="checkbox" data-setting="readingSurface" />
        </div>
      </div>

      <div class="card">
        <h3>一键氛围预设（免调参）</h3>
        <div id="presetGrid" class="preset-grid"></div>
      </div>

      <div class="card">
        <h3>
          <span>主题字体（中英文同步适配）</span>
          <span id="fontActiveBadge" class="badge">跟随主题</span>
        </h3>
        <div id="fontGrid" class="font-grid"></div>
        <div id="fontDescText" class="sub-txt" style="margin-top:7px;line-height:1.45;"></div>
        <div id="customFontRow" class="row-actions" style="display:none;margin-top:8px;">
          <input id="customFontInput" type="text" placeholder="输入本机字体名，如 霞鹜文楷、Maple Mono、PingFang SC" />
          <button id="btnApplyCustomFont" type="button" class="btn primary">应用</button>
        </div>
      </div>

      <div class="card">
        <h3>
          <span>壁纸画廊（支持浅色 / 深色 / 自选）</span>
          <label class="btn primary" style="cursor:pointer;">
            + 选择图片
            <input id="wpUploadInput" type="file" accept="image/*" style="display:none;" />
          </label>
        </h3>
        <div id="wpDropzone" class="dropzone">
          拖放图片到此处、点击右上角按钮，或按 <b>Ctrl+V / ⌘V</b> 粘贴截图即可设为壁纸
        </div>
        <div class="filter-pills" id="wpFilters">
          <button type="button" class="f-pill active" data-filter="all">全部</button>
          <button type="button" class="f-pill" data-filter="light">☀ 浅色适配</button>
          <button type="button" class="f-pill" data-filter="dark">🌙 深色适配</button>
          <button type="button" class="f-pill" data-filter="custom">🖼 我的壁纸</button>
        </div>
        <div id="wpGrid" class="wp-grid"></div>
        <div class="row-actions" style="margin-top:9px;">
          <input id="wpPathInput" type="text" placeholder="或粘贴本地图片路径，如 C:\\Pictures\\bg.jpg" />
          <button id="btnImportPath" type="button" class="btn">导入</button>
        </div>
        <div id="wpUploadMsg" class="sub-txt" style="margin-top:5px;"></div>

        <details class="advanced">
          <summary>构图与画质精细微调</summary>
          <div class="sub-txt" style="margin:8px 0 5px;">构图焦点（人物壁纸推荐「偏上」）</div>
          <div id="segPos" class="seg">
            <button type="button" data-pos="top">偏上构图</button>
            <button type="button" data-pos="center">居中构图</button>
            <button type="button" data-pos="bottom">偏下构图</button>
          </div>
          <div class="slider-row">
            <div class="slider-head"><span>遮罩浓度（越低壁纸越清晰）</span><span id="valScrim">42%</span></div>
            <input id="rngScrim" type="range" min="0" max="90" step="2" value="42" />
          </div>
          <div class="slider-row">
            <div class="slider-head"><span>液态玻璃强度</span><span id="valGlass">78%</span></div>
            <input id="rngGlass" type="range" min="20" max="100" step="2" value="78" />
          </div>
          <div class="slider-row">
            <div class="slider-head"><span>壁纸背景模糊</span><span id="valBlur">0 px</span></div>
            <input id="rngBlur" type="range" min="0" max="20" step="1" value="0" />
          </div>
          <div class="slider-row">
            <div class="slider-head"><span>壁纸亮度</span><span id="valBright">100%</span></div>
            <input id="rngBright" type="range" min="50" max="130" step="2" value="100" />
          </div>
          <div class="slider-row">
            <div class="slider-head"><span>色彩饱和度</span><span id="valSat">108%</span></div>
            <input id="rngSat" type="range" min="60" max="150" step="2" value="108" />
          </div>
        </details>
      </div>
    </section>

    <!-- Tab 1B: Modular DIY & Plugin Conflict Detection -->
    <section id="tab-modules" class="panel">
      <div class="card" id="officialVerCard">
        <h3>
          <span>🏛️ Antigravity 官方版本状态</span>
          <span id="offVerBadge" class="badge">检测中...</span>
        </h3>
        <div id="offVerMeta" class="sub-txt" style="line-height:1.55;">正在读取本机 Antigravity 官方客户端版本与页面 DOM 锚点健康状态...</div>
        <div class="row-actions" style="margin-top:9px;flex-wrap:wrap;">
          <button id="btnSafeMode" type="button" class="btn">🛡️ 一键安全模式（全部静音）</button>
        </div>
        <div id="offActionMsg" class="sub-txt" style="margin-top:5px;"></div>
      </div>

      <div class="card">
        <h3>
          <span>🛡️ 插件冲突检测中心</span>
          <span id="cfStatusBadge" class="badge">扫描中...</span>
        </h3>
        <div class="sub-txt" id="cfSummaryText">自动扫描已安装插件、页面实时 DOM 注入与外部底层代理 (DLL / DYLD / LD_PRELOAD)，精准指出哪项模块与哪款插件冲突。</div>
        <div class="stats-grid" style="margin-top:8px;">
          <div class="stat-box"><div class="stat-label">已扫描插件</div><div id="cfScanned" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">活跃冲突（需处理）</div><div id="cfActive" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">已安全避让</div><div id="cfAvoided" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">已停用插件重叠</div><div id="cfInactive" class="stat-val">0</div></div>
        </div>
        <div class="row-actions" style="margin-top:9px;flex-wrap:wrap;">
          <button id="btnRescanConflicts" type="button" class="btn">↻ 重新扫描冲突</button>
          <button id="btnAvoidAllConflicts" type="button" class="btn primary" style="display:none;">🛡️ 一键避让全部活跃冲突</button>
          <button id="btnOpenWizardModal" type="button" class="btn">✨ 打开 DIY 欢迎向导弹窗</button>
        </div>
        <div id="cfActionMsg" class="sub-txt" style="margin-top:6px;"></div>
        <div id="cfConflictList" style="margin-top:9px;"></div>
        <details class="advanced" style="margin-top:8px;">
          <summary>查看已扫描的全部插件明细</summary>
          <div id="cfPluginList" style="margin-top:8px;"></div>
        </details>
      </div>

      <div class="card">
        <h3>
          <span>🧩 全功能模块化 DIY（10 项独立开关）</span>
          <span id="modEnabledCount" class="muted">10 / 10</span>
        </h3>
        <div class="sub-txt" style="margin-bottom:8px;">只勾选你需要的功能；取消勾选后对应模块会立即停止注入与事件监听，与其他插件和平共存。</div>
        <div class="filter-pills" id="modProfileBtns">
          <button type="button" class="f-pill" data-mprof="full">✨ 全能满血</button>
          <button type="button" class="f-pill" data-mprof="smart-avoid">🛡️ 智能防冲突</button>
          <button type="button" class="f-pill" data-mprof="efficiency">⚡ 纯效率 (关美化)</button>
          <button type="button" class="f-pill" data-mprof="visual">🎨 纯美学轻享</button>
        </div>
        <div id="modToggleList"></div>
      </div>
    </section>

    <!-- Tab 2: Context & Token Dashboard -->
    <section id="tab-dashboard" class="panel">
      <div class="card">
        <h3><span>当前会话上下文</span> <span id="ctxModel" class="muted"></span></h3>
        <div class="gauge-row">
          <svg width="68" height="68" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="29" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="6"/>
            <circle id="ctxArc" cx="36" cy="36" r="29" fill="none" stroke="#38bdf8" stroke-width="6"
              stroke-linecap="round" stroke-dasharray="182.2" stroke-dashoffset="182.2" transform="rotate(-90 36 36)"/>
            <text id="ctxPctText" x="36" y="40" text-anchor="middle" fill="currentColor" font-size="14" font-weight="700">0%</text>
          </svg>
          <div class="gauge-meta">
            <div id="ctxUsedMax" class="big-num">0 / 200K</div>
            <div id="ctxSubStats" class="sub-txt">缓存命中 — · 速率 —</div>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">缓存读取</div><div id="ctxCached" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">未缓存输入</div><div id="ctxUncached" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">思考 Token</div><div id="ctxThink" class="stat-val">0</div></div>
          <div class="stat-box"><div class="stat-label">回复输出</div><div id="ctxReply" class="stat-val">0</div></div>
        </div>
        <div class="toggle-row" style="margin-top:9px;border-top:1px solid var(--agy-border);padding-top:9px;">
          <div>
            <div class="toggle-title">对话结束自动压缩上下文 (/compact)</div>
            <div class="toggle-sub">当前上下文超过下方阈值时，等本轮回复结束后自动压缩</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <button id="btnCompactNow" type="button" class="btn primary" style="padding:4px 9px;font-size:11px;">⚡ 立即压缩</button>
            <input type="checkbox" data-setting="autoCompactEnabled" />
          </div>
        </div>
        <div class="slider-row" style="margin-bottom:2px;">
          <div class="slider-head"><span>自动压缩触发阈值</span><span id="valAutoCompact">80%</span></div>
          <input id="rngAutoCompact" type="range" min="40" max="95" step="1" value="80" />
        </div>
      </div>

      <div class="card">
        <h3>模型配额与重置时间（实时）</h3>
        <div id="quotaList" class="sub-txt">读取中...</div>
      </div>

      <div class="card">
        <h3><span>全局 Token 与美元</span> <span id="scannedConvs" class="muted"></span></h3>
        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">今日用量</div><div id="tokToday" class="stat-val">0</div><div id="usdToday" class="sub-txt">$0.00</div></div>
          <div class="stat-box"><div class="stat-label">近 7 天</div><div id="tokWeek" class="stat-val">0</div><div id="usdWeek" class="sub-txt">$0.00</div></div>
          <div class="stat-box"><div class="stat-label">近 30 天</div><div id="tokMonth" class="stat-val">0</div><div id="usdMonth" class="sub-txt">$0.00</div></div>
          <div class="stat-box"><div class="stat-label">累计总量</div><div id="tokAll" class="stat-val">0</div><div id="usdAll" class="sub-txt">$0.00</div></div>
        </div>
        <div id="dailyChart" class="daily-chart"></div>
        <div id="modelUsageList" style="margin-top:8px;"></div>
      </div>
    </section>

    <!-- Tab 3: Gemini Model Picker, Auto Chinese, Thought Chain & Capsule -->
    <section id="tab-ui" class="panel">
      <div class="card">
        <h3>Gemini 星尘模型选择器</h3>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">启用星尘滑条并自动屏蔽原生下拉菜单</div>
            <div class="toggle-sub">悬浮于对话框正上方，支持 ⚡ Orchestrator 与点击切换模型家族；按住 Shift 点击可开原生菜单</div>
          </div>
          <input type="checkbox" data-setting="geminiModelPicker" />
        </div>
        <div class="preview-strip">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;">
            <span>⚡</span>
            <strong style="background:linear-gradient(90deg,#60a5fa,#a78bfa,#38bdf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">XHigh › Gemini 4 Neon</strong>
            <span>↻</span>
          </div>
          <div class="preview-bar"><span class="preview-thumb"></span></div>
        </div>
      </div>

      <div class="card">
        <h3>界面自动汉化（zh-CN）</h3>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">自动汉化 Antigravity 界面</div>
            <div class="toggle-sub">跳过对话正文与代码块，关闭后即时还原英文</div>
          </div>
          <input type="checkbox" data-setting="autoChinese" />
        </div>
      </div>

      <div class="card">
        <h3>左侧监控台、左下角状态卡、思维链 & 底栏胶囊（✦）</h3>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">运行中实时显示思维链与步骤心跳提示</div>
            <div class="toggle-sub">任务执行时实时展示当前思考摘要、正在调用的工具与连接心跳，避免只看计时器以为掉线</div>
          </div>
          <input type="checkbox" data-setting="showLiveThoughtChain" />
        </div>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">在左侧导航栏显示「监控台」入口</div>
            <div class="toggle-sub">点开后在右侧全屏展示总 Token、美元、缓存节省与模型统计</div>
          </div>
          <input type="checkbox" data-setting="showSidebarMonitor" />
        </div>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">在左下角显示配额重置 & 上下文压缩卡片</div>
            <div class="toggle-sub">固定于左侧栏「设置」上方，随时查看 5h/周额度重置倒计时并一键压缩或拖动阈值</div>
          </div>
          <input type="checkbox" data-setting="showSidebarDock" />
        </div>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">显示底栏美化 & 用量快捷胶囊</div>
            <div class="toggle-sub">点击胶囊可直接在对话框上方快切深浅色、液态玻璃与壁纸</div>
          </div>
          <input type="checkbox" data-setting="showContextCapsule" />
        </div>
        <div class="sub-txt" style="margin:6px 0 5px;">胶囊显示密度（检测到 agy-capsule 时自动精简防重复）</div>
        <div id="segCapsule" class="seg">
          <button type="button" data-cap="auto">智能避让</button>
          <button type="button" data-cap="compact">极简图标</button>
          <button type="button" data-cap="full">完整数据</button>
        </div>
      </div>
    </section>

    <!-- Tab 4C: Module #14 Zero-Dependency IM Remote Bridge (Feishu & WeCom Smart Robot) -->
    <section id="tab-remote" class="panel">
      <div class="card">
        <h3>
          <span>📱 手机扫码远程控制 Antigravity</span>
          <span id="imGlobalBadge" class="badge">未开启</span>
        </h3>
        <div class="sub-txt" style="line-height:1.5;">
          <b>纯原生零依赖 · 后台静默运行 · 免公网 IP</b>：扫码建机器人后，手机发消息直接在<b>后台静默投递</b>，切对话不打扰电脑桌面。支持 <code>/list</code> 查对话、<code>/use 序号</code> 后台静默锁定、<code>/new</code> 后台新建、<code>/shot</code> 截屏与 <code>/approve</code> 审批。
        </div>

        <div class="qr-btn-grid">
          <button id="btnImQrFeishu" type="button" class="qr-cta-btn">
            <span class="qr-cta-title">📷 飞书扫码一键绑定</span>
            <span class="qr-cta-sub">扫码建机器人 · 自动认主</span>
          </button>
          <button id="btnImQrWecom" type="button" class="qr-cta-btn wecom">
            <span class="qr-cta-title">📷 企微扫码一键绑定</span>
            <span class="qr-cta-sub">智能机器人 · 免填密钥</span>
          </button>
        </div>

        <div class="qr-status-row">
          <div class="qr-status-pill">
            <span style="font-weight:600;">🪶 飞书</span>
            <span id="imFeishuQuickBadge" class="badge">未连接</span>
          </div>
          <div class="qr-status-pill">
            <span style="font-weight:600;">💼 企微</span>
            <span id="imWecomQuickBadge" class="badge">未连接</span>
          </div>
        </div>

        <div id="imTargetConvBar" style="margin:6px 0 8px;padding:7px 9px;border-radius:10px;background:rgba(99,102,241,0.09);border:1px solid rgba(129,140,248,0.34);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span id="imTargetConvModeLbl" style="font-size:10.5px;font-weight:700;color:var(--agy-text-sub);">🔇 当前后台遥控对话</span>
            <div style="display:flex;align-items:center;gap:5px;">
              <span id="imTargetConvMeta" class="badge">检测中</span>
              <button id="btnImUnpinConv" type="button" class="btn" style="display:none;padding:2px 6px;font-size:10px;">🔓 取消锁定</button>
            </div>
          </div>
          <div id="imTargetConvTitle" style="font-size:12px;font-weight:700;color:var(--agy-text);margin-top:3px;word-break:break-word;">后台静默运行 · 默认跟随桌面当前对话</div>
          <div class="sub-txt" style="margin-top:2px;line-height:1.4;">
            手机发 <code>/use 序号</code> 仅在后台静默切换（不切电脑画面） · <code>/new 需求</code> 后台新建 · <code>/use auto</code> 恢复跟随
          </div>
        </div>

        <div id="imQrStage" class="qr-stage">
          <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px;">
            <span id="imQrTitle" style="font-size:12px;font-weight:700;color:var(--agy-text);">📷 手机扫码绑定</span>
            <span id="imQrCountdown" class="badge warn">等待扫码</span>
          </div>
          <div id="imQrFrame" class="qr-frame" style="display:none;"></div>
          <div id="imQrMsg" class="sub-txt" style="line-height:1.5;max-width:340px;">正在准备二维码...</div>
          <div class="row-actions" style="justify-content:center;flex-wrap:wrap;margin-top:8px;">
            <button id="btnImQrRefresh" type="button" class="btn">↻ 刷新二维码</button>
            <a id="lnkImQrBackup" class="btn" href="#" target="_blank" rel="noopener" style="display:none;">🔗 浏览器打开</a>
            <button id="btnImQrCancel" type="button" class="btn">✕ 收起</button>
          </div>
        </div>

        <div id="imFeishuChatBar" style="display:none;margin:6px 0 8px;padding:7px 9px;border-radius:10px;background:rgba(16,185,129,0.09);border:1px solid rgba(52,211,153,0.34);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:11px;font-weight:600;color:var(--agy-text);">🪶 飞书机器人已就绪，扫码直达聊天窗</span>
            <button id="btnImToggleChatQr" type="button" class="btn" style="padding:3px 8px;font-size:10.5px;">显示聊天码</button>
          </div>
          <div id="imFeishuChatQrWrap" style="display:none;text-align:center;margin-top:8px;">
            <div id="imFeishuChatQrFrame" class="qr-frame"></div>
            <div class="sub-txt">用手机飞书扫一扫即可直接打开机器人对话窗口</div>
          </div>
        </div>

        <div class="toggle-row">
          <div>
            <div class="toggle-title">启用远程桥接模块（总开关）</div>
            <div class="toggle-sub">关闭即彻底断开所有长连接与通知推送</div>
          </div>
          <input id="chkImBridgeEnabled" type="checkbox" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">✅ 长任务完成时自动推送结果摘要与配额</div></div>
          <input id="chkImNotifyDone" type="checkbox" checked />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">⚠️ 检测到等待审批弹窗时立刻告警（可回复 /approve 放行）</div></div>
          <input id="chkImNotifyApproval" type="checkbox" checked />
        </div>

        <div class="row-actions" style="margin-top:8px;flex-wrap:wrap;justify-content:space-between;">
          <span id="imBoundSummary" class="sub-txt">已绑定账号：飞书 0 · 企微 0</span>
          <div style="display:flex;gap:6px;">
            <button id="btnImTestPush" type="button" class="btn">🔔 发测试通知</button>
            <button id="btnImClearBind" type="button" class="btn">🧹 清空绑定</button>
          </div>
        </div>
        <div id="imActionMsg" class="sub-txt" style="margin-top:5px;"></div>
      </div>

      <div class="card">
        <details class="advanced" style="margin-top:0;border-top:none;padding-top:0;">
          <summary style="font-weight:700;font-size:11.5px;">🔧 已有机器人？手动填写凭据 & 6 位安全配对码</summary>

          <div class="pair-box" style="margin-top:8px;">
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--agy-text);">🔑 6 位安全配对码（手动添加/换绑账号）</div>
              <div id="imPairSub" class="sub-txt" style="margin-top:2px;">点右侧生成 6 位配对码后，直接发给飞书/企微机器人即自动绑定</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
              <div id="imPairCodeBox" class="pair-code" style="display:none;">------</div>
              <button id="btnImGenPair" type="button" class="btn primary" style="white-space:nowrap;">🔑 生成配对码</button>
            </div>
          </div>

          <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--agy-border);">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
              <span style="font-size:11.5px;font-weight:700;color:var(--agy-text);">🪶 飞书机器人（手动凭据）</span>
              <span id="imFeishuBadge" class="badge">未连接</span>
            </div>
            <div class="toggle-row" style="margin-bottom:6px;">
              <div>
                <div class="toggle-title">启用飞书双向长连接</div>
                <div class="toggle-sub">纯 Node 原生解析 <code>pbbp2</code> 长连接帧，免装 SDK</div>
              </div>
              <input id="chkImFeishuEnabled" type="checkbox" />
            </div>
            <div style="display:grid;grid-template-columns:1fr auto;gap:6px;margin-bottom:6px;">
              <input id="inpImFeishuAppId" type="text" placeholder="飞书 App ID（cli_xxxxxxxx）" />
              <select id="selImFeishuDomain" class="dsh-select" style="width:96px;">
                <option value="feishu">飞书国内</option>
                <option value="lark">Lark 国际</option>
              </select>
            </div>
            <div class="row-actions">
              <input id="inpImFeishuSecret" type="password" placeholder="App Secret（本地 0600 独立保存）" autocomplete="off" />
              <button id="btnImSaveFeishu" type="button" class="btn primary" style="white-space:nowrap;">保存并连接</button>
            </div>
            <div id="imFeishuErr" class="sub-txt" style="margin-top:5px;color:var(--agy-err);"></div>
            <details class="advanced" style="margin-top:6px;">
              <summary>📖 手动创建飞书机器人 3 步指南</summary>
              <div class="sub-txt" style="margin-top:5px;line-height:1.55;">
                1. 前往 <b>open.feishu.cn</b> 创建「企业自建应用」→ 添加「机器人」，复制 <code>App ID</code> 与 <code>App Secret</code>；<br/>
                2. 权限管理开通 <code>im:message</code>、<code>im:message:send_as_bot</code>、<code>im:resource</code>；<br/>
                3. 事件与回调选择 <b>「使用长连接接收事件」</b>，订阅 <code>im.message.receive_v1</code> 并发布上线。
              </div>
            </details>
          </div>

          <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--agy-border);">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
              <span style="font-size:11.5px;font-weight:700;color:var(--agy-text);">💼 企业微信智能机器人（手动凭据）</span>
              <span id="imWecomBadge" class="badge">未连接</span>
            </div>
            <div class="toggle-row" style="margin-bottom:6px;">
              <div>
                <div class="toggle-title">启用企业微信智能机器人长连接</div>
                <div class="toggle-sub">直连 <code>wss://openws.work.weixin.qq.com</code>，免加解密、支持发截屏</div>
              </div>
              <input id="chkImWecomEnabled" type="checkbox" />
            </div>
            <div style="margin-bottom:6px;">
              <input id="inpImWecomBotId" type="text" placeholder="智能机器人 Bot ID" style="width:100%;" />
            </div>
            <div class="row-actions">
              <input id="inpImWecomSecret" type="password" placeholder="长连接专用 Secret（本地 0600 独立保存）" autocomplete="off" />
              <button id="btnImSaveWecom" type="button" class="btn primary" style="white-space:nowrap;">保存并连接</button>
            </div>
            <div id="imWecomErr" class="sub-txt" style="margin-top:5px;color:var(--agy-err);"></div>
            <details class="advanced" style="margin-top:6px;">
              <summary>📖 手动创建企微智能机器人 3 步指南</summary>
              <div class="sub-txt" style="margin-top:5px;line-height:1.55;">
                1. 企业微信「工作台 → 智能机器人」→ 创建机器人 → <b>API 模式创建</b>；<br/>
                2. 连接方式勾选 <b>「使用长连接」</b>，复制生成的 <code>Bot ID</code> 与 <code>Secret</code>；<br/>
                3. 保存连接后发 6 位配对码即可绑定（同一 Bot ID 同时仅允许 1 条在线长连接）。
              </div>
            </details>
          </div>
        </details>
      </div>

      <div class="card">
        <details class="advanced" style="margin-top:0;border-top:none;padding-top:0;">
          <summary style="font-weight:700;font-size:11.5px;">🔔 可选：单向群机器人 Webhook & 实时收发日志</summary>
          <div class="toggle-row" style="margin-top:7px;">
            <div>
              <div class="toggle-title">同时推送至群机器人 Webhook</div>
              <div class="toggle-sub">自动识别飞书 / 企业微信 / 钉钉群机器人 URL（10 秒单向通知）</div>
            </div>
            <input id="chkImWebhookEnabled" type="checkbox" />
          </div>
          <div class="row-actions" style="margin-top:6px;">
            <input id="inpImWebhookUrl" type="password" placeholder="粘贴飞书 / 企微 / 钉钉群机器人 Webhook URL" autocomplete="off" />
            <button id="btnImSaveWebhook" type="button" class="btn primary" style="white-space:nowrap;">保存</button>
          </div>
          <div id="imWebhookStatus" class="sub-txt" style="margin-top:4px;"></div>

          <div style="font-size:11px;font-weight:700;margin:10px 0 4px;color:var(--agy-text);">📋 最近桥接日志</div>
          <div id="imBridgeLogs" class="im-log-box">暂无日志。</div>
        </details>
      </div>
    </section>

    <!-- Tab 4: Right-Click Reveal File & Side-Panel Office Preview -->
    <section id="tab-reveal" class="panel">
      <div class="card">
        <h3>📄 侧边栏 Office 文档预览（Word / Excel / PPT / CSV）</h3>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">启用侧边栏 Office 文档快速预览</div>
            <div class="toggle-sub">点击对话或文件树中的 .docx / .xlsx / .pptx / .csv 时，直接在右侧预览面板渲染正文、三线表、多工作表与幻灯片，文件改动自动刷新</div>
          </div>
          <input type="checkbox" data-setting="officePreviewEnabled" />
        </div>
      </div>

      <div class="card">
        <h3>文件右键定位设置</h3>
        <div class="toggle-row">
          <div>
            <div class="toggle-title">启用文件右键菜单（Open in Folder）</div>
            <div class="toggle-sub">覆盖文件胶囊、Markdown 表格清单、Artifact、变更文件与文件树</div>
          </div>
          <input type="checkbox" data-setting="revealEnabled" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">识别回复中的行内代码路径</div></div>
          <input type="checkbox" data-setting="revealDetectCodePaths" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">优先使用系统原生右键菜单</div></div>
          <input type="checkbox" data-setting="revealUseNativeMenu" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">显示「用默认程序打开」</div></div>
          <input type="checkbox" data-setting="revealShowOpenFile" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">显示「复制完整路径 / 文件夹路径」</div></div>
          <input type="checkbox" data-setting="revealShowCopyActions" />
        </div>
        <div class="toggle-row">
          <div><div class="toggle-title">显示「在终端中打开此目录」</div></div>
          <input type="checkbox" data-setting="revealShowTerminal" />
        </div>
      </div>

      <div class="card">
        <h3>快速定位</h3>
        <div class="row-actions">
          <input id="quickPath" type="text" placeholder="输入或粘贴文件路径 / file:// URI" />
          <button id="btnQuickReveal" type="button" class="btn primary">打开文件夹</button>
        </div>
        <div id="quickRevealMsg" class="sub-txt" style="margin-top:5px;"></div>
      </div>

      <div class="card">
        <h3><span>最近定位记录</span> <button id="btnClearReveals" type="button" class="btn">清空</button></h3>
        <div id="revealHistory" class="sub-txt">暂无记录</div>
      </div>
    </section>
  </div>
  <script src="/app.js"></script>
</body>
</html>`;
}
