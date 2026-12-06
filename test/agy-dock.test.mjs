import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { parseArgs } from '../agy-dock-entry.mjs';
import { buildRuntimeBundle } from '../sidecars/beautify_hub/injector.mjs';
import { discoverLiveHubEndpoints } from '../sidecars/beautify_hub/telemetry.mjs';
import { computeTargetVersion, hasConflictMarkers, resolveConflictHunks } from '../scripts/sync-auto-resolve.mjs';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = path.join(ROOT, 'agy-dock-entry.mjs');
const PID_FILE = path.join(ROOT, 'agy-dock.pid.json');

test('manifest, package.json and settings.html conform to AGY Dock specification', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'agy-plugin.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');

  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.id, 'haoan33.agy-beautify');
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.type, 'node-cdp');
  assert.equal(manifest.command, 'node');
  assert.equal(manifest.hasSettings, true);
  assert.equal(manifest.settingsEntry, 'settings.html');
  assert.deepEqual(manifest.categories, ['ui', 'monitor', 'i18n', 'docs']);
  assert.equal(manifest.homepage, 'https://github.com/antigravity-dock-plugins-community/agy-beautify');
  assert.match(manifest.author, /hongyanmo/);
  assert.match(manifest.processMatch, /haoan33\.agy-beautify\\agy-dock-entry\.mjs/);

  // settings.html must be self-contained (zero external CDN links) and expose v2.0.2 module toggles
  assert.ok(settingsHtml.includes('window.AGYPluginSettings'));
  assert.ok(settingsHtml.includes('appearanceEnabled'));
  assert.ok(settingsHtml.includes('showLiveThoughtChain'));
  assert.ok(settingsHtml.includes('contextCompactEnabled'));
  assert.equal(/https?:\/\/[^\s'"]+\.(?:js|css)\b/i.test(settingsHtml), false);

  // Prohibited standalone files must not exist
  for (const banned of ['proxy_bridge.mjs', 'setup_notun.mjs', 'updater.mjs', 'sidecar.json', 'ext_subagent.mjs']) {
    assert.equal(fs.existsSync(path.join(ROOT, 'sidecars', 'beautify_hub', banned)), false);
  }
  for (const bannedRoot of ['hooks.json', 'mcp_config.json']) {
    assert.equal(fs.existsSync(path.join(ROOT, bannedRoot)), false);
  }
});

test('parseArgs handles --daemon, --stop, --status and --cdp-port flags', () => {
  assert.deepEqual(parseArgs(['--daemon', '--cdp-port', '9222']), {
    daemon: true,
    stop: false,
    status: false,
    cdpPort: 9222,
  });
  assert.deepEqual(parseArgs(['--daemon', '--cdp-port=12345']), {
    daemon: true,
    stop: false,
    status: false,
    cdpPort: 12345,
  });
  assert.deepEqual(parseArgs(['--stop']), {
    daemon: false,
    stop: true,
    status: false,
    cdpPort: 0,
  });
  assert.deepEqual(parseArgs(['--status']), {
    daemon: false,
    stop: false,
    status: true,
    cdpPort: 0,
  });
});

test('discoverLiveHubEndpoints finds valid live hub metadata', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-beautify-hub-'));
  try {
    const daemonDir = path.join(tmpRoot, 'daemon');
    fs.mkdirSync(daemonDir, { recursive: true });
    fs.writeFileSync(
      path.join(daemonDir, 'hub_11220.json'),
      JSON.stringify({ pid: process.pid, httpPort: 11220, httpsPort: 11219, csrfToken: 'tok-live' }),
    );
    fs.writeFileSync(
      path.join(daemonDir, 'hub_19999.json'),
      JSON.stringify({ pid: 99999999, httpPort: 19999, httpsPort: 19998, csrfToken: 'tok-dead' }),
    );
    const hubs = discoverLiveHubEndpoints([tmpRoot]);
    assert.equal(hubs.length, 1);
    assert.equal(hubs[0].httpPort, 11220);
    assert.equal(hubs[0].httpsPort, 11219);
    assert.equal(hubs[0].csrfToken, 'tok-live');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('agy-dock-entry daemon lifecycle: start, health, idempotent attach, status, and stop', async () => {
  // Use a dedicated test port and isolated APPDATA/HOME so we never interfere with any live Antigravity instance
  const testPort = 19412;
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-dock-life-'));
  const env = {
    ...process.env,
    AGY_BEAUTIFY_PORT: String(testPort),
    APPDATA: fakeHome,
    HOME: fakeHome,
    XDG_CONFIG_HOME: fakeHome,
  };

  // Clean slate if an abandoned test pid file exists
  const hadPidBefore = fs.existsSync(PID_FILE);
  assert.equal(hadPidBefore, false, 'agy-dock.pid.json should not pre-exist in source workspace');

  const child = spawn(process.execPath, [ENTRY, '--daemon', '--cdp-port', '0'], {
    cwd: ROOT,
    env,
    stdio: 'ignore',
    windowsHide: true,
  });

  try {
    let health = null;
    for (let i = 0; i < 30; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${testPort}/health`, { signal: AbortSignal.timeout(800) });
        if (res.ok) {
          health = await res.json();
          break;
        }
      } catch {}
      await new Promise(r => setTimeout(r, 150));
    }
    assert.ok(health, 'daemon should expose /health within timeout');
    assert.equal(health.ok, true);
    assert.equal(health.service, 'haoan33.agy-beautify');
    assert.equal(health.version, JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
    assert.equal(fs.existsSync(PID_FILE), true);

    // Idempotent second --daemon launch should exit cleanly with code 0
    const dupRes = await execFileAsync(process.execPath, [ENTRY, '--daemon'], { cwd: ROOT, env, timeout: 6000 });
    assert.match(dupRes.stdout, /already running/);

    // --status should return JSON matching /health
    const stRes = await execFileAsync(process.execPath, [ENTRY, '--status'], { cwd: ROOT, env, timeout: 6000 });
    const parsedStatus = JSON.parse(stRes.stdout.trim());
    assert.equal(parsedStatus.service, 'haoan33.agy-beautify');

    // --stop should terminate the daemon and remove PID_FILE
    await execFileAsync(process.execPath, [ENTRY, '--stop'], { cwd: ROOT, env, timeout: 8000 });
    for (let i = 0; i < 20; i += 1) {
      if (!fs.existsSync(PID_FILE)) break;
      await new Promise(r => setTimeout(r, 100));
    }
    assert.equal(fs.existsSync(PID_FILE), false);
  } finally {
    try { child.kill(); } catch {}
    if (fs.existsSync(PID_FILE)) {
      try { fs.unlinkSync(PID_FILE); } catch {}
    }
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('onboarding wizard closes cleanly on Skip / Close without dangling ReferenceError', () => {
  const injectorSrc = fs.readFileSync(path.join(ROOT, 'sidecars', 'beautify_hub', 'injector.mjs'), 'utf8');
  assert.equal(/\bsyncNoTunNoticeBanner\b/.test(injectorSrc), false, 'syncNoTunNoticeBanner reference must be removed');

  const { code } = buildRuntimeBundle(Date.now(), {
    onboardingCompleted: false,
    onboardingVersion: 0,
    autoChinese: false,
    appearanceEnabled: false,
    _agyDockManaged: true,
  });

  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      contains: x => set.has(x),
      toggle: (x, f) => (f === undefined ? (set.has(x) ? (set.delete(x), false) : (set.add(x), true)) : (f ? set.add(x) : set.delete(x), Boolean(f))),
    };
  };

  const makeEl = tag => {
    const listeners = new Map();
    let idVal = '';
    const el = {
      tagName: String(tag).toUpperCase(),
      children: [],
      parentElement: null,
      style: { cssText: '', setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
      dataset: {},
      className: '',
      classList: makeClassList(),
      shadowRoot: null,
      textContent: '',
      _innerHTML: '',
      get id() { return idVal; },
      set id(v) { idVal = String(v || ''); },
      get isConnected() { return Boolean(this.parentElement); },
      get innerHTML() { return this._innerHTML; },
      set innerHTML(html) {
        this._innerHTML = String(html || '');
        const ids = new Map();
        const re = /id=["']([^"']+)["']/g;
        let m;
        while ((m = re.exec(this._innerHTML))) {
          const child = makeEl('button');
          child.id = m[1];
          ids.set(m[1], child);
        }
        this._shadowIds = ids;
      },
      attachShadow() {
        const sr = makeEl('shadow-root');
        sr.getElementById = id => sr._shadowIds?.get(id) || null;
        sr.querySelectorAll = () => [];
        sr.querySelector = () => null;
        this.shadowRoot = sr;
        return sr;
      },
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      prepend(c) { return this.appendChild(c); },
      remove() {
        if (this.parentElement) {
          this.parentElement.children = this.parentElement.children.filter(x => x !== this);
          this.parentElement = null;
        }
      },
      setAttribute() {},
      getAttribute() { return null; },
      removeAttribute() {},
      hasAttribute() { return false; },
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      click() {
        for (const fn of listeners.get('click') || []) fn({ target: this, preventDefault() {}, stopPropagation() {} });
      },
    };
    return el;
  };

  const documentElement = makeEl('html');
  documentElement.parentElement = { children: [] };
  const head = makeEl('head');
  const body = makeEl('body');
  documentElement.appendChild(head);
  documentElement.appendChild(body);
  const findById = (node, id) => {
    if (node.id === id) return node;
    for (const c of node.children || []) {
      const hit = findById(c, id);
      if (hit) return hit;
    }
    return null;
  };

  const timers = [];
  const invoked = [];
  const sandbox = {
    globalThis: null,
    window: {
      addEventListener() {},
      removeEventListener() {},
      matchMedia: () => ({ matches: false }),
    },
    document: {
      documentElement,
      head,
      body,
      createElement: t => makeEl(t),
      getElementById: id => findById(documentElement, id),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      createTreeWalker: () => ({ nextNode: () => null }),
    },
    MutationObserver: class { observe() {} disconnect() {} },
    NodeFilter: { SHOW_TEXT: 4 },
    getComputedStyle: () => ({ position: 'static', backgroundColor: '' }),
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    __agyBeautifyInvoke: raw => invoked.push(JSON.parse(raw)),
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    URL,
  };
  sandbox.globalThis = sandbox;
  sandbox.window.matchMedia = () => ({ matches: false });

  const mounted = vm.runInNewContext(code, sandbox);
  assert.equal(mounted, true);

  // Trigger the 650ms auto-open onboarding timer
  const openTimer = timers.find(t => t.ms === 650);
  assert.ok(openTimer, 'onboarding auto-open timer should be registered');
  openTimer.fn();

  const wizHost = findById(documentElement, 'agy-beautify-wizard-host');
  assert.ok(wizHost, 'wizard host should appear on first install');
  const skipBtn = wizHost.shadowRoot.getElementById('wzSkip');
  assert.ok(skipBtn, 'wzSkip button should exist in onboarding wizard');

  // Clicking skip must close the wizard without throwing and invoke completeOnboarding
  skipBtn.click();
  assert.equal(findById(documentElement, 'agy-beautify-wizard-host'), null, 'wizard host should be removed after skip');
  const completeEvt = invoked.find(p => p.action === 'completeOnboarding');
  assert.ok(completeEvt, 'completeOnboarding should be invoked when closing onboarding wizard');

  sandbox.__agyBeautifyRuntime?.dispose();
});

test('sync-auto-resolve handles semver bumps and AGY Dock conflict hunks safely', () => {
  assert.equal(computeTargetVersion('2.2.2', 'v2.2.2'), '2.2.3');
  assert.equal(computeTargetVersion('2.2.2', 'v2.3.0'), '2.3.0');

  const sampleConflict = [
    'const A = 1;',
    '<<<<<<< HEAD',
    'const PLUGIN_ROOT_DIR = "agy-dock";',
    '=======',
    'const PLUGIN_ROOT_DIR = "upstream";',
    '>>>>>>> refs/upstream-tags/v2.3.0',
    'const B = 2;',
  ].join('\n');

  assert.equal(hasConflictMarkers(sampleConflict), true);
  const resolved = resolveConflictHunks(sampleConflict, (ours) => ours);
  assert.equal(resolved.unresolved, false);
  assert.equal(hasConflictMarkers(resolved.text), false);
  assert.match(resolved.text, /const PLUGIN_ROOT_DIR = "agy-dock";/);
});
