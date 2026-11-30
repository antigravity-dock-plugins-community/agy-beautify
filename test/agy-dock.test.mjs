import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { parseArgs } from '../agy-dock-entry.mjs';
import { discoverLiveHubEndpoints } from '../sidecars/beautify_hub/telemetry.mjs';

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
  assert.match(manifest.author, /hongyanmo/);
  assert.match(manifest.processMatch, /haoan33\.agy-beautify\\agy-dock-entry\.mjs/);

  // settings.html must be self-contained (zero external CDN links) and expose v2.0.2 module toggles
  assert.ok(settingsHtml.includes('window.AGYPluginSettings'));
  assert.ok(settingsHtml.includes('appearanceEnabled'));
  assert.ok(settingsHtml.includes('showLiveThoughtChain'));
  assert.ok(settingsHtml.includes('contextCompactEnabled'));
  assert.equal(/https?:\/\/[^\s'"]+\.(?:js|css)\b/i.test(settingsHtml), false);

  // Prohibited standalone files must not exist
  for (const banned of ['proxy_bridge.mjs', 'setup_notun.mjs', 'updater.mjs', 'sidecar.json']) {
    assert.equal(fs.existsSync(path.join(ROOT, 'sidecars', 'beautify_hub', banned)), false);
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
