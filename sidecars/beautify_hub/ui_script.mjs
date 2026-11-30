export function createSidebarScript() {
  return `const post = async (url, body = {}) => {
  if (window.sidecar && typeof window.sidecar.fetch === 'function') {
    const res = await window.sidecar.fetch(url, { method: 'POST', body: JSON.stringify(body) });
    return res.json();
  }
  const token = new URLSearchParams(location.search).get('token') || '';
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-sidecar-token': token } : {}) },
    body: JSON.stringify(body),
  });
  return res.json();
};

const fmtTok = n => {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e5 ? 0 : 1) + 'K';
  return String(v);
};

let wpFilter = 'all';
let latestData = null;

function detectHostIsDark() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(bg);
  if (hex) {
    const n = parseInt(hex[1], 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 130;
  }
  const rgb = /rgba?\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i.exec(bg);
  if (rgb) {
    return (0.299 * +rgb[1] + 0.587 * +rgb[2] + 0.114 * +rgb[3]) < 130;
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function syncPanelTheme(themeMode) {
  const dark = themeMode === 'dark' ? true : themeMode === 'light' ? false : detectHostIsDark();
  document.documentElement.setAttribute('data-ui-theme', dark ? 'dark' : 'light');
}

window.addEventListener('message', ev => {
  if (ev.data?.type === 'theme-change') {
    setTimeout(() => syncPanelTheme(latestData?.settings?.themeMode || 'auto'), 20);
  }
});

// Main tabs
for (const btn of document.querySelectorAll('.tab')) {
  btn.onclick = () => {
    for (const b of document.querySelectorAll('.tab')) b.classList.remove('active');
    for (const p of document.querySelectorAll('.panel')) p.classList.remove('active');
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  };
}

// Wallpaper filter pills
for (const pill of document.querySelectorAll('#wpFilters .f-pill')) {
  pill.onclick = () => {
    wpFilter = pill.dataset.filter;
    for (const p of document.querySelectorAll('#wpFilters .f-pill')) p.classList.toggle('active', p === pill);
    if (latestData) renderWallpapers(latestData);
  };
}

function renderDashboard(data) {
  const badge = document.getElementById('cdpBadge');
  if (data.cdpState === 'ok') {
    badge.textContent = '已生效 (' + data.attachedCount + ')';
    badge.className = 'badge ok';
  } else if (data.cdpState === 'missing') {
    badge.textContent = '未开启调试端口';
    badge.className = 'badge err';
  } else {
    badge.textContent = '连接中 (' + data.cdpState + ')';
    badge.className = 'badge warn';
  }

  const ctx = data.context || {};
  const pct = Math.min(100, Math.round(ctx.contextPct || 0));
  const arc = document.getElementById('ctxArc');
  arc.setAttribute('stroke-dashoffset', (182.2 * (1 - pct / 100)).toFixed(1));
  arc.setAttribute('stroke', pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#38bdf8');
  document.getElementById('ctxPctText').textContent = pct + '%';
  document.getElementById('ctxModel').textContent = ctx.modelName || '';
  document.getElementById('ctxUsedMax').textContent = fmtTok(ctx.usedContext) + ' / ' + fmtTok(ctx.maxContext || 200000) + (ctx.compacted ? ' · 已压缩' : '');
  document.getElementById('ctxSubStats').textContent =
    (ctx.compacted ? '已执行 /compact 压缩 · ' : '') +
    '缓存命中 ' + (ctx.cacheHitPct != null ? ctx.cacheHitPct + '%' : '—') +
    ' · 速率 ' + (ctx.speedTokPerSec ? ctx.speedTokPerSec + ' tok/s' : '—');
  document.getElementById('ctxCached').textContent = fmtTok(ctx.cachedIn);
  document.getElementById('ctxUncached').textContent = fmtTok(ctx.uncachedIn);
  document.getElementById('ctxThink').textContent = fmtTok(ctx.thinkTokens);
  document.getElementById('ctxReply').textContent = fmtTok(ctx.replyTokens);

  const fmtReset = iso => {
    if (!iso) return '';
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return '';
    const diffMs = ts - Date.now();
    if (diffMs <= 60000) return '即将重置';
    const totalMin = Math.ceil(diffMs / 60000);
    const days = Math.floor(totalMin / 1440);
    const hrs = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    const d = new Date(ts);
    const hhmm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const mmdd = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (days > 0) return days + '天' + hrs + 'h 后 (' + mmdd + ' ' + hhmm + ')';
    if (hrs > 0) return hrs + 'h' + (mins > 0 ? mins + 'm' : '') + ' 后 (' + hhmm + ')';
    return mins + 'm 后 (' + hhmm + ')';
  };
  const qBox = document.getElementById('quotaList');
  const quotas = Array.isArray(data.quotas) ? data.quotas : [];
  const validGroups = quotas
    .map(q => {
      const wins = (Array.isArray(q.windows) && q.windows.length ? q.windows : (typeof q.remainingFraction === 'number' ? [{ label: '配额', remainingFraction: q.remainingFraction, resetTime: q.resetTime || '' }] : []))
        .filter(w => typeof w.remainingFraction === 'number');
      return wins.length ? { name: q.name, windows: wins } : null;
    })
    .filter(Boolean);
  if (!validGroups.length) {
    qBox.textContent = '暂未获取到配额池数据';
  } else {
    qBox.innerHTML = '';
    for (const q of validGroups) {
      const box = document.createElement('div');
      box.style.cssText = 'margin-top:7px;padding:8px 10px;border-radius:10px;background:var(--agy-card-alt);border:1px solid var(--agy-border);';
      const title = document.createElement('div');
      title.style.cssText = 'font-size:12px;font-weight:700;color:var(--agy-text);margin-bottom:4px;';
      title.textContent = q.name;
      box.appendChild(title);
      for (const w of q.windows) {
        const qpct = Math.max(0, Math.min(100, Math.round(w.remainingFraction * 100)));
        const rst = fmtReset(w.resetTime) || (qpct >= 100 ? '满额' : '');
        const row = document.createElement('div');
        row.className = 'bar-row';
        row.innerHTML = '<div class="bar-head"><span></span><span style="color:var(--agy-text-muted);font-size:10.5px;"></span></div><div class="bar-track"><div class="bar-fill"></div></div>';
        row.querySelector('.bar-head span:first-child').textContent = (w.label || '配额') + ' · ' + qpct + '%';
        row.querySelector('.bar-head span:last-child').textContent = rst;
        const fill = row.querySelector('.bar-fill');
        fill.style.width = qpct + '%';
        if (qpct <= 20) fill.style.background = '#ef4444';
        else if (qpct <= 50) fill.style.background = '#f59e0b';
        box.appendChild(row);
      }
      qBox.appendChild(box);
    }
  }

  const fmtUsd = v => {
    const n = Number(v) || 0;
    return n >= 0.01 || n === 0 ? '$' + n.toFixed(2) : '$' + n.toFixed(4);
  };
  const u = data.usage;
  if (u) {
    document.getElementById('scannedConvs').textContent = u.scannedConversations + ' 个本地会话';
    document.getElementById('tokToday').textContent = fmtTok(u.totals.today.tokens);
    document.getElementById('tokWeek').textContent = fmtTok(u.totals.week.tokens);
    document.getElementById('tokMonth').textContent = fmtTok(u.totals.month.tokens);
    document.getElementById('tokAll').textContent = fmtTok(u.totals.all.tokens);
    const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setTxt('usdToday', fmtUsd(u.totals.today.costUsd));
    setTxt('usdWeek', fmtUsd(u.totals.week.costUsd));
    setTxt('usdMonth', fmtUsd(u.totals.month.costUsd));
    setTxt('usdAll', fmtUsd(u.totals.all.costUsd) + ' · 省 ' + fmtUsd(u.totals.all.savedUsd));

    const chart = document.getElementById('dailyChart');
    chart.innerHTML = '';
    const maxDay = Math.max(1, ...u.daily14.map(d => d.tokens));
    for (const d of u.daily14) {
      const col = document.createElement('div');
      col.className = 'd-col';
      col.title = d.date + ': ' + fmtUsd(d.costUsd) + ' / ' + fmtTok(d.tokens) + ' tokens (' + d.requests + ' 次请求)';
      const bar = document.createElement('div');
      bar.className = 'd-bar';
      bar.style.height = Math.max(4, Math.round((d.tokens / maxDay) * 56)) + 'px';
      const lbl = document.createElement('div');
      lbl.className = 'd-lbl';
      lbl.textContent = d.date.slice(8);
      col.append(bar, lbl);
      chart.appendChild(col);
    }

    const mBox = document.getElementById('modelUsageList');
    mBox.innerHTML = '';
    const totalAll = Math.max(1, u.totals.all.tokens);
    for (const m of u.byModel) {
      const mpct = Math.round((m.tokens / totalAll) * 100);
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = '<div class="bar-head"><span></span><span></span></div><div class="bar-track"><div class="bar-fill"></div></div>';
      row.querySelector('.bar-head span:first-child').textContent = m.model;
      row.querySelector('.bar-head span:last-child').textContent = fmtUsd(m.costUsd) + ' · ' + fmtTok(m.tokens) + ' (' + mpct + '%)';
      row.querySelector('.bar-fill').style.width = Math.max(2, mpct) + '%';
      mBox.appendChild(row);
    }
  }

  renderConflictsAndModules(data);
}

let lastConflictUiSig = '';
function renderConflictsAndModules(data) {
  const s = data?.settings || {};
  const cf = data?.conflicts;
  const mods = Array.isArray(data?.modules) ? data.modules : [];
  const modFlags = mods.map(m => s[m.settingKey] !== false ? 1 : 0).join('');
  const uiSig = JSON.stringify([modFlags, cf?.summary, cf?.officialStatus, (cf?.conflicts || []).map(c => [c.id, c.active, c.avoided, c.sourceEnabled, c.isOrphanResidue, c.canCleanupResidue]), (cf?.plugins || []).length]);
  if (uiSig === lastConflictUiSig) return;
  lastConflictUiSig = uiSig;

  const offSt = cf?.officialStatus;
  const offBadge = document.getElementById('offVerBadge');
  const offMeta = document.getElementById('offVerMeta');
  if (offSt && offBadge && offMeta) {
    offBadge.textContent = offSt.label || '未知';
    offBadge.className = 'badge ' + (offSt.status === 'dom-changed' ? 'err' : offSt.status === 'updated' ? 'warn' : offSt.status === 'verified' ? 'ok' : '');
    const domTxt = offSt.domHealth?.checked
      ? (offSt.domHealth.ok ? '✓ 核心页面锚点正常' : '⚠ 锚点缺失：' + (offSt.domHealth.missingAnchors || []).join(', '))
      : '待页面连接后自检';
    offMeta.textContent = offSt.detail + '（插件验证基线：v' + (offSt.testedVersion || '44.9.1') + ' · ' + domTxt + '）';
  }

  const appBanner = document.getElementById('appearanceOffBanner');
  if (appBanner) appBanner.classList.toggle('show', s.appearanceEnabled === false);

  const dot = document.getElementById('tabConflictDot');
  const activeCount = cf?.summary?.activeConflicts || 0;
  if (dot) {
    dot.textContent = String(activeCount);
    dot.classList.toggle('show', activeCount > 0);
  }

  const badge = document.getElementById('cfStatusBadge');
  if (badge && cf?.summary) {
    const st = cf.summary.status;
    if (st === 'conflict') { badge.textContent = '⚠ ' + activeCount + ' 项高危冲突'; badge.className = 'badge err'; }
    else if (st === 'warn') { badge.textContent = '⚠ ' + activeCount + ' 项功能重叠'; badge.className = 'badge warn'; }
    else if (st === 'avoided') { badge.textContent = '✓ 已全部安全避让'; badge.className = 'badge ok'; }
    else { badge.textContent = '✓ 无冲突'; badge.className = 'badge ok'; }
  }

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  if (cf?.summary) {
    setVal('cfScanned', cf.summary.scannedPlugins ?? 0);
    setVal('cfActive', cf.summary.activeConflicts ?? 0);
    setVal('cfAvoided', cf.summary.avoidedCount ?? 0);
    setVal('cfInactive', cf.summary.inactiveConflicts ?? 0);
    const activeEl = document.getElementById('cfActive');
    if (activeEl) activeEl.style.color = activeCount > 0 ? 'var(--agy-err)' : 'var(--agy-ok)';
    const avoidBtn = document.getElementById('btnAvoidAllConflicts');
    if (avoidBtn) {
      avoidBtn.style.display = activeCount > 0 ? 'inline-flex' : 'none';
      avoidBtn.textContent = '🛡️ 一键避让全部活跃冲突 (' + activeCount + ')';
    }
  }

  const cfList = document.getElementById('cfConflictList');
  if (cfList && cf) {
    const items = Array.isArray(cf.conflicts) ? cf.conflicts : [];
    if (!items.length) {
      cfList.innerHTML = '<div class="cf-box avoided" style="text-align:center;font-size:11.5px;">✅ 已扫描全部已安装插件，当前未发现任何冲突！</div>';
    } else {
      cfList.innerHTML = '';
      for (const c of items) {
        const box = document.createElement('div');
        box.className = 'cf-box' + (c.active ? ' active' : c.avoided ? ' avoided' : '');
        const head = document.createElement('div');
        head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:4px;';
        const pair = document.createElement('div');
        pair.style.cssText = 'font-size:12px;font-weight:700;color:var(--agy-text);';
        pair.textContent = c.moduleIcon + ' ' + c.moduleShortName + ' ⚡ ' + c.sourceName + (c.sourceEnabled ? '' : ' (已停用)');
        const tag = document.createElement('span');
        tag.className = 'cf-tag ' + (c.active ? (c.isOrphanResidue ? 'warn' : 'err') : c.avoided ? 'ok' : 'muted');
        tag.textContent = c.active ? (c.isOrphanResidue ? '🧹 窗口内存残留' : '🔴 活跃冲突') : c.avoided ? '✓ 已避让' : '对方已停用';
        head.append(pair, tag);
        const reason = document.createElement('div');
        reason.className = 'sub-txt';
        reason.style.cssText = 'line-height:1.45;margin-bottom:5px;';
        reason.textContent = c.reason;
        const foot = document.createElement('div');
        foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;';
        const evWrap = document.createElement('div');
        for (const ev of (c.evidence || []).slice(0, 3)) {
          const sp = document.createElement('span');
          sp.className = 'ev-mini';
          sp.textContent = ev;
          evWrap.appendChild(sp);
        }
        foot.appendChild(evWrap);
        const btnWrap = document.createElement('div');
        btnWrap.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
        if (c.canCleanupResidue && c.cleanupTarget) {
          const cleanBtn = document.createElement('button');
          cleanBtn.type = 'button';
          cleanBtn.className = 'btn primary';
          cleanBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
          cleanBtn.textContent = '🧹 一键清理残留';
          cleanBtn.onclick = async () => {
            cleanBtn.disabled = true;
            cleanBtn.textContent = '正在清理...';
            const msg = document.getElementById('cfActionMsg');
            try {
              const res = await post('/api/conflicts/cleanup-residue', { target: c.cleanupTarget });
              if (res?.conflicts && latestData) {
                latestData.conflicts = res.conflicts;
                latestData.settings = res.settings || latestData.settings;
                renderConflictsAndModules(latestData);
              }
              const cleaned = (res?.cleanedGlobals?.length || 0) + (res?.cleanedNodes?.length || 0);
              if (msg) msg.textContent = res?.ok
                ? (cleaned > 0 ? ('✓ 已清理 ' + cleaned + ' 处旧插件页面残留，冲突已解除！') : '✓ 当前窗口已无对应残留')
                : (res?.error || '清理失败，请按 Ctrl+R / ⌘R 重载窗口');
              await refresh(false);
            } finally {
              cleanBtn.disabled = false;
            }
          };
          btnWrap.appendChild(cleanBtn);
        }
        if (c.sourceEnabled) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn' + (c.moduleEnabled && !c.canCleanupResidue ? ' primary' : '');
          btn.style.cssText = 'padding:4px 9px;font-size:11px;';
          btn.textContent = c.moduleEnabled ? ('禁用「' + c.moduleShortName + '」') : '恢复启用';
          btn.onclick = async () => {
            const nextVal = !c.moduleEnabled;
            const res = await post('/api/modules/apply', { patch: { [c.settingKey]: nextVal } });
            const msg = document.getElementById('cfActionMsg');
            if (msg) msg.textContent = nextVal ? ('✓ 已重新启用「' + c.moduleShortName + '」模块') : ('✓ 已禁用「' + c.moduleShortName + '」模块，成功避让冲突');
            if (res?.conflicts && latestData) {
              latestData.settings = res.settings;
              latestData.conflicts = res.conflicts;
              renderConflictsAndModules(latestData);
            }
            lastWallpaperSig = '';
            await refresh(false);
          };
          btnWrap.appendChild(btn);
        }
        if (btnWrap.childNodes.length > 0) foot.appendChild(btnWrap);
        box.append(head, reason, foot);
        cfList.appendChild(box);
      }
    }
  }

  const plBox = document.getElementById('cfPluginList');
  if (plBox && cf) {
    const pls = Array.isArray(cf.plugins) ? cf.plugins : [];
    plBox.innerHTML = '';
    if (!pls.length) {
      plBox.innerHTML = '<div class="sub-txt">未发现其他已安装插件。</div>';
    } else {
      for (const p of pls) {
        const row = document.createElement('div');
        row.className = 'hist-item';
        const left = document.createElement('div');
        left.className = 'hist-main';
        const nm = document.createElement('div');
        nm.className = 'hist-name';
        nm.textContent = (p.enabled ? '🟢 ' : '⚪ ') + p.displayName + (p.version ? ' v' + p.version : '');
        const sub = document.createElement('div');
        sub.className = 'hist-dir';
        sub.textContent = (p.enabled ? '已启用' : '已停用') + (p.usesCdp ? ' · CDP 页面注入' : '') + (p.hasSidecar ? ' · 含 Sidecar' : '');
        left.append(nm, sub);
        const st = document.createElement('span');
        st.className = 'cf-tag ' + (p.activeConflictCount > 0 ? 'err' : p.conflictCount > 0 ? 'muted' : 'ok');
        st.textContent = p.activeConflictCount > 0 ? (p.activeConflictCount + ' 冲突') : p.conflictCount > 0 ? (p.conflictCount + ' 重叠') : '✓ 兼容';
        row.append(left, st);
        plBox.appendChild(row);
      }
    }
  }

  const modBox = document.getElementById('modToggleList');
  const cntEl = document.getElementById('modEnabledCount');
  if (modBox && mods.length) {
    const enabledCount = mods.filter(m => s[m.settingKey] !== false).length;
    if (cntEl) cntEl.textContent = enabledCount + ' / ' + mods.length + ' 已启用';
    const byMod = cf?.byModule || {};
    modBox.innerHTML = '';
    for (const m of mods) {
      const on = s[m.settingKey] !== false;
      const hits = byMod[m.id] || [];
      const activeHit = hits.find(h => h.sourceEnabled && on);
      const avoidedHit = hits.find(h => h.sourceEnabled && !on);
      const row = document.createElement('label');
      row.className = 'mod-item' + (activeHit ? ' conflict' : '');
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = on;
      chk.style.marginTop = '2px';
      chk.onchange = async () => {
        const res = await post('/api/modules/apply', { patch: { [m.settingKey]: chk.checked } });
        if (res?.conflicts && latestData) {
          latestData.settings = res.settings;
          latestData.conflicts = res.conflicts;
          renderConflictsAndModules(latestData);
        }
        lastWallpaperSig = '';
        await refresh(false);
      };
      const main = document.createElement('div');
      main.className = 'mod-item-main';
      const top = document.createElement('div');
      top.className = 'mod-item-top';
      top.innerHTML = '<span>' + m.icon + '</span><span></span><span class="mod-cat"></span>';
      top.children[1].textContent = m.name;
      top.children[2].textContent = m.category;
      const desc = document.createElement('div');
      desc.className = 'toggle-sub';
      desc.textContent = m.desc;
      main.append(top, desc);
      if (activeHit) {
        const tg = document.createElement('div');
        tg.style.marginTop = '3px';
        tg.innerHTML = '<span class="cf-tag err"></span>';
        tg.firstChild.textContent = '⚠ 与「' + activeHit.sourceName + '」冲突';
        main.appendChild(tg);
      } else if (avoidedHit) {
        const tg = document.createElement('div');
        tg.style.marginTop = '3px';
        tg.innerHTML = '<span class="cf-tag ok"></span>';
        tg.firstChild.textContent = '✓ 已关闭以避让「' + avoidedHit.sourceName + '」';
        main.appendChild(tg);
      }
      row.append(chk, main);
      modBox.appendChild(row);
    }
  }
}

function renderWallpapers(data) {
  const s = data.settings || {};
  const grid = document.getElementById('wpGrid');
  grid.innerHTML = '';
  const items = (data.wallpapers || []).filter(wp => {
    if (wpFilter === 'all') return true;
    if (wpFilter === 'custom') return !wp.builtin;
    return wp.tone === wpFilter || wp.tone === 'both';
  });
  if (!items.length) {
    grid.innerHTML = '<div class="sub-txt" style="grid-column:1/-1;padding:12px 0;text-align:center;">该分类下暂无壁纸，拖放或点击上方按钮即可添加</div>';
    return;
  }
  const toneLabel = { light: '☀ 浅色', dark: '🌙 深色', both: '✨ 通用', custom: '🖼 自定义' };
  for (const wp of items) {
    const card = document.createElement('div');
    card.className = 'wp-card' + (wp.id === s.wallpaperId ? ' active' : '');
    const thumb = document.createElement('div');
    thumb.className = 'wp-thumb';
    if (wp.id === 'none') {
      thumb.textContent = '默认无壁纸';
    } else {
      thumb.style.backgroundImage = 'url("/wallpaper?id=' + encodeURIComponent(wp.id) + '")';
    }
    const tag = document.createElement('span');
    tag.className = 'wp-tone';
    tag.textContent = toneLabel[wp.tone] || '✨ 通用';
    thumb.appendChild(tag);

    const nm = document.createElement('div');
    nm.className = 'wp-name';
    const sp = document.createElement('span');
    sp.textContent = wp.name;
    sp.title = wp.name;
    nm.appendChild(sp);
    if (!wp.builtin) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'wp-del';
      del.textContent = '✕';
      del.title = '删除自定义壁纸';
      del.onclick = async ev => {
        ev.stopPropagation();
        await post('/api/wallpaper/delete', { id: wp.id });
        lastWallpaperSig = '';
        await refresh(false);
      };
      nm.appendChild(del);
    }
    card.append(thumb, nm);
    card.onclick = async () => {
      await post('/api/settings', { wallpaperId: wp.id });
      lastWallpaperSig = '';
      await refresh(false);
    };
    grid.appendChild(card);
  }
}

function renderSettingsAndWallpapers(data) {
  latestData = data;
  const s = data.settings || {};
  syncPanelTheme(s.themeMode || 'auto');

  for (const el of document.querySelectorAll('input[type="checkbox"][data-setting]')) {
    el.checked = s[el.dataset.setting] !== false;
  }

  for (const b of document.querySelectorAll('#segTheme button')) {
    b.classList.toggle('active', b.dataset.theme === (s.themeMode || 'auto'));
  }
  for (const b of document.querySelectorAll('#segGlass button')) {
    b.classList.toggle('active', b.dataset.glass === (s.glassStyle || 'liquid'));
  }
  for (const b of document.querySelectorAll('#segPos button')) {
    b.classList.toggle('active', b.dataset.pos === (s.wallpaperPosition || 'top'));
  }
  for (const b of document.querySelectorAll('#segCapsule button')) {
    b.classList.toggle('active', b.dataset.cap === (s.compactCapsule || 'auto'));
  }

  // Presets
  const pGrid = document.getElementById('presetGrid');
  pGrid.innerHTML = '';
  for (const p of data.presets || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-card' + (s.activePreset === p.id ? ' active' : '');
    btn.innerHTML = '<div class="preset-top"><span>' + p.icon + '</span><span>' + p.name + '</span></div><div class="preset-desc">' + p.desc + '</div>';
    btn.onclick = async () => {
      await post('/api/preset', { presetId: p.id });
      lastWallpaperSig = '';
      await refresh(false);
    };
    pGrid.appendChild(btn);
  }

  // Sliders
  const setRng = (id, valId, v, suffix) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
    const lb = document.getElementById(valId);
    if (lb) lb.textContent = v + suffix;
  };
  setRng('rngScrim', 'valScrim', Math.round((s.wallpaperScrim ?? 0.42) * 100), '%');
  setRng('rngGlass', 'valGlass', Math.round((s.glassStrength ?? 0.78) * 100), '%');
  setRng('rngBlur', 'valBlur', Math.round(s.wallpaperBlur ?? 0), ' px');
  setRng('rngBright', 'valBright', Math.round((s.wallpaperBrightness ?? 1.0) * 100), '%');
  setRng('rngSat', 'valSat', Math.round((s.wallpaperSaturation ?? 1.08) * 100), '%');
  setRng('rngAutoCompact', 'valAutoCompact', Math.round(s.autoCompactThreshold ?? 80), '%');

  renderWallpapers(data);

  // Reveal history
  const hBox = document.getElementById('revealHistory');
  const hist = Array.isArray(s.recentReveals) ? s.recentReveals : [];
  if (!hist.length) {
    hBox.textContent = '暂无记录，右键任意文件并选择「打开所在文件夹」后会显示在这里。';
  } else {
    hBox.innerHTML = '';
    for (const item of hist) {
      const row = document.createElement('div');
      row.className = 'hist-item';
      const left = document.createElement('div');
      left.className = 'hist-main';
      const n = document.createElement('div');
      n.className = 'hist-name';
      n.textContent = item.name || item.path;
      n.title = item.path;
      const d = document.createElement('div');
      d.className = 'hist-dir';
      d.textContent = item.folder || item.path;
      left.append(n, d);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn';
      btn.textContent = '打开';
      btn.onclick = async () => {
        const res = await post('/api/reveal', { raw: item.path });
        document.getElementById('quickRevealMsg').textContent = res.message || '';
      };
      row.append(left, btn);
      hBox.appendChild(row);
    }
  }
}

let lastWallpaperSig = '';
async function refresh(includeUsage = false) {
  try {
    const convId = window.sidecar?.conversationId || new URLSearchParams(location.search).get('conversationId') || '';
    const data = await post('/api/state', { conversationId: convId, includeUsage });
    renderDashboard(data);
    const sig = JSON.stringify([data.settings, (data.wallpapers || []).map(w => w.id)]);
    if (sig !== lastWallpaperSig) {
      lastWallpaperSig = sig;
      renderSettingsAndWallpapers(data);
    }
  } catch {}
}

// Segmented controls
for (const b of document.querySelectorAll('#segTheme button')) {
  b.onclick = async () => {
    await post('/api/settings', { themeMode: b.dataset.theme });
    lastWallpaperSig = '';
    await refresh(false);
  };
}
for (const b of document.querySelectorAll('#segGlass button')) {
  b.onclick = async () => {
    await post('/api/settings', { glassStyle: b.dataset.glass, wallpaperGlass: b.dataset.glass !== 'solid' });
    lastWallpaperSig = '';
    await refresh(false);
  };
}
for (const b of document.querySelectorAll('#segPos button')) {
  b.onclick = async () => {
    await post('/api/settings', { wallpaperPosition: b.dataset.pos });
    lastWallpaperSig = '';
    await refresh(false);
  };
}
for (const b of document.querySelectorAll('#segCapsule button')) {
  b.onclick = async () => {
    await post('/api/settings', { compactCapsule: b.dataset.cap });
    lastWallpaperSig = '';
    await refresh(false);
  };
}

for (const el of document.querySelectorAll('input[type="checkbox"][data-setting]')) {
  el.onchange = async () => {
    await post('/api/settings', { [el.dataset.setting]: el.checked });
    lastWallpaperSig = '';
    await refresh(false);
  };
}

const bindRange = (id, key, scale, labelId, suffix) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.oninput = () => { document.getElementById(labelId).textContent = el.value + suffix; };
  el.onchange = async () => {
    await post('/api/settings', { [key]: Number(el.value) / scale });
    lastWallpaperSig = '';
    await refresh(false);
  };
};
bindRange('rngScrim', 'wallpaperScrim', 100, 'valScrim', '%');
bindRange('rngGlass', 'glassStrength', 100, 'valGlass', '%');
bindRange('rngBlur', 'wallpaperBlur', 1, 'valBlur', ' px');
bindRange('rngBright', 'wallpaperBrightness', 100, 'valBright', '%');
bindRange('rngSat', 'wallpaperSaturation', 100, 'valSat', '%');
bindRange('rngAutoCompact', 'autoCompactThreshold', 1, 'valAutoCompact', '%');

// File upload, drag-drop, Ctrl+V paste, and local path import
async function uploadFileObj(file) {
  if (!file) return;
  const msg = document.getElementById('wpUploadMsg');
  msg.textContent = '正在导入壁纸...';
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const name = file.name && file.name.includes('.') ? file.name : ('pasted_' + Date.now() + '.png');
      const res = await post('/api/wallpaper/upload', { filename: name, dataUri: reader.result });
      if (res.error) throw new Error(res.error);
      msg.textContent = '已添加并应用壁纸：' + name;
      lastWallpaperSig = '';
      await refresh(false);
    } catch (err) {
      msg.textContent = '导入失败：' + err.message;
    }
  };
  reader.readAsDataURL(file);
}

document.getElementById('wpUploadInput').onchange = ev => {
  const file = ev.target.files?.[0];
  if (file) void uploadFileObj(file);
  ev.target.value = '';
};

const dropzone = document.getElementById('wpDropzone');
dropzone.onclick = () => document.getElementById('wpUploadInput').click();
dropzone.ondragover = ev => { ev.preventDefault(); dropzone.classList.add('dragover'); };
dropzone.ondragleave = () => dropzone.classList.remove('dragover');
dropzone.ondrop = ev => {
  ev.preventDefault();
  dropzone.classList.remove('dragover');
  const file = ev.dataTransfer?.files?.[0];
  if (file) void uploadFileObj(file);
};

window.addEventListener('paste', ev => {
  const items = ev.clipboardData?.items || [];
  for (const item of items) {
    if (item.type && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        void uploadFileObj(file);
        break;
      }
    }
  }
});

document.getElementById('btnImportPath').onclick = async () => {
  const p = document.getElementById('wpPathInput').value.trim();
  if (!p) return;
  const msg = document.getElementById('wpUploadMsg');
  msg.textContent = '正在导入本地图片...';
  const res = await post('/api/wallpaper/import-path', { path: p });
  if (res.error) {
    msg.textContent = '导入失败：' + res.error;
  } else {
    msg.textContent = '已导入并应用本地壁纸';
    document.getElementById('wpPathInput').value = '';
    lastWallpaperSig = '';
    await refresh(false);
  }
};

document.getElementById('btnCompactNow')?.addEventListener('click', async () => {
  await post('/api/compact', {});
});

document.getElementById('btnSafeMode')?.addEventListener('click', async () => {
  const msg = document.getElementById('offActionMsg');
  const res = await post('/api/plugin/safe-mode', {});
  if (res?.conflicts && latestData) {
    latestData.settings = res.settings;
    latestData.conflicts = res.conflicts;
    lastConflictUiSig = '';
    renderConflictsAndModules(latestData);
  }
  if (msg) msg.textContent = '🛡️ 已开启安全模式（全部模块已静音），Antigravity 已恢复原生外观，可随时重新勾选启用';
  lastWallpaperSig = '';
  await refresh(false);
});

document.getElementById('btnQuickReveal').onclick = async () => {
  const raw = document.getElementById('quickPath').value.trim();
  if (!raw) return;
  const res = await post('/api/reveal', { raw });
  document.getElementById('quickRevealMsg').textContent = res.message || '';
  lastWallpaperSig = '';
  await refresh(false);
};

document.getElementById('btnClearReveals').onclick = async () => {
  await post('/api/clear-reveals');
  lastWallpaperSig = '';
  await refresh(false);
};

// Modular DIY & Plugin Conflict Detection actions
document.getElementById('btnEnableAppearance')?.addEventListener('click', async () => {
  await post('/api/modules/apply', { patch: { appearanceEnabled: true } });
  lastWallpaperSig = '';
  await refresh(false);
});

document.getElementById('btnRescanConflicts')?.addEventListener('click', async () => {
  const msg = document.getElementById('cfActionMsg');
  const btn = document.getElementById('btnRescanConflicts');
  if (btn) btn.disabled = true;
  if (msg) msg.textContent = '正在扫描已安装插件与页面实时 DOM 注入...';
  try {
    const res = await post('/api/conflicts', { force: true });
    if (res?.conflicts && latestData) {
      latestData.conflicts = res.conflicts;
      latestData.settings = res.settings || latestData.settings;
      renderConflictsAndModules(latestData);
    }
    const n = res?.conflicts?.summary?.activeConflicts || 0;
    if (msg) msg.textContent = n > 0
      ? ('扫描完成：发现 ' + n + ' 项活跃冲突，可点击上方按钮一键避让')
      : '✓ 扫描完成：当前无活跃插件冲突';
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.getElementById('btnAvoidAllConflicts')?.addEventListener('click', async () => {
  const msg = document.getElementById('cfActionMsg');
  if (msg) msg.textContent = '正在自动禁用冲突模块...';
  const res = await post('/api/conflicts/avoid-all', {});
  if (res?.conflicts && latestData) {
    latestData.conflicts = res.conflicts;
    latestData.settings = res.settings || latestData.settings;
    renderConflictsAndModules(latestData);
  }
  if (msg) msg.textContent = res?.disabledCount > 0
    ? ('✓ 已自动禁用 ' + res.disabledCount + ' 项冲突模块，所有活跃冲突已安全避让！')
    : '✓ 当前没有需要处理的活跃冲突';
  lastWallpaperSig = '';
  await refresh(false);
});

document.getElementById('btnOpenWizardModal')?.addEventListener('click', async () => {
  const msg = document.getElementById('cfActionMsg');
  const res = await post('/api/wizard/open', { step: 1 });
  if (msg) msg.textContent = res?.ok ? '✓ 已在 Antigravity 主界面弹出欢迎与模块 DIY 向导' : '未连接到主界面（请确认 Antigravity 已开启调试端口）';
});

for (const btn of document.querySelectorAll('#modProfileBtns .f-pill')) {
  btn.onclick = async () => {
    const pid = btn.dataset.mprof;
    const msg = document.getElementById('cfActionMsg');
    let patch = {};
    if (pid === 'smart-avoid') {
      const mods = latestData?.modules || [];
      for (const m of mods) patch[m.settingKey] = true;
      const items = latestData?.conflicts?.conflicts || [];
      for (const c of items) {
        if (c.sourceEnabled && (c.severity === 'high' || c.severity === 'medium')) {
          patch[c.settingKey] = false;
        }
      }
    } else {
      const prof = (latestData?.moduleProfiles || []).find(p => p.id === pid);
      if (prof?.patch) patch = { ...prof.patch };
    }
    const res = await post('/api/modules/apply', { patch, completeOnboarding: true });
    if (res?.conflicts && latestData) {
      latestData.conflicts = res.conflicts;
      latestData.settings = res.settings || latestData.settings;
      renderConflictsAndModules(latestData);
    }
    if (msg) msg.textContent = '✓ 已应用模块组合方案并实时生效';
    lastWallpaperSig = '';
    await refresh(false);
  };
}

refresh(true);
setInterval(() => refresh(false), 3000);
setInterval(() => refresh(true), 20000);
`;
}
