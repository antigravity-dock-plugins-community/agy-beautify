import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { detectOfficialAntigravityVersion, readPackageVersionFromAsar, scanPluginConflicts } from './conflict_detector.mjs';
import { translateUiText } from './i18n_dict.mjs';
import { encodeQrMatrix, renderQrSvg } from './qr_svg.mjs';
import {
  buildFeishuInteractiveCard,
  buildWebhookPayload,
  buildWecomButtonCard,
  createImBridgeManager,
  decodePbbp2Frame,
  decodePbbp2Header,
  decodeVarint,
  decodeWecomActionKey,
  DirectWebSocket,
  encodePbbp2Frame,
  encodePbbp2Header,
  encodeVarint,
  encodeWecomActionKey,
  FeishuFragmentAssembler,
} from './im_bridge.mjs';
import {
  discoverLinuxProcCdpHints,
  evaluateAutoCompactGuard,
  inspectQueuedItemIsCompact,
  isForeignThemeStyle,
  resolveDevToolsPortCandidates,
  resolveDevToolsPortFile,
} from './injector.mjs';
import { ensureLoopbackNoProxy, loopbackFetch } from './loopback_fetch.mjs';
import { isOfficePreviewable, previewOfficeFile, statOfficeFile } from './office_preview.mjs';
import {
  buildExplorerSelectArgs,
  buildLinuxRevealCommand,
  buildLinuxTerminalCommand,
  posixPathToFileUrl,
  resolveRevealTarget,
  uriOrPathToLocal,
} from './path_utils.mjs';
import {
  createSettingsStore,
  DEFAULT_SETTINGS,
  deleteCustomWallpaper,
  FONT_PRESETS,
  getPresetPatch,
  importWallpaperFromLocalPath,
  listWallpapers,
  MODULE_PROFILES,
  MODULES_CATALOG,
  ONBOARDING_VERSION,
  PRESETS,
  resolveEffectiveFontKey,
  resolveWallpaperDataUri,
  sanitizeCustomFontFamily,
  saveCustomWallpaper,
} from './settings.mjs';
import {
  classifyToolCategory,
  computeDecodeSpeed,
  createTelemetryEngine,
  detectModelProvider,
  estimatePostCompactContext,
  estimateRequestCostUsd,
  evaluateTurnCompletion,
  extractPrimaryCommand,
  extractThoughtFromStepPayload,
  formatToolStepLabel,
  normalizeModelFamily,
  parseQuotaGroups,
} from './telemetry.mjs';
import { createSidebarHtml } from './ui_html.mjs';
import { createSidebarScript } from './ui_script.mjs';

test('i18n dictionary translates exact and patterned Antigravity UI strings', () => {
  assert.equal(translateUiText('New Conversation'), '新建对话');
  assert.equal(translateUiText('Workspace'), '工作区');
  assert.equal(translateUiText('View'), '查看');
  assert.equal(translateUiText('Window'), '窗口');
  assert.equal(translateUiText('Interface Layout'), '界面布局');
  assert.equal(translateUiText('Software Engineering'), '软件工程');
  assert.equal(
    translateUiText('When toggled on, Antigravity collects usage data to help Google enhance performance and features.'),
    '开启后，Antigravity 将收集使用数据以帮助 Google 改进性能与功能。',
  );
  assert.equal(
    translateUiText('You have used some of your 5-hour limit, it will fully refresh in 4 hours, 2 minutes.'),
    '你已使用部分 5 小时额度，将在 4 小时 2 分钟后完全重置。',
  );
  assert.equal(translateUiText('Worked for 18s'), '已工作 18s');
  assert.equal(translateUiText('3 files changed'), '已变更 3 个文件');
  assert.equal(translateUiText('4/5 steps'), '4/5 步骤');
  assert.equal(translateUiText('Unrelated arbitrary code foo()'), null);
});

test('wallpapers provide curated light/dark themes (without gta6) and support upload, path import and delete', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-beautify-wp-'));
  try {
    const builtIns = listWallpapers(dir);
    assert.ok(!builtIns.some(w => w.id === 'gta6'));
    assert.ok(builtIns.some(w => w.id === 'liquid-prism-light' && w.tone === 'light'));
    assert.ok(builtIns.some(w => w.id === 'sakura-mist-light' && w.tone === 'light'));
    assert.ok(builtIns.some(w => w.id === 'deep-ocean-glass' && w.tone === 'dark'));
    assert.ok(builtIns.some(w => w.id === 'gemini-aurora' && w.tone === 'dark'));
    assert.ok(resolveWallpaperDataUri('deep-ocean-glass', dir).startsWith('data:image/svg+xml;base64,'));

    const png1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const customId = saveCustomWallpaper('my-bg.png', png1x1, dir);
    assert.equal(customId, 'custom:my-bg.png');
    assert.ok(resolveWallpaperDataUri(customId, dir).startsWith('data:image/png;base64,'));
    assert.equal(deleteCustomWallpaper(customId, dir), true);
    assert.equal(resolveWallpaperDataUri(customId, dir), '');

    const srcFile = join(dir, 'local_sample.png');
    writeFileSync(srcFile, Buffer.from(png1x1, 'base64'));
    const importedId = importWallpaperFromLocalPath(srcFile, join(dir, 'custom_store'));
    assert.equal(importedId, 'custom:local_sample.png');
    assert.ok(resolveWallpaperDataUri(importedId, join(dir, 'custom_store')).startsWith('data:image/png;base64,'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('settings store persists Liquid Glass, sidebar monitor, presets and migrates legacy gta6', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-beautify-cfg-'));
  try {
    const cfgPath = join(dir, 'settings.json');
    const store = createSettingsStore(cfgPath);
    const init = store.read();
    assert.equal(init.geminiModelPicker, true);
    assert.equal(init.autoChinese, true);
    assert.equal(init.wallpaperId, 'deep-ocean-glass');
    assert.equal(init.showSidebarMonitor, true);
    assert.equal(init.showSidebarDock, true);
    assert.equal(init.sidebarDockCollapsed, false);
    assert.equal(init.themeMode, 'dark');
    assert.equal(init.glassStyle, 'liquid');
    assert.equal(init.autoCompactEnabled, false);
    assert.equal(init.autoCompactThreshold, 80);

    // Auto-compact threshold clamping check
    store.update({ autoCompactEnabled: true, autoCompactThreshold: 70 });
    assert.equal(store.read().autoCompactEnabled, true);
    assert.equal(store.read().autoCompactThreshold, 70);
    store.update({ autoCompactThreshold: 10 });
    assert.equal(store.read().autoCompactThreshold, 40);
    store.update({ autoCompactThreshold: 120 });
    assert.equal(store.read().autoCompactThreshold, 95);

    // Legacy gta6 migration check
    store.update({ wallpaperId: 'gta6', activePreset: 'gta-neon' });
    assert.equal(store.read().wallpaperId, 'deep-ocean-glass');
    assert.equal(store.read().activePreset, 'liquid-dark');

    assert.ok(PRESETS.length >= 5);
    const lightPreset = getPresetPatch('liquid-light');
    assert.equal(lightPreset.themeMode, 'light');
    store.update(lightPreset);
    store.recordReveal({ path: 'C:\\a.py', folder: 'C:\\', name: 'a.py' });
    const reloaded = createSettingsStore(cfgPath).read();
    assert.equal(reloaded.themeMode, 'light');
    assert.equal(reloaded.activePreset, 'liquid-light');
    assert.equal(reloaded.recentReveals[0].path, 'C:\\a.py');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('path_utils resolves Windows file URIs and explorer select args cleanly', () => {
  assert.equal(
    uriOrPathToLocal('file:///c%3A/Users/demo/my%20doc.md#L10-L20', { platform: 'win32' }),
    'C:\\Users\\demo\\my doc.md',
  );
  assert.deepEqual(buildExplorerSelectArgs('C:\\My Dir\\a.txt'), ['/select,"C:\\My Dir\\a.txt"']);
  const res = resolveRevealTarget('C:\\Work\\missing.txt', {
    platform: 'win32',
    statImpl: p => {
      if (p === 'C:\\Work') return { isDirectory: () => true };
      throw new Error('ENOENT');
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.fallback, true);
  assert.equal(res.folderPath, 'C:\\Work');
});

test('telemetry engine estimates USD cost, cache savings, achievements and reads real local DBs', () => {
  assert.equal(normalizeModelFamily('Gemini 4 Neon (XHigh)'), 'Gemini 4 Neon');
  const cost = estimateRequestCostUsd({ modelDisplayName: 'Gemini 4 Neon (XHigh)', uncachedIn: 1_000_000, cachedIn: 2_000_000, totalOut: 100_000 });
  assert.equal(Math.round(cost.totalUsd * 100) / 100, 4.5); // 2.5 + 0.5 + 1.5
  assert.equal(Math.round(cost.savedUsd * 100) / 100, 4.5); // 2M * (2.5 - 0.25)

  const engine = createTelemetryEngine();
  const dash = engine.getUsageDashboard();
  assert.ok(dash.scannedConversations >= 1);
  assert.equal(dash.daily14.length, 14);
  assert.equal(dash.heatmap.length, 140);
  assert.ok(dash.totals.all.tokens > 0);
  assert.ok(dash.totals.all.costUsd > 0);
  assert.ok(dash.totals.all.toolCalls >= 0);
  assert.ok(typeof dash.totals.all.timings?.totalSec === 'number');
  assert.ok(Array.isArray(dash.totals.all.topTools));
  assert.ok(Array.isArray(dash.totals.all.topCommands));
  assert.ok(Array.isArray(dash.byWorkspace));
  assert.ok(Array.isArray(dash.conversations));
  assert.ok(dash.achievement.title.length > 0);
  assert.ok(Array.isArray(dash.topConversations));

  const parsedQuotas = parseQuotaGroups({
    response: {
      groups: [
        {
          displayName: 'Gemini Models',
          buckets: [
            { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.7, resetTime: '2026-12-03T07:20:03Z' },
            { bucketId: 'gemini-5h', window: '5h', remainingFraction: 0.66, resetTime: '2026-11-26T17:20:03Z' },
          ],
        },
      ],
    },
  });
  assert.equal(parsedQuotas.length, 1);
  assert.equal(parsedQuotas[0].windows[0].window, '5h');
  assert.equal(parsedQuotas[0].windows[0].label, '5 小时');
  assert.equal(parsedQuotas[0].windows[0].resetTime, '2026-11-26T17:20:03Z');
  assert.equal(parsedQuotas[0].windows[1].window, 'weekly');
});

test('telemetry immediately reflects post-/compact context drop before the next user turn', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { mkdirSync } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'agy-beautify-compact-test-'));

  const encodeVarint = n => {
    const out = [];
    let v = BigInt(n);
    while (v >= 0x80n) {
      out.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    out.push(Number(v));
    return Buffer.from(out);
  };
  const pbVarint = (fn, val) => Buffer.concat([encodeVarint((fn << 3) | 0), encodeVarint(val)]);
  const pbBytes = (fn, buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), 'utf8');
    return Buffer.concat([encodeVarint((fn << 3) | 2), encodeVarint(b.length), b]);
  };
  const makeGenRow = ({ uncachedIn, cachedIn, replyTokens, maxCtx, stepIdx }) => {
    const usage = Buffer.concat([
      pbVarint(2, uncachedIn),
      pbVarint(3, replyTokens),
      pbVarint(5, cachedIn),
      pbVarint(10, replyTokens),
    ]);
    const m10 = pbVarint(4, maxCtx);
    const m9 = pbBytes(10, m10);
    const m1 = Buffer.concat([pbBytes(4, usage), pbBytes(9, m9), pbBytes(21, 'Gemini 4 Neon (XHigh)')]);
    return Buffer.concat([pbBytes(1, m1), pbVarint(2, stepIdx)]);
  };

  try {
    const convDir = join(root, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const dbPath = join(convDir, 'conv-compact-demo.db');
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer NOT NULL DEFAULT 0, status integer NOT NULL DEFAULT 0, metadata blob, step_payload blob);
      CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob);
    `);

    // Turn 1: fresh baseline (~28K)
    db.prepare('INSERT INTO steps (idx, step_type, status) VALUES (1, 14, 3), (2, 15, 3)').run();
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (0, ?)').run(
      makeGenRow({ uncachedIn: 28_500, cachedIn: 0, replyTokens: 500, maxCtx: 512_000, stepIdx: 2 }),
    );
    // Turn N: grew to 340K (~66.5%)
    db.prepare('INSERT INTO steps (idx, step_type, status) VALUES (10, 15, 3)').run();
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (1, ?)').run(
      makeGenRow({ uncachedIn: 3_000, cachedIn: 337_000, replyTokens: 1_000, maxCtx: 512_000, stepIdx: 10 }),
    );

    const engine = createTelemetryEngine({ conversationDirs: [convDir] });
    const before = engine.getConversationMetrics('conv-compact-demo');
    assert.equal(before.compacted, false);
    assert.ok(before.contextPct > 60 && before.contextPct < 70);

    // User triggers /compact -> step 12 (step_type=23, status=3) completes, NO new gen_metadata row yet!
    const compactMeta = pbBytes(9, Buffer.concat([pbVarint(3, 5165), pbVarint(9, 71), pbVarint(10, 5094)]));
    const compactPayload = pbBytes(30, pbBytes(5, '<summary>Compacted context</summary>'.repeat(100)));
    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (11, 14, 3, NULL, NULL), (12, 23, 3, ?, ?)').run(
      compactMeta,
      compactPayload,
    );

    const immediatelyAfter = engine.getConversationMetrics('conv-compact-demo');
    assert.equal(immediatelyAfter.compacted, true);
    assert.ok(immediatelyAfter.usedContext > 30_000 && immediatelyAfter.usedContext < 40_000);
    assert.ok(immediatelyAfter.contextPct < 10, `expected <10% right after compact, got ${immediatelyAfter.contextPct}%`);

    // Next user turn produces actual gen_metadata row -> seamlessly switches back to server-reported tokens
    db.prepare('INSERT INTO steps (idx, step_type, status) VALUES (13, 14, 3), (14, 15, 3)').run();
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (2, ?)').run(
      makeGenRow({ uncachedIn: 36_800, cachedIn: 0, replyTokens: 900, maxCtx: 512_000, stepIdx: 14 }),
    );
    const nextTurn = engine.getConversationMetrics('conv-compact-demo');
    assert.equal(nextTurn.compacted, false);
    assert.equal(nextTurn.usedContext, 37_700);

    // Direct helper check
    const est = estimatePostCompactContext({ firstGenCtx: 28_500, maxContext: 512_000, prevUsedContext: 340_000, compactMetaBuf: compactMeta });
    assert.equal(est, 28_500 + 5094);
    db.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Helper: minimal valid Deflate ZIP builder for OOXML unit tests
function buildTestZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, raw] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw), 'utf8');
    const compBuf = deflateRawSync(dataBuf);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    locals.push(local, compBuf);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + compBuf.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(centrals.length, 8);
  eocd.writeUInt16LE(centrals.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

test('office_preview parses docx (with three-line tables & headings), xlsx (sheets/merges/dates), pptx (slides/notes), csv and legacy files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-office-test-'));
  try {
    assert.equal(isOfficePreviewable('file:///c:/demo/report.docx'), true);
    assert.equal(isOfficePreviewable('file:///c:/demo/deck.pptx'), true);
    assert.equal(isOfficePreviewable('file:///c:/demo/sheet.xlsx'), true);
    assert.equal(isOfficePreviewable('file:///c:/demo/index.js'), false);

    // 1. Word (.docx) with heading + academic three-line table + gridSpan
    const docxPath = join(dir, '三线表测试.docx');
    const docxZip = buildTestZip({
      'word/styles.xml': `<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
      'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>底盘选型对比</w:t></w:r></w:p>
        <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>关键结论</w:t></w:r><w:r><w:t>：采用三线表排版</w:t></w:r></w:p>
        <w:tbl>
          <w:tblPr><w:tblBorders>
            <w:top w:val="single" w:sz="12" w:color="000000"/>
            <w:bottom w:val="single" w:sz="12" w:color="000000"/>
            <w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/><w:insideH w:val="none"/>
          </w:tblBorders></w:tblPr>
          <w:tr><w:trPr><w:tblHeader/></w:trPr>
            <w:tc><w:tcPr><w:tcBorders><w:bottom w:val="single" w:sz="6" w:color="000000"/></w:tcBorders></w:tcPr><w:p><w:r><w:t>型号</w:t></w:r></w:p></w:tc>
            <w:tc><w:tcPr><w:tcBorders><w:bottom w:val="single" w:sz="6" w:color="000000"/></w:tcBorders></w:tcPr><w:p><w:r><w:t>载重</w:t></w:r></w:p></w:tc>
          </w:tr>
          <w:tr>
            <w:tc><w:p><w:r><w:t>WAVE ROVER</w:t></w:r></w:p></w:tc>
            <w:tc><w:p><w:r><w:t>4.5 kg</w:t></w:r></w:p></w:tc>
          </w:tr>
        </w:tbl>
      </w:body></w:document>`,
    });
    writeFileSync(docxPath, docxZip);
    const docRes = previewOfficeFile(docxPath);
    assert.equal(docRes.ok, true);
    assert.equal(docRes.kind, 'docx');
    assert.equal(docRes.stats.tables, 1);
    assert.equal(docRes.outline.length, 1);
    assert.equal(docRes.outline[0].text, '底盘选型对比');
    assert.match(docRes.html, /<h1[^>]*>底盘选型对比<\/h1>/);
    assert.match(docRes.html, /border-top:1\.50pt solid #000000/);
    assert.match(docRes.html, /border-left:none/);
    assert.match(docRes.html, /WAVE ROVER/);

    // 2. Excel (.xlsx) with shared strings, mergeCells, date & percentage formats
    const xlsxPath = join(dir, '预算表.xlsx');
    const xlsxZip = buildTestZip({
      'xl/workbook.xml': `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="总览" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
      'xl/sharedStrings.xml': `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>项目名称</t></si><si><t>AGY Beautify</t></si></sst>`,
      'xl/styles.xml': `<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts><font/></fonts><fills><fill/></fills><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="10"/></cellXfs></styleSheet>`,
      'xl/worksheets/sheet1.xml': `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
        <sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>日期</t></is></c><c r="C1" t="inlineStr"><is><t>命中率</t></is></c></row>
          <row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="1"><v>45658</v></c><c r="C2" s="2"><v>0.938</v></c></row>
        </sheetData>
        <mergeCells><mergeCell ref="A3:C3"/></mergeCells>
      </worksheet>`,
    });
    writeFileSync(xlsxPath, xlsxZip);
    const xlRes = previewOfficeFile(xlsxPath);
    assert.equal(xlRes.ok, true);
    assert.equal(xlRes.kind, 'xlsx');
    assert.equal(xlRes.sheets.length, 1);
    assert.equal(xlRes.sheets[0].name, '总览');
    assert.equal(xlRes.sheets[0].rows[0][0].v, '项目名称');
    assert.equal(xlRes.sheets[0].rows[1][0].v, 'AGY Beautify');
    assert.equal(xlRes.sheets[0].rows[1][1].v, '2025-01-01');
    assert.equal(xlRes.sheets[0].rows[1][2].v, '93.8%');

    // 3. PowerPoint (.pptx) with 16:9 slide, shape text & speaker notes
    const pptxPath = join(dir, '方案汇报.pptx');
    const pptxZip = buildTestZip({
      'ppt/presentation.xml': `<?xml version="1.0"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
      'ppt/_rels/presentation.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`,
      'ppt/slides/slide1.xml': `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="609600" y="685800"/><a:ext cx="10972800" cy="1371600"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:rPr b="1" sz="3600"/><a:t>第一页核心亮点</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      'ppt/slides/_rels/slide1.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/></Relationships>`,
      'ppt/notesSlides/notesSlide1.xml': `<?xml version="1.0"?><p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>这里重点介绍免 TUN 功能</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`,
    });
    writeFileSync(pptxPath, pptxZip);
    const pptRes = previewOfficeFile(pptxPath);
    assert.equal(pptRes.ok, true);
    assert.equal(pptRes.kind, 'pptx');
    assert.equal(pptRes.slides.length, 1);
    assert.match(pptRes.slides[0].elements[0].html, /第一页核心亮点/);
    assert.match(pptRes.slides[0].notes, /这里重点介绍免 TUN 功能/);

    // 4. CSV + Legacy .doc + statOfficeFile
    const csvPath = join(dir, '数据.csv');
    writeFileSync(csvPath, '\ufeff名称,数值,说明\n"A,1",42,"正常"\n', 'utf8');
    const csvRes = previewOfficeFile(csvPath);
    assert.equal(csvRes.ok, true);
    assert.equal(csvRes.kind, 'xlsx');
    assert.equal(csvRes.sheets[0].rows[1][0].v, 'A,1');

    const legacyPath = join(dir, 'old.doc');
    writeFileSync(legacyPath, 'legacy binary placeholder');
    const legRes = previewOfficeFile(legacyPath);
    assert.equal(legRes.ok, true);
    assert.equal(legRes.kind, 'legacy');

    const st = statOfficeFile(docxPath);
    assert.equal(st.ok, true);
    assert.ok(st.size > 0 && st.mtimeMs > 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sidebar script compiles cleanly and Linux platform helpers discover CDP port, reveal & terminal', () => {
  assert.doesNotThrow(() => new Function(createSidebarScript()));

  const foundPort = resolveDevToolsPortFile({
    platform: 'linux',
    env: { XDG_CONFIG_HOME: '/home/demo/.config' },
    home: '/home/demo',
    existsImpl: p => p.replace(/\\/g, '/') === '/home/demo/.config/antigravity/DevToolsActivePort',
  });
  assert.equal(foundPort.replace(/\\/g, '/'), '/home/demo/.config/antigravity/DevToolsActivePort');

  const revDbus = buildLinuxRevealCommand(
    { isDirectory: false, targetPath: '/home/demo/report.docx', folderPath: '/home/demo' },
    { hasCommand: cmd => cmd === 'dbus-send', env: { DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/1000/bus' } },
  );
  assert.equal(revDbus.command, 'dbus-send');
  assert.ok(revDbus.args.some(a => a.includes('ShowItems')));
  assert.ok(revDbus.args.some(a => a === 'array:string:file:///home/demo/report.docx'));

  const termKitty = buildLinuxTerminalCommand('/home/demo/proj', { hasCommand: cmd => cmd === 'kitty' });
  assert.equal(termKitty.command, 'kitty');
  assert.deepEqual(termKitty.args, ['--directory', '/home/demo/proj']);
});

test('telemetry live chain-of-thought extraction parses running thoughts & tool calls', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const root = mkdtempSync(join(tmpdir(), 'agy-thought-test-'));
  const encodeVarint = n => {
    const out = [];
    let v = BigInt(n);
    while (v >= 0x80n) { out.push(Number((v & 0x7fn) | 0x80n)); v >>= 7n; }
    out.push(Number(v));
    return Buffer.from(out);
  };
  const pbVarint = (fn, val) => Buffer.concat([encodeVarint((fn << 3) | 0), encodeVarint(val)]);
  const pbBytes = (fn, buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), 'utf8');
    return Buffer.concat([encodeVarint((fn << 3) | 2), encodeVarint(b.length), b]);
  };
  try {
    const convDir = join(root, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const db = new DatabaseSync(join(convDir, 'conv-thought-demo.db'));
    db.exec(`
      CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer NOT NULL DEFAULT 0, status integer NOT NULL DEFAULT 0, metadata blob, step_payload blob);
      CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob);
    `);

    const nowSec = Math.floor(Date.now() / 1000);
    const tsMeta = pbBytes(1, pbVarint(1, nowSec));
    const thoughtPayload = pbBytes(20, pbBytes(3, '正在分析 Linux 与 macOS 浅色模式样式溢出问题...'));
    const toolMeta = Buffer.concat([
      tsMeta,
      pbBytes(4, Buffer.concat([
        pbBytes(2, 'run_command'),
        pbBytes(3, JSON.stringify({ CommandLine: 'node --test beautify.test.mjs', toolSummary: '执行单元测试' })),
      ])),
    ]);

    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (1, 14, 3, ?, NULL)').run(tsMeta);
    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (2, 15, 3, ?, ?)').run(tsMeta, thoughtPayload);
    db.prepare('INSERT INTO steps (idx, step_type, status, metadata, step_payload) VALUES (3, 132, 2, ?, NULL)').run(toolMeta);

    const parsedThought = extractThoughtFromStepPayload(thoughtPayload);
    assert.match(parsedThought.thought, /浅色模式样式溢出/);
    assert.equal(formatToolStepLabel({ name: 'read_file', targetPath: '/a/b/injector.mjs' }).label, '读取文件 injector.mjs');

    const engine = createTelemetryEngine({ conversationDirs: [convDir] });
    const metrics = engine.getConversationMetrics('conv-thought-demo');
    assert.equal(metrics.activity.running, true);
    assert.equal(metrics.activity.phase, 'tool');
    assert.match(metrics.activity.thoughtText, /浅色模式样式溢出/);
    assert.equal(metrics.activity.activeTool.label, '执行单元测试');
    assert.equal(metrics.activity.recentSteps.length, 1);
    assert.equal(metrics.activity.recentSteps[0].status, 'running');
    db.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('modular catalog covers all 11 AGY Dock feature toggles and onboarding persistence', () => {
  assert.equal(MODULES_CATALOG.length, 11);
  const keys = new Set(MODULES_CATALOG.map(m => m.settingKey));
  assert.equal(keys.size, 11);
  assert.ok(MODULES_CATALOG.some(m => m.id === 'imBridge' && m.settingKey === 'imBridgeEnabled' && m.defaultEnabled === false));
  for (const m of MODULES_CATALOG) {
    assert.ok(m.settingKey in DEFAULT_SETTINGS, `DEFAULT_SETTINGS should include ${m.settingKey}`);
  }
  assert.ok(MODULE_PROFILES.some(p => p.id === 'efficiency' && p.patch.appearanceEnabled === false));

  const dir = mkdtempSync(join(tmpdir(), 'agy-mod-settings-'));
  try {
    const fp = join(dir, 'settings.json');
    const store = createSettingsStore(fp);
    assert.equal(store.existedAtStart, false);
    const init = store.read();
    assert.equal(init.onboardingCompleted, false);
    assert.equal(init.appearanceEnabled, true);
    assert.equal(init.contextCompactEnabled, true);

    const updated = store.update({
      appearanceEnabled: false,
      contextCompactEnabled: false,
      onboardingCompleted: true,
      onboardingVersion: ONBOARDING_VERSION,
    });
    assert.equal(updated.appearanceEnabled, false);
    assert.equal(updated.contextCompactEnabled, false);
    assert.equal(updated.onboardingCompleted, true);
    assert.equal(updated.onboardingVersion, ONBOARDING_VERSION);

    const reloaded = createSettingsStore(fp);
    assert.equal(reloaded.existedAtStart, true);
    assert.equal(reloaded.read().appearanceEnabled, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('conflict detector accurately identifies active, disabled, avoided, DLL, and live DOM conflicts with zero false positives', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-conflicts-'));
  try {
    const pluginsDir = join(root, 'plugins');
    const configPath = join(root, 'config.json');
    const agyInstallDir = join(root, 'Antigravity');
    mkdirSync(pluginsDir, { recursive: true });
    mkdirSync(agyInstallDir, { recursive: true });

    // 1. Enabled third-party theme/glass CDP plugin -> active high conflict with appearance
    mkdirSync(join(pluginsDir, 'other-glass-theme', 'sidecars', 'glass'), { recursive: true });
    writeFileSync(join(pluginsDir, 'other-glass-theme', 'plugin.json'), JSON.stringify({
      name: 'other-glass-theme',
      displayName: 'Other Glass Theme',
      version: '1.2.0',
      description: 'Custom liquid glass wallpaper theme for Antigravity',
    }));
    writeFileSync(join(pluginsDir, 'other-glass-theme', 'sidecars', 'glass', 'injector.mjs'), `
      const port = readFileSync('DevToolsActivePort');
      const css = '.agy-shell { backdrop-filter: blur(20px); background-image: url(x); }';
      document.head.appendChild(style);
    `);

    // 2. Enabled Chinese localization plugin -> active high conflict with chinese
    mkdirSync(join(pluginsDir, 'antigravity-hans', 'sidecars', 'hans'), { recursive: true });
    writeFileSync(join(pluginsDir, 'antigravity-hans', 'plugin.json'), JSON.stringify({
      name: 'antigravity-hans',
      displayName: 'Antigravity 汉化插件',
      version: '2.0.0',
      description: 'Antigravity 全界面中文化',
    }));
    writeFileSync(join(pluginsDir, 'antigravity-hans', 'sidecars', 'hans', 'main.mjs'), `
      // DevToolsActivePort
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const dict = { 'New Chat': '新对话', 'Settings': '设置' };
    `);

    // 3. Disabled reveal-file plugin -> inactive (should NOT count as active conflict!)
    mkdirSync(join(pluginsDir, 'agy-reveal-file', 'sidecars', 'reveal_bridge'), { recursive: true });
    writeFileSync(join(pluginsDir, 'agy-reveal-file', 'plugin.json'), JSON.stringify({
      name: 'agy-reveal-file',
      displayName: 'Reveal File',
      version: '1.0.0',
      description: 'Right-click reveal file in folder',
    }));
    writeFileSync(join(pluginsDir, 'agy-reveal-file', 'sidecars', 'reveal_bridge', 'injector.mjs'), `
      // DevToolsActivePort
      window.addEventListener('contextmenu', () => revealInFileManager());
    `);

    // 4. Official non-UI science plugin (skills only) -> MUST have 0 conflicts!
    mkdirSync(join(pluginsDir, 'chemistry', 'skills', 'demo'), { recursive: true });
    writeFileSync(join(pluginsDir, 'chemistry', 'plugin.json'), JSON.stringify({
      name: 'chemistry',
      displayName: 'Chemistry',
      version: '1.0.0',
      description: 'RDKit cheminformatics tools',
    }));
    writeFileSync(join(pluginsDir, 'chemistry', 'skills', 'demo', 'SKILL.md'), 'wallpaper theme chinese contextmenu');

    // 5. Third-party DLL proxy inside Antigravity install dir -> active conflict with noTunProxy
    writeFileSync(join(agyInstallDir, 'version.dll'), 'MZ');

    writeFileSync(configPath, JSON.stringify({
      plugins: {
        'agy-reveal-file': { enabled: false },
      },
    }));

    const rep1 = scanPluginConflicts({
      pluginsDir,
      configPath,
      antigravityInstallDir: agyInstallDir,
      settings: { appearanceEnabled: true, autoChinese: true, contextCapsule: true },
      liveDomSignals: {
        foreignThemeStyles: ['other-style'], // should dedupe against active other-glass-theme!
        foreignGlobals: ['__agyCapsuleRuntime'], // should create live-dom conflict for contextCapsule!
        foreignWidgets: [],
      },
    });

    assert.equal(rep1.summary.scannedPlugins, 4);
    assert.equal(rep1.summary.status, 'conflict');
    // Active conflicts: appearance (plugin), chinese (plugin), contextCapsule (live-dom) (noTunProxy stripped in AGY Dock)
    assert.equal(rep1.summary.activeConflicts, 3);
    assert.equal(rep1.summary.inactiveConflicts, 1); // disabled agy-reveal-file
    assert.equal(rep1.plugins.find(p => p.id === 'chemistry').conflictCount, 0);
    assert.equal(rep1.recommendedDisablePatch.appearanceEnabled, false);
    assert.equal(rep1.recommendedDisablePatch.autoChinese, false);
    assert.equal(rep1.recommendedDisablePatch.showContextCapsule, false);
    // Ensure live-dom theme conflict was deduplicated since active plugin already covers appearance
    assert.equal(rep1.conflicts.filter(c => c.moduleId === 'appearance').length, 1);

    // Apply recommendedDisablePatch -> ALL active conflicts become safely avoided!
    const rep2 = scanPluginConflicts({
      pluginsDir,
      configPath,
      antigravityInstallDir: agyInstallDir,
      settings: { ...DEFAULT_SETTINGS, ...rep1.recommendedDisablePatch },
      liveDomSignals: {
        foreignThemeStyles: ['other-style'],
        foreignGlobals: ['__agyCapsuleRuntime'],
        foreignWidgets: [],
      },
    });
    assert.equal(rep2.summary.activeConflicts, 0);
    assert.equal(rep2.summary.avoidedCount, 3);
    assert.equal(rep2.summary.status, 'avoided');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('official Antigravity version detector flags verified, updated, and DOM-changed states accurately', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-official-ver-'));
  try {
    const installDir = join(root, 'antigravity');
    mkdirSync(installDir, { recursive: true });
    writeFileSync(join(installDir, 'version'), '44.9.1\n', 'utf8');

    const v1 = detectOfficialAntigravityVersion({
      antigravityInstallDir: installDir,
      lastSeenVersion: '44.9.1',
      liveDomSignals: { domHealth: { missingAnchors: [] } },
    });
    assert.equal(v1.installedVersion, '44.9.1');
    assert.equal(v1.status, 'verified');
    assert.equal(v1.domHealth.ok, true);

    // Simulate official client upgrade -> should flag updated!
    writeFileSync(join(installDir, 'version'), '45.2.0\n', 'utf8');
    const v2 = detectOfficialAntigravityVersion({
      antigravityInstallDir: installDir,
      lastSeenVersion: '44.9.1',
      liveDomSignals: { domHealth: { missingAnchors: [] } },
    });
    assert.equal(v2.status, 'updated');
    assert.equal(v2.changedSinceLastRun, true);
    assert.equal(v2.newerThanTested, true);

    // Simulate missing DOM anchor after breaking official release -> should flag dom-changed!
    const v3 = detectOfficialAntigravityVersion({
      antigravityInstallDir: installDir,
      lastSeenVersion: '45.2.0',
      liveDomSignals: { domHealth: { missingAnchors: ['.agy-shell'] } },
    });
    assert.equal(v3.status, 'dom-changed');
    assert.equal(v3.domHealth.ok, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS & Linux full parity: macOS/Linux version detection, path & shell helpers', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-posix-parity-'));
  try {
    // 1. macOS .app Info.plist version detection (both .app root and Contents/MacOS)
    const macApp = join(root, 'Antigravity.app');
    const macContents = join(macApp, 'Contents');
    const macBinDir = join(macContents, 'MacOS');
    mkdirSync(macBinDir, { recursive: true });
    writeFileSync(
      join(macContents, 'Info.plist'),
      '<?xml version="1.0"?><plist><dict><key>CFBundleShortVersionString</key><string>2.36.0</string></dict></plist>',
      'utf8',
    );
    assert.equal(detectOfficialAntigravityVersion({ antigravityInstallDir: macApp }).installedVersion, '2.36.0');
    assert.equal(detectOfficialAntigravityVersion({ antigravityInstallDir: macBinDir }).installedVersion, '2.36.0');
    assert.equal(detectOfficialAntigravityVersion({ antigravityInstallDir: macApp }).status, 'verified');

    // 2. Linux wrapper script version detection (/usr/bin/antigravity -> /opt/antigravity)
    const fakeShare = join(root, 'share', 'antigravity');
    const fakeBin = join(root, 'bin');
    mkdirSync(fakeShare, { recursive: true });
    mkdirSync(fakeBin, { recursive: true });
    const fakeRealBin = join(fakeShare, 'antigravity');
    writeFileSync(fakeRealBin, 'ELF', 'utf8');
    writeFileSync(join(fakeShare, 'version'), '44.9.1\n', 'utf8');
    const wrapper = join(fakeBin, 'antigravity');
    writeFileSync(wrapper, `#!/usr/bin/env sh\nexec "${fakeRealBin.replace(/\\/g, '/')}" "$@"\n`, 'utf8');
    const linuxVer = detectOfficialAntigravityVersion({ antigravityExe: wrapper });
    assert.equal(linuxVer.installedVersion, '44.9.1');
    assert.equal(linuxVer.status, 'verified');

    // 3. POSIX file URL encoding, D-Bus-absent Linux reveal fallback & modern Linux terminals
    assert.equal(posixPathToFileUrl('/home/alice/my doc #1.pdf'), 'file:///home/alice/my%20doc%20%231.pdf');
    const revNoDbus = buildLinuxRevealCommand(
      { isDirectory: false, targetPath: '/home/alice/a.txt', folderPath: '/home/alice' },
      { hasCommand: cmd => cmd === 'dbus-send' || cmd === 'nautilus', env: {} },
    );
    assert.equal(revNoDbus.command, 'nautilus');
    assert.deepEqual(revNoDbus.args, ['--select', '/home/alice/a.txt']);

    const termPtyxis = buildLinuxTerminalCommand('/home/alice/proj', { hasCommand: cmd => cmd === 'ptyxis' || cmd === 'x-terminal-emulator' });
    assert.equal(termPtyxis.command, 'ptyxis');
    const termFallback = buildLinuxTerminalCommand('/home/alice/proj', { hasCommand: cmd => cmd === 'x-terminal-emulator' });
    assert.equal(termFallback.command, 'x-terminal-emulator');
    assert.deepEqual(termFallback.args, []);

    // 7. macOS/Linux wallpaper import with ~/ and file:// URI
    const fakeHome = join(root, 'fakehome');
    const picDir = join(fakeHome, 'Pictures');
    const wpStore = join(root, 'wps');
    mkdirSync(picDir, { recursive: true });
    writeFileSync(join(picDir, 'sea.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const importedTilde = importWallpaperFromLocalPath('~/Pictures/sea.png', wpStore, fakeHome);
    assert.equal(importedTilde, 'custom:sea.png');

    // 8. POSIX shell primary command parsing & Snap/Flatpak DevToolsActivePort discovery
    assert.equal(extractPrimaryCommand('export NODE_ENV=test && pytest -q', 'linux'), 'pytest');
    assert.equal(extractPrimaryCommand('sudo npm run build', 'darwin'), 'npm');
    assert.equal(extractPrimaryCommand('if true; then\nfi', 'linux'), 'bash');
    const snapPort = resolveDevToolsPortFile({
      platform: 'linux',
      env: {},
      home: '/home/demo',
      existsImpl: p => p.replace(/\\/g, '/') === '/home/demo/snap/antigravity/current/.config/Antigravity/DevToolsActivePort',
    });
    assert.equal(snapPort.replace(/\\/g, '/'), '/home/demo/snap/antigravity/current/.config/Antigravity/DevToolsActivePort');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Issue #4 auto-compact guard prevents duplicate /compact during subagents, queued messages, and long >60s turns', async () => {
  const { DatabaseSync } = await import('node:sqlite');

  // 1. inspectQueuedItemIsCompact detects structured slashCommand & plain /compact without false positives
  const slashCompactItem = {
    msgId: 'm1',
    step: {
      items: [
        {
          $typeName: 'exa.codeium_common_pb.TextOrScopeItem',
          chunk: {
            case: 'item',
            value: {
              scopeItem: {
                case: 'slashCommand',
                value: { info: { name: 'compact' } },
              },
            },
          },
        },
      ],
    },
  };
  assert.equal(inspectQueuedItemIsCompact(slashCompactItem), true);
  assert.equal(inspectQueuedItemIsCompact({ step: { userResponse: '/compact' } }), true);
  assert.equal(inspectQueuedItemIsCompact({ step: { items: [{ chunk: { case: 'text', value: '  /compact  ' } }] } }), true);
  assert.equal(inspectQueuedItemIsCompact({ step: { userResponse: '继续优化 macOS 适配' } }), false);
  assert.equal(inspectQueuedItemIsCompact(null), false);

  const idleCtrl = { isRunning: false, queuedCount: 0, hasQueuedCompact: false, hasActiveBackgroundWork: false };
  const t0 = 1_700_000_000_000;

  // 2. Main agent yields while background subagent is active -> skip even 1st /compact!
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 88, requestCount: 10, completedCompactCount: 0, hasPendingCompact: false, compacted: false },
      control: { ...idleCtrl, hasActiveBackgroundWork: true },
      prevRecord: null,
      activeConversationId: 'conv-1',
      now: t0,
    }),
    { allow: false, reason: 'background-work-active' },
  );

  // 3. Exact Issue #4 reproduction: subagent runs 3 minutes (> 60s), reqCount increases 10 -> 11, contextPct still > threshold!
  const prevAfterFirstCompact = { at: t0, reqCount: 10, completedCompactCount: 0 };

  // 3a. Blocked by queued /compact detection
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 89, requestCount: 11, completedCompactCount: 0, hasPendingCompact: false, compacted: false },
      control: { ...idleCtrl, queuedCount: 1, hasQueuedCompact: true },
      prevRecord: prevAfterFirstCompact,
      activeConversationId: 'conv-1',
      now: t0 + 180_000,
    }),
    { allow: false, reason: 'queued-compact-exists' },
  );

  // 3b. Blocked by any pending queued user messages
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 89, requestCount: 11, completedCompactCount: 0, hasPendingCompact: false, compacted: false },
      control: { ...idleCtrl, queuedCount: 2, hasQueuedCompact: false },
      prevRecord: prevAfterFirstCompact,
      activeConversationId: 'conv-1',
      now: t0 + 180_000,
    }),
    { allow: false, reason: 'queued-messages-pending' },
  );

  // 3c. Even if DOM queue appeared empty, completedCompactCount did NOT advance (0 <= 0) -> MUST NOT bypass after 60s!
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 89, requestCount: 11, completedCompactCount: 0, hasPendingCompact: false, compacted: false },
      control: idleCtrl,
      prevRecord: prevAfterFirstCompact,
      activeConversationId: 'conv-1',
      now: t0 + 180_000,
    }),
    { allow: false, reason: 'awaiting-previous-compact-completion' },
  );

  // 4. Backend step_type=23 running/pending -> blocked
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 89, requestCount: 11, completedCompactCount: 0, hasPendingCompact: true, compacted: false },
      control: idleCtrl,
      prevRecord: null,
      activeConversationId: 'conv-1',
      now: t0 + 180_000,
    }),
    { allow: false, reason: 'pending-compact-step' },
  );

  // 5. After 1st /compact actually completes (completedCompactCount: 0 -> 1) and later turns push context back > threshold -> allowed!
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-1', contextPct: 85, requestCount: 20, completedCompactCount: 1, hasPendingCompact: false, compacted: false },
      control: idleCtrl,
      prevRecord: prevAfterFirstCompact,
      activeConversationId: 'conv-1',
      now: t0 + 240_000,
    }),
    { allow: true, reason: 'ok' },
  );

  // 6. Conversation ID mismatch protection
  assert.deepEqual(
    evaluateAutoCompactGuard({
      threshold: 80,
      context: { conversationId: 'conv-old', contextPct: 92, requestCount: 20, completedCompactCount: 1, hasPendingCompact: false, compacted: false },
      control: idleCtrl,
      prevRecord: null,
      activeConversationId: 'conv-new',
      now: t0 + 240_000,
    }),
    { allow: false, reason: 'conversation-mismatch' },
  );

  // 7. SQLite telemetry exposes completedCompactCount & hasPendingCompact accurately
  const root = mkdtempSync(join(tmpdir(), 'agy-compact-count-'));
  try {
    const dbPath = join(root, 'conv-compact-guard.db');
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB);
      CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
    `);
    db.prepare('INSERT INTO steps VALUES (1, 14, 3, NULL, NULL)').run();
    db.prepare('INSERT INTO steps VALUES (2, 23, 2, NULL, NULL)').run(); // pending/running /compact!
    db.close();

    const eng = createTelemetryEngine({ conversationDirs: [root] });
    const m1 = eng.getConversationMetrics('conv-compact-guard');
    assert.equal(m1.completedCompactCount, 0);
    assert.equal(m1.hasPendingCompact, true);

    // Mark compact completed (status = 3)
    const db2 = new DatabaseSync(dbPath);
    db2.prepare('UPDATE steps SET status = 3 WHERE idx = 2').run();
    db2.prepare('INSERT INTO steps VALUES (3, 14, 3, NULL, NULL)').run();
    db2.prepare('INSERT INTO steps VALUES (4, 23, 3, NULL, NULL)').run();
    db2.close();

    const m2 = eng.getConversationMetrics('conv-compact-guard');
    assert.equal(m2.completedCompactCount, 2);
    assert.equal(m2.hasPendingCompact, false);
    assert.equal(m2.lastCompactStepIdx, 4);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('telemetry exposes per-request recentRequests with timestamps, TTFT, speed, provider, and bucket avgTtft/p95Ttft', async () => {
  assert.equal(detectModelProvider('Gemini 4 Neon (XHigh)'), 'Google');
  assert.equal(detectModelProvider('Claude 3.7 Sonnet'), 'Anthropic');
  assert.equal(detectModelProvider('gpt-6.2-sol'), 'OpenAI');
  assert.equal(detectModelProvider('custom-local'), '会话日志');

  const { DatabaseSync } = await import('node:sqlite');
  const root = mkdtempSync(join(tmpdir(), 'agy-reqlogs-'));
  try {
    const convDir = join(root, 'antigravity', 'conversations');
    mkdirSync(convDir, { recursive: true });
    const dbPath = join(convDir, 'conv-logs.db');
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB, step_payload BLOB);
      CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
    `);

    const encVarint = n => {
      const out = [];
      let v = BigInt(n);
      do {
        let b = Number(v & 0x7fn);
        v >>= 7n;
        if (v > 0n) b |= 0x80;
        out.push(b);
      } while (v > 0n);
      return Buffer.from(out);
    };
    const pbVar = (fn, n) => Buffer.concat([encVarint((fn << 3) | 0), encVarint(n)]);
    const pbBytes = (fn, buf) => Buffer.concat([encVarint((fn << 3) | 2), encVarint(buf.length), buf]);
    const pbStr = (fn, s) => pbBytes(fn, Buffer.from(s, 'utf8'));
    const pbDur = sec => {
      const s = Math.floor(sec);
      const ns = Math.round((sec - s) * 1e9);
      return Buffer.concat([pbVar(1, s), pbVar(2, ns)]);
    };
    const pbStepMeta = tsSec => pbBytes(8, pbVar(1, tsSec));
    const pbGen = ({ stepIdx, uncachedIn, cachedIn, totalOut, thinkTok, ttft, streaming, display, modelId }) => {
      const usage = Buffer.concat([
        pbVar(2, uncachedIn),
        pbVar(5, cachedIn),
        pbVar(3, totalOut),
        pbVar(9, thinkTok),
        pbVar(10, Math.max(0, totalOut - thinkTok)),
      ]);
      const m1 = Buffer.concat([
        pbBytes(4, usage),
        pbBytes(11, pbDur(ttft)),
        pbBytes(12, pbDur(streaming)),
        pbStr(19, modelId),
        pbStr(21, display),
      ]);
      return Buffer.concat([pbBytes(1, m1), pbVar(2, stepIdx)]);
    };

    const nowSec = Math.floor(Date.now() / 1000);
    db.prepare('INSERT INTO steps VALUES (1, 15, 3, ?, NULL)').run(pbStepMeta(nowSec - 120));
    db.prepare('INSERT INTO steps VALUES (2, 15, 3, ?, NULL)').run(pbStepMeta(nowSec - 10));
    db.prepare('INSERT INTO gen_metadata VALUES (1, ?)').run(
      pbGen({ stepIdx: 1, uncachedIn: 6473, cachedIn: 344000, totalOut: 955, thinkTok: 200, ttft: 20.4, streaming: 12.5, display: 'Gemini 4 Neon (XHigh)', modelId: 'gemini-4-neon' }),
    );
    db.prepare('INSERT INTO gen_metadata VALUES (2, ?)').run(
      pbGen({ stepIdx: 2, uncachedIn: 2400, cachedIn: 350000, totalOut: 800, thinkTok: 150, ttft: 4.2, streaming: 5.8, display: 'Claude 3.7 Sonnet', modelId: 'claude-3-7-sonnet' }),
    );
    db.close();

    const eng = createTelemetryEngine({ conversationDirs: [convDir] });
    const dash = eng.getUsageDashboard();
    assert.equal(dash.recentRequests.length, 2);
    // Newest first (idx=2 at nowSec-10 comes before idx=1 at nowSec-120)
    const r0 = dash.recentRequests[0];
    const r1 = dash.recentRequests[1];
    assert.equal(r0.idx, 2);
    assert.equal(r0.app, 'Antigravity');
    assert.equal(r0.provider, 'Anthropic');
    assert.equal(r0.ttft, 4.2);
    assert.equal(r0.speed, 137.9);
    assert.equal(r0.e2eSpeed, 80);
    assert.equal(r1.idx, 1);
    assert.equal(r1.provider, 'Google');
    assert.equal(r1.ttft, 20.4);
    assert.equal(r1.uncachedIn, 6473);
    assert.equal(r1.cachedIn, 344000);
    assert.equal(r1.totalOut, 955);
    assert.equal(dash.totals.all.avgTtft, 12.3);
    assert.equal(dash.totals.all.p95Ttft, 20.4);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Issue #6 regression: live DOM style probe ignores Antigravity native home-greeting/React styles while detecting real external theme injectors, and official version reads app.asar (2.36.0) over Electron version (44.9.1)', () => {
  // 1. Exact native Antigravity [data-testid="home-greeting"] <style> (2830B) MUST NOT trigger false positive
  const homeGreetingCss = `
    .home-greeting-mark { opacity: 0.9; }
    .home-greeting-title.home-greeting-frosted {
      margin-top: 0;
      background-color: color-mix(in srgb, var(--card) 52%, transparent);
      border: 1px solid color-mix(in srgb, var(--foreground) 10%, transparent);
      -webkit-backdrop-filter: blur(20px) saturate(1.4);
      backdrop-filter: blur(20px) saturate(1.4);
      box-shadow:
        inset 0 1px 0 color-mix(in srgb, var(--card) 65%, transparent),
        var(--glass-shadow, 0 8px 24px -8px rgb(0 0 0 / 0.14));
    }
    .dark .home-greeting-title.home-greeting-frosted {
      background-color: color-mix(in srgb, var(--background) 42%, transparent);
    }
  `;
  // Safe with DOM flags (real browser state)
  assert.equal(isForeignThemeStyle({
    id: '',
    text: homeGreetingCss,
    inRoot: true,
    inHomeGreeting: true,
    isReactOwned: true,
  }), false);
  // Safe even without DOM flags (defense-in-depth CSS-only check)
  assert.equal(isForeignThemeStyle({ id: '', text: homeGreetingCss }), false);

  // 2. Unknown future native scoped component reading var(--background) + backdrop-filter MUST NOT false positive
  const futureNativeCss = `
    .some-new-panel-card {
      background-color: color-mix(in srgb, var(--background) 48%, transparent);
      backdrop-filter: blur(18px);
      box-shadow: var(--glass-shadow);
    }
  `;
  assert.equal(isForeignThemeStyle({ id: '', text: futureNativeCss, inRoot: true, isReactOwned: true }), false);
  assert.equal(isForeignThemeStyle({ id: '', text: futureNativeCss }), false);

  // 3. Antigravity's native <head> bootstrap style & own agy-beautify style MUST NOT trigger
  assert.equal(isForeignThemeStyle({
    id: '',
    text: 'html, body, #root { height: 100%; margin: 0; overflow: hidden; background-color: transparent; }',
  }), false);
  assert.equal(isForeignThemeStyle({
    id: 'agy-beautify-wallpaper-style',
    text: ':root { --background: #0c101b !important; } .agy-shell { backdrop-filter: blur(20px); }',
  }), false);

  // 4. Real third-party theme/wallpaper injectors MUST still be caught accurately
  assert.equal(isForeignThemeStyle({
    id: 'agy-capsule-theme',
    text: ':root { --background: #0d1117 !important; } .agy-shell { backdrop-filter: blur(16px); }',
  }), true);
  assert.equal(isForeignThemeStyle({
    id: '',
    text: 'body { background-image: url("data:image/png;base64,AAA"); } .agy-shell { backdrop-filter: blur(14px); }',
  }), true);
  assert.equal(isForeignThemeStyle({
    id: '',
    text: ':root { --background: #111827 !important; --foreground: #f8fafc !important; }',
  }), true);

  // 5. Official version detection prefers resources/app.asar (2.36.0) over Electron `version` file (44.9.1)
  const root = mkdtempSync(join(tmpdir(), 'agy-asar-ver-'));
  try {
    const installDir = join(root, 'antigravity');
    const resDir = join(installDir, 'resources');
    mkdirSync(resDir, { recursive: true });
    writeFileSync(join(installDir, 'version'), '44.9.1\n', 'utf8');

    // Build minimal valid Electron ASAR archive containing package.json {"version":"2.36.0"}
    const pkgBytes = Buffer.from(JSON.stringify({ name: 'antigravity', version: '2.36.0' }), 'utf8');
    const metaBytes = Buffer.from(JSON.stringify({ files: { 'package.json': { size: pkgBytes.length, offset: '0' } } }), 'utf8');
    const padLen = (4 - (metaBytes.length % 4)) % 4;
    const innerPicklePayload = 4 + metaBytes.length + padLen;
    const headerSize = 4 + innerPicklePayload;
    const hdr = Buffer.alloc(16);
    hdr.writeUInt32LE(4, 0);
    hdr.writeUInt32LE(headerSize, 4);
    hdr.writeUInt32LE(innerPicklePayload, 8);
    hdr.writeUInt32LE(metaBytes.length, 12);
    const asarFile = join(resDir, 'app.asar');
    writeFileSync(asarFile, Buffer.concat([hdr, metaBytes, Buffer.alloc(padLen), pkgBytes]));

    assert.equal(readPackageVersionFromAsar(asarFile), '2.36.0');
    const det = detectOfficialAntigravityVersion({
      antigravityInstallDir: installDir,
      lastSeenVersion: '44.9.1', // legacy Electron version stored by v2.0.0 should NOT cause fake upgrade warning
      liveDomSignals: { domHealth: { missingAnchors: [] } },
    });
    assert.equal(det.installedVersion, '2.36.0');
    assert.equal(det.source, 'app.asar');
    assert.equal(det.status, 'verified');
    assert.equal(det.changedSinceLastRun, false);

    // Genuine future Antigravity release 2.38.0 after 2.37.0 SHOULD flag updated
    const pkgBytesNew = Buffer.from(JSON.stringify({ name: 'antigravity', version: '2.38.0' }), 'utf8');
    const metaBytesNew = Buffer.from(JSON.stringify({ files: { 'package.json': { size: pkgBytesNew.length, offset: '0' } } }), 'utf8');
    const padNew = (4 - (metaBytesNew.length % 4)) % 4;
    const innerNew = 4 + metaBytesNew.length + padNew;
    const hdrNew = Buffer.alloc(16);
    hdrNew.writeUInt32LE(4, 0);
    hdrNew.writeUInt32LE(4 + innerNew, 4);
    hdrNew.writeUInt32LE(innerNew, 8);
    hdrNew.writeUInt32LE(metaBytesNew.length, 12);
    writeFileSync(asarFile, Buffer.concat([hdrNew, metaBytesNew, Buffer.alloc(padNew), pkgBytesNew]));

    const detNew = detectOfficialAntigravityVersion({
      antigravityInstallDir: installDir,
      lastSeenVersion: '2.37.0',
      liveDomSignals: { domHealth: { missingAnchors: [] } },
    });
    assert.equal(detNew.installedVersion, '2.38.0');
    assert.equal(detNew.status, 'updated');
    assert.equal(detNew.changedSinceLastRun, true);
    assert.equal(detNew.newerThanTested, true);

    // 6. Removed/disabled plugin leaving orphaned DOM runtime is marked as cleanable residue
    const emptyPluginsDir = join(root, 'empty-plugins');
    mkdirSync(emptyPluginsDir, { recursive: true });
    const orphanRep = scanPluginConflicts({
      pluginsDir: emptyPluginsDir,
      configPath: join(root, 'no-cfg.json'),
      antigravityInstallDir: installDir,
      skipEnvDllScan: true,
      settings: { revealEnabled: true },
      liveDomSignals: {
        foreignThemeStyles: [],
        foreignGlobals: ['__agyRevealRuntime', '__agyRevealInvoke'],
        foreignWidgets: ['#agy-reveal-toast-host'],
      },
    });
    const revHit = orphanRep.conflicts.find(c => c.sourceId === 'dom:foreign-reveal');
    assert.ok(revHit);
    assert.equal(revHit.isOrphanResidue, true);
    assert.equal(revHit.canCleanupResidue, true);
    assert.equal(revHit.cleanupTarget, 'reveal');
    assert.match(revHit.sourceName, /残留/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('atmosphere presets include Cyberpunk (#41) and Organic Biophilic (#42), remove Pixel Art / Minimal Frost, and migrate legacy settings', () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-themes-'));
  try {
    const ids = new Set(PRESETS.map(p => p.id));
    assert.equal(ids.has('cyberpunk-night'), true);
    assert.equal(ids.has('organic-biophilic'), true);
    assert.equal(ids.has('pixel-art-retro'), false);
    assert.equal(ids.has('focus-minimal'), false);

    const wps = listWallpapers(join(root, 'empty-wps'));
    assert.equal(wps.some(w => w.id === 'pixel-art-gameboy'), false);
    for (const [presetId, expectedSkin, expectedWp, expectedMode, expectedPrefix] of [
      ['cyberpunk-night', 'cyberpunk', 'cyberpunk-neon-city', 'dark', 'data:image/jpeg;base64,'],
      ['organic-biophilic', 'organic-biophilic', 'organic-biophilic-grove', 'light', 'data:image/svg+xml;base64,'],
    ]) {
      const patch = getPresetPatch(presetId);
      assert.ok(patch, `missing preset patch for ${presetId}`);
      assert.equal(patch.themeSkin, expectedSkin);
      assert.equal(patch.wallpaperId, expectedWp);
      assert.equal(patch.themeMode, expectedMode);
      assert.equal(wps.some(w => w.id === expectedWp && w.builtin), true);
      assert.ok(resolveWallpaperDataUri(expectedWp, join(root, 'empty-wps')).startsWith(expectedPrefix));
    }

    // Classic presets cleanly reset themeSkin to default
    assert.equal(getPresetPatch('liquid-dark')?.themeSkin, 'default');
    assert.equal(getPresetPatch('clean-native')?.themeSkin, 'default');

    // Settings store persists valid themeSkin and gracefully migrates removed presets/wallpapers
    const store = createSettingsStore(join(root, 'settings.json'));
    store.update(getPresetPatch('cyberpunk-night'));
    assert.equal(store.read().themeSkin, 'cyberpunk');
    assert.equal(store.read().activePreset, 'cyberpunk-night');
    store.update({ activePreset: 'pixel-art-retro', themeSkin: 'pixel-art', wallpaperId: 'pixel-art-gameboy', themeFont: 'pixel-art' });
    assert.equal(store.read().activePreset, DEFAULT_SETTINGS.activePreset);
    assert.equal(store.read().themeSkin, 'default');
    assert.equal(store.read().wallpaperId, DEFAULT_SETTINGS.wallpaperId);
    assert.equal(store.read().themeFont, 'auto');
    store.update({ activePreset: 'focus-minimal' });
    assert.equal(store.read().activePreset, DEFAULT_SETTINGS.activePreset);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('theme font presets, auto-matching per atmosphere skin, custom font sanitization & UI script syntax', () => {
  assert.ok(FONT_PRESETS.length >= 8);
  for (const id of ['auto', 'native', 'cyberpunk', 'organic-biophilic', 'wenkai', 'editorial', 'mono', 'custom']) {
    assert.ok(FONT_PRESETS.some(f => f.id === id), `missing font preset: ${id}`);
  }
  assert.equal(FONT_PRESETS.some(f => f.id === 'pixel-art'), false);
  assert.equal(DEFAULT_SETTINGS.themeFont, 'auto');
  assert.equal(resolveEffectiveFontKey({ themeFont: 'auto', themeSkin: 'cyberpunk' }), 'cyberpunk');
  assert.equal(resolveEffectiveFontKey({ themeFont: 'auto', themeSkin: 'organic-biophilic' }), 'organic-biophilic');
  assert.equal(resolveEffectiveFontKey({ themeFont: 'auto', themeSkin: 'default' }), 'native');
  assert.equal(resolveEffectiveFontKey({ themeFont: 'wenkai', themeSkin: 'cyberpunk' }), 'wenkai');
  assert.equal(resolveEffectiveFontKey({ themeFont: 'native', themeSkin: 'cyberpunk' }), 'native');

  assert.equal(sanitizeCustomFontFamily('Maple Mono; body { display:none }'), 'Maple Mono body display:none');
  assert.equal(sanitizeCustomFontFamily('  霞鹜文楷  '), '霞鹜文楷');

  const dir = mkdtempSync(join(tmpdir(), 'agy-font-test-'));
  try {
    const store = createSettingsStore(join(dir, 'settings.json'));
    assert.equal(store.read().themeFont, 'auto');
    const u1 = store.update({ themeFont: 'wenkai', customFontFamily: 'Maple Mono' });
    assert.equal(u1.themeFont, 'wenkai');
    assert.equal(u1.customFontFamily, 'Maple Mono');
    const u2 = store.update({ themeFont: 'invalid-font-id' });
    assert.equal(u2.themeFont, 'auto');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const scriptSrc = createSidebarScript();
  assert.doesNotThrow(() => new Function(scriptSrc));
});

test('Linux hardening: loopbackFetch proxy bypass, /proc CDP discovery, and $TERMINAL support', async () => {
  // 1. loopbackFetch bypasses broken HTTP_PROXY + NODE_USE_ENV_PROXY=1
  const http = await import('node:http');
  const srv = http.createServer((req, res) => { res.end('LOOPBACK_OK'); });
  await new Promise(resolve => srv.listen(0, '127.0.0.1', resolve));
  const prevProxy = process.env.HTTP_PROXY;
  const prevUse = process.env.NODE_USE_ENV_PROXY;
  const prevNoProxy = process.env.NO_PROXY;
  try {
    const port = srv.address().port;
    process.env.HTTP_PROXY = 'http://127.0.0.1:19999';
    process.env.NODE_USE_ENV_PROXY = '1';
    process.env.NO_PROXY = '';
    const r = await loopbackFetch(`http://127.0.0.1:${port}/ping`);
    assert.equal(r.status, 200);
    assert.equal(await r.text(), 'LOOPBACK_OK');
    const np = ensureLoopbackNoProxy({});
    assert.ok(np.includes('127.0.0.1') && np.includes('localhost') && np.includes('[::1]'));
  } finally {
    srv.close();
    if (prevProxy === undefined) delete process.env.HTTP_PROXY; else process.env.HTTP_PROXY = prevProxy;
    if (prevUse === undefined) delete process.env.NODE_USE_ENV_PROXY; else process.env.NODE_USE_ENV_PROXY = prevUse;
    if (prevNoProxy === undefined) delete process.env.NO_PROXY; else process.env.NO_PROXY = prevNoProxy;
  }

  // 2. Linux /proc CDP discovery + multi-candidate newest-mtime sorting + $TERMINAL
  const root = mkdtempSync(join(tmpdir(), 'agy-linux-hardening-'));
  try {
    const procDir = join(root, 'proc');
    const p1 = join(procDir, '1234');
    mkdirSync(p1, { recursive: true });
    const customProfile = join(root, 'custom-agy-profile');
    mkdirSync(customProfile, { recursive: true });
    writeFileSync(join(customProfile, 'DevToolsActivePort'), '41234\n/devtools/browser/abc\n', 'utf8');
    writeFileSync(
      join(p1, 'cmdline'),
      ['/opt/google/antigravity/antigravity', `--user-data-dir=${customProfile}`, '--remote-debugging-port=42222'].join('\0'),
      'utf8',
    );
    const hints = discoverLinuxProcCdpHints({ procDir });
    assert.deepEqual(hints.userDataDirs, [customProfile]);
    assert.deepEqual(hints.directPorts, ['42222']);

    const cands = resolveDevToolsPortCandidates({
      platform: 'linux',
      home: join(root, 'fakehome'),
      env: { XDG_CONFIG_HOME: join(root, 'fakehome', '.config') },
      procDir,
    });
    assert.equal(cands.files[0], join(customProfile, 'DevToolsActivePort'));
    assert.deepEqual(cands.directPorts, ['42222']);

    // $TERMINAL preference in buildLinuxTerminalCommand
    const termCmd = buildLinuxTerminalCommand('/srv/demo', {
      hasCommand: cmd => cmd === 'kitty' || cmd === 'gnome-terminal',
      env: { TERMINAL: 'kitty' },
    });
    assert.equal(termCmd.command, 'kitty');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Issue #8 output speed fix: pure decode speed excludes TTFT, filters short steps & buffered bursts, and computes weighted per-model speed', async () => {
  // 1. High-TTFT moderate step MUST report pure streaming decode speed, NOT single-digit e2e speed!
  const s1 = computeDecodeSpeed({ totalOut: 107, ttft: 13.34, streaming: 0.74 });
  assert.equal(s1.speed, 144.6); // 107 / 0.74 = 144.59 (previously 107 / 14.08 = 7.6 tok/s!)
  assert.equal(s1.e2eSpeed, 7.6);
  assert.equal(s1.speedSkipReason, '');

  // 2. Short steps (<50 tok or <0.35s streaming) are excluded from speed measurement
  const shortTok = computeDecodeSpeed({ totalOut: 32, ttft: 8.5, streaming: 0.4 });
  assert.equal(shortTok.speed, null);
  assert.equal(shortTok.speedSkipReason, 'short_step');

  const shortStream = computeDecodeSpeed({ totalOut: 120, ttft: 6.0, streaming: 0.12 });
  assert.equal(shortStream.speed, null);
  assert.equal(shortStream.speedSkipReason, 'short_step');

  // 3. Server-buffered burst anomalies (>800 tok/s) are excluded instead of producing fake 1400 tok/s spikes
  const burst = computeDecodeSpeed({ totalOut: 1317, ttft: 17.2, streaming: 0.94 });
  assert.equal(burst.speed, null);
  assert.equal(burst.speedSkipReason, 'buffered_burst');

  // 4. End-to-end SQLite DB verification: weighted avgSpeed, per-model speed comparison, and live speedTokPerSec skipping trailing short steps
  const { DatabaseSync } = await import('node:sqlite');
  const root = mkdtempSync(join(tmpdir(), 'agy-speed-issue8-'));
  const encodeVarint = n => {
    const out = [];
    let v = BigInt(n);
    while (v >= 0x80n) { out.push(Number((v & 0x7fn) | 0x80n)); v >>= 7n; }
    out.push(Number(v));
    return Buffer.from(out);
  };
  const pbVarint = (fn, val) => Buffer.concat([encodeVarint((fn << 3) | 0), encodeVarint(val)]);
  const pbBytes = (fn, buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf), 'utf8');
    return Buffer.concat([encodeVarint((fn << 3) | 2), encodeVarint(b.length), b]);
  };
  const pbDur = sec => {
    const whole = Math.floor(sec);
    const nanos = Math.round((sec - whole) * 1e9);
    return Buffer.concat([pbVarint(1, whole), pbVarint(2, nanos)]);
  };
  const makeGenRow = ({ model, out, ttft, stream }) => {
    const usage = Buffer.concat([pbVarint(2, 1000), pbVarint(3, out), pbVarint(5, 8000), pbVarint(10, out)]);
    const m1 = Buffer.concat([
      pbBytes(4, usage),
      pbBytes(11, pbDur(ttft)),
      pbBytes(12, pbDur(stream)),
      pbBytes(21, model),
    ]);
    return pbBytes(1, m1);
  };

  try {
    const convDir = join(root, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const db = new DatabaseSync(join(convDir, 'conv-speed-test.db'));
    db.exec(`
      CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer NOT NULL DEFAULT 0, status integer NOT NULL DEFAULT 0, metadata blob, step_payload blob);
      CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob);
    `);
    // Row 1: Gemini 4 Neon substantial step -> 1500 tok / 10.0s = 150.0 tok/s (ttft 8s)
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (1, ?)').run(makeGenRow({ model: 'Gemini 4 Neon (XHigh)', out: 1500, ttft: 8.0, stream: 10.0 }));
    // Row 2: Gemini 3.8 Flash substantial step -> 1000 tok / 3.0s = 333.3 tok/s (ttft 10s; old formula gave 76.9 tok/s!)
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (2, ?)').run(makeGenRow({ model: 'Gemini 3.8 Flash', out: 1000, ttft: 10.0, stream: 3.0 }));
    // Row 3: Trailing tiny short tool-call step (35 tok, 0.2s stream, 12s ttft) -> MUST NOT overwrite live speedTokPerSec with 2.9 tok/s!
    db.prepare('INSERT INTO gen_metadata (idx, data) VALUES (3, ?)').run(makeGenRow({ model: 'Gemini 4 Neon (XHigh)', out: 35, ttft: 12.0, stream: 0.2 }));
    db.close();

    const engine = createTelemetryEngine({ conversationDirs: [convDir] });
    const metrics = engine.getConversationMetrics('conv-speed-test');
    assert.equal(metrics.speedTokPerSec, 333.3); // Skipped row 3 short step!

    const dash = engine.getUsageDashboard();
    // Token-weighted decode speed across qualified rows (1500 + 1000) / (10.0 + 3.0) = 192.3 tok/s
    assert.equal(dash.totals.all.avgSpeed, 192.3);
    const neon = dash.totals.all.byModel.find(m => m.model === 'Gemini 4 Neon');
    const flash = dash.totals.all.byModel.find(m => m.model === 'Gemini 3.8 Flash');
    assert.equal(neon?.avgSpeed, 150);
    assert.equal(flash?.avgSpeed, 333.3);
    assert.ok(flash.avgSpeed > neon.avgSpeed, 'Flash must clearly rank faster than Neon horizontally');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Module #14 IM Remote Bridge: pbbp2 protobuf codec, fragment assembly, Feishu & WeCom WS handshakes, 6-digit pairing allowlist & commands', async () => {
  // 1. Protobuf varint + Header + Frame roundtrip (including large 64-bit SeqID/LogID)
  const bigVal = 1765432109876543n;
  const vBuf = encodeVarint(bigVal);
  const vDec = decodeVarint(vBuf, 0);
  assert.equal(vDec.value, bigVal);
  assert.equal(vDec.next, vBuf.length);

  const hBuf = encodePbbp2Header({ key: 'biz_rt', value: '42' });
  const hDec = decodePbbp2Header(hBuf);
  assert.deepEqual(hDec, { key: 'biz_rt', value: '42' });

  const samplePayload = Buffer.from(JSON.stringify({ header: { event_type: 'im.message.receive_v1' }, event: { ok: true } }), 'utf8');
  const frameBuf = encodePbbp2Frame({
    SeqID: 9007199254740995n,
    LogID: 123456789012345n,
    service: 33554433,
    method: 1,
    headers: [
      { key: 'type', value: 'event' },
      { key: 'message_id', value: 'om_test_001' },
      { key: 'sum', value: '1' },
      { key: 'seq', value: '0' },
    ],
    payloadEncoding: 'utf8',
    payloadType: 'application/json',
    payload: samplePayload,
    LogIDNew: 'log-new-abc',
  });
  const decFrame = decodePbbp2Frame(frameBuf);
  assert.equal(decFrame.SeqID, 9007199254740995n);
  assert.equal(decFrame.LogID, 123456789012345n);
  assert.equal(decFrame.service, 33554433);
  assert.equal(decFrame.method, 1);
  assert.equal(decFrame.headers.length, 4);
  assert.equal(decFrame.headers[1].value, 'om_test_001');
  assert.equal(decFrame.payloadEncoding, 'utf8');
  assert.equal(decFrame.payloadType, 'application/json');
  assert.equal(decFrame.payload.toString('utf8'), samplePayload.toString('utf8'));
  assert.equal(decFrame.LogIDNew, 'log-new-abc');

  // 2. Feishu multi-fragment out-of-order reassembly
  const asm = new FeishuFragmentAssembler();
  assert.equal(asm.merge({ messageId: 'm1', sum: 3, seq: 2, data: Buffer.from('CCC') }), null);
  assert.equal(asm.merge({ messageId: 'm1', sum: 3, seq: 0, data: Buffer.from('AAA') }), null);
  const full = asm.merge({ messageId: 'm1', sum: 3, seq: 1, data: Buffer.from('BBB') });
  assert.equal(full?.toString('utf8'), 'AAABBBCCC');

  // 3. Universal group webhook payloads (Feishu / WeCom / DingTalk)
  const fsWh = buildWebhookPayload('https://open.feishu.cn/open-apis/bot/v2/hook/abc', 'Title', 'Body');
  assert.equal(fsWh.msg_type, 'interactive');
  assert.equal(fsWh.card.header.title.content, 'Title');
  const wcWh = buildWebhookPayload('https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xyz', 'Title', 'Body');
  assert.equal(wcWh.msgtype, 'markdown');
  assert.match(wcWh.markdown.content, /### Title/);
  const dtWh = buildWebhookPayload('https://oapi.dingtalk.com/robot/send?access_token=123', 'Title', 'Body');
  assert.equal(dtWh.msgtype, 'markdown');
  assert.equal(dtWh.markdown.title, 'Title');

  // 4. End-to-end manager: mock WeCom AI Bot WS + Feishu WS + strict 6-digit pairing + commands + proactive push
  const root = mkdtempSync(join(tmpdir(), 'agy-im-bridge-'));
  try {
    const sockets = [];
    class MockWebSocket {
      constructor(url) {
        this.url = url;
        this.readyState = 0; // CONNECTING
        this.sent = [];
        this.binaryType = 'blob';
        sockets.push(this);
        queueMicrotask(() => {
          this.readyState = 1; // OPEN
          this.onopen?.();
        });
      }
      send(data) {
        this.sent.push(data);
        if (typeof data === 'string') {
          try {
            const parsed = JSON.parse(data);
            if ((parsed?.cmd === 'aibot_respond_msg' || parsed?.cmd === 'aibot_send_msg') && parsed?.headers?.req_id) {
              queueMicrotask(() => {
                this.onmessage?.({ data: JSON.stringify({ headers: { req_id: parsed.headers.req_id }, errcode: 0, errmsg: 'ok' }) });
              });
            }
          } catch {}
        }
      }
      close() {
        this.readyState = 3;
      }
    }
    MockWebSocket.OPEN = 1;

    const fetchCalls = [];
    const mockFetch = async (url, opts = {}) => {
      fetchCalls.push({ url, opts });
      if (String(url).includes('/callback/ws/endpoint')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ code: 0, data: { URL: 'wss://msg-frontier.feishu.cn/ws/v2?service_id=7788', ClientConfig: { PingInterval: 120 } } }),
        };
      }
      if (String(url).includes('/auth/v3/tenant_access_token/internal')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, tenant_access_token: 't-mock-token', expire: 7200 }) };
      }
      if (String(url).includes('/im/v1/messages')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: { message_id: 'om_sent_1' } }) };
      }
      if (String(url).includes('qyapi.weixin.qq.com/cgi-bin/webhook/send')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ errcode: 0, errmsg: 'ok' }), json: async () => ({ errcode: 0, errmsg: 'ok' }) };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify({ code: 0, errcode: 0 }), json: async () => ({ code: 0, errcode: 0 }) };
    };

    const actionsLog = [];
    let settings = {
      imBridgeEnabled: true,
      imFeishuEnabled: true,
      imFeishuAppId: 'cli_aabbcc',
      imFeishuDomain: 'feishu',
      imWecomEnabled: true,
      imWecomBotId: 'aibot_123',
      imWecomWsUrl: 'wss://openws.work.weixin.qq.com',
      imWebhookEnabled: true,
      imNotifyOnDone: true,
      imNotifyOnApproval: true,
    };

    const mgr = createImBridgeManager({
      configDir: root,
      getSettings: () => settings,
      getRemoteRuntime: () => ({
        sendPrompt: async text => { actionsLog.push(['prompt', text]); return { ok: true }; },
        triggerAction: async kind => { actionsLog.push(['action', kind]); return { ok: true, label: 'Allow Once' }; },
        captureScreenshot: async () => ({ ok: true, buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) }),
        toggleDsh: async on => { actionsLog.push(['dsh', on]); return { ok: true }; },
        getStatusMarkdown: async () => '- **运行状态**：✅ 空闲待命',
      }),
      fetchImpl: mockFetch,
      WebSocketImpl: MockWebSocket,
    });

    mgr.updateSecrets({
      feishuAppSecret: 'fs_secret_super_private_1234',
      wecomBotSecret: 'wc_secret_super_private_5678',
      webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=mockkey',
    });

    // Wait for async fetch + microtask WS open
    await new Promise(r => setTimeout(r, 40));

    // Secrets are saved separately in im-secrets.json and masked in getSnapshot()
    assert.ok(existsSync(join(root, 'im-secrets.json')));
    const snap0 = mgr.getSnapshot();
    assert.equal(snap0.feishu.hasSecret, true);
    assert.doesNotMatch(snap0.feishu.secretMask, /super_private/);
    assert.equal(snap0.wecom.hasSecret, true);
    assert.doesNotMatch(snap0.wecom.secretMask, /super_private/);

    // Verify WeCom AI Bot sent aibot_subscribe and handle errcode=0 ACK -> connected
    const wecomSock = sockets.find(s => s.url.includes('openws.work.weixin.qq.com'));
    assert.ok(wecomSock, 'WeCom WS socket should be opened');
    const subFrame = JSON.parse(wecomSock.sent[0]);
    assert.equal(subFrame.cmd, 'aibot_subscribe');
    assert.equal(subFrame.body.bot_id, 'aibot_123');
    wecomSock.onmessage({ data: JSON.stringify({ headers: { req_id: subFrame.headers.req_id }, errcode: 0, errmsg: 'ok' }) });
    await new Promise(r => setTimeout(r, 10));
    assert.equal(mgr.getSnapshot().wecom.state, 'connected');

    // Verify Feishu WS connected and responds to event frames with <3s protobuf ACK
    const feishuSock = sockets.find(s => s.url.includes('msg-frontier.feishu.cn'));
    assert.ok(feishuSock, 'Feishu WS socket should be opened');
    assert.equal(mgr.getSnapshot().feishu.state, 'connected');

    // Unauthorized WeCom message MUST be rejected before 6-digit pairing
    wecomSock.onmessage({
      data: JSON.stringify({
        cmd: 'aibot_msg_callback',
        headers: { req_id: 'req_unauth_1' },
        body: {
          msgid: 'wm_1',
          chattype: 'single',
          from: { userid: 'stranger_007' },
          msgtype: 'text',
          text: { content: '帮我删库' },
        },
      }),
    });
    await new Promise(r => setTimeout(r, 20));
    assert.equal(actionsLog.length, 0, 'Unauthorized user must NOT trigger any desktop action');
    const rejReply = JSON.parse(wecomSock.sent[wecomSock.sent.length - 1]);
    assert.equal(rejReply.cmd, 'aibot_respond_msg');
    assert.match(rejReply.body.stream.content, /配对/);

    // Generate 6-digit pairing code and pair owner on WeCom
    const pair = mgr.generatePairingCode();
    assert.match(pair.code, /^\d{6}$/);
    wecomSock.onmessage({
      data: JSON.stringify({
        cmd: 'aibot_msg_callback',
        headers: { req_id: 'req_pair_1' },
        body: {
          msgid: 'wm_2',
          chattype: 'single',
          from: { userid: 'owner_kaora' },
          msgtype: 'text',
          text: { content: pair.code },
        },
      }),
    });
    await new Promise(r => setTimeout(r, 20));
    assert.equal(mgr.getSnapshot().wecom.boundUsers, 1);

    // Paired owner sends /status, /approve, /dsh on, /shot (with inline JPEG base64+MD5!), and a plain prompt
    for (const [idx, text] of ['/status', '/approve', '/dsh on', '/shot', '帮我跑一下单元测试'].entries()) {
      wecomSock.onmessage({
        data: JSON.stringify({
          cmd: 'aibot_msg_callback',
          headers: { req_id: `req_cmd_${idx}` },
          body: {
            msgid: `wm_cmd_${idx}`,
            chattype: 'single',
            from: { userid: 'owner_kaora' },
            msgtype: 'text',
            text: { content: text },
          },
        }),
      });
    }
    await new Promise(r => setTimeout(r, 40));
    assert.deepEqual(actionsLog, [
      ['action', 'approve'],
      ['dsh', true],
      ['prompt', '帮我跑一下单元测试'],
    ]);
    const shotReply = wecomSock.sent.map(x => JSON.parse(x)).find(f => f.headers?.req_id === 'req_cmd_3');
    assert.ok(shotReply?.body?.stream?.msg_item?.[0]?.image?.base64, 'WeCom /shot should return inline base64 image in msg_item');
    assert.equal(shotReply.body.stream.msg_item[0].image.md5.length, 32);

    // Feishu inbound binary pbbp2 frame -> ACKs with biz_rt + {"code":200}
    const feishuEventPayload = Buffer.from(JSON.stringify({
      header: { event_type: 'im.message.receive_v1' },
      event: {
        sender: { sender_id: { open_id: 'ou_stranger' } },
        message: { message_id: 'om_in_1', chat_id: 'oc_chat_1', message_type: 'text', content: JSON.stringify({ text: 'hello' }) },
      },
    }), 'utf8');
    const feishuInBuf = encodePbbp2Frame({
      SeqID: 101n,
      LogID: 202n,
      service: 7788,
      method: 1,
      headers: [
        { key: 'type', value: 'event' },
        { key: 'message_id', value: 'om_in_1' },
        { key: 'sum', value: '1' },
        { key: 'seq', value: '0' },
      ],
      payload: feishuEventPayload,
    });
    feishuSock.onmessage({ data: feishuInBuf });
    await new Promise(r => setTimeout(r, 30));
    const ackFrameBuf = feishuSock.sent.find(x => Buffer.isBuffer(x) || x instanceof Uint8Array);
    assert.ok(ackFrameBuf, 'Feishu WS should send protobuf ACK frame');
    const decodedAck = decodePbbp2Frame(Buffer.from(ackFrameBuf));
    assert.ok(decodedAck.headers.some(h => h.key === 'biz_rt'));
    assert.deepEqual(JSON.parse(decodedAck.payload.toString('utf8')), { code: 200 });

    // Proactive turn-finished push delivers to WeCom aibot_send_msg + Webhook
    const pushRes = await mgr.handleTurnFinishedEvent({
      convId: 'conv-1',
      replyExcerpt: '已完成测试修复，全部 31 项单测通过。',
      costLine: '上下文 32%',
      quotaLine: '配额 90%',
    });
    assert.equal(pushRes.ok, true);
    assert.ok(pushRes.results.some(r => r.target === 'wecom' && r.ok));
    assert.ok(pushRes.results.some(r => r.target === 'webhook' && r.ok));

    // Respects notify-off toggle
    settings.imNotifyOnDone = false;
    const skipRes = await mgr.handleTurnFinishedEvent({ convId: 'conv-2', replyExcerpt: 'skip me' });
    assert.equal(skipRes.skipped, 'notify-done-off');

    mgr.stopAll();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Module #14 Remote Tab: QR onboarding controls, manual credentials & valid script (DSH stripped in AGY Dock)', () => {
  const html = createSidebarHtml();
  assert.match(html, /data-tab="remote"/);
  assert.match(html, /id="tab-remote"/);
  assert.match(html, /id="btnImQrFeishu"/);
  assert.match(html, /id="btnImQrWecom"/);
  assert.match(html, /id="imQrStage"/);
  assert.match(html, /id="imFeishuChatBar"/);
  assert.match(html, /id="btnImGenPair"/);
  assert.match(html, /id="btnImSaveFeishu"/);
  assert.match(html, /id="btnImSaveWecom"/);
  assert.match(html, /id="btnImSaveWebhook"/);
  assert.equal(html.includes('id="tab-subagent"'), false);
  const script = createSidebarScript();
  assert.doesNotThrow(() => new Function(script));
});

test('Module #14 QR Code Onboarding: zero-dep ISO QR SVG generator, Feishu Device Reg auto-bind + AppLink & WeCom AIBot QR auto-claim', async () => {
  // 1. Verify zero-dep ISO/IEC 18004 QR generator across short, Feishu, WeCom, and V8+ URLs
  for (const sample of [
    'Hello QR',
    'https://open.feishu.cn/page/launcher?user_code=QGAJ-4TMR&from=onboard',
    'https://work.weixin.qq.com/ai/qc/c?s=09KvHqiHo8TRnnXH&hide_more_btn=true&for_native=true',
    'https://example.com/' + 'x'.repeat(145),
  ]) {
    const qr = encodeQrMatrix(sample, 'M');
    assert.ok(qr.version >= 1 && qr.version <= 10);
    assert.equal(qr.size, qr.version * 4 + 17);
    // Finder top-left 7x7 outer border & center 3x3 dark checks + fixed dark module
    assert.equal(qr.modules[0][0], 1);
    assert.equal(qr.modules[3][3], 1);
    assert.equal(qr.modules[qr.size - 8][8], 1);
    const svg = renderQrSvg(sample, { pxSize: 196 });
    assert.match(svg, /^<svg[^>]*viewBox="0 0 \d+ \d+"[^>]*width="196"/);
    assert.match(svg, /<path d="M/);
  }
  assert.equal(typeof DirectWebSocket, 'function');

  // 2. End-to-end Feishu & WeCom QR onboarding with mock fetch & mock WS
  const root = mkdtempSync(join(tmpdir(), 'agy-im-qr-'));
  try {
    const sockets = [];
    class MockWs {
      constructor(url) {
        this.url = url;
        this.readyState = 0;
        this.sent = [];
        sockets.push(this);
        queueMicrotask(() => {
          this.readyState = 1;
          this.onopen?.();
        });
      }
      send(data) {
        this.sent.push(data);
        if (typeof data === 'string') {
          try {
            const p = JSON.parse(data);
            if ((p?.cmd === 'aibot_subscribe' || p?.cmd === 'aibot_respond_msg' || p?.cmd === 'aibot_send_msg') && p?.headers?.req_id) {
              queueMicrotask(() => {
                this.onmessage?.({ data: JSON.stringify({ headers: { req_id: p.headers.req_id }, errcode: 0, errmsg: 'ok' }) });
              });
            }
          } catch {}
        }
      }
      close() { this.readyState = 3; }
    }
    MockWs.OPEN = 1;

    let feishuPolls = 0;
    let wecomPolls = 0;
    const mockFetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes('/oauth/v1/app/registration')) {
        const params = new URLSearchParams(String(opts.body || ''));
        const action = params.get('action');
        if (action === 'init') {
          return { ok: true, status: 200, json: async () => ({ supported_auth_methods: ['client_secret'] }) };
        }
        if (action === 'begin') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              device_code: 'dev_code_xyz',
              user_code: 'ABCD-1234',
              verification_uri_complete: 'https://open.feishu.cn/page/launcher?user_code=ABCD-1234',
              expires_in: 300,
              interval: 1,
            }),
          };
        }
        if (action === 'poll') {
          feishuPolls++;
          if (feishuPolls === 1) {
            return { ok: false, status: 400, json: async () => ({ error: 'authorization_pending' }) };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({
              client_id: 'cli_qr_auto_001',
              client_secret: 'sec_qr_feishu_9999',
              user_info: { open_id: 'ou_owner_qr_1', tenant_brand: 'feishu' },
            }),
          };
        }
      }
      if (u.includes('/callback/ws/endpoint')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: { URL: 'wss://msg-frontier.feishu.cn/ws/v2?service_id=99', ClientConfig: { PingInterval: 120 } } }) };
      }
      if (u.includes('/ai/qc/generate')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: { scode: 'SCODE_MOCK_88', auth_url: 'https://work.weixin.qq.com/ai/qc/c?s=SCODE_MOCK_88' } }),
        };
      }
      if (u.includes('/ai/qc/query_result')) {
        wecomPolls++;
        if (wecomPolls === 1) {
          return { ok: true, status: 200, json: async () => ({ data: { status: 'waiting' } }) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: { status: 'success', bot_info: { botid: 'aibot_qr_777', secret: 'wc_qr_secret_777' } } }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ code: 0, errcode: 0 }) };
    };

    let settings = { imBridgeEnabled: false, imFeishuEnabled: false, imWecomEnabled: false };
    const mgr = createImBridgeManager({
      configDir: root,
      getSettings: () => settings,
      updateSettings: patch => { settings = { ...settings, ...patch }; return settings; },
      fetchImpl: mockFetch,
      WebSocketImpl: MockWs,
    });

    // A) Feishu QR onboarding
    const fStart = await mgr.startQrOnboarding('feishu', { pollIntervalMs: 25 });
    assert.equal(fStart.ok, true);
    assert.equal(fStart.imBridge.qrSession.status, 'waiting');
    assert.match(fStart.imBridge.qrSession.qrSvg, /<svg/);
    assert.match(fStart.imBridge.qrSession.qrUrl, /from=onboard/);

    await new Promise(r => setTimeout(r, 120));
    const snapF = mgr.getSnapshot();
    assert.equal(snapF.qrSession.status, 'success');
    assert.equal(settings.imFeishuAppId, 'cli_qr_auto_001');
    assert.equal(snapF.feishu.boundUsers, 1);
    assert.equal(snapF.feishu.hasPushChat, true);
    assert.match(snapF.feishu.chatUrl, /applink\.feishu\.cn\/client\/bot\/open\?appId=cli_qr_auto_001/);
    assert.match(snapF.feishu.chatQrSvg, /<svg/);
    assert.equal(snapF.feishu.state, 'connected');

    // B) WeCom Smart Robot QR onboarding + 5-min first-message owner auto-claim
    const wStart = await mgr.startQrOnboarding('wecom', { pollIntervalMs: 25 });
    assert.equal(wStart.ok, true);
    assert.equal(wStart.imBridge.qrSession.status, 'waiting');
    assert.match(wStart.imBridge.qrSession.qrSvg, /<svg/);

    await new Promise(r => setTimeout(r, 120));
    const snapW = mgr.getSnapshot();
    assert.equal(snapW.qrSession.status, 'success');
    assert.equal(settings.imWecomBotId, 'aibot_qr_777');
    assert.equal(snapW.wecom.state, 'connected');
    assert.ok(snapW.wecom.autoClaimRemainSec > 0, 'Should open 5-min auto-claim window for brand-new WeCom bot');

    // First message to brand-new WeCom bot auto-claims owner and closes the window
    const wecomSock = sockets.find(s => s.url.includes('openws.work.weixin.qq.com'));
    assert.ok(wecomSock);
    wecomSock.onmessage({
      data: JSON.stringify({
        cmd: 'aibot_msg_callback',
        headers: { req_id: 'req_claim_1' },
        body: { msgid: 'wc_claim_1', chattype: 'single', from: { userid: 'first_owner' }, msgtype: 'text', text: { content: '你好' } },
      }),
    });
    await new Promise(r => setTimeout(r, 25));
    const afterClaim = mgr.getSnapshot();
    assert.equal(afterClaim.wecom.boundUsers, 1);
    assert.equal(afterClaim.wecom.autoClaimRemainSec, 0);

    // Second different user MUST be rejected once owner claimed
    wecomSock.onmessage({
      data: JSON.stringify({
        cmd: 'aibot_msg_callback',
        headers: { req_id: 'req_intruder_1' },
        body: { msgid: 'wc_intruder_1', chattype: 'single', from: { userid: 'stranger_2' }, msgtype: 'text', text: { content: 'hello' } },
      }),
    });
    await new Promise(r => setTimeout(r, 25));
    assert.equal(mgr.getSnapshot().wecom.boundUsers, 1);

    mgr.stopAll();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IM remote bridge: awaitPromise CDP fix, silent background pinning (/list /use /new /open), pin-filtered push & DB reply reader', async () => {
  // 1. Regression guard: async CDP page calls MUST pass awaitPromise: true so Promises do not serialize to {}
  const injSrc = readFileSync(join(import.meta.dirname, 'injector.mjs'), 'utf8');
  assert.match(injSrc, /awaitPromise\s*\?\s*\{\s*awaitPromise:\s*true\s*\}/);
  assert.match(injSrc, /remoteSendPrompt\([\s\S]{0,220}awaitPromise:\s*true/);
  assert.match(injSrc, /remoteTriggerAction\([\s\S]{0,220}awaitPromise:\s*true/);
  assert.match(injSrc, /remoteSwitchConversation\([\s\S]{0,220}awaitPromise:\s*true/);
  assert.match(injSrc, /remoteNewConversation\([\s\S]{0,220}awaitPromise:\s*true/);
  assert.match(injSrc, /triggerCompact\(\{ auto: false \}\)[\s\S]{0,120}awaitPromise:\s*true/);

  // 2. Remote tab UI includes live active target conversation banner & unlock button
  const html = createSidebarHtml();
  assert.match(html, /id="imTargetConvBar"/);
  assert.match(html, /id="imTargetConvTitle"/);
  assert.match(html, /id="imTargetConvMeta"/);
  assert.match(html, /id="btnImUnpinConv"/);

  // 3. Silent background routing (/list, /use without switching desktop, bare /new, /open, /use auto, pin-filtered pushes)
  const root = mkdtempSync(join(tmpdir(), 'agy-im-conv-'));
  try {
    const desktopId = 'c8be2130-d431-45c6-82d8-794ff53bd5f8';
    const convStore = [
      { id: 'c8be2130-d431-45c6-82d8-794ff53bd5f8', shortId: 'c8be2130', title: 'AGY 插件开发', workspace: '全局对话', running: false },
      { id: '40513a1a-73ac-4feb-947a-26f09fac60cc', shortId: '40513a1a', title: '电缆监测硬件方案设计', workspace: 'pipe', running: true },
      { id: '9df0cc99-a532-4efa-938d-21f05612b9e3', shortId: '9df0cc99', title: '减脂增肌小程序需求文档', workspace: 'app', running: false },
    ];
    const desktopOpens = [];
    const createdPrompts = [];
    const sentPrompts = [];
    const feishuPushes = [];
    const webhookBodies = [];

    class MockWs {
      constructor() {
        this.readyState = 1;
        queueMicrotask(() => this.onopen?.());
      }
      send() {}
      close() { this.readyState = 3; }
    }
    const mockFetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes('/callback/ws/endpoint')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: { URL: 'wss://msg-frontier.feishu.cn/ws/v2?service_id=1' } }) };
      }
      if (u.includes('/tenant_access_token/internal')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, tenant_access_token: 't_mock', expire: 7200 }) };
      }
      if (u.includes('/open-apis/im/v1/messages')) {
        feishuPushes.push(JSON.parse(opts.body));
        return { ok: true, status: 200, json: async () => ({ code: 0 }) };
      }
      webhookBodies.push(JSON.parse(opts.body));
      return { ok: true, status: 200, text: async () => JSON.stringify({ code: 0 }) };
    };

    const mgr = createImBridgeManager({
      configDir: root,
      getSettings: () => ({
        imBridgeEnabled: true,
        imFeishuEnabled: true,
        imFeishuAppId: 'cli_pin_test',
        imWebhookEnabled: true,
        imNotifyOnDone: true,
      }),
      getActiveTarget: pinnedId => {
        const effId = pinnedId || desktopId;
        const cur = convStore.find(c => c.id === effId) || convStore[0];
        return {
          convId: cur.id,
          shortId: cur.shortId,
          title: cur.title,
          workspace: cur.workspace,
          mode: pinnedId ? 'silent-pin' : 'follow-desktop',
          pinnedConvId: pinnedId || '',
          connected: true,
          pageCount: 1,
        };
      },
      fetchImpl: mockFetch,
      WebSocketImpl: MockWs,
      getRemoteRuntime: () => ({
        resolveConversation: async cid => {
          const cur = convStore.find(c => c.id === cid) || { id: cid, shortId: cid.slice(0, 8), title: '未知对话', workspace: '全局对话' };
          return { convId: cur.id, shortId: cur.shortId, title: cur.title, workspace: cur.workspace };
        },
        getActiveConversation: async ({ targetConvId = '' } = {}) => {
          const effId = targetConvId || desktopId;
          const cur = convStore.find(c => c.id === effId) || convStore[0];
          return { convId: cur.id, shortId: cur.shortId, title: cur.title, workspace: cur.workspace };
        },
        listConversations: async ({ pinnedConvId = '' } = {}) => {
          const effId = pinnedConvId || desktopId;
          const cur = convStore.find(c => c.id === effId) || convStore[0];
          return {
            active: { convId: cur.id, shortId: cur.shortId, title: cur.title, workspace: cur.workspace },
            isPinned: Boolean(pinnedConvId),
            desktopConvId: desktopId,
            conversations: convStore.map(c => ({
              ...c,
              isActive: c.id === effId,
              isPinned: Boolean(pinnedConvId && c.id === pinnedConvId),
              isDesktopActive: c.id === desktopId,
            })),
          };
        },
        openConversationOnDesktop: async cid => {
          desktopOpens.push(cid);
          const cur = convStore.find(c => c.id === cid) || { id: cid, shortId: cid.slice(0, 8), title: '未知对话', workspace: '全局对话' };
          return { ok: true, convId: cur.id, shortId: cur.shortId, title: cur.title, workspace: cur.workspace };
        },
        newConversation: async initPrompt => {
          createdPrompts.push(initPrompt);
          const nid = 'new00001-0000-4000-8000-000000000001';
          convStore.unshift({ id: nid, shortId: 'new00001', title: '新后台对话', workspace: '全局对话', running: Boolean(initPrompt) });
          return { ok: true, mode: 'background', submitted: Boolean(initPrompt), convId: nid, shortId: 'new00001', title: '新后台对话', workspace: '全局对话' };
        },
        sendPrompt: async (txt, { targetConvId = '' } = {}) => {
          const effId = targetConvId || desktopId;
          sentPrompts.push({ targetConvId, effId, txt });
          const cur = convStore.find(c => c.id === effId) || convStore[0];
          return { ok: true, mode: 'background', submitted: true, convId: cur.id, shortId: cur.shortId, title: cur.title, workspace: cur.workspace };
        },
        triggerAction: async () => ({ ok: true }),
        captureScreenshot: async () => ({ ok: true, buffer: Buffer.from([1, 2, 3]) }),
        toggleDsh: async () => ({ ok: true }),
        getStatusMarkdown: async ({ targetConvId = '' } = {}) => `- **当前连接对话**：${targetConvId || desktopId}`,
      }),
    });

    mgr.updateSecrets({ feishuAppSecret: 'sec_pin', webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/mock-conv' });
    await new Promise(r => setTimeout(r, 30));

    // Pair owner
    const { code } = mgr.generatePairingCode();
    const replies = [];
    const send = text => mgr._handleInboundForTest({
      platform: 'feishu',
      msgId: 'm_' + Math.random(),
      userId: 'ou_owner_conv',
      chatId: 'oc_chat_conv',
      chatType: 'single',
      text,
      reply: async (t, meta) => { replies.push({ text: t, meta }); },
    });
    await send(code);

    // A) /list shows numbered conversations
    replies.length = 0;
    await send('/list');
    assert.match(replies[0].text, /👉 \*\*1\.\*\* AGY 插件开发/);
    assert.match(replies[0].text, /\*\*2\.\*\* 电缆监测硬件方案设计.*⚡运行中/);

    // B) /use 2 silently pins WITHOUT touching desktop UI!
    replies.length = 0;
    await send('/use 2');
    assert.equal(desktopOpens.length, 0, '/use MUST NOT switch desktop UI');
    assert.match(replies[0].text, /已在后台静默锁定目标对话/);
    assert.match(replies[0].text, /电缆监测硬件方案设计/);
    assert.equal(mgr.getSnapshot().activeTarget.mode, 'silent-pin');
    assert.equal(mgr.getSnapshot().activeTarget.convId, '40513a1a-73ac-4feb-947a-26f09fac60cc');

    // C) Plain message delivers silently to pinned targetConvId (NOT desktopId!)
    replies.length = 0;
    await send('帮我总结方案');
    assert.equal(sentPrompts[0].targetConvId, '40513a1a-73ac-4feb-947a-26f09fac60cc');
    assert.match(replies[0].text, /📌 \*\*目标对话\*\*：\*\*电缆监测硬件方案设计\*\*（pipe · `40513a1a`）/);
    assert.match(replies[0].text, /后台静默投递/);

    // D) Pin-filtered push: desktop convA finishing MUST NOT spam Feishu while pinned to convB!
    feishuPushes.length = 0;
    webhookBodies.length = 0;
    await mgr.handleTurnFinishedEvent({
      convId: desktopId,
      convTitle: 'AGY 插件开发',
      convWorkspace: '全局对话',
      replyExcerpt: '桌面自己的普通对话',
      costLine: '上下文 10%',
    });
    assert.equal(feishuPushes.length, 0, 'Desktop convA turn must NOT spam Feishu while pinned to convB');

    // ConvB finishing DOES push to Feishu, strips leading "Agent said", and includes quota
    await mgr.handleTurnFinishedEvent({
      convId: '40513a1a-73ac-4feb-947a-26f09fac60cc',
      convTitle: '电缆监测硬件方案设计',
      convWorkspace: 'pipe',
      replyExcerpt: 'Agent said\n已完成硬件选型总结！',
      costLine: '上下文 18%',
      quotaLine: '配额 Gemini 5h 77%/周 37%',
    });
    assert.equal(feishuPushes.length, 1);
    const cardMd = JSON.parse(feishuPushes[0].content).elements[0].content;
    assert.match(cardMd, /📌 \*\*来自对话\*\*：\*\*电缆监测硬件方案设计\*\*（pipe · `40513a1a`）/);
    assert.doesNotMatch(cardMd, /Agent said/);
    assert.match(cardMd, /已完成硬件选型总结！/);
    assert.match(cardMd, /Gemini 5h 77%\/周 37%/);

    // E) Explicit /open opens pinned conversation on desktop ONLY when asked
    replies.length = 0;
    await send('/open');
    assert.equal(desktopOpens.length, 1);
    assert.equal(desktopOpens[0], '40513a1a-73ac-4feb-947a-26f09fac60cc');

    // F) Bare /new enters pending background-create mode; next plain message creates & pins silently
    replies.length = 0;
    await send('/new');
    assert.equal(createdPrompts.length, 0);
    assert.match(replies[0].text, /已进入后台静默新建模式/);
    replies.length = 0;
    await send('帮我调研后台方案');
    assert.equal(createdPrompts[0], '帮我调研后台方案');
    assert.equal(desktopOpens.length, 1, 'Background /new MUST NOT open on desktop');
    assert.equal(mgr.getSnapshot().feishu.pinnedConvId, 'new00001-0000-4000-8000-000000000001');

    // G) /use auto unpins back to follow-desktop mode
    replies.length = 0;
    await send('/use auto');
    assert.equal(mgr.getSnapshot().feishu.pinnedConvId, '');
    assert.equal(mgr.getSnapshot().activeTarget.mode, 'follow-desktop');

    // H) telemetryEngine.getLatestConversationReply extracts reply after step_type=101 (agentapi send-message)
    const { DatabaseSync } = await import('node:sqlite');
    const convDir = join(root, 'conversations');
    mkdirSync(convDir, { recursive: true });
    const encV = n => { const o = []; let v = BigInt(n); while (v >= 0x80n) { o.push(Number((v & 0x7fn) | 0x80n)); v >>= 7n; } o.push(Number(v)); return Buffer.from(o); };
    const pbB = (fn, b) => { const buf = Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8'); return Buffer.concat([encV((fn << 3) | 2), encV(buf.length), buf]); };
    const db = new DatabaseSync(join(convDir, 'bg-conv-1.db'));
    db.exec('CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer, status integer, metadata blob, step_payload blob); CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob);');
    db.prepare('INSERT INTO steps VALUES (0, 14, 3, NULL, NULL)').run();
    db.prepare('INSERT INTO steps VALUES (1, 15, 3, NULL, ?)').run(pbB(20, pbB(1, '第一轮回复')));
    db.prepare('INSERT INTO steps VALUES (2, 101, 3, NULL, NULL)').run();
    db.prepare('INSERT INTO steps VALUES (3, 15, 3, NULL, ?)').run(pbB(20, pbB(1, '后台静默第二轮回复')));
    db.close();
    const te = createTelemetryEngine({ conversationDirs: [convDir] });
    const latest = te.getLatestConversationReply('bg-conv-1');
    assert.equal(latest.totalSteps, 4);
    assert.equal(latest.replyStepIdx, 3);
    assert.equal(latest.replyText, '后台静默第二轮回复');
    assert.equal(latest.hasRunning, false);

    mgr.stopAll();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test('IM completion gate blocks premature notifications across background tasks, mid-turn tools, subagents and desktop switches', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const root = mkdtempSync(join(tmpdir(), 'agy-im-done-gate-'));
  const convDir = join(root, 'conversations');
  mkdirSync(convDir, { recursive: true });
  const encV = n => { const o = []; let v = BigInt(n); while (v >= 0x80n) { o.push(Number((v & 0x7fn) | 0x80n)); v >>= 7n; } o.push(Number(v)); return Buffer.from(o); };
  const pbB = (fn, b) => { const buf = Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8'); return Buffer.concat([encV((fn << 3) | 2), encV(buf.length), buf]); };

  try {
    const cid = 'conv-premature-test-1';
    const dbPath = join(convDir, `${cid}.db`);
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE steps (idx integer PRIMARY KEY, step_type integer, status integer, metadata blob, step_payload blob); CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob);');
    const te = createTelemetryEngine({ conversationDirs: [convDir] });

    // 1) Mid-turn planner reply WITH tool calls (field 7 present) must NOT be treated as final reply
    db.prepare('INSERT INTO steps VALUES (0, 14, 3, NULL, NULL)').run();
    db.prepare('INSERT INTO steps VALUES (1, 15, 3, NULL, ?)').run(
      Buffer.concat([pbB(20, Buffer.concat([pbB(1, '我先帮你查一下代码...'), pbB(7, 'call_1 run_command')]))]),
    );
    let latest = te.getLatestConversationReply(cid);
    assert.equal(latest.lastStepToolCalls, 1);
    assert.equal(latest.awaitingPlanner, true);
    assert.equal(latest.isFinalReply, false);
    let v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, false);
    assert.equal(v.busy, true);
    assert.equal(v.reason, 'awaiting-planner');

    // 2) Trailing completed tool step (step_type=132, status=3) after interim text -> still awaiting planner
    db.prepare('INSERT INTO steps VALUES (2, 132, 3, NULL, ?)').run(Buffer.from('run_command {"CommandLine":"npm test"}'));
    latest = te.getLatestConversationReply(cid);
    assert.equal(latest.awaitingPlanner, true);
    assert.equal(latest.isFinalReply, false);
    v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, false);
    assert.equal(v.reason, 'awaiting-planner');

    // 3) Backgrounded run_command (<cid>/task-3) followed by interim status reply (toolCalls=0) while LS reports RUN_STATE_IDLE!
    db.prepare('INSERT INTO steps VALUES (3, 132, 3, NULL, ?)').run(
      Buffer.from(`run_command {"CommandLine":"node --test"} ${cid}/task-3`),
    );
    db.prepare('INSERT INTO steps VALUES (4, 15, 3, NULL, ?)').run(pbB(20, pbB(1, '正在跑单元测试，完成后回报...')));
    latest = te.getLatestConversationReply(cid);
    assert.deepEqual(latest.pendingBackgroundTasks, [`${cid}/task-3`]);
    assert.equal(latest.isFinalReply, false);
    v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, false);
    assert.equal(v.busy, true);
    assert.equal(v.reason, 'pending-bg-tasks');

    // 3b) NotificationTimeoutSeconds "still running" ping must NOT clear the pending background task
    db.prepare('INSERT INTO steps VALUES (5, 101, 3, NULL, ?)').run(
      Buffer.from(`[Message] sender=${cid}/task-3 content=Task id "${cid}/task-3" is still running`),
    );
    latest = te.getLatestConversationReply(cid);
    assert.deepEqual(latest.pendingBackgroundTasks, [`${cid}/task-3`]);
    v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, false);
    assert.equal(v.reason, 'pending-bg-tasks');

    // 4) Background task finishes (step_type=101 finished) -> task clears, still awaits final planner reply
    db.prepare('INSERT INTO steps VALUES (6, 101, 3, NULL, ?)').run(
      Buffer.from(`[Message] sender=${cid}/task-3 content=Task id "${cid}/task-3" finished with result: exit 0`),
    );
    latest = te.getLatestConversationReply(cid);
    assert.deepEqual(latest.pendingBackgroundTasks, []);
    assert.equal(latest.awaitingPlanner, true);
    v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, false);
    assert.equal(v.reason, 'awaiting-planner');

    // 5) Daemon server (IsDaemon: true) and future timer (DurationSeconds) must NOT block completion
    db.prepare('INSERT INTO steps VALUES (7, 132, 3, NULL, ?)').run(
      Buffer.from(`run_command {"CommandLine":"npm run dev","IsDaemon":true} ${cid}/task-7`),
    );
    db.prepare('INSERT INTO steps VALUES (8, 132, 3, NULL, ?)').run(
      Buffer.from(`schedule {"DurationSeconds":600,"Prompt":"喝水"} ${cid}/task-8`),
    );
    db.prepare('INSERT INTO steps VALUES (9, 15, 3, NULL, ?)').run(pbB(20, pbB(1, '全部 34 项测试通过，开发服务器已就绪！')));
    latest = te.getLatestConversationReply(cid);
    assert.deepEqual(latest.pendingBackgroundTasks, []);
    assert.equal(latest.isFinalReply, true);
    assert.equal(latest.replyStepIdx, 9);
    assert.equal(latest.replyText, '全部 34 项测试通过，开发服务器已就绪！');
    v = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest });
    assert.equal(v.ready, true);
    assert.equal(v.busy, false);
    assert.equal(v.reason, 'final-reply');

    // 6) Running child subagents, running DSH subagents, approval prompt, or LS running all block completion
    assert.equal(evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest, runningChildCount: 1 }).reason, 'running-subagents');
    assert.equal(evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest, runningDshCount: 2 }).reason, 'running-dsh');
    assert.equal(evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest, waitingApproval: true }).reason, 'waiting-approval');
    assert.equal(evaluateTurnCompletion({ officialRunState: 'RUN_STATE_RUNNING', latest }).reason, 'ls-running');

    // 7) manage_task kill clears an active background task
    db.prepare('INSERT INTO steps VALUES (10, 132, 3, NULL, ?)').run(
      Buffer.from(`run_command {"CommandLine":"sleep 999"} ${cid}/task-10`),
    );
    assert.deepEqual(te.getLatestConversationReply(cid).pendingBackgroundTasks, [`${cid}/task-10`]);
    db.prepare('INSERT INTO steps VALUES (11, 132, 3, NULL, ?)').run(
      Buffer.from(`manage_task {"Action":"kill","TaskId":"${cid}/task-10"}`),
    );
    assert.deepEqual(te.getLatestConversationReply(cid).pendingBackgroundTasks, []);

    // 8) Cancelled tail step (status=7) reports isCancelled=true and ready=false
    db.prepare('INSERT INTO steps VALUES (12, 132, 7, NULL, ?)').run(Buffer.from('run_command {"CommandLine":"long"}'));
    const cancelLatest = te.getLatestConversationReply(cid);
    const cancelVerdict = evaluateTurnCompletion({ officialRunState: 'RUN_STATE_IDLE', latest: cancelLatest });
    assert.equal(cancelVerdict.ready, false);
    assert.equal(cancelVerdict.isCancelled, true);

    db.close();

    // 9) Static verification of injector & server guards (no TDZ api call before declaration, no conv-switch false trigger, approval block, consecutive-idle debounce)
    const injSrc = readFileSync(join(import.meta.dirname, 'injector.mjs'), 'utf8');
    assert.match(injSrc, /let lastObservedConvId = null;/);
    assert.match(injSrc, /if \(curConvIdNow !== lastObservedConvId\)/);
    assert.match(injSrc, /if \(snap\.busy \|\| snap\.waitingApproval\) return;/);
    // Ensure top-level page init (2-space indent) before `const api = {` never invokes `api.` synchronously
    const apiDeclIdx = injSrc.indexOf('const api = {');
    assert.ok(apiDeclIdx > 0);
    const beforeApi = injSrc.slice(0, apiDeclIdx);
    assert.doesNotMatch(beforeApi, /^  (?:const|let|var)\s+\w+\s*=\s*api\./m);

    const srvSrc = readFileSync(join(import.meta.dirname, 'server.mjs'), 'utf8');
    assert.match(srvSrc, /async function countRunningChildConversations/);
    assert.match(srvSrc, /if \(bgWatchPollBusy\) return;/);
    assert.match(srvSrc, /w\.stableIdleHits >= 2/);
    assert.match(srvSrc, /source: 'desktop-handoff'/);
    assert.match(srvSrc, /baselineMaxStepIdx/);
    assert.match(srvSrc, /if \(bgWatchedConvs\.has\(cid\)\) continue;/);
    assert.match(srvSrc, /pushRes\?\.ok \|\| pushRes\?\.skipped === 'dedup'/);
    assert.match(srvSrc, /为避免误操作桌面/);
    assert.match(injSrc, /let lastApprovalConvId = null;/);
    assert.match(injSrc, /rejectRe\.test\(ot\)/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('IM interactive project/conversation cards: Feishu/WeCom card builders, button clicks, project-scoped /new, numeric fallback and allowlist', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agy-im-cards-'));
  try {
    // 1) Feishu interactive card chunks buttons into rows of <= 3
    const fCard = buildFeishuInteractiveCard({
      title: '📂 选择 Antigravity 项目 (4)',
      markdown: '**1.** G_read',
      buttons: [
        { label: '1. 📂 G_read', kind: 'primary', value: { act: 'pick_project', pid: 'proj-1' } },
        { label: '2. 📂 pipe', kind: 'default', value: { act: 'pick_project', pid: 'proj-2' } },
        { label: '3. 🌐 全局', kind: 'default', value: { act: 'pick_project', pid: 'outside-of-project' } },
        { label: '💬 全部对话', kind: 'default', value: { act: 'show_convs' } },
      ],
    });
    assert.equal(fCard.config.update_multi, true);
    const actionBlocks = fCard.elements.filter(e => e.tag === 'action');
    assert.equal(actionBlocks.length, 2);
    assert.equal(actionBlocks[0].actions.length, 3);
    assert.equal(actionBlocks[1].actions.length, 1);
    assert.deepEqual(actionBlocks[0].actions[0].value, { act: 'pick_project', pid: 'proj-1' });

    // 2) WeCom button_interaction card & compact key codec round-trip
    const wCard = buildWecomButtonCard({
      title: '📂 选择项目',
      markdown: '**1.** G_read',
      buttons: [
        { label: '1. G_read', kind: 'primary', value: { act: 'pick_project', pid: 'proj-1' } },
        { label: '✨ 新建', kind: 'default', value: { act: 'new_in_project', pid: 'proj-1' } },
      ],
    });
    assert.equal(wCard.card_type, 'button_interaction');
    assert.equal(wCard.button_list.length, 2);
    assert.deepEqual(decodeWecomActionKey(wCard.button_list[0].key), { act: 'pick_project', pid: 'proj-1' });
    assert.deepEqual(decodeWecomActionKey(encodeWecomActionKey({ act: 'pick_conv', cid: 'conv-abc' })), { act: 'pick_conv', cid: 'conv-abc' });
    assert.deepEqual(decodeWecomActionKey(encodeWecomActionKey({ act: 'use_auto' })), { act: 'use_auto' });

    // 3) Full interactive manager flow (projects card -> button click -> project-scoped new conv -> numeric fallback -> approval click)
    const createdCalls = [];
    const actionCalls = [];
    const projectsFixture = [
      {
        projectId: 'proj-1',
        isGlobal: false,
        name: 'G_read',
        pathHint: 'e:/gemini/G_read',
        convCount: 1,
        runningCount: 0,
        isCurrent: true,
        latestConvId: 'conv-g1',
        latestConvTitle: '开发鸿蒙电子书',
        conversations: [{ id: 'conv-g1', shortId: 'conv-g1', title: '开发鸿蒙电子书', workspace: 'G_read', projectId: 'proj-1', isPinned: false, isActive: true }],
      },
      {
        projectId: 'proj-2',
        isGlobal: false,
        name: 'Desktop/pipe',
        pathHint: 'c:/Users/demo/Desktop/pipe',
        convCount: 1,
        runningCount: 1,
        isCurrent: false,
        latestConvId: 'conv-p1',
        latestConvTitle: '电缆监测硬件方案',
        conversations: [{ id: 'conv-p1', shortId: 'conv-p1', title: '电缆监测硬件方案', workspace: 'pipe', projectId: 'proj-2', isPinned: false, isActive: false, running: true }],
      },
    ];
    const mgr = createImBridgeManager({
      configDir: root,
      getSettings: () => ({ imBridgeEnabled: true, imNotifyOnDone: true, imNotifyOnApproval: true }),
      getRemoteRuntime: () => ({
        listProjects: async () => ({ active: { convId: 'conv-g1', title: '开发鸿蒙电子书', workspace: 'G_read' }, isPinned: false, projects: projectsFixture }),
        listConversations: async ({ projectId = '' } = {}) => {
          const all = projectsFixture.flatMap(p => p.conversations);
          return {
            active: { convId: 'conv-g1', title: '开发鸿蒙电子书', workspace: 'G_read' },
            conversations: projectId ? all.filter(c => c.projectId === projectId) : all,
          };
        },
        resolveConversation: async cid => {
          const all = projectsFixture.flatMap(p => p.conversations);
          const hit = all.find(c => c.id === cid);
          return { convId: cid, title: hit?.title || cid, workspace: hit?.workspace || '' };
        },
        newConversation: async (prompt, opts) => {
          createdCalls.push({ prompt, opts });
          return { ok: true, mode: 'background', convId: 'conv-new-g1', title: '新任务', workspace: 'G_read' };
        },
        triggerAction: async (kind, opts) => {
          actionCalls.push({ kind, opts });
          return { ok: true, label: '允许运行' };
        },
        sendPrompt: async () => ({ ok: true, mode: 'background', convId: 'conv-g1', title: '开发鸿蒙电子书' }),
        getStatusMarkdown: async () => '- 状态：空闲',
      }),
    });

    const pair = mgr.generatePairingCode();
    const replies = [];
    const send = text => mgr._handleInboundForTest({
      platform: 'feishu',
      userId: 'ou_owner_card',
      chatId: 'oc_chat_card',
      text,
      reply: async (t, meta) => { replies.push({ text: t, meta }); },
    });
    await send(pair.code);
    replies.length = 0;

    // A) Send "项目" -> returns interactive project card with clickable buttons
    await send('项目');
    assert.equal(replies.length, 1);
    assert.match(replies[0].meta.title, /选择 Antigravity 项目/);
    assert.ok(Array.isArray(replies[0].meta.buttons) && replies[0].meta.buttons.length >= 2);
    assert.equal(replies[0].meta.buttons[0].value.act, 'pick_project');
    assert.equal(replies[0].meta.buttons[0].value.pid, 'proj-1');

    // B) Unauthorized user clicking card button is rejected
    const denyRes = await mgr._handleCardActionForTest({
      platform: 'feishu',
      userId: 'ou_intruder',
      chatId: 'oc_chat_card',
      actionValue: { act: 'pick_project', pid: 'proj-1' },
    });
    assert.equal(denyRes.toast.type, 'warning');
    assert.match(denyRes.toast.content, /无权操作/);

    // C) Owner clicks project button -> receives in-place project detail card with "在此项目新建对话"
    const detailRes = await mgr._handleCardActionForTest({
      platform: 'feishu',
      userId: 'ou_owner_card',
      chatId: 'oc_chat_card',
      actionValue: { act: 'pick_project', pid: 'proj-1' },
    });
    assert.ok(detailRes.feishuCard);
    assert.match(detailRes.title, /G_read/);
    const newBtn = detailRes.buttons.find(b => b.value?.act === 'new_in_project');
    assert.ok(newBtn);
    assert.equal(newBtn.value.pid, 'proj-1');

    // D) Owner clicks "在此项目新建对话" -> next text message creates background conv with projectId='proj-1'!
    const prepNewRes = await mgr._handleCardActionForTest({
      platform: 'feishu',
      userId: 'ou_owner_card',
      chatId: 'oc_chat_card',
      actionValue: newBtn.value,
    });
    assert.match(prepNewRes.title, /G_read/);
    replies.length = 0;
    await send('帮我优化阅读器翻页动画');
    assert.equal(createdCalls.length, 1);
    assert.equal(createdCalls[0].prompt, '帮我优化阅读器翻页动画');
    assert.equal(createdCalls[0].opts.projectId, 'proj-1');
    assert.equal(mgr.getSnapshot().feishu.pinnedConvId, 'conv-new-g1');

    // E) Direct numeric fallback (zero /use prefix): "项目" -> "2" -> "1" locks conv-p1!
    replies.length = 0;
    await send('项目');
    await send('2');
    assert.match(replies[1].meta.title, /Desktop\/pipe/);
    await send('1');
    assert.equal(mgr.getSnapshot().feishu.pinnedConvId, 'conv-p1');
    assert.match(replies[2].meta.title, /已后台静默切换对话/);

    // F) One-tap approval button click calls rt.triggerAction('approve', { targetConvId })
    const apprRes = await mgr._handleCardActionForTest({
      platform: 'feishu',
      userId: 'ou_owner_card',
      chatId: 'oc_chat_card',
      actionValue: { act: 'approve' },
    });
    assert.equal(actionCalls.length, 1);
    assert.equal(actionCalls[0].kind, 'approve');
    assert.equal(actionCalls[0].opts.targetConvId, 'conv-p1');
    assert.equal(apprRes.toast.type, 'success');

    mgr.stopAll();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
