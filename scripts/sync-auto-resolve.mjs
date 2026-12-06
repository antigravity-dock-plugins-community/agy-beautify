#!/usr/bin/env node
/**
 * AGY Beautify 上游同步自动适配与冲突解决脚本。
 *
 * 在 `git merge --no-commit --no-ff refs/upstream-tags/<tag>` 之后执行：
 * 1. 自动剔除 AGY Dock 禁用的独立模块与冲突（modify/delete / add/add）；
 * 2. 自动同步 package.json / plugin.json / agy-plugin.json / agy-dock-entry.mjs 版本号与文案；
 * 3. 自动将上游新增的 sidecars/beautify_hub/*.mjs 模块纳入 scripts/package.py 的 INCLUDE_HUB_FILES；
 * 4. 自动处理 README / conflict_detector.mjs / settings.mjs / beautify.test.mjs / server.mjs 中的已知固定差异块；
 * 5. 对全部 .mjs 文件运行 node --check，并输出 JSON 结果供 GitHub Actions 判断是否可直接合入。
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

export const BANNED_PATHS = [
  'sidecars/beautify_hub/proxy_bridge.mjs',
  'sidecars/beautify_hub/setup_notun.mjs',
  'sidecars/beautify_hub/updater.mjs',
  'sidecars/beautify_hub/sidecar.json',
  'sidecars/beautify_hub/ext_subagent.mjs',
  'hooks.json',
  'hooks/ext_subagent_hook.mjs',
  'mcp_config.json',
  'mcp/dsh_mcp_server.mjs',
];

const BANNED_BASENAMES = new Set([
  'proxy_bridge.mjs',
  'setup_notun.mjs',
  'updater.mjs',
  'ext_subagent.mjs',
]);

function parseArgs(argv) {
  const out = { upstreamTag: '', upstreamRef: '', dryRun: false, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = String(argv[i] || '');
    if (a === '--upstream-tag' && argv[i + 1]) out.upstreamTag = String(argv[++i]);
    else if (a === '--upstream-ref' && argv[i + 1]) out.upstreamRef = String(argv[++i]);
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--json') out.json = true;
  }
  return out;
}

function runGit(args, { allowFail = false, cwd = REPO_ROOT } = {}) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }).trim();
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

function gitShowText(ref, relPath, cwd = REPO_ROOT) {
  try {
    return execFileSync('git', ['show', `${ref}:${relPath}`], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch {
    return null;
  }
}

export function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((x) => Number.parseInt(x, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
  }
  return 0;
}

export function bumpPatch(v) {
  const parts = String(v || '0.0.0').replace(/^v/i, '').split('.').map((x) => Number.parseInt(x, 10) || 0);
  return `${parts[0] || 0}.${parts[1] || 0}.${(parts[2] || 0) + 1}`;
}

export function computeTargetVersion(oursVer, upstreamTag) {
  const cleanOurs = String(oursVer || '0.0.0').trim().replace(/^v/i, '');
  const cleanTheirs = String(upstreamTag || '0.0.0').trim().replace(/^v/i, '');
  return compareSemver(cleanTheirs, cleanOurs) > 0 ? cleanTheirs : bumpPatch(cleanOurs);
}

const CONFLICT_RE = /^<<<<<<<[^\r\n]*\r?\n([\s\S]*?)^=======\r?\n([\s\S]*?)^>>>>>>>[^\r\n]*(?:\r?\n|$)/gm;

export function hasConflictMarkers(text) {
  return /^(?:<<<<<<<|=======|>>>>>>>)(?:\s|$)/m.test(String(text || ''));
}

export function resolveConflictHunks(text, decideFn) {
  let unresolved = 0;
  const out = String(text || '').replace(CONFLICT_RE, (full, oursBlock, theirsBlock, offset) => {
    const picked = decideFn(oursBlock, theirsBlock, offset, full);
    if (picked === null || picked === undefined) {
      unresolved += 1;
      return full;
    }
    return picked;
  });
  return { text: out, unresolved: unresolved > 0 || hasConflictMarkers(out) };
}

function stripBannedMarkdownLines(block) {
  return block
    .split(/\r?\n/)
    .filter((line) => !/(proxy_bridge|setup_notun|NoTUN|一键.*更新|自更新|External CLI Subagent|dsh_mcp|ext_subagent|DSH)/i.test(line))
    .join('\n');
}

function resolveReadme(relPath, targetVersion, cwd = REPO_ROOT) {
  const full = path.join(cwd, relPath);
  if (!fs.existsSync(full)) return true;
  let text = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(text)) return true;
  const res = resolveConflictHunks(text, (ours, theirs) => {
    if (/AGY Dock|haoan33\.agy-beautify|插件市场|plugins\\/i.test(ours)) {
      return ours.replace(/\bv?\d+\.\d+\.\d+\b/g, (m) => (m.startsWith('v') ? `v${targetVersion}` : targetVersion));
    }
    return stripBannedMarkdownLines(theirs);
  });
  fs.writeFileSync(full, res.text, 'utf8');
  return !res.unresolved;
}

function resolveConflictDetector(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/conflict_detector.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (/PLUGIN_ROOT_DIR|DEFAULT_PLUGINS_DIR|resolveAntigravityExecutable/.test(ours)) {
      return ours;
    }
    if (/TESTED_OFFICIAL_VERSION\s*=/.test(theirs) && /TESTED_OFFICIAL_VERSION\s*=/.test(ours)) {
      return theirs;
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveSettings(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/settings.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (/noTunProxy|autoUpdate|extSubagent/.test(theirs) && !/noTunProxy|autoUpdate|extSubagent/.test(ours)) {
      const cleaned = theirs
        .split(/\r?\n/)
        .filter((line) => !/['"`]?(?:noTunProxy|autoUpdate|extSubagent|dsh)['"`]?/i.test(line))
        .join('\n');
      return cleaned;
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveBeautifyTest(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/beautify.test.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;

  // Read resolved MODULES_CATALOG entry count from settings.mjs if available
  let actualModuleCount = null;
  try {
    const settingsSrc = fs.readFileSync(path.join(cwd, 'sidecars/beautify_hub/settings.mjs'), 'utf8');
    const catMatch = settingsSrc.match(/export const MODULES_CATALOG\s*=\s*\[([\s\S]*?)\];/);
    if (catMatch) {
      actualModuleCount = (catMatch[1].match(/\bid\s*:/g) || []).length;
    }
  } catch {}

  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (/assert\.equal\(MODULES_CATALOG\.length/.test(ours) && /assert\.equal\(MODULES_CATALOG\.length/.test(theirs)) {
      if (actualModuleCount !== null) {
        return theirs
          .replace(/covers all \d+ independent/g, `covers all ${actualModuleCount} AGY Dock`)
          .replace(/assert\.equal\(MODULES_CATALOG\.length,\s*\d+\)/g, `assert.equal(MODULES_CATALOG.length, ${actualModuleCount})`)
          .replace(/assert\.equal\(keys\.size,\s*\d+\)/g, `assert.equal(keys.size, ${actualModuleCount})`);
      }
      return ours;
    }
    if (/External CLI Subagent|proxy_bridge|updater\.mjs|setup_notun|DSH stripped/i.test(ours + theirs)) {
      if (/DSH stripped/.test(ours)) return ours;
      if (!ours.trim() && /test\(['"`]External CLI Subagent/i.test(theirs) && !/Module #14/i.test(theirs)) {
        return ours;
      }
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveInjector(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/injector.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (/cdpPort:\s*\(\)\s*=>\s*activePort/.test(ours) && /return\s*\{/.test(theirs) && !/cdpPort:/.test(theirs)) {
      return theirs.replace(/(attachedPages:\s*\(\)\s*=>\s*sockets\.size,?)/, '$1\n    cdpPort: () => activePort,');
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveTelemetry(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/telemetry.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (/getUsageDashboardAsync/.test(ours) && /getUsageDashboard,/.test(theirs) && !/getUsageDashboardAsync/.test(theirs)) {
      return theirs.replace(/(getUsageDashboard,)/, '$1\n    getUsageDashboardAsync,');
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveUiHtml(cwd = REPO_ROOT) {
  const rel = 'sidecars/beautify_hub/ui_html.mjs';
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    if (!/tab-subagent/.test(ours) && /tab-subagent/.test(theirs)) {
      return theirs
        .replace(/[^\r\n]*data-tab="subagent"[^\r\n]*\r?\n?/g, '')
        .replace(/<section id="tab-subagent"[\s\S]*?<\/section>\s*\r?\n?/g, '');
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function resolveGenericStrippedMjs(rel, cwd = REPO_ROOT) {
  const full = path.join(cwd, rel);
  if (!fs.existsSync(full)) return true;
  const raw = fs.readFileSync(full, 'utf8');
  if (!hasConflictMarkers(raw)) return true;
  const res = resolveConflictHunks(raw, (ours, theirs) => {
    // Strip banned static imports from theirs if both blocks are import statements
    if (/^\s*import\s+/m.test(theirs) && !/^\s*function\s+/m.test(theirs)) {
      const cleanedImports = theirs
        .split(/\r?\n/)
        .filter((line) => !/(proxy_bridge|setup_notun|updater|ext_subagent)\.mjs/.test(line))
        .join('\n');
      if (cleanedImports.trim() || !ours.trim()) {
        return cleanedImports.endsWith('\n') || !cleanedImports ? cleanedImports : `${cleanedImports}\n`;
      }
    }
    // Only auto-resolve hunks where ours stripped banned standalone blocks and theirs only modified banned lines
    const isOursEmptyOrStub = !ours.trim() || /AGY Dock.*不支持|AGY Dock 托管模式/.test(ours);
    const isTheirsBanned = /(proxy_bridge|setup_notun|updater\.mjs|ext_subagent|performSafeUninstall|startSelfReloadWatcher|tab-subagent|dsh_mcp)/i.test(theirs);
    if (isOursEmptyOrStub && isTheirsBanned && !/imBridge|im_bridge|tab-remote|qr_svg/i.test(theirs)) {
      return ours;
    }
    return null;
  });
  if (!res.unresolved) {
    fs.writeFileSync(full, res.text, 'utf8');
    return true;
  }
  return false;
}

function syncPackagePyHubFiles(cwd = REPO_ROOT) {
  const pkgPyPath = path.join(cwd, 'scripts/package.py');
  const hubDir = path.join(cwd, 'sidecars/beautify_hub');
  if (!fs.existsSync(pkgPyPath) || !fs.existsSync(hubDir)) return [];

  const actualFiles = fs
    .readdirSync(hubDir)
    .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && !BANNED_BASENAMES.has(f))
    .sort();

  const src = fs.readFileSync(pkgPyPath, 'utf8');
  const m = src.match(/INCLUDE_HUB_FILES\s*=\s*\{([\s\S]*?)\}/);
  if (!m) return [];

  const existing = [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
  const added = actualFiles.filter((f) => !existing.includes(f));
  const mergedSet = actualFiles;

  const replacement = `INCLUDE_HUB_FILES = {\n${mergedSet.map((f) => `    "${f}",`).join('\n')}\n}`;
  const updated = src.replace(/INCLUDE_HUB_FILES\s*=\s*\{[\s\S]*?\}/, replacement);
  if (updated !== src) {
    fs.writeFileSync(pkgPyPath, updated, 'utf8');
  }
  return added;
}

export function autoResolveBeautifySync({ upstreamTag, upstreamRef, cwd = REPO_ROOT } = {}) {
  const ref = upstreamRef || (upstreamTag ? `refs/upstream-tags/${upstreamTag}` : 'MERGE_HEAD');

  // 1. Remove banned files (including modify/delete or add/add conflicts)
  const removedBanned = [];
  for (const banned of BANNED_PATHS) {
    const abs = path.join(cwd, banned);
    const inIndex = runGit(['ls-files', '--unmerged', '--', banned], { allowFail: true, cwd })
      || runGit(['ls-files', '--', banned], { allowFail: true, cwd });
    if (fs.existsSync(abs) || inIndex) {
      runGit(['rm', '-f', '--ignore-unmatch', '--', banned], { allowFail: true, cwd });
      if (fs.existsSync(abs)) fs.rmSync(abs, { force: true });
      removedBanned.push(banned);
    }
  }

  // 2. Compute target AGY Dock version
  const oursPkgRaw = gitShowText('HEAD', 'package.json', cwd) || fs.readFileSync(path.join(cwd, 'package.json'), 'utf8');
  const oursPkg = JSON.parse(oursPkgRaw);
  const targetVersion = computeTargetVersion(oursPkg.version, upstreamTag || '0.0.0');

  // 3. Synchronize package.json (always keep AGY Dock scripts & identity)
  oursPkg.version = targetVersion;
  fs.writeFileSync(path.join(cwd, 'package.json'), `${JSON.stringify(oursPkg, null, 2)}\n`, 'utf8');
  runGit(['add', 'package.json'], { allowFail: true, cwd });

  // 4. Synchronize plugin.json
  const theirsPluginRaw = gitShowText(ref, 'plugin.json', cwd);
  const oursPluginRaw = gitShowText('HEAD', 'plugin.json', cwd);
  if (theirsPluginRaw || oursPluginRaw) {
    const basePlugin = JSON.parse(theirsPluginRaw || oursPluginRaw);
    const oursPlugin = oursPluginRaw ? JSON.parse(oursPluginRaw) : {};
    basePlugin.name = oursPlugin.name || 'haoan33.agy-beautify';
    basePlugin.version = targetVersion;
    if (typeof basePlugin.description === 'string') {
      basePlugin.description = basePlugin.description
        .replace(/NoTUN[^,，。.]*[，,]?\s*/gi, '')
        .replace(/External CLI Subagent[^,，。.]*[，,]?\s*/gi, '')
        .replace(/\(\s*originally[^)]*\)/gi, '')
        .trim();
      if (!basePlugin.description.includes('AGY Dock')) {
        basePlugin.description = `${basePlugin.description} (AGY Dock Edition)`;
      }
    }
    fs.writeFileSync(path.join(cwd, 'plugin.json'), `${JSON.stringify(basePlugin, null, 2)}\n`, 'utf8');
    runGit(['add', 'plugin.json'], { allowFail: true, cwd });
  }

  // 5. Synchronize agy-plugin.json and agy-dock-entry.mjs fallback VERSION
  const agyManifestPath = path.join(cwd, 'agy-plugin.json');
  if (fs.existsSync(agyManifestPath)) {
    const agyManifest = JSON.parse(fs.readFileSync(agyManifestPath, 'utf8'));
    agyManifest.version = targetVersion;
    fs.writeFileSync(agyManifestPath, `${JSON.stringify(agyManifest, null, 2)}\n`, 'utf8');
    runGit(['add', 'agy-plugin.json'], { allowFail: true, cwd });
  }

  const entryPath = path.join(cwd, 'agy-dock-entry.mjs');
  if (fs.existsSync(entryPath)) {
    const entrySrc = fs.readFileSync(entryPath, 'utf8');
    const updatedEntry = entrySrc.replace(
      /(const VERSION = PKG\.version \|\| ')[^']*(';)/,
      `$1${targetVersion}$2`,
    );
    if (updatedEntry !== entrySrc) {
      fs.writeFileSync(entryPath, updatedEntry, 'utf8');
      runGit(['add', 'agy-dock-entry.mjs'], { allowFail: true, cwd });
    }
  }

  // 6. Auto-sync INCLUDE_HUB_FILES in scripts/package.py
  const addedHubFiles = syncPackagePyHubFiles(cwd);
  if (addedHubFiles.length > 0) {
    runGit(['add', 'scripts/package.py'], { allowFail: true, cwd });
  }

  // 7. Resolve README.md / README_EN.md and known .mjs conflicts
  const unmergedBefore = runGit(['diff', '--name-only', '--diff-filter=U'], { allowFail: true, cwd })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const resolvedFiles = [];
  for (const rel of unmergedBefore) {
    let ok = false;
    if (rel === 'README.md' || rel === 'README_EN.md') {
      ok = resolveReadme(rel, targetVersion, cwd);
    } else if (rel === 'sidecars/beautify_hub/conflict_detector.mjs') {
      ok = resolveConflictDetector(cwd);
    } else if (rel === 'sidecars/beautify_hub/settings.mjs') {
      ok = resolveSettings(cwd);
    } else if (rel === 'sidecars/beautify_hub/injector.mjs') {
      ok = resolveInjector(cwd);
    } else if (rel === 'sidecars/beautify_hub/telemetry.mjs') {
      ok = resolveTelemetry(cwd);
    } else if (rel === 'sidecars/beautify_hub/ui_html.mjs') {
      ok = resolveUiHtml(cwd);
    } else if (rel === 'sidecars/beautify_hub/beautify.test.mjs') {
      ok = resolveBeautifyTest(cwd);
    } else if (rel.endsWith('.mjs')) {
      ok = resolveGenericStrippedMjs(rel, cwd);
    }
    if (ok) {
      runGit(['add', '--', rel], { allowFail: true, cwd });
      resolvedFiles.push(rel);
    }
  }

  // 8. Check syntax of all .mjs files and verify remaining unmerged files
  const stillUnmerged = runGit(['diff', '--name-only', '--diff-filter=U'], { allowFail: true, cwd })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const syntaxErrors = [];
  if (stillUnmerged.length === 0) {
    const mjsFiles = [
      'agy-dock-entry.mjs',
      ...fs.readdirSync(path.join(cwd, 'sidecars/beautify_hub')).filter((f) => f.endsWith('.mjs')).map((f) => `sidecars/beautify_hub/${f}`),
      ...fs.readdirSync(path.join(cwd, 'test')).filter((f) => f.endsWith('.mjs')).map((f) => `test/${f}`),
    ];
    for (const rel of mjsFiles) {
      const abs = path.join(cwd, rel);
      if (!fs.existsSync(abs)) continue;
      if (hasConflictMarkers(fs.readFileSync(abs, 'utf8'))) {
        stillUnmerged.push(rel);
        continue;
      }
      try {
        execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe', windowsHide: true });
      } catch (err) {
        syntaxErrors.push({ file: rel, message: String(err?.stderr || err?.message || err).slice(0, 300) });
      }
    }
  }

  return {
    ok: stillUnmerged.length === 0 && syntaxErrors.length === 0,
    targetVersion,
    removedBanned,
    addedHubFiles,
    resolvedFiles,
    unresolvedFiles: [...new Set(stillUnmerged)],
    syntaxErrors,
  };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = parseArgs(process.argv.slice(2));
  const result = autoResolveBeautifySync(args);
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`[sync-auto-resolve] targetVersion=${result.targetVersion} ok=${result.ok}`);
    if (result.removedBanned.length) console.log(`  removed banned: ${result.removedBanned.join(', ')}`);
    if (result.addedHubFiles.length) console.log(`  added to package.py: ${result.addedHubFiles.join(', ')}`);
    if (result.resolvedFiles.length) console.log(`  auto-resolved: ${result.resolvedFiles.join(', ')}`);
    if (result.unresolvedFiles.length) console.log(`  still unresolved: ${result.unresolvedFiles.join(', ')}`);
    if (result.syntaxErrors.length) console.log(`  syntax errors: ${result.syntaxErrors.map((e) => e.file).join(', ')}`);
  }
  if (!result.ok) process.exitCode = 2;
}
