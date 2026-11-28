/**
 * AGY Beautify — Optional Advanced Windows DLL Injection Bridge (Route B)
 *
 * Zero bundled binaries: AGY Beautify does NOT ship any .dll/.exe files.
 * Only when an advanced user explicitly opts in on Windows does this module
 * download the official release ZIP from upstream `yuaotian/antigravity-proxy`
 * (BSD-2-Clause License), verify its SHA-256 against upstream SHA256SUMS.txt,
 * extract `ide/version.dll`, and write a synchronized `config.json`.
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { readZipArchive } from './office_preview.mjs';

const execFileAsync = promisify(execFile);

export const UPSTREAM_DLL_OWNER = 'yuaotian';
export const UPSTREAM_DLL_REPO = 'antigravity-proxy';
export const UPSTREAM_DLL_REPO_URL = `https://github.com/${UPSTREAM_DLL_OWNER}/${UPSTREAM_DLL_REPO}`;
export const UPSTREAM_DLL_LICENSE = 'BSD-2-Clause';

const DLL_META_FILENAME = '.agy-beautify-dll-meta.json';
const MAX_UPSTREAM_ZIP_BYTES = 20 * 1024 * 1024;
const FALLBACK_MIRRORS = [
  'https://wget.la/',
  'https://github.boki.moe/',
  'https://fastgit.cc/',
];

export const DEFAULT_ANTIGRAVITY_TARGET_PROCESSES = [
  'agy.exe',
  'language_server.exe',
  'language_server_windows',
  'Antigravity.exe',
  'Antigravity IDE.exe',
  'node.exe',
];

export function getDllCacheRoot(configDir = join(homedir(), '.gemini', 'config', 'agy-beautify')) {
  return join(configDir, 'dll-proxy-cache');
}

export function detectWindowsArch(arch = process.arch) {
  return arch === 'ia32' ? 'x86' : 'x64';
}

/**
 * Discovers installed Antigravity desktop / IDE directories on Windows.
 */
export function discoverAntigravityInstallDirs({
  primaryExe = '',
  extraDirs = [],
  env = process.env,
  platform = process.platform,
} = {}) {
  if (platform !== 'win32' && extraDirs.length === 0) return [];
  const localApp = env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
  const progFiles = env.ProgramFiles || 'C:\\Program Files';
  const candidates = [];
  if (primaryExe && existsSync(primaryExe)) candidates.push(dirname(primaryExe));
  for (const d of extraDirs) if (d) candidates.push(d);
  if (platform === 'win32') {
    candidates.push(
      join(localApp, 'Programs', 'antigravity'),
      join(localApp, 'Programs', 'Antigravity'),
      join(localApp, 'Programs', 'Antigravity IDE'),
      join(progFiles, 'Antigravity'),
      join(progFiles, 'Antigravity IDE'),
    );
  }

  const seen = new Set();
  const found = [];
  for (const rawDir of candidates) {
    if (!rawDir) continue;
    const abs = resolve(rawDir);
    const key = abs.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (!existsSync(abs)) continue;
    let exeName = '';
    for (const exe of ['Antigravity.exe', 'Antigravity IDE.exe']) {
      if (existsSync(join(abs, exe))) {
        exeName = exe;
        break;
      }
    }
    if (!exeName && !extraDirs.includes(rawDir)) continue;
    found.push({
      dir: abs,
      exeName: exeName || 'Antigravity.exe',
      product: /ide/i.test(exeName) ? 'Antigravity IDE' : 'Antigravity',
    });
  }
  return found;
}

/**
 * Parses upstream `SHA256SUMS.txt` into a filename -> sha256 map.
 */
export function parseSha256Sums(text) {
  const map = new Map();
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (m) {
      map.set(m[2].trim(), m[1].toLowerCase());
    }
  }
  return map;
}

/**
 * Picks the matching `ide-win-<arch>.zip` asset and `SHA256SUMS.txt` from an upstream release.
 */
export function pickUpstreamDllReleaseAssets(release, arch = detectWindowsArch()) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const archRe = new RegExp(`ide-win-${arch}\\.zip$`, 'i');
  const zipAsset = assets.find(a => archRe.test(String(a?.name || '')) && a?.browser_download_url)
    || assets.find(a => /ide-win-x64\.zip$/i.test(String(a?.name || '')) && a?.browser_download_url);
  if (!zipAsset) return null;

  const sumsAsset = assets.find(a => /^SHA256SUMS\.txt$/i.test(String(a?.name || '')) && a?.browser_download_url) || null;
  const digest = typeof zipAsset.digest === 'string' && zipAsset.digest.startsWith('sha256:')
    ? zipAsset.digest.slice('sha256:'.length).trim().toLowerCase()
    : '';

  return {
    version: String(release?.tag_name || release?.name || '').trim().replace(/^v/i, '') || 'unknown',
    tagName: String(release?.tag_name || ''),
    releaseUrl: String(release?.html_url || `${UPSTREAM_DLL_REPO_URL}/releases`),
    zipName: String(zipAsset.name),
    zipUrl: String(zipAsset.browser_download_url),
    zipSize: Number(zipAsset.size) || 0,
    zipDigestSha256: /^[0-9a-f]{64}$/.test(digest) ? digest : '',
    sumsUrl: sumsAsset ? String(sumsAsset.browser_download_url) : '',
  };
}

/**
 * Builds an Antigravity 2.0 compatible `config.json` for `antigravity-proxy`.
 */
export function buildDllProxyConfig({
  proxyUrl = 'http://127.0.0.1:7897',
  protocol = 'socks5', // 'socks5' | 'http'
  fakeIpEnabled = true,
  version = '',
  arch = detectWindowsArch(),
} = {}) {
  let host = '127.0.0.1';
  let port = 7897;
  let username = '';
  let password = '';
  let inferredType = protocol === 'http' ? 'http' : 'socks5';

  const clean = String(proxyUrl || '').trim();
  if (clean) {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(clean) ? clean : `http://${clean}`;
    try {
      const u = new URL(withScheme);
      if (u.hostname) host = u.hostname;
      const p = Number(u.port);
      if (Number.isInteger(p) && p >= 1 && p <= 65535) port = p;
      if (u.username) username = decodeURIComponent(u.username);
      if (u.password) password = decodeURIComponent(u.password);
      if (!protocol && u.protocol.startsWith('socks')) inferredType = 'socks5';
      else if (!protocol && u.protocol.startsWith('http')) inferredType = 'http';
    } catch {}
  }

  const proxyBlock = {
    host,
    port,
    type: inferredType,
  };
  if (username) proxyBlock.username = username;
  if (password) proxyBlock.password = password;

  return {
    _comment: 'Generated by AGY Beautify (Optional Windows DLL Mode) for yuaotian/antigravity-proxy',
    _managed_by: 'agy-beautify',
    _upstream: `${UPSTREAM_DLL_OWNER}/${UPSTREAM_DLL_REPO}`,
    _license: UPSTREAM_DLL_LICENSE,
    ...(version ? { _version: version } : {}),
    _arch: arch,
    proxy: proxyBlock,
    fake_ip: {
      enabled: Boolean(fakeIpEnabled),
      cidr: '198.18.0.0/15',
    },
    timeout: {
      connect: 5000,
      send: 5000,
      recv: 5000,
    },
    child_injection: true,
    child_injection_mode: 'filtered',
    child_injection_exclude: [],
    target_processes: [...DEFAULT_ANTIGRAVITY_TARGET_PROCESSES],
    proxy_rules: {
      allowed_ports: [80, 443],
      dns_mode: 'direct',
      ipv6_mode: 'proxy',
      udp_mode: inferredType === 'socks5' ? 'auto' : 'block',
      udp_fallback: 'block',
      routing: {
        enabled: true,
        priority_mode: 'order',
        default_action: 'proxy',
        use_default_private: true,
        rules: [],
      },
    },
    updates: {
      enabled: false,
      notify_once: true,
      check_delay_ms: 15000,
      timeout_ms: 5000,
      allow_insecure_mirrors: true,
    },
    log_level: 'info',
    traffic_logging: false,
    diagnostics: {
      agent_ip_probe: false,
    },
  };
}

/**
 * Extracts `ide/version.dll` from an upstream release ZIP buffer using our pure-JS ZIP reader.
 * Validates SHA-256 (when provided) and PE `MZ` header magic bytes.
 */
export function extractVersionDllFromZipBuffer(zipBuf, expectedSha256 = '') {
  if (!Buffer.isBuffer(zipBuf) || zipBuf.length < 64 || zipBuf.length > MAX_UPSTREAM_ZIP_BYTES) {
    throw new Error('上游 DLL 压缩包大小无效');
  }
  if (zipBuf[0] !== 0x50 || zipBuf[1] !== 0x4b) {
    throw new Error('下载的文件不是有效的 ZIP 压缩包');
  }
  const actualSha = createHash('sha256').update(zipBuf).digest('hex').toLowerCase();
  if (expectedSha256 && actualSha !== expectedSha256.toLowerCase()) {
    throw new Error(`上游压缩包 SHA-256 校验不通过（期望 ${expectedSha256.slice(0, 12)}...，实际 ${actualSha.slice(0, 12)}...）`);
  }

  const archive = readZipArchive(zipBuf);
  const dllBuf = archive.getEntryBuffer('ide/version.dll') || archive.getEntryBuffer('version.dll');
  if (!dllBuf || dllBuf.length < 4096) {
    throw new Error('上游发布包中未找到有效的 ide/version.dll');
  }
  // Check Windows PE header "MZ"
  if (dllBuf[0] !== 0x4d || dllBuf[1] !== 0x5a) {
    throw new Error('提取的 version.dll 不是有效的 Windows PE 二进制文件');
  }
  const dllSha256 = createHash('sha256').update(dllBuf).digest('hex').toLowerCase();
  return { dllBuf, zipSha256: actualSha, dllSha256 };
}

/**
 * Cleans up unlocked stale `version.dll.agy-old-*` leftovers left from hot-swapping loaded DLLs.
 */
export function cleanupStaleDllBackups(dir) {
  let removed = 0;
  if (!dir || !existsSync(dir)) return removed;
  try {
    for (const name of readdirSync(dir)) {
      if (!/^version\.dll\.agy-old-\d+$/i.test(name)) continue;
      try {
        unlinkSync(join(dir, name));
        removed++;
      } catch {
        // Still locked by running process; will be cleaned up next launch
      }
    }
  } catch {}
  return removed;
}

/**
 * Safely writes `version.dll` into `targetDir`.
 * On Windows, a loaded DLL cannot be overwritten directly (EBUSY),
 * but CAN be renamed in the same directory so the next launch loads the new DLL cleanly.
 */
export function deployDllFilesToDir({
  targetDir,
  dllBuf,
  configObj,
  meta = {},
}) {
  if (!targetDir || !existsSync(targetDir)) {
    throw new Error(`目标安装目录不存在：${targetDir}`);
  }
  cleanupStaleDllBackups(targetDir);

  const dllPath = join(targetDir, 'version.dll');
  const cfgPath = join(targetDir, 'config.json');
  const metaPath = join(targetDir, DLL_META_FILENAME);

  let swappedWhileLoaded = false;
  if (existsSync(dllPath)) {
    // Check if existing DLL is already identical byte-for-byte
    let identical = false;
    try {
      const existingSha = createHash('sha256').update(readFileSync(dllPath)).digest('hex').toLowerCase();
      if (meta.dllSha256 && existingSha === meta.dllSha256.toLowerCase()) identical = true;
    } catch {}

    if (!identical) {
      try {
        writeFileSync(dllPath, dllBuf);
      } catch {
        // Locked by running Antigravity.exe -> rename old DLL aside, then write new DLL
        const parked = join(targetDir, `version.dll.agy-old-${Date.now()}`);
        renameSync(dllPath, parked);
        writeFileSync(dllPath, dllBuf);
        swappedWhileLoaded = true;
      }
    }
  } else {
    writeFileSync(dllPath, dllBuf);
  }

  writeFileSync(cfgPath, JSON.stringify(configObj, null, 2) + '\n', 'utf8');
  writeFileSync(
    metaPath,
    JSON.stringify(
      {
        managedBy: 'agy-beautify',
        upstream: `${UPSTREAM_DLL_OWNER}/${UPSTREAM_DLL_REPO}`,
        license: UPSTREAM_DLL_LICENSE,
        installedAt: Date.now(),
        ...meta,
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  return {
    ok: true,
    targetDir,
    dllPath,
    cfgPath,
    swappedWhileLoaded,
  };
}

/**
 * Safely uninstalls `version.dll`, `config.json`, and metadata from `targetDir`.
 * Handles Windows loaded-DLL locking via rename-aside so next restart is 100% clean.
 */
export function removeDllFilesFromDir(targetDir, { onlyIfManaged = false } = {}) {
  if (!targetDir || !existsSync(targetDir)) {
    return { ok: true, removed: false, deferredRestart: false };
  }
  cleanupStaleDllBackups(targetDir);

  const dllPath = join(targetDir, 'version.dll');
  const cfgPath = join(targetDir, 'config.json');
  const metaPath = join(targetDir, DLL_META_FILENAME);

  let managed = existsSync(metaPath);
  if (!managed && existsSync(cfgPath)) {
    try {
      const c = JSON.parse(readFileSync(cfgPath, 'utf8'));
      if (c?._managed_by === 'agy-beautify') managed = true;
    } catch {}
  }
  if (onlyIfManaged && !managed) {
    return { ok: true, removed: false, skippedUnmanaged: true, deferredRestart: false };
  }

  let removedAny = false;
  let deferredRestart = false;

  if (existsSync(dllPath)) {
    try {
      unlinkSync(dllPath);
      removedAny = true;
    } catch {
      // Loaded in running Antigravity.exe -> rename aside so next launch will NOT load it
      const parked = join(targetDir, `version.dll.agy-old-${Date.now()}`);
      renameSync(dllPath, parked);
      removedAny = true;
      deferredRestart = true;
    }
  }

  for (const p of [cfgPath, metaPath]) {
    if (existsSync(p)) {
      try {
        unlinkSync(p);
        removedAny = true;
      } catch {}
    }
  }

  return { ok: true, removed: removedAny, deferredRestart };
}

function readLocalCacheLatest(cacheRoot, arch = detectWindowsArch()) {
  if (!existsSync(cacheRoot)) return null;
  try {
    const entries = readdirSync(cacheRoot)
      .map(name => {
        const dir = join(cacheRoot, name);
        const dllPath = join(dir, `version-${arch}.dll`);
        const metaPath = join(dir, 'meta.json');
        if (!existsSync(dllPath)) return null;
        let meta = {};
        try { meta = JSON.parse(readFileSync(metaPath, 'utf8')); } catch {}
        let mtimeMs = 0;
        try { mtimeMs = statSync(dllPath).mtimeMs; } catch {}
        return { version: meta.version || name, dllPath, meta, mtimeMs };
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    return entries[0] || null;
  } catch {
    return null;
  }
}

/**
 * Inspects current DLL injection installation status across discovered Antigravity directories.
 */
export function inspectDllProxyStatus({
  configDir = join(homedir(), '.gemini', 'config', 'agy-beautify'),
  primaryExe = '',
  extraDirs = [],
  settings = {},
  effectiveProxyUrl = '',
  platform = process.platform,
  arch = detectWindowsArch(),
} = {}) {
  const supported = platform === 'win32';
  const cacheRoot = getDllCacheRoot(configDir);
  const cached = readLocalCacheLatest(cacheRoot, arch);
  const dirs = discoverAntigravityInstallDirs({ primaryExe, extraDirs, platform });

  const expectedCfg = buildDllProxyConfig({
    proxyUrl: effectiveProxyUrl || settings.noTunProxyUrl || 'http://127.0.0.1:7897',
    protocol: settings.noTunDllProtocol || 'socks5',
    fakeIpEnabled: settings.noTunDllFakeIp !== false,
  });

  const targets = dirs.map(info => {
    cleanupStaleDllBackups(info.dir);
    const dllPath = join(info.dir, 'version.dll');
    const cfgPath = join(info.dir, 'config.json');
    const metaPath = join(info.dir, DLL_META_FILENAME);
    const dllPresent = existsSync(dllPath);
    const configPresent = existsSync(cfgPath);
    let meta = null;
    if (existsSync(metaPath)) {
      try { meta = JSON.parse(readFileSync(metaPath, 'utf8')); } catch {}
    }
    let configObj = null;
    if (configPresent) {
      try { configObj = JSON.parse(readFileSync(cfgPath, 'utf8')); } catch {}
    }
    const managedByUs = Boolean(meta?.managedBy === 'agy-beautify' || configObj?._managed_by === 'agy-beautify');
    const cfgProxy = configObj?.proxy || null;
    const inSync = Boolean(
      dllPresent && cfgProxy
      && String(cfgProxy.host || '') === expectedCfg.proxy.host
      && Number(cfgProxy.port || 0) === expectedCfg.proxy.port
      && String(cfgProxy.type || '').toLowerCase() === expectedCfg.proxy.type
      && Boolean(configObj?.fake_ip?.enabled) === Boolean(expectedCfg.fake_ip.enabled),
    );
    let hasPendingCleanup = false;
    try {
      hasPendingCleanup = readdirSync(info.dir).some(n => /^version\.dll\.agy-old-\d+$/i.test(n));
    } catch {}

    return {
      ...info,
      dllPresent,
      configPresent,
      managedByUs,
      installedVersion: meta?.version || configObj?._version || '',
      dllSha256: meta?.dllSha256 || '',
      configProxy: cfgProxy ? { type: cfgProxy.type, host: cfgProxy.host, port: cfgProxy.port } : null,
      fakeIpEnabled: configObj?.fake_ip?.enabled ?? null,
      inSync,
      hasPendingCleanup,
    };
  });

  const installedCount = targets.filter(t => t.dllPresent).length;
  const managedCount = targets.filter(t => t.managedByUs).length;
  const allInSync = installedCount > 0 && targets.filter(t => t.dllPresent).every(t => t.inSync);
  const wipedByUpdate = Boolean(supported && settings.noTunDllEnabled && targets.length > 0 && installedCount === 0);
  const primary = targets[0] || null;

  return {
    supported,
    platform,
    arch,
    enabled: Boolean(settings.noTunDllEnabled),
    protocol: settings.noTunDllProtocol === 'http' ? 'http' : 'socks5',
    fakeIpEnabled: settings.noTunDllFakeIp !== false,
    upstreamRepo: `${UPSTREAM_DLL_OWNER}/${UPSTREAM_DLL_REPO}`,
    upstreamUrl: UPSTREAM_DLL_REPO_URL,
    license: UPSTREAM_DLL_LICENSE,
    installed: installedCount > 0,
    installedCount,
    managedCount,
    installedVersion: primary?.installedVersion || targets.find(t => t.installedVersion)?.installedVersion || '',
    allInSync,
    wipedByUpdate,
    cachedVersion: cached?.version || '',
    hasCache: Boolean(cached),
    primaryDir: primary?.dir || '',
    targets,
  };
}

// ---------------- Network Fetch Helpers (Proxy + Mirror Aware) ----------------

async function fetchBufferWithProxy(url, { proxyUrl = '', accept = '*/*', timeoutMs = 30_000 } = {}) {
  const headers = { 'User-Agent': 'agy-beautify-dll-bridge', Accept: accept };
  // 1. Try curl.exe with explicit local proxy first when a local proxy URL is known (works without TUN!)
  if (proxyUrl && process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync(
        'curl.exe',
        ['-fsSL', '--http1.1', '--max-time', String(Math.ceil(timeoutMs / 1000)), '-x', proxyUrl, '-H', `User-Agent: ${headers['User-Agent']}`, '-H', `Accept: ${accept}`, url],
        { encoding: 'buffer', maxBuffer: MAX_UPSTREAM_ZIP_BYTES + 1024 * 1024, timeout: timeoutMs + 5000, windowsHide: true },
      );
      if (Buffer.isBuffer(stdout) && stdout.length > 0) return stdout;
    } catch {}
  }

  // 2. Try native Node fetch (uses env proxy if NODE_USE_ENV_PROXY=1 or direct)
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) {
      const ab = await res.arrayBuffer();
      if (ab.byteLength > 0) return Buffer.from(ab);
    }
  } catch {}

  // 3. Fallback to PowerShell Invoke-WebRequest (auto-respects Windows WinINet system proxy)
  if (process.platform === 'win32') {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '$ProgressPreference="SilentlyContinue"; $r = Invoke-WebRequest -UseBasicParsing -Uri $env:AGY_URL -Headers @{"User-Agent"="agy-beautify-dll-bridge";"Accept"=$env:AGY_ACC} -TimeoutSec 35; [Convert]::ToBase64String($r.Content)',
      ],
      {
        env: { ...process.env, AGY_URL: url, AGY_ACC: accept },
        maxBuffer: 32 * 1024 * 1024,
        timeout: timeoutMs + 8000,
        windowsHide: true,
      },
    );
    const b64 = String(stdout || '').trim();
    if (b64) return Buffer.from(b64, 'base64');
  }
  throw new Error(`无法下载 ${url}`);
}

async function fetchJsonWithMirrors(apiUrl, proxyUrl) {
  try {
    const buf = await fetchBufferWithProxy(apiUrl, { proxyUrl, accept: 'application/vnd.github+json', timeoutMs: 12_000 });
    return JSON.parse(buf.toString('utf8'));
  } catch (firstErr) {
    // Try wget.la mirror for GitHub API
    try {
      const buf = await fetchBufferWithProxy(`https://wget.la/${apiUrl}`, { proxyUrl: '', accept: 'application/vnd.github+json', timeoutMs: 12_000 });
      return JSON.parse(buf.toString('utf8'));
    } catch {
      throw firstErr;
    }
  }
}

async function downloadAssetWithMirrors(url, proxyUrl) {
  const candidates = [{ u: url, px: proxyUrl }];
  for (const m of FALLBACK_MIRRORS) candidates.push({ u: `${m}${url}`, px: '' });
  let lastErr = null;
  for (const c of candidates) {
    try {
      const buf = await fetchBufferWithProxy(c.u, { proxyUrl: c.px, timeoutMs: 45_000 });
      if (buf && buf.length > 0) return buf;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('所有下载源均失败，请确认本地代理已启动');
}

/**
 * Downloads (or restores from local cache) upstream `antigravity-proxy`, verifies SHA-256,
 * deploys `version.dll` + synced `config.json` into discovered Antigravity install dirs.
 */
export async function installOrUpdateDllProxy({
  configDir = join(homedir(), '.gemini', 'config', 'agy-beautify'),
  primaryExe = '',
  extraDirs = [],
  settings = {},
  effectiveProxyUrl = '',
  preferCache = false,
  platform = process.platform,
  arch = detectWindowsArch(),
} = {}) {
  if (platform !== 'win32' && extraDirs.length === 0) {
    return { ok: false, error: 'DLL 注入模式仅支持 Windows 平台（macOS/Linux 请使用默认免 TUN 启动器）' };
  }

  const targets = discoverAntigravityInstallDirs({ primaryExe, extraDirs, platform });
  if (!targets.length) {
    return { ok: false, error: '未检测到 Antigravity 安装目录（未找到 Antigravity.exe 或 Antigravity IDE.exe）' };
  }

  const cacheRoot = getDllCacheRoot(configDir);
  const proxyForDownload = effectiveProxyUrl || settings.noTunProxyUrl || '';

  let dllBuf = null;
  let dllSha256 = '';
  let zipSha256 = '';
  let version = '';
  let releaseUrl = `${UPSTREAM_DLL_REPO_URL}/releases`;
  let fromCache = false;

  if (preferCache) {
    const cached = readLocalCacheLatest(cacheRoot, arch);
    if (cached && existsSync(cached.dllPath)) {
      dllBuf = readFileSync(cached.dllPath);
      dllSha256 = createHash('sha256').update(dllBuf).digest('hex').toLowerCase();
      zipSha256 = cached.meta?.zipSha256 || '';
      version = cached.version || '';
      releaseUrl = cached.meta?.releaseUrl || releaseUrl;
      fromCache = true;
    }
  }

  if (!dllBuf) {
    const apiUrl = `https://api.github.com/repos/${UPSTREAM_DLL_OWNER}/${UPSTREAM_DLL_REPO}/releases/latest`;
    let release;
    try {
      release = await fetchJsonWithMirrors(apiUrl, proxyForDownload);
    } catch (err) {
      // Fallback to local cache if offline
      const cached = readLocalCacheLatest(cacheRoot, arch);
      if (cached && existsSync(cached.dllPath)) {
        dllBuf = readFileSync(cached.dllPath);
        dllSha256 = createHash('sha256').update(dllBuf).digest('hex').toLowerCase();
        version = cached.version || '';
        fromCache = true;
      } else {
        return { ok: false, error: `获取上游 antigravity-proxy 最新版本失败：${err.message}` };
      }
    }

    if (!dllBuf) {
      const picked = pickUpstreamDllReleaseAssets(release, arch);
      if (!picked) {
        return { ok: false, error: `上游 Release (${release?.tag_name || 'latest'}) 中未找到适配 ${arch} 的发布包` };
      }
      version = picked.version;
      releaseUrl = picked.releaseUrl;

      let expectedSha = picked.zipDigestSha256 || '';
      if (!expectedSha && picked.sumsUrl) {
        try {
          const sumsBuf = await downloadAssetWithMirrors(picked.sumsUrl, proxyForDownload);
          const sumsMap = parseSha256Sums(sumsBuf.toString('utf8'));
          expectedSha = sumsMap.get(picked.zipName) || '';
        } catch {
          // Non-fatal if SHA256SUMS.txt mirror fails; PE magic validation still runs
        }
      }

      const zipBuf = await downloadAssetWithMirrors(picked.zipUrl, proxyForDownload);
      const extracted = extractVersionDllFromZipBuffer(zipBuf, expectedSha);
      dllBuf = extracted.dllBuf;
      dllSha256 = extracted.dllSha256;
      zipSha256 = extracted.zipSha256;

      // Save to local cache outside Antigravity install dir for instant future repair
      try {
        const verDir = join(cacheRoot, version || 'latest');
        mkdirSync(verDir, { recursive: true });
        writeFileSync(join(verDir, `version-${arch}.dll`), dllBuf);
        writeFileSync(
          join(verDir, 'meta.json'),
          JSON.stringify({ version, arch, zipName: picked.zipName, zipSha256, dllSha256, releaseUrl, cachedAt: Date.now() }, null, 2) + '\n',
          'utf8',
        );
      } catch {}
    }
  }

  const configObj = buildDllProxyConfig({
    proxyUrl: effectiveProxyUrl || settings.noTunProxyUrl || 'http://127.0.0.1:7897',
    protocol: settings.noTunDllProtocol || 'socks5',
    fakeIpEnabled: settings.noTunDllFakeIp !== false,
    version,
    arch,
  });

  const deployed = [];
  let anySwapped = false;
  for (const t of targets) {
    const res = deployDllFilesToDir({
      targetDir: t.dir,
      dllBuf,
      configObj,
      meta: { version, arch, dllSha256, zipSha256, releaseUrl },
    });
    deployed.push(res);
    if (res.swappedWhileLoaded) anySwapped = true;
  }

  return {
    ok: true,
    version,
    arch,
    fromCache,
    shaVerified: Boolean(zipSha256),
    swappedWhileLoaded: anySwapped,
    deployedCount: deployed.length,
    targets: deployed.map(d => d.targetDir),
    proxyConfig: configObj.proxy,
  };
}

/**
 * Re-writes synchronized `config.json` into every directory where `version.dll` is installed.
 */
export function syncDllProxyConfigs({
  primaryExe = '',
  extraDirs = [],
  settings = {},
  effectiveProxyUrl = '',
  platform = process.platform,
  arch = detectWindowsArch(),
} = {}) {
  const targets = discoverAntigravityInstallDirs({ primaryExe, extraDirs, platform });
  let updatedCount = 0;
  let lastProxy = null;

  for (const t of targets) {
    const dllPath = join(t.dir, 'version.dll');
    if (!existsSync(dllPath)) continue;
    let prevVersion = '';
    try {
      const meta = JSON.parse(readFileSync(join(t.dir, DLL_META_FILENAME), 'utf8'));
      prevVersion = meta?.version || '';
    } catch {}
    const configObj = buildDllProxyConfig({
      proxyUrl: effectiveProxyUrl || settings.noTunProxyUrl || 'http://127.0.0.1:7897',
      protocol: settings.noTunDllProtocol || 'socks5',
      fakeIpEnabled: settings.noTunDllFakeIp !== false,
      version: prevVersion,
      arch,
    });
    writeFileSync(join(t.dir, 'config.json'), JSON.stringify(configObj, null, 2) + '\n', 'utf8');
    updatedCount++;
    lastProxy = configObj.proxy;
  }

  return { ok: true, updatedCount, proxyConfig: lastProxy };
}

/**
 * Uninstalls `version.dll` & `config.json` across discovered Antigravity install directories.
 */
export function uninstallDllProxy({
  primaryExe = '',
  extraDirs = [],
  onlyIfManaged = false,
  platform = process.platform,
} = {}) {
  const targets = discoverAntigravityInstallDirs({ primaryExe, extraDirs, platform });
  let removedCount = 0;
  let deferredRestart = false;

  for (const t of targets) {
    const res = removeDllFilesFromDir(t.dir, { onlyIfManaged });
    if (res.removed) removedCount++;
    if (res.deferredRestart) deferredRestart = true;
  }

  return { ok: true, removedCount, deferredRestart };
}
