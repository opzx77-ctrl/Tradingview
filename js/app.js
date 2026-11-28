/* 애플리케이션 UI: 툴바, 드로잉 바, 대화상자, 관심목록, 알림, 리플레이 */
(function () {
  'use strict';
  const TV = window.TV, I = TV.icons;
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => c != null && e.append(c instanceof Node ? c : document.createTextNode(c)));
    return e;
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tc_' + k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('tc_' + k, JSON.stringify(v)); } catch (_) { /* 용량 초과 등 */ } },
  };

  const DEFAULT_WATCH = ['UPBIT:KRW-BTC', 'UPBIT:KRW-ETH', 'UPBIT:KRW-XRP', 'UPBIT:KRW-SOL', 'UPBIT:KRW-DOGE', 'BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:SOLUSDT', 'BINANCE:BNBUSDT', 'BINANCE:XRPUSDT'];
  const state = Object.assign({
    symbol: 'UPBIT:KRW-BTC', interval: '1h', chartType: 'candles', theme: 'dark', indicators: null,
    watchlist: DEFAULT_WATCH, alerts: [], settings: {}, sidebar: window.innerWidth > 1100, panel: 'watch',
    favIntervals: ['1m', '5m', '15m', '1h', '4h', '1d', '1w'], toolPick: {},
  }, store.get('state', {}));
  const saveState = () => store.set('state', state);

  let feed, chart;
  const app = { failed: [], curId: null, token: 0, unsubBars: null, histLoading: false, histDone: false, tickers: {}, lastPrice: {}, unsubTick: null, wsState: '' };

  /* ======================= 공통 UI ======================= */
  const overlay = () => $('#overlay-root');
  function toast(msg, type = 'info', ms = 3500) {
    const t = h('div', { class: 'toast ' + type }, msg);
    $('#toast-root').append(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
  }
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(items, x, y, opt = {}) {
    closeMenu();
    const m = h('div', { class: 'menu' + (opt.cls ? ' ' + opt.cls : '') });
    items.forEach((it) => {
      if (!it) return;
      if (it.sep) { m.append(h('div', { class: 'menu-sep' })); return; }
      if (it.header) { m.append(h('div', { class: 'menu-header' }, it.header)); return; }
      if (it.el) { m.append(it.el); return; }
      const row = h('div', { class: 'menu-item' + (it.active ? ' active' : '') + (it.disabled ? ' disabled' : ''), title: it.title || null },
        it.icon ? h('span', { class: 'mi-icon', html: it.icon }) : null,
        h('span', { class: 'mi-label' }, it.label),
        it.hint ? h('span', { class: 'mi-hint' }, it.hint) : null,
        it.right || null);
      row.addEventListener('click', (e) => { if (it.disabled) return; if (!it.keep) closeMenu(); it.onClick && it.onClick(e); });
      m.append(row);
    });
    overlay().append(m);
    const r = m.getBoundingClientRect();
    if (x + r.width > innerWidth - 4) x = Math.max(4, innerWidth - r.width - 4);
    if (y + r.height > innerHeight - 4) y = Math.max(4, innerHeight - r.height - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    menuEl = m;
    return m;
  }
  function menuAt(anchor, items, opt = {}) {
    const r = anchor.getBoundingClientRect();
    return opt.right ? openMenu(items, r.right + 2, r.top, opt) : openMenu(items, r.left, r.bottom + 2, opt);
  }
  document.addEventListener('pointerdown', (e) => {
    if (menuEl && !menuEl.contains(e.target) && !e.target.closest('[data-menu-anchor]')) closeMenu();
    if (pickerEl && !pickerEl.contains(e.target) && !e.target.closest('[data-picker-anchor]')) closePicker();
  }, true);

  let modalStack = [];
  function modal({ title, body, footer, width, onClose, cls }) {
    const back = h('div', { class: 'modal-back' });
    const box = h('div', { class: 'modal' + (cls ? ' ' + cls : ''), style: { width: (width || 480) + 'px' } });
    const close = () => { back.remove(); modalStack = modalStack.filter((m) => m !== api); onClose && onClose(); };
    box.append(h('div', { class: 'modal-head' }, h('span', { class: 'modal-title' }, title), h('button', { class: 'icon-btn', html: I.close, onclick: close })));
    const bodyEl = h('div', { class: 'modal-body' }); if (body) bodyEl.append(body);
    box.append(bodyEl);
    if (footer) box.append(h('div', { class: 'modal-foot' }, footer));
    back.append(box);
    back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
    overlay().append(back);
    const api = { close, box, body: bodyEl };
    modalStack.push(api);
    return api;
  }

  /* ---- 색상 팔레트 ---- */
  const PALETTE = ['#ffffff', '#d1d4dc', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#000000',
    '#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63',
    '#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0',
    '#b22833', '#e65100', '#f9a825', '#1b5e20', '#056656', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f'];
  let pickerEl = null;
  function closePicker() { if (pickerEl) { pickerEl.remove(); pickerEl = null; } }
  function parseColor(c) {
    if (!c) return { hex: '#2962ff', a: 1 };
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(',').map((x) => +x.trim()); return { hex: '#' + p.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''), a: p[3] == null ? 1 : p[3] }; }
    return { hex: c.length === 4 ? '#' + c.slice(1).split('').map((x) => x + x).join('') : c.slice(0, 7), a: 1 };
  }
  const toColor = (hex, a) => (a >= 1 ? hex : TV.hexA(hex, +a.toFixed(2)));
  function colorPicker(anchor, cur, onPick, opt = {}) {
    closePicker();
    const pc = parseColor(cur); let alpha = opt.alpha != null ? opt.alpha : pc.a;
    const box = h('div', { class: 'picker' });
    const grid = h('div', { class: 'pk-grid' });
    PALETTE.forEach((c) => grid.append(h('button', { class: 'pk-sw' + (c === pc.hex ? ' sel' : ''), style: { background: c }, onclick: () => { onPick(toColor(c, alpha)); closePicker(); } })));
    box.append(grid);
    const custom = h('input', { type: 'color', value: pc.hex, oninput: (e) => onPick(toColor(e.target.value, alpha)) });
    const range = h('input', { type: 'range', min: 0, max: 100, value: Math.round(alpha * 100), oninput: (e) => { alpha = e.target.value / 100; lab.textContent = e.target.value + '%'; onPick(toColor(custom.value, alpha)); } });
    const lab = h('span', { class: 'pk-alpha' }, Math.round(alpha * 100) + '%');
    box.append(h('div', { class: 'pk-row' }, h('label', null, '사용자 지정 ', custom), h('span', { class: 'grow' }), '불투명도', range, lab));
    overlay().append(box);
    const r = anchor.getBoundingClientRect(), br = box.getBoundingClientRect();
    let x = r.left, y = r.bottom + 4;
    if (x + br.width > innerWidth) x = innerWidth - br.width - 6;
    if (y + br.height > innerHeight) y = r.top - br.height - 4;
    box.style.left = x + 'px'; box.style.top = y + 'px';
    pickerEl = box;
  }

  /* ======================= 상단 툴바 ======================= */
  const CHART_TYPES = [
    { key: 'candles', label: '캔들', icon: 'candles' }, { key: 'hollow', label: '할로우 캔들', icon: 'hollow' },
    { key: 'heikin', label: '하이킨 아시', icon: 'heikin' }, { key: 'bars', label: '바 (OHLC)', icon: 'barsIcon' },
    { key: 'line', label: '라인', icon: 'lineIcon' }, { key: 'area', label: '영역', icon: 'areaIcon' },
  ];
  function buildTopbar() {
    const tb = $('#topbar'); tb.innerHTML = '';
    tb.append(
      h('div', { class: 'logo', html: '<svg viewBox="0 0 32 32" width="26" height="26"><rect width="32" height="32" rx="7" fill="#2962ff"/><path d="M7 22l6-7 5 4 7-9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
      h('button', { class: 'tb-btn sym-btn', id: 'sym-btn', title: '심볼 검색 (아무 글자나 입력)', onclick: () => openSymbolSearch() }, h('span', { html: I.search }), h('b', { id: 'sym-label' }, state.symbol)),
      h('button', { class: 'tb-btn icon', title: '관심목록에 추가', html: I.plus, onclick: () => addToWatch(state.symbol) }),
      h('div', { class: 'tb-sep' }),
      h('div', { id: 'tf-group', class: 'tf-group' }),
      h('button', { class: 'tb-btn icon', id: 'tf-more', 'data-menu-anchor': '1', title: '시간 간격', html: I.chevDown, onclick: (e) => openIntervalMenu(e.currentTarget) }),
      h('div', { class: 'tb-sep' }),
      h('button', { class: 'tb-btn icon', id: 'ct-btn', 'data-menu-anchor': '1', title: '차트 유형', onclick: (e) => openChartTypeMenu(e.currentTarget) }),
      h('div', { class: 'tb-sep' }),
      h('button', { class: 'tb-btn', title: '지표', onclick: () => openIndicatorDialog() }, h('span', { html: I.fx }), h('span', { class: 'lbl' }, '지표')),
      h('button', { class: 'tb-btn', title: '알림 추가', onclick: () => openAlertDialog() }, h('span', { html: I.alarm }), h('span', { class: 'lbl' }, '알림')),
      h('button', { class: 'tb-btn', id: 'replay-btn', title: '바 리플레이', onclick: () => toggleReplay() }, h('span', { html: I.replay }), h('span', { class: 'lbl' }, '리플레이')),
      h('div', { class: 'tb-sep' }),
      h('button', { class: 'tb-btn icon', title: '실행 취소 (Ctrl+Z)', html: I.undo, onclick: () => chart.drawings.undo() }),
      h('button', { class: 'tb-btn icon', title: '다시 실행 (Ctrl+Y)', html: I.redo, onclick: () => chart.drawings.redo() }),
      h('div', { class: 'grow' }),
      h('span', { id: 'conn', class: 'conn' }),
      h('button', { class: 'tb-btn icon', title: '차트 설정', html: I.gear, onclick: () => openSettings() }),
      h('button', { class: 'tb-btn icon', id: 'theme-btn', title: '테마 전환', html: state.theme === 'dark' ? I.sun : I.moon, onclick: toggleTheme }),
      h('button', { class: 'tb-btn icon', title: '스크린샷 저장', html: I.camera, onclick: snapshot }),
      h('button', { class: 'tb-btn icon', title: '전체 화면', html: I.fullscreen, onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})) }),
    );
    renderTfGroup(); renderChartTypeBtn();
  }
  function renderTfGroup() {
    const g = $('#tf-group'); g.innerHTML = '';
    const favs = state.favIntervals.slice();
    if (!favs.includes(state.interval)) favs.push(state.interval);
    TV.INTERVALS.filter((i) => favs.includes(i.key)).forEach((iv) => g.append(h('button', { class: 'tb-btn tf' + (iv.key === state.interval ? ' active' : ''), title: iv.label, onclick: () => setInterval_(iv.key) }, iv.short)));
  }
  function openIntervalMenu(anchor) {
    const groups = [['분', ['1m', '3m', '5m', '15m', '30m']], ['시간', ['1h', '2h', '4h', '6h', '12h']], ['일', ['1d', '3d', '1w', '1M']]];
    const items = [];
    groups.forEach(([g, keys]) => {
      items.push({ header: g });
      keys.forEach((k) => {
        const iv = TV.intervalByKey(k), fav = state.favIntervals.includes(k);
        const star = h('span', { class: 'mi-star' + (fav ? ' on' : ''), html: I.star, title: '즐겨찾기', onclick: (e) => { e.stopPropagation(); state.favIntervals = fav ? state.favIntervals.filter((x) => x !== k) : [...state.favIntervals, k]; saveState(); renderTfGroup(); openIntervalMenu(anchor); } });
        items.push({ label: iv.label, active: k === state.interval, right: star, onClick: () => setInterval_(k) });
      });
    });
    menuAt(anchor, items, { cls: 'menu-tf' });
  }
  function renderChartTypeBtn() { const t = CHART_TYPES.find((c) => c.key === state.chartType) || CHART_TYPES[0]; $('#ct-btn').innerHTML = I[t.icon]; $('#ct-btn').title = '차트 유형: ' + t.label; }
  function openChartTypeMenu(anchor) {
    menuAt(anchor, CHART_TYPES.map((t) => ({ label: t.label, icon: I[t.icon], active: t.key === state.chartType, onClick: () => { state.chartType = t.key; saveState(); chart.setChartType(t.key); renderChartTypeBtn(); } })));
  }
  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveState(); applyTheme();
  }
  function applyTheme() {
    document.body.className = 'theme-' + state.theme;
    chart && chart.setTheme(state.theme);
    const b = $('#theme-btn'); if (b) b.innerHTML = state.theme === 'dark' ? I.sun : I.moon;
  }
  function snapshot() {
    const url = chart.snapshot();
    const a = h('a', { href: url, download: `${state.symbol}_${state.interval}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png` });
    document.body.append(a); a.click(); a.remove();
    toast('스크린샷을 저장했습니다');
  }
  function setConn(s) {
    app.wsState = s;
    const el = $('#conn'); if (!el) return;
    el.onclick = () => location.reload();
    if (!feed.live) { el.className = 'conn demo'; el.innerHTML = '<i></i>데모 데이터 · 재연결'; el.title = '실시간 거래소(Binance, Upbit)에 연결할 수 없어 시뮬레이션 데이터를 표시 중입니다. 클릭하면 다시 연결을 시도합니다.'; return; }
    el.className = 'conn ' + (s === 'open' ? 'ok' : 'wait');
    el.innerHTML = `<i></i>${s === 'open' ? '실시간' : '연결 중…'} · ${feed.exchangeOf(state.symbol)}`;
    el.title = '연결된 거래소: ' + feed.name + (app.failed.length ? '\n연결 실패: ' + app.failed.join(', ') + ' (클릭하여 재시도)' : '');
  }

  /* ======================= 드로잉 툴바 ======================= */
  const TOOL_GROUPS = [
    { id: 'cursor', cursor: true, items: [['cross', '십자선'], ['dot', '점'], ['arrowCursor', '화살표']] },
    { id: 'lines', items: ['trendline', 'ray', 'infoline', 'extended', 'hline', 'hray', 'vline', 'crossline', 'channel', 'pitchfork'] },
    { id: 'fib', items: ['fib', 'fibext'] },
    { id: 'shapes', items: ['brush', 'highlighter', 'rect', 'ellipse', 'triangle', 'path', 'arrow'] },
    { id: 'text', items: ['text', 'callout', 'pricenote', 'arrowup', 'arrowdown'] },
    { id: 'predict', items: ['long', 'short', 'pricerange', 'daterange', 'datepricerange'] },
  ];
  const SHORTCUTS = { trendline: 'Alt+T', hline: 'Alt+H', hray: 'Alt+J', vline: 'Alt+V', crossline: 'Alt+C', fib: 'Alt+F', rect: 'Alt+Shift+R', brush: 'Alt+B', text: 'Alt+X', long: 'Alt+L', datepricerange: 'Alt+M', path: 'Alt+P', channel: 'Alt+N' };
  const CURSOR_ICON = { cross: 'cross', dot: 'dot', arrow: 'arrowCursor' };
  function buildDrawbar() {
    const bar = $('#drawbar'); bar.innerHTML = '';
    TOOL_GROUPS.forEach((g) => {
      const cur = g.cursor ? null : state.toolPick[g.id] || g.items[0];
      const wrap = h('div', { class: 'dt-wrap', 'data-group': g.id });
      const main = h('button', { class: 'dt-btn', onclick: () => {
        if (g.cursor) { chart.drawings.setTool(null); return; }
        const t = state.toolPick[g.id] || g.items[0];
        chart.drawings.setTool(chart.drawings.tool === t ? null : t);
      } });
      const more = h('button', { class: 'dt-more', 'data-menu-anchor': '1', html: I.chevRight, title: '더보기', onclick: (e) => openToolFlyout(g, wrap, e) });
      wrap.append(main, more); bar.append(wrap);
      g._main = main; g._cur = cur;
    });
    bar.append(h('div', { class: 'dt-sep' }));
    bar.append(
      h('button', { class: 'dt-btn', id: 'dt-zoomout', title: '줌 아웃 (전체 보기)', html: I.zoomIn, onclick: () => { chart.spacing = 6; chart.resetView(); } }),
      h('button', { class: 'dt-btn toggle', id: 'dt-magnet', title: '자석 모드: 드로잉을 시/고/저/종가에 붙입니다', html: I.magnet, onclick: () => { chart.magnet = !chart.magnet; refreshDrawbar(); } }),
      h('button', { class: 'dt-btn toggle', id: 'dt-stay', title: '그리기 모드 유지', html: I.stay, onclick: () => { chart.drawings.stayMode = !chart.drawings.stayMode; refreshDrawbar(); } }),
      h('button', { class: 'dt-btn toggle', id: 'dt-lock', title: '모든 드로잉 잠금', html: I.lock, onclick: () => { chart.drawings.lockAll = !chart.drawings.lockAll; refreshDrawbar(); chart.invalidate(); } }),
      h('button', { class: 'dt-btn toggle', id: 'dt-hide', title: '모든 드로잉 숨기기', html: I.eye, onclick: () => { chart.drawings.hidden = !chart.drawings.hidden; refreshDrawbar(); chart.invalidate(); } }),
      h('button', { class: 'dt-btn', id: 'dt-trash', 'data-menu-anchor': '1', title: '삭제', html: I.trash, onclick: (e) => menuAt(e.currentTarget, [
        { label: `드로잉 ${chart.drawings.list.length}개 삭제`, icon: I.trash, onClick: () => chart.drawings.removeAll() },
        { label: `지표 ${chart.indicators.length}개 삭제`, icon: I.fx, onClick: () => chart.indicators.slice().forEach((i) => chart.removeIndicator(i.id)) },
        { label: '드로잉 및 지표 모두 삭제', onClick: () => { chart.drawings.removeAll(); chart.indicators.slice().forEach((i) => chart.removeIndicator(i.id)); } },
      ], { right: true }) }),
    );
    refreshDrawbar();
  }
  function openToolFlyout(g, wrap) {
    const items = g.cursor
      ? g.items.map(([k, label]) => ({ label, icon: I[k], active: CURSOR_ICON[chart.crosshairMode] === k, onClick: () => { chart.crosshairMode = k === 'arrowCursor' ? 'arrow' : k; chart.drawings.setTool(null); refreshDrawbar(); chart.invalidate(); } }))
      : g.items.map((t) => ({ label: TV.TOOLS[t].name, icon: I[t], hint: SHORTCUTS[t], active: chart.drawings.tool === t, onClick: () => { state.toolPick[g.id] = t; saveState(); chart.drawings.setTool(t); } }));
    menuAt(wrap, items, { right: true, cls: 'menu-tools' });
  }
  function refreshDrawbar() {
    const tool = chart.drawings.tool;
    TOOL_GROUPS.forEach((g) => {
      if (g.cursor) {
        const k = CURSOR_ICON[chart.crosshairMode]; g._main.innerHTML = I[k];
        g._main.title = (g.items.find((x) => x[0] === k) || [0, ''])[1];
        g._main.classList.toggle('active', !tool);
        return;
      }
      const inGroup = tool && g.items.includes(tool);
      const t = inGroup ? tool : state.toolPick[g.id] || g.items[0];
      g._main.innerHTML = I[t]; g._main.title = TV.TOOLS[t].name + (SHORTCUTS[t] ? ` (${SHORTCUTS[t]})` : '');
      g._main.classList.toggle('active', !!inGroup);
    });
    $('#dt-magnet').classList.toggle('on', chart.magnet);
    $('#dt-stay').classList.toggle('on', chart.drawings.stayMode);
    $('#dt-lock').classList.toggle('on', chart.drawings.lockAll);
    $('#dt-hide').classList.toggle('on', chart.drawings.hidden);
    $('#dt-hide').innerHTML = chart.drawings.hidden ? I.eyeOff : I.eye;
  }

  /* ======================= 드로잉 플로팅 툴바 ======================= */
  const LINE_KINDS = new Set(['line', 'shape', 'fib']);
  function refreshFloatTb() {
    const tb = $('#float-tb'), d = chart.drawings.selected;
    if (!d || chart.drawings.placing) { tb.hidden = true; return; }
    const T = TV.TOOLS[d.type];
    tb.hidden = false; tb.innerHTML = ''; tb.style.right = chart.priceAxisW + 14 + 'px';
    const sw = (color, title, onPick, opt) => {
      const b = h('button', { class: 'ft-btn', title, 'data-picker-anchor': '1' }, h('span', { class: 'ft-sw', style: { background: color || 'transparent' } }));
      b.onclick = () => colorPicker(b, color, onPick, opt);
      return b;
    };
    tb.append(h('span', { class: 'ft-name' }, T.name));
    if (T.kind !== 'position') tb.append(sw(d.style.color, T.kind === 'text' ? '텍스트 색상' : '선 색상', (c) => chart.drawings.setStyle(d.id, { color: c })));
    if ('fill' in d.style && typeof d.style.fill === 'string') tb.append(sw(d.style.fill, '배경 색상', (c) => chart.drawings.setStyle(d.id, { fill: c })));
    if (d.style.bg !== undefined && T.kind === 'text') tb.append(sw(d.style.bg, '배경 색상', (c) => chart.drawings.setStyle(d.id, { bg: c })));
    if (LINE_KINDS.has(T.kind)) {
      const wb = h('button', { class: 'ft-btn', 'data-menu-anchor': '1', title: '선 두께', html: `<span class="ft-w"><i style="height:${Math.min(4, d.style.width)}px"></i></span><span class="ft-t">${d.style.width}px</span>` });
      wb.onclick = () => menuAt(wb, [1, 2, 3, 4].map((w) => ({ label: w + 'px', active: d.style.width === w, icon: `<span class="ft-w"><i style="height:${w}px"></i></span>`, onClick: () => chart.drawings.setStyle(d.id, { width: w }) })));
      const db = h('button', { class: 'ft-btn', 'data-menu-anchor': '1', title: '선 스타일', html: dashIcon(d.style.dash) });
      db.onclick = () => menuAt(db, [['solid', '실선'], ['dashed', '파선'], ['dotted', '점선']].map(([k, l]) => ({ label: l, icon: dashIcon(k), active: d.style.dash === k, onClick: () => chart.drawings.setStyle(d.id, { dash: k }) })));
      tb.append(wb, db);
    }
    if (T.kind === 'text') {
      const fb = h('button', { class: 'ft-btn', 'data-menu-anchor': '1', title: '글자 크기', html: `<span class="ft-t">${d.style.fontSize}</span>` });
      fb.onclick = () => menuAt(fb, [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].map((s) => ({ label: s + '', active: d.style.fontSize === s, onClick: () => chart.drawings.setStyle(d.id, { fontSize: s }) })));
      tb.append(fb, h('button', { class: 'ft-btn', title: '텍스트 편집', html: I.pencil, onclick: () => editText(d) }));
    }
    tb.append(
      h('div', { class: 'ft-sep' }),
      h('button', { class: 'ft-btn', title: '설정', html: I.gear, onclick: () => openDrawingSettings(d) }),
      h('button', { class: 'ft-btn' + (d.locked ? ' on' : ''), title: d.locked ? '잠금 해제' : '잠금', html: d.locked ? I.lock : I.unlock, onclick: () => chart.drawings.update(d.id, (x) => (x.locked = !x.locked)) }),
      h('button', { class: 'ft-btn', title: '복제', html: I.copy, onclick: () => chart.drawings.clone(d.id) }),
      h('button', { class: 'ft-btn danger', title: '삭제 (Del)', html: I.trash, onclick: () => chart.drawings.remove(d.id) }),
    );
  }
  function dashIcon(k) { return `<svg width="28" height="28" viewBox="0 0 28 28"><path d="M5 14h18" stroke="currentColor" stroke-width="2" stroke-dasharray="${k === 'dashed' ? '5 3' : k === 'dotted' ? '1.5 3' : ''}" stroke-linecap="round"/></svg>`; }

  function editText(d) {
    const T = TV.TOOLS[d.type];
    const idx = d.type === 'callout' ? 1 : 0;
    const p = d.points[idx];
    const x = chart.timeToX(p.t), y = chart.priceToY(chart.mainPane, p.p);
    const area = $('#chart-area');
    const ta = h('textarea', { class: 'text-editor', placeholder: '텍스트 입력 (Enter: 확인, Shift+Enter: 줄바꿈)', style: { left: Math.min(x, chart.plotW - 220) + 'px', top: y + 'px', color: T.kind === 'text' && d.type === 'text' ? d.style.color : '' } });
    ta.value = d.text || '';
    let finished = false;
    const done = (ok) => {
      if (finished) return;
      finished = true;
      const v = ta.value; ta.remove();
      if (ok && v !== d.text) chart.drawings.update(d.id, (x) => (x.text = v));
      if (!v && !d.text && d.type === 'text') chart.drawings.remove(d.id);
    };
    ta.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); done(true); }
      if (e.key === 'Escape') done(false);
    });
    ta.addEventListener('blur', () => done(true));
    area.append(ta); setTimeout(() => ta.focus(), 0);
  }

  /* ---- 드로잉 설정 대화상자 ---- */
  function field(label, input) { return h('label', { class: 'f-row' }, h('span', { class: 'f-label' }, label), input); }
  function colorInput(val, onChange) {
    const b = h('button', { class: 'color-btn', 'data-picker-anchor': '1', style: { background: val } });
    b.onclick = () => colorPicker(b, val, (c) => { val = c; b.style.background = c; onChange(c); });
    return b;
  }
  function checkbox(val, onChange) { const c = h('input', { type: 'checkbox' }); c.checked = !!val; c.onchange = () => onChange(c.checked); return c; }
  function openDrawingSettings(d) {
    const T = TV.TOOLS[d.type];
    const work = JSON.parse(JSON.stringify(d));
    const body = h('div', { class: 'form' });
    const tabs = h('div', { class: 'tabs' });
    const pages = {};
    const addPage = (k, label) => { const p = h('div', { class: 'tab-page' }); pages[k] = p; tabs.append(h('button', { class: 'tab', 'data-k': k, onclick: () => show(k) }, label)); return p; };
    const show = (k) => { Object.keys(pages).forEach((x) => (pages[x].hidden = x !== k)); tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.k === k)); };
    const st = addPage('style', '스타일');
    if (T.kind !== 'position') st.append(field(T.kind === 'text' ? '텍스트 색상' : '선 색상', colorInput(work.style.color, (c) => (work.style.color = c))));
    if (LINE_KINDS.has(T.kind)) {
      const ws = h('select', null, ...[1, 2, 3, 4].map((w) => h('option', { value: w, selected: work.style.width === w }, w + 'px')));
      ws.onchange = () => (work.style.width = +ws.value);
      const ds = h('select', null, ...[['solid', '실선'], ['dashed', '파선'], ['dotted', '점선']].map(([k, l]) => h('option', { value: k, selected: work.style.dash === k }, l)));
      ds.onchange = () => (work.style.dash = ds.value);
      st.append(field('두께', ws), field('스타일', ds));
    }
    if (typeof work.style.fill === 'string') st.append(field('배경', colorInput(work.style.fill, (c) => (work.style.fill = c))));
    if (typeof work.style.fill === 'boolean') st.append(field('배경 채우기', checkbox(work.style.fill, (v) => (work.style.fill = v))));
    if (['trendline', 'channel', 'fib', 'rect'].includes(d.type)) {
      if (d.type !== 'rect') st.append(field('왼쪽 연장', checkbox(work.style.extendLeft, (v) => (work.style.extendLeft = v))));
      st.append(field('오른쪽 연장', checkbox(work.style.extendRight, (v) => (work.style.extendRight = v))));
    }
    if (d.type === 'fibext') st.append(field('오른쪽 연장', checkbox(work.style.extendRight, (v) => (work.style.extendRight = v))));
    if (d.type === 'trendline') st.append(field('가격/기간 정보 표시', checkbox(work.style.showInfo, (v) => (work.style.showInfo = v))));
    if (d.type === 'path') st.append(field('끝 화살표', checkbox(work.style.arrowEnd, (v) => (work.style.arrowEnd = v))));
    if (T.kind === 'position') { const q = h('input', { type: 'number', value: work.style.qty || 1, step: 'any' }); q.oninput = () => (work.style.qty = +q.value || 1); st.append(field('수량', q)); }
    if (T.kind === 'fib') {
      const lv = work.levels || JSON.parse(JSON.stringify(d.type === 'fib' ? TV.FIB_RET : TV.FIB_RET.filter((l) => l.v <= 2.618)));
      work.levels = lv;
      const grid = h('div', { class: 'fib-grid' });
      lv.forEach((l) => {
        const v = h('input', { type: 'number', step: 'any', value: l.v }); v.oninput = () => (l.v = +v.value);
        grid.append(h('div', { class: 'fib-row' }, checkbox(l.on !== false, (x) => (l.on = x)), v, colorInput(l.c, (c) => (l.c = c))));
      });
      st.append(h('div', { class: 'f-sub' }, '레벨'), grid);
    }
    if (!['brush', 'highlighter'].includes(d.type)) {
      const tp = addPage('text', '텍스트');
      const ta = h('textarea', { rows: 4 }); ta.value = work.text || ''; ta.oninput = () => (work.text = ta.value);
      tp.append(ta);
      const fs = h('input', { type: 'number', min: 8, max: 72, value: work.style.fontSize || 13 }); fs.oninput = () => (work.style.fontSize = +fs.value);
      tp.append(field('글자 크기', fs));
      const cp = addPage('coords', '좌표');
      if (!T.freehand) work.points.forEach((p, i) => {
        const pi = h('input', { type: 'number', step: 'any', value: +p.p.toFixed(chart.precision) }); pi.oninput = () => (p.p = +pi.value);
        const ti = h('input', { type: 'datetime-local', value: toLocalInput(p.t) }); ti.onchange = () => { const t = new Date(ti.value).getTime(); if (isFinite(t)) p.t = t; };
        cp.append(h('div', { class: 'f-sub' }, `점 ${i + 1}`), field('가격', pi), field('시간', ti));
      });
    }
    body.append(tabs, ...Object.values(pages));
    show('style');
    const m = modal({
      title: T.name + ' 설정', body, width: 420,
      footer: [
        h('button', { class: 'btn', onclick: () => m.close() }, '취소'),
        h('button', { class: 'btn primary', onclick: () => { chart.drawings.update(d.id, (x) => { x.style = work.style; x.text = work.text; x.points = work.points; if (work.levels) x.levels = work.levels; }); m.close(); } }, '확인'),
      ],
    });
  }
  function toLocalInput(t) { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }

  /* ======================= 심볼 검색 ======================= */
  function openSymbolSearch(initial = '') {
    if (modalStack.length) return;
    const input = h('input', { class: 'search-input', placeholder: '심볼, 이름 검색 (예: BTC, 비트코인, ETHUSDT)', value: initial });
    const list = h('div', { class: 'sym-list' });
    let exFilter = null;
    const exTabs = h('div', { class: 'ex-tabs' });
    const exList = [[null, '전체'], ...Object.keys(feed.feeds).map((k) => [k, k === 'UPBIT' ? '업비트 (원화)' : k === 'BINANCE' ? '바이낸스' : k])];
    exList.forEach(([k, label]) => exTabs.append(h('button', { class: 'ex-tab' + (k === exFilter ? ' active' : ''), onclick: (e) => { exFilter = k; exTabs.querySelectorAll('.ex-tab').forEach((b) => b.classList.remove('active')); e.currentTarget.classList.add('active'); search(); input.focus(); } }, label)));
    const body = h('div', null, h('div', { class: 'search-wrap' }, h('span', { html: I.search }), input), feed.live ? exTabs : null, list);
    const m = modal({ title: '심볼 검색', body, width: 620, cls: 'modal-search' });
    let items = [], sel = 0, seq = 0;
    const render = () => {
      list.innerHTML = '';
      if (!items.length) { list.append(h('div', { class: 'empty' }, '검색 결과가 없습니다')); return; }
      items.forEach((s, i) => {
        const inWatch = state.watchlist.includes(s.id);
        const row = h('div', { class: 'sym-row' + (i === sel ? ' sel' : '') },
          h('span', { class: 'sr-sym' }, s.short),
          h('span', { class: 'sr-desc' }, s.desc || ''),
          h('span', { class: 'sr-type' }, s.type || ''),
          h('span', { class: 'sr-ex ex-' + s.exchange }, s.exchange),
          h('button', { class: 'sr-star' + (inWatch ? ' on' : ''), title: '관심목록', html: I.star, onclick: (e) => { e.stopPropagation(); inWatch ? removeFromWatch(s.id) : addToWatch(s.id); render(); } }));
        row.onclick = () => { m.close(); loadChart(s.id, state.interval); };
        list.append(row);
      });
      const r = list.children[sel]; r && r.scrollIntoView && r.scrollIntoView({ block: 'nearest' });
    };
    const search = async () => {
      const my = ++seq;
      list.classList.add('loading');
      try { const r = await feed.searchSymbols(input.value, exFilter); if (my !== seq) return; items = r; sel = 0; render(); }
      catch (e) { list.innerHTML = ''; list.append(h('div', { class: 'empty' }, '심볼 목록을 불러오지 못했습니다')); }
      list.classList.remove('loading');
    };
    let deb; input.oninput = () => { clearTimeout(deb); deb = setTimeout(search, 120); };
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter') {
        const s = items[sel] || (input.value.trim() ? { id: feed.normalize(input.value.trim().toUpperCase()) } : null);
        if (s) { m.close(); loadChart(s.id, state.interval); }
      } else if (e.key === 'Escape') m.close();
    };
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
    search();
  }

  /* ======================= 지표 ======================= */
  function openIndicatorDialog() {
    const input = h('input', { class: 'search-input', placeholder: '지표 검색' });
    const list = h('div', { class: 'ind-list' });
    const body = h('div', null, h('div', { class: 'search-wrap' }, h('span', { html: I.search }), input), list);
    const m = modal({ title: '지표', body, width: 560, cls: 'modal-search' });
    const render = () => {
      const q = input.value.trim().toLowerCase();
      list.innerHTML = '';
      const groups = {};
      TV.Indicators.list.filter((d) => !q || d.name.toLowerCase().includes(q) || d.short.toLowerCase().includes(q)).forEach((d) => (groups[d.group] = groups[d.group] || []).push(d));
      Object.keys(groups).forEach((g) => {
        list.append(h('div', { class: 'ind-group' }, g));
        groups[g].forEach((d) => {
          const cnt = chart.indicators.filter((i) => i.type === d.type).length;
          list.append(h('div', { class: 'ind-row', onclick: () => { chart.addIndicator(d.type); toast(`${d.name} 추가됨`); render(); } },
            h('span', null, d.name), h('span', { class: 'ind-tag' }, d.overlay ? '차트 위' : '별도 패널'), cnt ? h('span', { class: 'ind-cnt' }, cnt) : null));
        });
      });
      if (!list.children.length) list.append(h('div', { class: 'empty' }, '결과가 없습니다'));
    };
    input.oninput = render;
    input.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') m.close(); };
    render(); setTimeout(() => input.focus(), 0);
  }
  function openIndicatorSettings(ind) {
    const def = TV.Indicators.get(ind.type);
    const orig = JSON.parse(JSON.stringify({ inputs: ind.inputs, styles: ind.styles }));
    const work = JSON.parse(JSON.stringify(orig));
    const apply = () => chart.updateIndicator(ind.id, { inputs: work.inputs, styles: work.styles });
    const tabs = h('div', { class: 'tabs' });
    const pIn = h('div', { class: 'tab-page form' }), pSt = h('div', { class: 'tab-page form' });
    const show = (k) => { pIn.hidden = k !== 'in'; pSt.hidden = k !== 'st'; tabs.children[0].classList.toggle('active', k === 'in'); tabs.children[1].classList.toggle('active', k === 'st'); };
    tabs.append(h('button', { class: 'tab', onclick: () => show('in') }, '입력'), h('button', { class: 'tab', onclick: () => show('st') }, '스타일'));
    const buildInputs = () => {
      pIn.innerHTML = '';
      if (!def.inputs.length) pIn.append(h('div', { class: 'empty' }, '설정할 입력값이 없습니다'));
      def.inputs.forEach((inp) => {
        let el;
        if (inp.type === 'select') { el = h('select', null, ...inp.options.map((o) => h('option', { value: o, selected: work.inputs[inp.key] === o }, o))); el.onchange = () => { work.inputs[inp.key] = el.value; apply(); }; }
        else if (inp.type === 'bool') el = checkbox(work.inputs[inp.key], (v) => { work.inputs[inp.key] = v; apply(); });
        else { el = h('input', { type: 'number', step: inp.step || 1, min: inp.min != null ? inp.min : null, value: work.inputs[inp.key] }); el.oninput = () => { const v = +el.value; if (isFinite(v) && el.value !== '') { work.inputs[inp.key] = inp.min != null ? Math.max(inp.min, v) : v; apply(); } }; }
        pIn.append(field(inp.label, el));
      });
    };
    const buildStyles = () => {
      pSt.innerHTML = '';
      def.plots.forEach((pl) => {
        const s = work.styles[pl.key];
        const ws = h('select', null, ...[1, 2, 3, 4].map((w) => h('option', { value: w, selected: s.width === w }, w + 'px')));
        ws.onchange = () => { s.width = +ws.value; apply(); };
        pSt.append(h('div', { class: 'f-row' }, checkbox(s.visible, (v) => { s.visible = v; apply(); }), h('span', { class: 'f-label' }, pl.label), colorInput(s.color, (c) => { s.color = c; apply(); }), pl.type ? null : ws));
      });
    };
    buildInputs(); buildStyles(); show('in');
    let ok = false;
    const m = modal({
      title: def.name, body: h('div', null, tabs, pIn, pSt), width: 400,
      onClose: () => { if (!ok) chart.updateIndicator(ind.id, orig); },
      footer: [
        h('button', { class: 'btn', style: { marginRight: 'auto' }, onclick: () => { work.inputs = TV.Indicators.defaultInputs(def); work.styles = TV.Indicators.defaultStyles(def); apply(); buildInputs(); buildStyles(); } }, '기본값'),
        h('button', { class: 'btn', onclick: () => m.close() }, '취소'),
        h('button', { class: 'btn primary', onclick: () => { ok = true; m.close(); } }, '확인'),
      ],
    });
  }
  function saveIndicators() { state.indicators = chart.indicators.map((i) => ({ type: i.type, inputs: i.inputs, styles: i.styles, visible: i.visible })); saveState(); }

  /* ======================= 설정 ======================= */
  function openSettings() {
    const s = chart.settings, work = Object.assign({}, s);
    const f = h('div', { class: 'form' });
    f.append(h('div', { class: 'f-sub' }, '캔들'),
      field('상승 몸통', colorInput(work.upColor, (c) => (work.upColor = c))), field('하락 몸통', colorInput(work.downColor, (c) => (work.downColor = c))),
      field('상승 꼬리', colorInput(work.wickUp, (c) => (work.wickUp = c))), field('하락 꼬리', colorInput(work.wickDown, (c) => (work.wickDown = c))),
      h('div', { class: 'f-sub' }, '화면'),
      field('그리드 표시', checkbox(work.grid, (v) => (work.grid = v))), field('워터마크 (심볼) 표시', checkbox(work.watermark, (v) => (work.watermark = v))),
      field('현재가 라인', checkbox(work.priceLine, (v) => (work.priceLine = v))), field('봉 마감 카운트다운', checkbox(work.countdown, (v) => (work.countdown = v))),
      field('지표 값 라벨 (가격축)', checkbox(work.indicatorLabels, (v) => (work.indicatorLabels = v))));
    const rm = h('input', { type: 'number', min: 0, max: 100, value: work.rightMargin }); rm.oninput = () => (work.rightMargin = Math.max(0, +rm.value || 0));
    f.append(field('오른쪽 여백 (봉)', rm));
    f.append(h('div', { class: 'f-sub' }, '데이터'), h('div', { class: 'f-row' }, h('button', { class: 'btn danger', onclick: () => { if (confirm('저장된 드로잉, 지표, 관심목록, 알림을 모두 초기화할까요?')) { Object.keys(localStorage).filter((k) => k.startsWith('tc_')).forEach((k) => localStorage.removeItem(k)); location.reload(); } } }, '모든 저장 데이터 초기화')));
    const m = modal({
      title: '차트 설정', body: f, width: 420,
      footer: [
        h('button', { class: 'btn', style: { marginRight: 'auto' }, onclick: () => { state.settings = {}; saveState(); location.reload(); } }, '기본값'),
        h('button', { class: 'btn', onclick: () => m.close() }, '취소'),
        h('button', { class: 'btn primary', onclick: () => { Object.assign(chart.settings, work); state.settings = work; saveState(); chart._recalc(); chart.invalidate(); m.close(); } }, '확인'),
      ],
    });
  }

  /* ======================= 알림 ======================= */
  function openAlertDialog(price) {
    const last = chart.bars.length ? chart.bars[chart.bars.length - 1].close : 0;
    const pi = h('input', { type: 'number', step: 'any', value: +(price || last).toFixed(chart.precision) });
    const note = h('input', { type: 'text', placeholder: '메시지 (선택)' });
    const m = modal({
      title: `${feed.short(state.symbol)} 가격 알림`, width: 380,
      body: h('div', { class: 'form' }, field('조건', h('span', null, '가격이 다음 값을 교차할 때')), field('가격', pi), field('메시지', note),
        h('div', { class: 'hint' }, '알림은 이 브라우저 탭이 열려 있을 때 동작합니다.')),
      footer: [h('button', { class: 'btn', onclick: () => m.close() }, '취소'), h('button', { class: 'btn primary', onclick: () => { const p = +pi.value; if (!isFinite(p) || p <= 0) return; addAlert(p, note.value); m.close(); } }, '만들기')],
    });
    setTimeout(() => pi.focus(), 0);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  }
  function addAlert(price, note) {
    state.alerts.push({ id: 'a' + Date.now(), symbol: state.symbol, price, note: note || '', active: true, created: Date.now() });
    saveState(); syncAlerts(); toast(`알림 생성: ${state.symbol} ${chart.fmtPrice(price)}`);
  }
  function syncAlerts() { chart.alerts = state.alerts.filter((a) => a.symbol === state.symbol); chart.invalidate(); if (state.panel === 'alerts') renderSidebar(); }
  function checkAlerts(symbol, price) {
    const prev = app.lastPrice[symbol]; app.lastPrice[symbol] = price;
    if (prev == null) return;
    let changed = false;
    state.alerts.forEach((a) => {
      if (!a.active || a.symbol !== symbol) return;
      if ((prev < a.price && price >= a.price) || (prev > a.price && price <= a.price)) {
        a.active = false; a.firedAt = Date.now(); changed = true;
        const msg = `🔔 ${symbol} 가격 ${price >= a.price ? '상향' : '하향'} 돌파: ${a.price}${a.note ? ' — ' + a.note : ''}`;
        toast(msg, 'alert', 8000); beep();
        try { if ('Notification' in window && Notification.permission === 'granted') new Notification('가격 알림', { body: msg }); } catch (_) { /* noop */ }
      }
    });
    if (changed) { saveState(); syncAlerts(); }
  }
  function beep() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach((t) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.15, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.15); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.16); });
    } catch (_) { /* noop */ }
  }

  /* ======================= 사이드바 ======================= */
  const PANELS = [['watch', '관심목록', 'list'], ['alerts', '알림', 'bell'], ['tree', '객체 트리', 'layout']];
  function buildRightStrip() {
    const s = $('#rightstrip'); s.innerHTML = '';
    PANELS.forEach(([k, label, icon]) => s.append(h('button', { class: 'rs-btn' + (state.sidebar && state.panel === k ? ' active' : ''), title: label, html: I[icon], onclick: () => {
      if (state.sidebar && state.panel === k) state.sidebar = false; else { state.sidebar = true; state.panel = k; }
      saveState(); buildRightStrip(); renderSidebar();
    } })));
  }
  function renderSidebar() {
    const sb = $('#sidebar');
    sb.hidden = !state.sidebar;
    if (!state.sidebar) return;
    sb.innerHTML = '';
    if (state.panel === 'watch') renderWatch(sb);
    else if (state.panel === 'alerts') renderAlerts(sb);
    else renderTree(sb);
  }
  function fmtP(v, sym, ref) {
    if (!isFinite(v)) return '—';
    const d = feed.precisionFor(sym, ref != null ? ref : v);
    return Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : v.toFixed(d);
  }
  function symLabel(sym) {
    const { ex, s } = feed.parse(sym);
    if (ex === 'UPBIT' && s.includes('-')) { const [q, b] = s.split('-'); return [b, h('small', { class: 'wl-q' }, '/' + q)]; }
    return [s];
  }
  function renderWatch(sb) {
    sb.append(h('div', { class: 'sb-head' }, h('span', { class: 'sb-title' }, '관심목록'), h('button', { class: 'icon-btn', title: '심볼 추가', html: I.plus, onclick: () => openSymbolSearch() })));
    const tbl = h('div', { class: 'wl' });
    tbl.append(h('div', { class: 'wl-row wl-headrow' }, h('span', null, '심볼'), h('span', null, '현재가'), h('span', { class: 'wl-ch' }, '변동'), h('span', null, '변동%')));
    state.watchlist.forEach((sym) => {
      const row = h('div', { class: 'wl-row' + (sym === state.symbol ? ' cur' : ''), 'data-sym': sym, onclick: () => loadChart(sym, state.interval) },
        h('span', { class: 'wl-sym', title: sym }, h('i', { class: 'wl-ex ex-' + feed.exchangeOf(sym) }, feed.exchangeOf(sym)[0]), ...symLabel(sym)), h('span', { class: 'wl-last' }), h('span', { class: 'wl-ch' }), h('span', { class: 'wl-pct' }),
        h('button', { class: 'wl-del', title: '제거', html: I.close, onclick: (e) => { e.stopPropagation(); removeFromWatch(sym); } }));
      tbl.append(row);
      updateWatchRow(sym, row);
    });
    sb.append(tbl);
    const det = h('div', { class: 'sb-detail', id: 'sb-detail' });
    sb.append(det); updateDetail();
  }
  function updateWatchRow(sym, row) {
    row = row || document.querySelector(`.wl-row[data-sym="${sym}"]`); if (!row) return;
    const t = app.tickers[sym]; if (!t) return;
    const ch = t.last - t.open, pct = t.open ? (ch / t.open) * 100 : 0, cls = ch >= 0 ? 'up' : 'down';
    const last = row.querySelector('.wl-last'), prev = +last.dataset.v;
    last.textContent = fmtP(t.last, sym); last.dataset.v = t.last;
    if (prev && prev !== t.last) { row.classList.remove('flash-up', 'flash-down'); void row.offsetWidth; row.classList.add(t.last > prev ? 'flash-up' : 'flash-down'); }
    const c = row.querySelector('.wl-ch'), p = row.querySelector('.wl-pct');
    c.textContent = (ch >= 0 ? '+' : '') + fmtP(ch, sym, t.last); p.textContent = (ch >= 0 ? '+' : '') + pct.toFixed(2) + '%';
    c.className = 'wl-ch ' + cls; p.className = 'wl-pct ' + cls; row.title = `${sym}  ${c.textContent} (${p.textContent})`;
  }
  function updateDetail() {
    const det = $('#sb-detail'); if (!det || !feed) return;
    const sym = state.symbol, t = app.tickers[sym];
    const bar = chart.bars[chart.bars.length - 1];
    const last = bar ? bar.close : t ? t.last : NaN;
    const open = t ? t.open : chart.bars.length ? chart.bars[Math.max(0, chart.bars.length - 25)].open : NaN;
    const ch = last - open, pct = (ch / open) * 100, cls = ch >= 0 ? 'up' : 'down';
    const sp = feed.quoteOf(sym);
    det.innerHTML = '';
    det.append(
      h('div', { class: 'dt-sym' }, h('b', null, feed.short(sym)), h('span', { class: 'dt-ex' }, feed.exchangeOf(sym))),
      h('div', { class: 'dt-desc' }, chart.description || (sp.quote ? `${sp.base} / ${sp.quote}` : '')),
      h('div', { class: 'dt-price' }, h('span', { class: 'dt-last' }, fmtP(last, sym)), h('span', { class: 'dt-q' }, sp.quote || ''),
        h('span', { class: 'dt-ch ' + cls }, `${ch >= 0 ? '+' : ''}${fmtP(ch, sym, last)}  ${ch >= 0 ? '+' : ''}${isFinite(pct) ? pct.toFixed(2) : '0.00'}%`)),
      h('div', { class: 'dt-grid' },
        h('span', null, '24h 고가'), h('b', null, t ? fmtP(t.high, sym) : '—'),
        h('span', null, '24h 저가'), h('b', null, t ? fmtP(t.low, sym) : '—'),
        h('span', null, '24h 거래량'), h('b', null, t && t.volume ? TV.fmt.volume(t.volume) : '—'),
        h('span', null, '24h 거래대금'), h('b', null, t && t.quoteVolume ? TV.fmt.volume(t.quoteVolume) : '—')),
    );
  }
  function addToWatch(sym) { if (state.watchlist.includes(sym)) { toast(`${feed.short(sym)}은(는) 이미 관심목록에 있습니다`); return; } state.watchlist.push(sym); saveState(); startTickers(); renderSidebar(); toast(`${feed.short(sym)} 관심목록에 추가`); }
  function removeFromWatch(sym) { state.watchlist = state.watchlist.filter((s) => s !== sym); saveState(); startTickers(); renderSidebar(); }
  function startTickers() {
    if (app.unsubTick) app.unsubTick();
    const syms = Array.from(new Set([...state.watchlist, state.symbol, ...state.alerts.filter((a) => a.active).map((a) => a.symbol)]));
    feed.getTickers(syms).then((arr) => arr.forEach((t) => { app.tickers[t.symbol] = t; updateWatchRow(t.symbol); })).then(updateDetail).catch(() => {});
    app.unsubTick = feed.subscribeTickers(syms, (t) => {
      app.tickers[t.symbol] = t; updateWatchRow(t.symbol);
      if (t.symbol !== state.symbol) checkAlerts(t.symbol, t.last); else updateDetail();
    });
  }
  function renderAlerts(sb) {
    sb.append(h('div', { class: 'sb-head' }, h('span', { class: 'sb-title' }, '알림'), h('button', { class: 'icon-btn', title: '알림 추가', html: I.plus, onclick: () => openAlertDialog() })));
    const list = h('div', { class: 'al-list' });
    if (!state.alerts.length) list.append(h('div', { class: 'empty' }, '알림이 없습니다. 차트를 우클릭하거나 상단의 "알림" 버튼으로 만드세요.'));
    state.alerts.slice().reverse().forEach((a) => list.append(h('div', { class: 'al-row' + (a.active ? '' : ' fired'), onclick: () => a.symbol !== state.symbol && loadChart(a.symbol, state.interval) },
      h('div', null, h('b', null, a.symbol), ' ', h('span', null, `가격 교차 ${a.price}`)),
      h('div', { class: 'al-sub' }, a.active ? '활성' : `발동됨 ${a.firedAt ? new Date(a.firedAt).toLocaleString() : ''}`, a.note ? ' · ' + a.note : ''),
      h('div', { class: 'al-btns' },
        !a.active ? h('button', { class: 'btn small', onclick: (e) => { e.stopPropagation(); a.active = true; saveState(); syncAlerts(); renderSidebar(); } }, '재활성') : null,
        h('button', { class: 'icon-btn', html: I.trash, title: '삭제', onclick: (e) => { e.stopPropagation(); state.alerts = state.alerts.filter((x) => x !== a); saveState(); syncAlerts(); renderSidebar(); } })))));
    sb.append(list);
  }
  function renderTree(sb) {
    sb.append(h('div', { class: 'sb-head' }, h('span', { class: 'sb-title' }, '객체 트리')));
    const list = h('div', { class: 'tree' });
    list.append(h('div', { class: 'tree-group' }, '지표'));
    if (!chart.indicators.length) list.append(h('div', { class: 'empty small' }, '없음'));
    chart.indicators.forEach((ind) => list.append(h('div', { class: 'tree-row' }, h('span', { html: I.fx, class: 'tr-ic' }), h('span', { class: 'tr-name' }, TV.Indicators.title(ind)),
      h('button', { class: 'icon-btn', html: ind.visible ? I.eye : I.eyeOff, onclick: () => chart.updateIndicator(ind.id, { visible: !ind.visible }) }),
      h('button', { class: 'icon-btn', html: I.gear, onclick: () => openIndicatorSettings(ind) }),
      h('button', { class: 'icon-btn', html: I.trash, onclick: () => chart.removeIndicator(ind.id) }))));
    list.append(h('div', { class: 'tree-group' }, `드로잉 (${chart.drawings.list.length})`));
    if (!chart.drawings.list.length) list.append(h('div', { class: 'empty small' }, '없음'));
    chart.drawings.list.slice().reverse().forEach((d) => list.append(h('div', { class: 'tree-row' + (d.id === chart.drawings.selectedId ? ' sel' : ''), onclick: () => { chart.drawings.select(d.id); chart.scrollToTime(d.points[0].t); } },
      h('span', { html: I[d.type] || '', class: 'tr-ic' }), h('span', { class: 'tr-name' }, TV.TOOLS[d.type].name + (d.text ? ` "${d.text.slice(0, 16)}"` : '')),
      h('button', { class: 'icon-btn', html: d.hidden ? I.eyeOff : I.eye, onclick: (e) => { e.stopPropagation(); chart.drawings.update(d.id, (x) => (x.hidden = !x.hidden)); } }),
      h('button', { class: 'icon-btn', html: d.locked ? I.lock : I.unlock, onclick: (e) => { e.stopPropagation(); chart.drawings.update(d.id, (x) => (x.locked = !x.locked)); } }),
      h('button', { class: 'icon-btn', html: I.trash, onclick: (e) => { e.stopPropagation(); chart.drawings.remove(d.id); } }))));
    sb.append(list);
  }

  /* ======================= 하단 바 ======================= */
  const RANGES = [
    { label: '1일', iv: '1m', ms: 86400e3 }, { label: '5일', iv: '5m', ms: 5 * 86400e3 }, { label: '1개월', iv: '30m', ms: 30 * 86400e3 },
    { label: '3개월', iv: '1h', ms: 91 * 86400e3 }, { label: '6개월', iv: '2h', ms: 182 * 86400e3 }, { label: 'YTD', iv: '1d', ytd: true },
    { label: '1년', iv: '1d', ms: 365 * 86400e3 }, { label: '5년', iv: '1w', ms: 5 * 365 * 86400e3 }, { label: '전체', iv: '1M', all: true },
  ];
  function buildBottombar() {
    const b = $('#bottombar'); b.innerHTML = '';
    RANGES.forEach((r) => b.append(h('button', { class: 'bb-btn', onclick: () => applyRange(r) }, r.label)));
    b.append(h('div', { class: 'tb-sep' }), h('button', { class: 'bb-btn icon', title: '날짜로 이동', html: I.calendar, onclick: openGotoDate }));
    b.append(h('div', { class: 'grow' }), h('span', { id: 'clock', class: 'clock' }), h('div', { class: 'tb-sep' }),
      h('button', { class: 'bb-btn', id: 'bb-log', title: '로그 스케일', onclick: () => { chart.setLog(!chart.mainPane.scale.log); refreshScaleBtns(); } }, 'log'),
      h('button', { class: 'bb-btn', id: 'bb-auto', title: '자동 스케일', onclick: () => { chart.setAuto(!chart.mainPane.scale.auto); refreshScaleBtns(); } }, 'auto'));
    refreshScaleBtns();
  }
  function refreshScaleBtns() { $('#bb-log').classList.toggle('active', chart.mainPane.scale.log); $('#bb-auto').classList.toggle('active', chart.mainPane.scale.auto); }
  async function applyRange(r) {
    if (state.interval !== r.iv) await loadChart(state.symbol, r.iv);
    const now = Date.now();
    let from;
    if (r.ytd) from = new Date(new Date().getFullYear(), 0, 1).getTime();
    else if (r.all) from = 0; else from = now - r.ms;
    if (!r.all) await ensureHistory(from);
    else await ensureHistory(0, 5);
    const first = chart.bars.length ? chart.bars[0].time : now;
    chart.fitTimeRange(Math.max(from, first), now);
  }
  async function ensureHistory(from, maxReq = 12) {
    for (let k = 0; k < maxReq && chart.bars.length && chart.bars[0].time > from && !app.histDone; k++) {
      // eslint-disable-next-line no-await-in-loop
      await loadMore();
    }
  }
  function openGotoDate() {
    const di = h('input', { type: 'datetime-local', value: toLocalInput(Date.now() - 7 * 86400e3) });
    const m = modal({ title: '날짜로 이동', width: 360, body: h('div', { class: 'form' }, field('날짜/시간', di)), footer: [h('button', { class: 'btn', onclick: () => m.close() }, '취소'), h('button', { class: 'btn primary', onclick: async () => { const t = new Date(di.value).getTime(); m.close(); if (!isFinite(t)) return; await ensureHistory(t - 50 * chart.interval, 20); chart.scrollToTime(t); } }, '이동')] });
  }
  function tickClock() {
    const d = new Date(), off = -d.getTimezoneOffset() / 60;
    const c = $('#clock'); if (c) c.textContent = `${d.toLocaleTimeString('ko-KR', { hour12: false })} (UTC${off >= 0 ? '+' : ''}${off})`;
    if (chart.settings.countdown) chart.invalidate();
  }

  /* ======================= 리플레이 ======================= */
  const replay = { active: false, full: null, idx: 0, timer: null, speed: 1 };
  function toggleReplay() { replay.active ? stopReplay() : startReplay(); }
  function startReplay() {
    if (!chart.bars.length) return;
    toast('차트에서 리플레이 시작 지점을 클릭하세요', 'info', 5000);
    chart.drawings.setTool(null);
    chart.canvas.classList.add('picking');
    chart.interceptClick = ({ index }) => {
      chart.canvas.classList.remove('picking');
      const n = chart.bars.length; index = Math.max(20, Math.min(n - 2, index));
      replay.active = true; replay.full = chart.bars.slice(); replay.idx = index;
      chart.setData(replay.full.slice(0, index + 1), true);
      chart.rightIndex = index + 15; chart.invalidate();
      $('#replay-btn').classList.add('active');
      renderReplayBar();
    };
  }
  function replayStep() {
    if (!replay.active) return;
    if (replay.idx >= replay.full.length - 1) { pauseReplay(); toast('리플레이: 마지막 봉에 도달했습니다'); return; }
    replay.idx++; chart.updateBar(replay.full[replay.idx]);
  }
  function playReplay() { pauseReplay(); replay.timer = setInterval(replayStep, 1000 / replay.speed); renderReplayBar(); }
  function pauseReplay() { clearInterval(replay.timer); replay.timer = null; renderReplayBar(); }
  function stopReplay() {
    chart.interceptClick = null; chart.canvas.classList.remove('picking');
    if (!replay.active) return;
    pauseReplay(); replay.active = false;
    $('#replay-bar').hidden = true; $('#replay-btn').classList.remove('active');
    loadChart(state.symbol, state.interval, { keepView: true });
  }
  function renderReplayBar() {
    const bar = $('#replay-bar');
    if (!replay.active) { bar.hidden = true; return; }
    bar.hidden = false; bar.innerHTML = '';
    const sp = h('select', { title: '속도' }, ...[0.5, 1, 2, 3, 5, 10].map((v) => h('option', { value: v, selected: replay.speed === v }, v + 'x')));
    sp.onchange = () => { replay.speed = +sp.value; if (replay.timer) playReplay(); };
    bar.append(
      h('span', { class: 'rp-title' }, '바 리플레이'),
      h('button', { class: 'ft-btn', title: replay.timer ? '일시정지' : '재생', html: replay.timer ? '<svg width="28" height="28" viewBox="0 0 28 28"><path d="M10 8v12M18 8v12" stroke="currentColor" stroke-width="2.5"/></svg>' : '<svg width="28" height="28" viewBox="0 0 28 28"><path d="M10 7l11 7-11 7z" fill="currentColor"/></svg>', onclick: () => (replay.timer ? pauseReplay() : playReplay()) }),
      h('button', { class: 'ft-btn', title: '한 봉 앞으로', html: '<svg width="28" height="28" viewBox="0 0 28 28"><path d="M8 8l8 6-8 6zM19 8v12" stroke="currentColor" fill="currentColor" stroke-width="1.5"/></svg>', onclick: replayStep }),
      sp,
      h('button', { class: 'ft-btn', title: '다른 시작 지점 선택', html: I.cross, onclick: () => { pauseReplay(); replay.active = false; chart.setData(replay.full, true); startReplay(); } }),
      h('button', { class: 'btn small', onclick: stopReplay }, '종료'),
    );
  }

  /* ======================= 데이터 로딩 ======================= */
  async function loadChart(symbol, ivKey, opt = {}) {
    if (replay.active && !opt.keepView) { pauseReplay(); replay.active = false; $('#replay-bar').hidden = true; $('#replay-btn').classList.remove('active'); }
    const my = ++app.token;
    if (app.unsubBars) { app.unsubBars(); app.unsubBars = null; }
    symbol = feed.normalize(symbol);
    const symChanged = symbol !== app.curId;
    app.curId = symbol;
    state.symbol = symbol; state.interval = ivKey; saveState();
    const iv = TV.intervalByKey(ivKey);
    chart.loading = true;
    chart.precisionFn = (p) => feed.precisionFor(symbol, p);
    chart.setSymbol({ symbol: feed.short(symbol), exchange: feed.exchangeOf(symbol), intervalKey: ivKey, intervalLabel: iv.label, intervalMs: iv.ms, description: symChanged ? '' : chart.description });
    if (symChanged) feed.searchSymbols(feed.short(symbol), feed.parse(symbol).ex).then((r) => { const m = r.find((s) => s.id === symbol); if (m && my === app.token) { chart.description = m.desc; chart.invalidate(); updateDetail(); } }).catch(() => {});
    $('#sym-label').textContent = feed.short(symbol);
    $('#sym-label').title = symbol;
    renderTfGroup();
    setConn(app.wsState);
    if (symChanged) { chart.drawings.load(store.get('drawings_' + symbol, null) || store.get('drawings_' + feed.short(symbol), [])); syncAlerts(); }
    app.histDone = false; app.histLoading = false;
    let bars;
    try { bars = await feed.getBars(symbol, ivKey, { limit: 1000 }); }
    catch (e) {
      if (my !== app.token) return;
      chart.loading = false; chart.setData([]);
      toast(`${feed.short(symbol)} 데이터를 불러오지 못했습니다 (${e.message})`, 'error');
      return;
    }
    if (my !== app.token) return;
    if (!bars.length) { toast(`${feed.short(symbol)}: 데이터가 없습니다`, 'error'); app.histDone = true; }
    chart.setData(bars, !!opt.keepView && !symChanged);
    if (bars.length) app.lastPrice[symbol] = bars[bars.length - 1].close;
    updateTitle(); updateDetail(); refreshScaleBtns();
    document.querySelectorAll('.wl-row').forEach((r) => r.classList.toggle('cur', r.dataset.sym === symbol));
    app.unsubBars = feed.subscribeBars(symbol, ivKey, (bar) => {
      if (my !== app.token || replay.active) return;
      chart.updateBar(bar);
      checkAlerts(symbol, bar.close);
      updateTitle(); updateDetail();
    }, (s) => my === app.token && setConn(s));
    if (symChanged) startTickers();
  }
  function updateTitle() {
    const b = chart.bars[chart.bars.length - 1];
    document.title = b ? `${feed.short(state.symbol)} ${chart.fmtPrice(b.close)} ▲▼ TradeChart`.replace('▲▼', b.close >= b.open ? '▲' : '▼') : 'TradeChart';
  }
  async function loadMore() {
    if (app.histLoading || app.histDone || replay.active || !chart.bars.length) return;
    app.histLoading = true;
    const my = app.token;
    try {
      const older = await feed.getBars(state.symbol, state.interval, { endTime: chart.bars[0].time - 1, limit: 1000 });
      if (my !== app.token) return;
      const added = chart.prependBars(older);
      if (!added) app.histDone = true;
    } catch (_) { app.histDone = true; }
    finally { if (my === app.token) app.histLoading = false; }
  }
  function setInterval_(k) { loadChart(state.symbol, k); }

  /* ======================= 컨텍스트 메뉴 ======================= */
  function onContext(ev) {
    const d = ev.drawing;
    if (d) {
      openMenu([
        { label: '설정…', icon: I.gear, onClick: () => openDrawingSettings(d) },
        TV.TOOLS[d.type].editText ? { label: '텍스트 편집', icon: I.pencil, onClick: () => editText(d) } : null,
        { label: '복제', icon: I.copy, hint: 'Ctrl+D', onClick: () => chart.drawings.clone(d.id) },
        { sep: true },
        { label: '맨 앞으로', onClick: () => chart.drawings.bringFront(d.id) },
        { label: '맨 뒤로', onClick: () => chart.drawings.sendBack(d.id) },
        { sep: true },
        { label: d.locked ? '잠금 해제' : '잠금', icon: d.locked ? I.unlock : I.lock, onClick: () => chart.drawings.update(d.id, (x) => (x.locked = !x.locked)) },
        { label: '숨기기', icon: I.eyeOff, onClick: () => chart.drawings.update(d.id, (x) => (x.hidden = true)) },
        { label: '삭제', icon: I.trash, hint: 'Del', onClick: () => chart.drawings.remove(d.id) },
      ], ev.clientX, ev.clientY);
      return;
    }
    const r = ev.region;
    if (r.type === 'price') {
      openMenu([
        { label: '자동 스케일', active: r.pane.scale.auto, onClick: () => { r.pane.scale.auto = !r.pane.scale.auto; chart.invalidate(); refreshScaleBtns(); } },
        r.pane.main ? { label: '로그 스케일', active: r.pane.scale.log, onClick: () => { chart.setLog(!r.pane.scale.log); refreshScaleBtns(); } } : null,
        { label: '스케일 초기화', onClick: () => { r.pane.scale.auto = true; chart.invalidate(); refreshScaleBtns(); } },
      ], ev.clientX, ev.clientY);
      return;
    }
    if (r.type !== 'plot') return;
    const p = ev.price, fp = chart.fmtPrice(p);
    const items = [];
    if (ev.main) {
      items.push(
        { label: `${fp}에 알림 추가`, icon: I.alarm, onClick: () => openAlertDialog(p) },
        { label: `${fp}에 수평선 그리기`, icon: I.hline, onClick: () => { const d2 = chart.drawings.create('hline', [{ t: ev.time, p }]); chart.drawings.add(d2); } },
        { label: `${fp}에 롱 포지션`, icon: I.long, onClick: () => { const d2 = chart.drawings.create('long', [{ t: ev.time, p }]); TV.TOOLS.long.init(d2, { t: ev.time, p }, chart); chart.drawings.add(d2); } },
        { sep: true });
    } else {
      const ind = chart.indicators.find((i) => i.paneId === r.pane.id);
      if (ind) items.push({ label: `${TV.Indicators.title(ind)} 설정…`, icon: I.gear, onClick: () => openIndicatorSettings(ind) }, { label: '지표 삭제', icon: I.trash, onClick: () => chart.removeIndicator(ind.id) }, { sep: true });
    }
    items.push(
      { label: '차트 초기화', hint: 'Alt+R', onClick: () => chart.resetView() },
      { label: '지표 추가…', icon: I.fx, onClick: openIndicatorDialog },
      { label: '스크린샷 저장', icon: I.camera, onClick: snapshot },
      { sep: true },
      { label: '모든 드로잉 삭제', icon: I.trash, disabled: !chart.drawings.list.length, onClick: () => chart.drawings.removeAll() },
      { label: '설정…', icon: I.gear, onClick: openSettings });
    openMenu(items, ev.clientX, ev.clientY);
  }

  /* ======================= 키보드 ======================= */
  let ivPop = null;
  function openIntervalPopup(ch) {
    if (ivPop) return;
    const inp = h('input', { value: ch, class: 'iv-input' });
    ivPop = h('div', { class: 'iv-pop' }, h('div', { class: 'iv-title' }, '시간 간격 변경'), inp, h('div', { class: 'iv-hint' }, '예: 5, 15, 60, 4h, 1D, 1W'));
    $('#chart-area').append(ivPop);
    const close = () => { const el = ivPop; ivPop = null; if (el) el.remove(); };
    inp.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      if (e.key === 'Enter') {
        const v = inp.value.trim().toUpperCase(); close();
        const m = v.match(/^(\d+)\s*([SMHDW]?)$/); if (!m) return;
        const n = +m[1], u = m[2] || 'M';
        const ms = n * { M: 60e3, H: 3600e3, D: 86400e3, W: 604800e3 }[u === 'S' ? 'M' : u];
        let best = TV.INTERVALS[0];
        TV.INTERVALS.forEach((iv) => { if (Math.abs(Math.log(iv.ms / ms)) < Math.abs(Math.log(best.ms / ms))) best = iv; });
        setInterval_(best.key);
      }
    };
    inp.onblur = close;
    inp.focus(); inp.setSelectionRange(1, 1);
  }
  const ALT_TOOLS = { KeyT: 'trendline', KeyH: 'hline', KeyJ: 'hray', KeyV: 'vline', KeyC: 'crossline', KeyF: 'fib', KeyB: 'brush', KeyX: 'text', KeyL: 'long', KeyM: 'datepricerange', KeyP: 'path', KeyN: 'channel' };
  function onKey(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'Escape') {
      if (modalStack.length) { modalStack[modalStack.length - 1].close(); return; }
      if (menuEl || pickerEl) { closeMenu(); closePicker(); return; }
      if (chart.interceptClick) { stopReplay(); return; }
      if (chart.drawings.placing && TV.TOOLS[chart.drawings.cur.type].n === Infinity) chart.drawings.finishPath();
      else if (chart.drawings.placing || chart.drawings.tool) chart.drawings.setTool(null);
      else chart.drawings.select(null);
      return;
    }
    if (modalStack.length) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && (k === 'z' || k === 'Z') && !e.shiftKey) { e.preventDefault(); chart.drawings.undo(); return; }
    if (ctrl && (k === 'y' || ((k === 'z' || k === 'Z') && e.shiftKey))) { e.preventDefault(); chart.drawings.redo(); return; }
    if (ctrl && (k === 'd' || k === 'D')) { const s = chart.drawings.selected; if (s) { e.preventDefault(); chart.drawings.clone(s.id); } return; }
    if (ctrl && (k === 'k' || k === 'K')) { e.preventDefault(); openSymbolSearch(); return; }
    if ((k === 'Delete' || k === 'Backspace') && chart.drawings.selected) { e.preventDefault(); chart.drawings.remove(chart.drawings.selectedId); return; }
    if (k === 'Enter' && chart.drawings.placing) { chart.drawings.finishPath(); return; }
    if (e.altKey && !ctrl) {
      if (e.code === 'KeyR' && e.shiftKey) { e.preventDefault(); chart.drawings.setTool('rect'); return; }
      if (e.code === 'KeyR') { e.preventDefault(); chart.resetView(); return; }
      if (e.code === 'KeyA') { e.preventDefault(); openAlertDialog(); return; }
      if (e.code === 'KeyS') { e.preventDefault(); snapshot(); return; }
      if (ALT_TOOLS[e.code]) { e.preventDefault(); chart.drawings.setTool(ALT_TOOLS[e.code]); return; }
      return;
    }
    if (ctrl) return;
    if (k === 'ArrowLeft') { chart.scrollBars(-Math.max(1, 30 / chart.spacing)); e.preventDefault(); return; }
    if (k === 'ArrowRight') { chart.scrollBars(Math.max(1, 30 / chart.spacing)); e.preventDefault(); return; }
    if (k === 'ArrowUp') { chart.zoomAt(chart.plotW, 1.15); e.preventDefault(); return; }
    if (k === 'ArrowDown') { chart.zoomAt(chart.plotW, 1 / 1.15); e.preventDefault(); return; }
    if (k === '/' ) { e.preventDefault(); openIndicatorDialog(); return; }
    if (/^[0-9]$/.test(k)) { e.preventDefault(); openIntervalPopup(k); return; }
    if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); openSymbolSearch(k.toUpperCase()); }
  }

  /* ======================= 초기화 ======================= */
  async function init() {
    document.body.className = 'theme-' + state.theme;
    chart = new TV.Chart($('#chart'), { theme: state.theme, settings: state.settings });
    chart.chartType = state.chartType;
    window.chart = chart;
    buildTopbar(); buildDrawbar(); buildBottombar(); buildRightStrip();

    chart.on('toolChanged', refreshDrawbar);
    chart.on('selectionChanged', () => { refreshFloatTb(); if (state.panel === 'tree') renderSidebar(); });
    chart.on('drawingsChanged', () => { if (app.curId) store.set('drawings_' + app.curId, chart.drawings.toJSON()); refreshFloatTb(); if (state.panel === 'tree') renderSidebar(); });
    chart.on('indicatorsChanged', () => { saveIndicators(); if (state.panel === 'tree') renderSidebar(); });
    chart.on('indicatorSettings', openIndicatorSettings);
    chart.on('editText', editText);
    chart.on('drawingSettings', openDrawingSettings);
    chart.on('contextmenu', onContext);
    chart.on('needHistory', loadMore);
    chart.on('scaleChanged', refreshScaleBtns);
    chart.on('pointerdown', () => { closeMenu(); closePicker(); });

    // 지표 복원
    const inds = state.indicators || [{ type: 'vol' }, { type: 'ema', inputs: { length: 20 } }, { type: 'ema', inputs: { length: 50 }, styles: { ma: { color: '#e91e63' } } }];
    inds.forEach((i) => chart.addIndicator(i.type, i.inputs, i.styles, { visible: i.visible }));
    document.addEventListener('keydown', onKey);

    chart.loading = true; chart.invalidate();
    $('#conn').className = 'conn wait'; $('#conn').innerHTML = '<i></i>연결 중…';
    const cands = { UPBIT: new TV.UpbitFeed(), BINANCE: new TV.BinanceFeed() };
    const okMap = {};
    await Promise.all(Object.entries(cands).map(async ([k, f]) => { okMap[k] = await f.init(); }));
    const live = {};
    Object.keys(cands).forEach((k) => { if (okMap[k]) live[k] = cands[k]; else app.failed.push(k); });
    feed = new TV.MultiFeed(live, Object.keys(live).length ? null : new TV.DemoFeed());
    if (!feed.live) toast('거래소(Binance, Upbit)에 연결할 수 없어 데모 데이터로 실행합니다. 인터넷 연결을 확인한 뒤 우측 상단 상태 표시를 눌러 재연결하세요.', 'error', 9000);
    else if (app.failed.length) toast(`${app.failed.join(', ')} 연결 실패 — ${feed.name} 실시간 데이터로 실행합니다`, 'info', 6000);
    // 저장된 심볼을 "거래소:심볼" 형식으로 변환
    state.symbol = feed.normalize(state.symbol);
    state.watchlist = Array.from(new Set(state.watchlist.map((x) => feed.normalize(x))));
    state.alerts.forEach((a) => (a.symbol = feed.normalize(a.symbol)));
    if (feed.live && !feed.feeds[feed.parse(state.symbol).ex]) state.symbol = feed.feeds.UPBIT ? 'UPBIT:KRW-BTC' : 'BINANCE:BTCUSDT';
    if (!feed.live && feed.parse(state.symbol).ex === 'UPBIT') state.symbol = 'BINANCE:BTCUSDT';
    saveState();
    setConn('');
    window.feed = feed;
    renderSidebar();
    await loadChart(state.symbol, state.interval);
    startTickers();
    tickClock(); setInterval(tickClock, 1000);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
