/* 캔버스 차트 엔진: 캔들/라인/영역, 다중 패널, 가격·시간 축, 크로스헤어, 줌/스크롤 */
(function () {
  'use strict';
  const TV = (window.TV = window.TV || {});
  TV.FONT = '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, "Malgun Gothic", sans-serif';

  TV.themes = {
    dark: {
      name: 'dark', bg: '#131722', grid: 'rgba(42,46,57,0.6)', text: '#b2b5be', border: '#2a2e39',
      crosshair: '#9598a1', labelBg: '#363a45', labelText: '#d1d4dc', watermark: 'rgba(178,181,190,0.06)',
      handleFill: '#131722', handleStroke: '#2962ff', selBand: 'rgba(41,98,255,0.22)', level: 'rgba(120,123,134,0.6)',
      line: '#2962ff', areaTop: 'rgba(41,98,255,0.32)', areaBottom: 'rgba(41,98,255,0.02)',
    },
    light: {
      name: 'light', bg: '#ffffff', grid: 'rgba(240,243,250,1)', text: '#131722', border: '#e0e3eb',
      crosshair: '#9598a1', labelBg: '#131722', labelText: '#ffffff', watermark: 'rgba(19,23,34,0.05)',
      handleFill: '#ffffff', handleStroke: '#2962ff', selBand: 'rgba(41,98,255,0.18)', level: 'rgba(120,123,134,0.6)',
      line: '#2962ff', areaTop: 'rgba(41,98,255,0.28)', areaBottom: 'rgba(41,98,255,0.02)',
    },
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pad2 = (n) => String(n).padStart(2, '0');
  const DAYS = '일월화수목금토';

  TV.fmt = {
    volume(v) {
      if (!isFinite(v)) return '—';
      const a = Math.abs(v);
      if (a >= 1e12) return (v / 1e12).toFixed(2) + 'T';
      if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
      if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
      if (a >= 1e3) return (v / 1e3).toFixed(2) + 'K';
      return v.toFixed(a < 10 ? 2 : 0);
    },
    precisionFor(p) {
      p = Math.abs(p);
      if (!p || !isFinite(p)) return 2;
      if (p >= 1000) return 2; if (p >= 10) return 2; if (p >= 1) return 4;
      if (p >= 0.1) return 5; if (p >= 0.01) return 6; if (p >= 0.0001) return 7; return 8;
    },
    time(t, withTime) {
      const d = new Date(t);
      const s = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} (${DAYS[d.getDay()]})`;
      return withTime ? `${s} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : s;
    },
  };

  function niceStep(raw) {
    const mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function heikin(b) {
    const o = new Array(b.length);
    for (let i = 0; i < b.length; i++) {
      const x = b[i], c = (x.open + x.high + x.low + x.close) / 4;
      const op = i ? (o[i - 1].open + o[i - 1].close) / 2 : (x.open + x.close) / 2;
      o[i] = { time: x.time, open: op, close: c, high: Math.max(x.high, op, c), low: Math.min(x.low, op, c), volume: x.volume };
    }
    return o;
  }

  class Chart {
    constructor(container, opts = {}) {
      this.container = container;
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'chart-canvas';
      container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.legendLayer = document.createElement('div');
      this.legendLayer.className = 'legend-layer';
      container.appendChild(this.legendLayer);
      this.listeners = {};
      this.settings = Object.assign({
        upColor: '#089981', downColor: '#f23645', wickUp: '#089981', wickDown: '#f23645', borderVisible: true,
        grid: true, watermark: true, countdown: true, priceLine: true, indicatorLabels: true, rightMargin: 8,
      }, opts.settings || {});
      this.theme = TV.themes[opts.theme] || TV.themes.dark;
      this.bars = []; this.ha = null;
      this.symbol = ''; this.exchange = ''; this.intervalKey = ''; this.intervalLabel = ''; this.interval = 3600e3; this.description = '';
      this.precision = 2;
      this.chartType = 'candles';
      this.spacing = 8; this.rightIndex = 0;
      this.priceAxisW = 66; this.timeAxisH = 28;
      this.panes = []; this._pid = 0;
      this.indicators = [];
      this.alerts = [];
      this.crosshair = { visible: false, x: 0, y: 0, index: 0, pane: null };
      this.crosshairMode = 'cross';
      this.magnet = false;
      this.loading = false;
      this.drawings = new TV.DrawingManager(this);
      this._addPane(true);
      this._drag = null; this._pointers = new Map();
      this._bind();
      this._rebuildLegends();
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(container);
      this.resize();
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => { try { f(...a); } catch (e) { console.error(e); } }); }

    /* ---------- 좌표 변환 ---------- */
    get plotW() { return Math.max(10, this.width - this.priceAxisW); }
    get mainPane() { return this.panes[0]; }
    indexToX(i) { return this.plotW - (this.rightIndex - i) * this.spacing; }
    xToIndex(x) { return this.rightIndex - (this.plotW - x) / this.spacing; }
    indexToTime(i) {
      const b = this.bars, n = b.length;
      if (!n) return 0;
      if (i >= n - 1) return Math.round(b[n - 1].time + (i - (n - 1)) * this.interval);
      if (i <= 0) return Math.round(b[0].time + i * this.interval);
      const k = Math.floor(i), f = i - k;
      return f ? Math.round(b[k].time + f * (b[k + 1].time - b[k].time)) : b[k].time;
    }
    timeToIndex(t) {
      const b = this.bars, n = b.length;
      if (!n) return 0;
      if (t >= b[n - 1].time) return n - 1 + (t - b[n - 1].time) / this.interval;
      if (t <= b[0].time) return (t - b[0].time) / this.interval;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].time <= t) lo = m; else hi = m; }
      return lo + (t - b[lo].time) / (b[hi].time - b[lo].time);
    }
    timeToX(t) { return this.indexToX(this.timeToIndex(t)); }
    _tr(p, v) { return p.scale.log ? Math.log(Math.max(v, 1e-12)) : v; }
    _itr(p, t) { return p.scale.log ? Math.exp(t) : t; }
    priceToY(pane, v) { const s = pane.scale; return pane.top + ((s.tmax - this._tr(pane, v)) / (s.tmax - s.tmin || 1)) * pane.height; }
    yToPrice(pane, y) { const s = pane.scale; return this._itr(pane, s.tmax - ((y - pane.top) / pane.height) * (s.tmax - s.tmin)); }
    fmtPrice(v) { return isFinite(v) ? v.toFixed(this.precision) : '—'; }
    tickSize() { return Math.pow(10, -this.precision); }
    series() { return this.ha || this.bars; }

    pointFromPx(pos, useMagnet, raw) {
      const main = this.mainPane;
      let idx = raw ? this.xToIndex(pos.x) : Math.round(this.xToIndex(pos.x));
      let price = this.yToPrice(main, pos.y);
      const s = this.series();
      if (!raw && useMagnet && this.magnet && idx >= 0 && idx < s.length) {
        const b = s[idx]; let bd = Infinity;
        [b.open, b.high, b.low, b.close].forEach((v) => { const d = Math.abs(this.priceToY(main, v) - pos.y); if (d < bd) { bd = d; price = v; } });
      }
      return { t: this.indexToTime(idx), p: price };
    }

    /* ---------- 패널 ---------- */
    _addPane(main, weight) {
      const p = { id: main ? 'main' : 'p' + ++this._pid, main: !!main, weight: weight || (main ? 1 : 0.28), top: 0, height: 0, scale: { auto: true, log: false, tmin: 0, tmax: 1 }, ticks: [] };
      this.panes.push(p);
      return p;
    }
    _paneInds(pane) { return this.indicators.filter((i) => i.paneId === pane.id); }
    _layout() {
      const avail = Math.max(10, this.height - this.timeAxisH);
      const tot = this.panes.reduce((s, p) => s + p.weight, 0);
      let y = 0;
      this.panes.forEach((p, i) => {
        const h = i === this.panes.length - 1 ? avail - y : Math.round((avail * p.weight) / tot);
        p.top = y; p.height = Math.max(20, h); y += p.height;
      });
    }
    movePane(paneId, dir) {
      const i = this.panes.findIndex((p) => p.id === paneId);
      const j = i + dir;
      if (i <= 0 || j <= 0 || j >= this.panes.length) return;
      [this.panes[i], this.panes[j]] = [this.panes[j], this.panes[i]];
      this._rebuildLegends(); this.invalidate();
    }

    /* ---------- 데이터 ---------- */
    setSymbol(info) {
      this.symbol = info.symbol; this.exchange = info.exchange || ''; this.description = info.description || '';
      this.intervalKey = info.intervalKey; this.intervalLabel = info.intervalLabel; this.interval = info.intervalMs;
      this._rebuildLegends(); this.invalidate();
    }
    setData(bars, keepView) {
      this.bars = bars || [];
      if (this.bars.length) this.precision = (this.precisionFn || TV.fmt.precisionFor)(this.bars[this.bars.length - 1].close);
      this._recalc();
      this.loading = false;
      if (!keepView) this.resetView();
      this._updateLegendValues();
      this.invalidate();
    }
    resetView() {
      this.rightIndex = this.bars.length - 1 + this.settings.rightMargin;
      this.panes.forEach((p) => (p.scale.auto = true));
      this.invalidate();
    }
    updateBar(bar) {
      const b = this.bars, n = b.length;
      if (!n) { this.bars.push(bar); this._recalc(); this.invalidate(); return; }
      const last = b[n - 1];
      if (bar.time === last.time) b[n - 1] = bar;
      else if (bar.time > last.time) {
        b.push(bar);
        if (this.rightIndex >= n - 2) this.rightIndex += 1; // 최신 봉을 보고 있으면 따라감
      } else return;
      this._recalc();
      if (!this.crosshair.visible) this._updateLegendValues();
      this.invalidate();
    }
    prependBars(older) {
      if (!older || !older.length) return 0;
      const first = this.bars.length ? this.bars[0].time : Infinity;
      const add = older.filter((x) => x.time < first);
      if (!add.length) return 0;
      this.bars = add.concat(this.bars);
      this.rightIndex += add.length;
      this._recalc(); this.invalidate();
      return add.length;
    }
    _recalc() {
      this.ha = this.chartType === 'heikin' ? heikin(this.bars) : null;
      this.indicators.forEach((ind) => this._calcInd(ind));
    }
    _calcInd(ind) {
      const def = TV.Indicators.get(ind.type);
      try { ind.data = def.calc(this.bars, ind.inputs); } catch (e) { console.error(e); ind.data = {}; }
    }
    setChartType(t) { this.chartType = t; this._recalc(); this._updateLegendValues(); this.invalidate(); }
    setTheme(name) { this.theme = TV.themes[name] || TV.themes.dark; this.invalidate(); }
    setLog(on) { this.mainPane.scale.log = on; this.mainPane.scale.auto = true; this.invalidate(); }
    setAuto(on) { this.mainPane.scale.auto = on; this.invalidate(); }
    fitTimeRange(from, to) {
      const i0 = this.timeToIndex(from), i1 = Math.min(this.timeToIndex(to), this.bars.length - 1);
      const cnt = Math.max(5, i1 - i0 + 1);
      this.spacing = clamp((this.plotW - this.settings.rightMargin * 4) / cnt, 0.5, 80);
      this.rightIndex = i1 + (this.settings.rightMargin * 4) / this.spacing;
      this.panes.forEach((p) => (p.scale.auto = true));
      this._checkHistory(); this.invalidate();
    }
    scrollToTime(t) {
      const i = this.timeToIndex(t);
      this.rightIndex = i + (this.plotW / this.spacing) / 2;
      this._clampView(); this._checkHistory(); this.invalidate();
    }

    /* ---------- 지표 ---------- */
    addIndicator(type, inputs, styles, opt = {}) {
      const def = TV.Indicators.get(type); if (!def) return null;
      const ind = {
        id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type,
        inputs: Object.assign(TV.Indicators.defaultInputs(def), inputs || {}),
        styles: TV.Indicators.defaultStyles(def), visible: opt.visible !== false,
      };
      if (styles) Object.keys(styles).forEach((k) => ind.styles[k] && Object.assign(ind.styles[k], styles[k]));
      if (def.overlay) ind.paneId = 'main';
      else ind.paneId = this._addPane(false, opt.weight).id;
      this._calcInd(ind);
      this.indicators.push(ind);
      this._rebuildLegends(); this.invalidate(); this.emit('indicatorsChanged');
      return ind;
    }
    removeIndicator(id) {
      const ind = this.indicators.find((i) => i.id === id); if (!ind) return;
      this.indicators = this.indicators.filter((i) => i !== ind);
      if (ind.paneId !== 'main' && !this.indicators.some((i) => i.paneId === ind.paneId)) this.panes = this.panes.filter((p) => p.id !== ind.paneId);
      this._rebuildLegends(); this.invalidate(); this.emit('indicatorsChanged');
    }
    updateIndicator(id, patch) {
      const ind = this.indicators.find((i) => i.id === id); if (!ind) return;
      if (patch.inputs) Object.assign(ind.inputs, patch.inputs);
      if (patch.styles) Object.keys(patch.styles).forEach((k) => Object.assign(ind.styles[k], patch.styles[k]));
      if ('visible' in patch) ind.visible = patch.visible;
      this._calcInd(ind); this._rebuildLegends(); this.invalidate(); this.emit('indicatorsChanged');
    }
    _plotOff(ind, pl) { return typeof pl.offset === 'function' ? +pl.offset(ind.inputs) || 0 : pl.offset || 0; }

    /* ---------- 레전드 (DOM) ---------- */
    _rebuildLegends() {
      const L = this.legendLayer; L.innerHTML = '';
      const ic = (n) => (TV.icons && TV.icons[n]) || n;
      this.panes.forEach((pane, pi) => {
        const box = document.createElement('div'); box.className = 'pane-legend'; pane.legendEl = box;
        if (pane.main) {
          const head = document.createElement('div'); head.className = 'lg-head';
          head.innerHTML = '<span class="lg-title"></span><span class="lg-ohlc"></span>';
          pane.headEl = head; box.appendChild(head);
        } else {
          const ctl = document.createElement('div'); ctl.className = 'pane-ctl';
          ctl.innerHTML = `<button data-a="up" title="위로">${ic('chevUp')}</button><button data-a="down" title="아래로">${ic('chevDown')}</button><button data-a="max" title="최대화/복원">${ic('maximize')}</button>`;
          ctl.addEventListener('click', (e) => {
            const a = e.target.closest('button'); if (!a) return;
            if (a.dataset.a === 'up') this.movePane(pane.id, -1);
            else if (a.dataset.a === 'down') this.movePane(pane.id, 1);
            else this._toggleMax(pane);
          });
          ctl.style.display = pi === 0 ? 'none' : '';
          pane.ctlEl = ctl;
          L.appendChild(ctl);
        }
        this._paneInds(pane).forEach((ind) => {
          const row = document.createElement('div'); row.className = 'lg-row' + (ind.visible ? '' : ' off');
          row.innerHTML = `<span class="lg-name"></span><span class="lg-vals"></span><span class="lg-btns">` +
            `<button data-a="vis" title="숨기기/보이기">${ic(ind.visible ? 'eye' : 'eyeOff')}</button>` +
            `<button data-a="set" title="설정">${ic('gear')}</button>` +
            `<button data-a="del" title="삭제">${ic('close')}</button></span>`;
          row.querySelector('.lg-name').textContent = TV.Indicators.title(ind);
          row.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            e.stopPropagation();
            if (b.dataset.a === 'vis') this.updateIndicator(ind.id, { visible: !ind.visible });
            else if (b.dataset.a === 'set') this.emit('indicatorSettings', ind);
            else if (b.dataset.a === 'del') this.removeIndicator(ind.id);
          });
          row.addEventListener('dblclick', () => this.emit('indicatorSettings', ind));
          ind._row = row; ind._vals = row.querySelector('.lg-vals');
          box.appendChild(row);
        });
        L.appendChild(box);
      });
      this._legendPos();
      this._updateLegendValues();
    }
    _toggleMax(pane) {
      if (this._maxState) { this.panes.forEach((p) => (p.weight = this._maxState[p.id] || p.weight)); this._maxState = null; }
      else { this._maxState = {}; this.panes.forEach((p) => { this._maxState[p.id] = p.weight; p.weight = p === pane ? 1 : 0.0001; }); }
      this.invalidate();
    }
    _legendPos() {
      this.panes.forEach((p) => {
        if (p.legendEl) { p.legendEl.style.top = p.top + 6 + 'px'; p.legendEl.style.display = p.height < 30 ? 'none' : ''; }
        if (p.ctlEl) { p.ctlEl.style.top = p.top + 6 + 'px'; p.ctlEl.style.right = this.priceAxisW + 8 + 'px'; }
      });
    }
    _updateLegendValues() {
      const n = this.bars.length, s = this.series();
      let idx = this.crosshair.visible ? this.crosshair.index : n - 1;
      if (idx < 0 || idx >= n) idx = n - 1; // 데이터 밖에서는 마지막 봉 값을 표시
      const inData = n > 0;
      const main = this.mainPane;
      if (main.headEl) {
        const t = main.headEl.querySelector('.lg-title');
        t.innerHTML = '';
        const sym = document.createElement('b'); sym.textContent = this.symbol; t.appendChild(sym);
        t.appendChild(document.createTextNode(` · ${this.intervalLabel}${this.exchange ? ' · ' + this.exchange : ''}`));
        const o = main.headEl.querySelector('.lg-ohlc');
        if (n && inData) {
          const b = s[idx], pc = idx > 0 ? s[idx - 1].close : b.open, ch = b.close - pc, pct = (ch / pc) * 100;
          const col = b.close >= b.open ? this.settings.upColor : this.settings.downColor;
          const f = (v) => this.fmtPrice(v);
          o.innerHTML = `<span>시<i style="color:${col}">${f(b.open)}</i></span><span>고<i style="color:${col}">${f(b.high)}</i></span>` +
            `<span>저<i style="color:${col}">${f(b.low)}</i></span><span>종<i style="color:${col}">${f(b.close)}</i></span>` +
            `<span><i style="color:${col}">${ch >= 0 ? '+' : ''}${f(ch)} (${ch >= 0 ? '+' : ''}${pct.toFixed(2)}%)</i></span>`;
        } else o.innerHTML = '';
      }
      this.indicators.forEach((ind) => {
        if (!ind._vals) return;
        const def = TV.Indicators.get(ind.type), data = ind.data || {};
        const parts = [];
        if (n && ind.visible) def.plots.forEach((pl) => {
          const st = ind.styles[pl.key]; if (!st || !st.visible) return;
          const arr = data[pl.key]; if (!arr) return;
          const v = arr[idx - this._plotOff(ind, pl)];
          if (pl.key === 'ma' && def.special === 'volume' && !ind.inputs.showMA) return;
          let col = st.color;
          if (def.special === 'volume' && pl.key === 'vol' && s[idx]) col = s[idx].close >= s[idx].open ? this.settings.upColor : this.settings.downColor;
          if (data[pl.key + 'Colors'] && data[pl.key + 'Colors'][idx]) col = data[pl.key + 'Colors'][idx];
          parts.push(`<i style="color:${col}">${this._fmtInd(def, v)}</i>`);
        });
        ind._vals.innerHTML = parts.join(' ');
      });
    }
    _fmtInd(def, v) {
      if (v === undefined || !isFinite(v)) return '∅';
      if (def.format === 'volume') return TV.fmt.volume(v);
      if (def.overlay) return this.fmtPrice(v);
      if (def.precision != null) return v.toFixed(def.precision);
      return v.toFixed(Math.abs(v) >= 100 ? 2 : TV.fmt.precisionFor(v));
    }

    /* ---------- 크기 / 렌더 루프 ---------- */
    resize() {
      const r = this.container.getBoundingClientRect();
      this.width = Math.max(0, Math.floor(r.width)); this.height = Math.max(0, Math.floor(r.height));
      this.dpr = window.devicePixelRatio || 1;
      this.canvas.width = Math.round(this.width * this.dpr); this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px'; this.canvas.style.height = this.height + 'px';
      this._render();
    }
    invalidate() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = 0; this._render(); });
    }

    _visible() {
      const lf = Math.floor(this.xToIndex(0)) - 1, lt = Math.ceil(this.xToIndex(this.plotW)) + 1;
      const n = this.bars.length;
      return { lf, lt, from: Math.max(0, lf), to: Math.min(n - 1, lt) };
    }
    _autoScale(pane, vr) {
      let lo = Infinity, hi = -Infinity;
      const u = (v) => { if (v < lo) lo = v; if (v > hi) hi = v; };
      const s = this.series();
      if (pane.main && s.length) {
        const lineLike = this.chartType === 'line' || this.chartType === 'area';
        for (let i = vr.from; i <= vr.to; i++) { if (lineLike) u(s[i].close); else { u(s[i].high); u(s[i].low); } }
      }
      this._paneInds(pane).forEach((ind) => {
        if (!ind.visible) return;
        const def = TV.Indicators.get(ind.type); if (def.special === 'volume') return;
        def.plots.forEach((pl) => {
          if (!ind.styles[pl.key].visible) return;
          const arr = ind.data && ind.data[pl.key]; if (!arr) return;
          const off = this._plotOff(ind, pl);
          const a = Math.max(0, vr.lf - off), b = Math.min(arr.length - 1, vr.lt - off);
          for (let i = a; i <= b; i++) { const v = arr[i]; if (v === v) u(v); }
          if (pl.type === 'histogram') u(0);
        });
        if (!pane.main && def.levels) def.levels(ind.inputs).forEach((l) => u(l.value));
      });
      if (!isFinite(lo) || !isFinite(hi)) return;
      if (pane.scale.log && lo <= 0) lo = Math.max(hi * 1e-4, 1e-12);
      if (hi - lo < Math.abs(hi) * 1e-9 || hi === lo) { const d = Math.abs(hi) * 0.01 || 1; lo -= d; hi += d; }
      const t0 = this._tr(pane, lo), t1 = this._tr(pane, hi), r = t1 - t0;
      const mt = pane.main ? 0.1 : 0.12, mb = pane.main ? 0.08 : 0.12;
      pane.scale.tmin = t0 - r * mb; pane.scale.tmax = t1 + r * mt;
    }
    _computeTicks(pane) {
      const s = pane.scale, cnt = Math.max(2, Math.floor(pane.height / (pane.main ? 42 : 28)));
      const out = [];
      if (s.log && s.tmax - s.tmin < 0.7) {
        // 범위가 좁으면 가격 공간에서 균등 눈금
        const lo = Math.exp(s.tmin), hi = Math.exp(s.tmax), step = niceStep((hi - lo) / cnt);
        for (let v = Math.ceil(lo / step) * step, k = 0; v <= hi && k < 200; v += step, k++) out.push(+v.toPrecision(12));
        pane.tickDec = this.precision;
      } else if (s.log) {
        let prev = null;
        for (let k = 0; k <= cnt; k++) {
          const t = s.tmin + ((k + 0.5) * (s.tmax - s.tmin)) / (cnt + 1);
          const p = Math.exp(t), m = Math.pow(10, Math.floor(Math.log10(p)) - 1);
          const v = Math.round(p / m) * m;
          if (v !== prev) out.push(v); prev = v;
        }
        pane.tickDec = this.precision;
      } else {
        const step = niceStep((s.tmax - s.tmin) / cnt);
        const start = Math.ceil(s.tmin / step) * step;
        for (let v = start, k = 0; v <= s.tmax && k < 200; v += step, k++) out.push(+v.toPrecision(12));
        pane.tickDec = Math.max(0, Math.min(10, -Math.floor(Math.log10(step) + 1e-9)));
      }
      pane.ticks = out;
    }
    _paneFmt(pane) {
      if (pane.main) return (v) => this.fmtPrice(v);
      const ind = this._paneInds(pane)[0];
      const def = ind && TV.Indicators.get(ind.type);
      if (def && def.format === 'volume') return (v) => TV.fmt.volume(v);
      const dec = def && def.precision != null ? Math.min(def.precision, Math.max(pane.tickDec, 0)) : pane.tickDec;
      return (v) => v.toFixed(Math.max(0, Math.min(10, dec)));
    }
    _timeWeight(t, pt) {
      const a = new Date(t), b = new Date(pt);
      if (a.getFullYear() !== b.getFullYear()) return 100;
      if (a.getMonth() !== b.getMonth()) return 90;
      if (a.getDate() !== b.getDate()) return 80;
      const h = a.getHours();
      if (h !== b.getHours()) return h % 12 === 0 ? 75 : h % 6 === 0 ? 74 : h % 3 === 0 ? 73 : 72;
      const m = a.getMinutes();
      return m % 30 === 0 ? 65 : m % 15 === 0 ? 64 : m % 5 === 0 ? 63 : 60;
    }
    _timeLabel(t, w) {
      const d = new Date(t);
      if (w >= 100) return String(d.getFullYear());
      if (w >= 90) return d.getMonth() + 1 + '월';
      if (w >= 80) return String(d.getDate());
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    _timeTicks(vr) {
      if (!this.bars.length) return [];
      const c = [];
      const a = Math.max(vr.lf, -5000), b = Math.min(vr.lt, this.bars.length + 5000);
      let prevT = this.indexToTime(a - 1);
      for (let i = a; i <= b; i++) { const t = this.indexToTime(i); c.push({ i, t, w: this._timeWeight(t, prevT) }); prevT = t; }
      c.sort((x, y) => y.w - x.w || x.i - y.i);
      const placed = [], gap = 78;
      for (const k of c) {
        const x = this.indexToX(k.i);
        if (x < 10 || x > this.plotW - 10) continue;
        let ok = true;
        for (const p of placed) if (Math.abs(p.x - x) < gap) { ok = false; break; }
        if (!ok) continue;
        placed.push({ x, t: k.t, w: k.w, label: this._timeLabel(k.t, k.w) });
        if (placed.length > 60) break;
      }
      return placed;
    }

    _render() {
      const ctx = this.ctx, W = this.width, H = this.height, th = this.theme, st = this.settings;
      if (!W || !H) return;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H);
      this._layout();
      let vr = this._visible();
      this.panes.forEach((p) => { if (p.scale.auto) this._autoScale(p, vr); this._computeTicks(p); });

      // 가격축 폭 자동 조정
      ctx.font = '12px ' + TV.FONT;
      let maxW = 0;
      this.panes.forEach((p) => { const f = this._paneFmt(p); p.ticks.forEach((v) => (maxW = Math.max(maxW, ctx.measureText(f(v)).width))); });
      if (this.bars.length) maxW = Math.max(maxW, ctx.measureText(this.fmtPrice(this.bars[this.bars.length - 1].close)).width, ctx.measureText('00:00:00').width);
      const want = clamp(Math.ceil(maxW) + 20, 56, 140);
      if (Math.abs(want - this.priceAxisW) > 2) { this.priceAxisW = want; vr = this._visible(); this.panes.forEach((p) => { if (p.scale.auto) this._autoScale(p, vr); this._computeTicks(p); }); }
      const PW = this.plotW;
      const tticks = this._timeTicks(vr);

      this.panes.forEach((pane) => {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, pane.top, PW, pane.height); ctx.clip();
        if (st.grid) {
          ctx.fillStyle = th.grid;
          tticks.forEach((t) => ctx.fillRect(Math.round(t.x), pane.top, 1, pane.height));
          pane.ticks.forEach((v) => { const y = Math.round(this.priceToY(pane, v)); ctx.fillRect(0, y, PW, 1); });
        }
        if (pane.main) this._drawMain(ctx, pane, vr);
        else this._drawSub(ctx, pane, vr);
        ctx.restore();
      });

      // 크로스헤어
      const ch = this.crosshair;
      if (ch.visible && this.crosshairMode !== 'arrow' && !(this._drag && this._drag.type === 'pan')) {
        ctx.save(); ctx.strokeStyle = th.crosshair; ctx.lineWidth = 1;
        if (this.crosshairMode === 'cross') {
          ctx.setLineDash([4, 4]);
          const x = Math.round(ch.x) + 0.5;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H - this.timeAxisH); ctx.stroke();
          if (ch.pane) { const y = Math.round(ch.y) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke(); }
        } else if (this.crosshairMode === 'dot') {
          ctx.fillStyle = th.crosshair; ctx.beginPath(); ctx.arc(ch.x, ch.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // 축 영역
      ctx.fillStyle = th.bg;
      ctx.fillRect(PW, 0, W - PW, H); ctx.fillRect(0, H - this.timeAxisH, W, this.timeAxisH);
      ctx.fillStyle = th.border;
      ctx.fillRect(PW, 0, 1, H - this.timeAxisH);
      ctx.fillRect(0, H - this.timeAxisH, W, 1);
      this.panes.forEach((p, i) => { if (i) ctx.fillRect(0, p.top, W, 1); });

      const ax = this.drawings.axisInfo();
      this.panes.forEach((pane) => this._drawPriceAxis(ctx, pane, ax));
      this._drawTimeAxis(ctx, tticks, ax);

      if (this.loading) {
        ctx.fillStyle = th.text; ctx.font = '14px ' + TV.FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('데이터 불러오는 중…', PW / 2, (H - this.timeAxisH) / 2);
      }
      this._legendPos();
    }

    _drawMain(ctx, pane, vr) {
      const th = this.theme, st = this.settings, s = this.series(), n = s.length;
      if (st.watermark && this.symbol) {
        ctx.fillStyle = th.watermark; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const fs = clamp(Math.round(this.plotW / 9), 28, 96);
        ctx.font = `600 ${fs}px ${TV.FONT}`;
        ctx.fillText(this.symbol, this.plotW / 2, pane.top + pane.height / 2 - fs * 0.25);
        ctx.font = `${Math.round(fs * 0.32)}px ${TV.FONT}`;
        ctx.fillText(`${this.intervalLabel}${this.description ? ' · ' + this.description : ''}`, this.plotW / 2, pane.top + pane.height / 2 + fs * 0.55);
      }
      // 거래량(오버레이)
      this._paneInds(pane).forEach((ind) => { if (ind.visible && TV.Indicators.get(ind.type).special === 'volume') this._drawVolume(ctx, pane, ind, vr); });
      // 지표 채우기 (캔들 뒤)
      this._paneInds(pane).forEach((ind) => { if (ind.visible && TV.Indicators.get(ind.type).special !== 'volume') this._drawFills(ctx, pane, ind, vr); });
      if (n) {
        const t = this.chartType;
        if (t === 'line') this._drawLine(ctx, pane, s, vr, false);
        else if (t === 'area') this._drawLine(ctx, pane, s, vr, true);
        else if (t === 'bars') this._drawBars(ctx, pane, s, vr);
        else this._drawCandles(ctx, pane, s, vr, t === 'hollow');
      }
      this._paneInds(pane).forEach((ind) => { if (ind.visible && TV.Indicators.get(ind.type).special !== 'volume') this._drawPlots(ctx, pane, ind, vr); });
      // 현재가 라인
      if (n && st.priceLine) {
        const b = this.bars[n - 1], y = Math.round(this.priceToY(pane, b.close)) + 0.5;
        ctx.save(); ctx.strokeStyle = b.close >= b.open ? st.upColor : st.downColor; ctx.setLineDash([1, 2]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.plotW, y); ctx.stroke(); ctx.restore();
      }
      // 알림 라인
      this.alerts.forEach((a) => {
        const y = Math.round(this.priceToY(pane, a.price)) + 0.5;
        ctx.save(); ctx.strokeStyle = a.active ? '#ff9800' : 'rgba(255,152,0,0.4)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.plotW, y); ctx.stroke();
        ctx.fillStyle = '#ff9800'; ctx.font = '11px ' + TV.FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText('🔔 ' + (a.note || '알림'), this.plotW - 6, y - 2); ctx.restore();
      });
      this.drawings.render(ctx);
    }
    _drawSub(ctx, pane, vr) {
      const th = this.theme;
      this._paneInds(pane).forEach((ind) => {
        if (!ind.visible) return;
        const def = TV.Indicators.get(ind.type);
        if (def.band) {
          const b = def.band(ind.inputs), y0 = this.priceToY(pane, b.from), y1 = this.priceToY(pane, b.to);
          ctx.fillStyle = b.color; ctx.fillRect(0, Math.min(y0, y1), this.plotW, Math.abs(y1 - y0));
        }
        if (def.levels) {
          ctx.save(); ctx.strokeStyle = th.level; ctx.lineWidth = 1;
          def.levels(ind.inputs).forEach((l) => {
            ctx.setLineDash(l.solid ? [] : [4, 4]);
            const y = Math.round(this.priceToY(pane, l.value)) + 0.5;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.plotW, y); ctx.stroke();
          });
          ctx.restore();
        }
        this._drawFills(ctx, pane, ind, vr);
        this._drawPlots(ctx, pane, ind, vr);
      });
    }
    _bodyW() { let bw = Math.max(1, Math.floor(this.spacing * 0.78)); if (bw > 2 && bw % 2 === 0) bw--; return bw; }
    _drawCandles(ctx, pane, s, vr, hollow) {
      const st = this.settings, bw = this._bodyW(), half = Math.floor(bw / 2);
      const passes = [[true, st.upColor, st.wickUp], [false, st.downColor, st.wickDown]];
      for (const [isUp, col, wick] of passes) {
        ctx.fillStyle = wick;
        for (let i = vr.from; i <= vr.to; i++) {
          const b = s[i]; if ((b.close >= b.open) !== isUp) continue;
          const x = Math.floor(this.indexToX(i));
          const yH = Math.round(this.priceToY(pane, b.high)), yL = Math.round(this.priceToY(pane, b.low));
          if (hollow && isUp && bw > 2) {
            const yt = Math.round(this.priceToY(pane, b.close)), yb = Math.round(this.priceToY(pane, b.open));
            ctx.fillRect(x, yH, 1, Math.max(0, yt - yH)); ctx.fillRect(x, yb, 1, Math.max(0, yL - yb));
          } else ctx.fillRect(x, yH, 1, Math.max(1, yL - yH));
        }
        ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1;
        if (bw < 2) continue;
        for (let i = vr.from; i <= vr.to; i++) {
          const b = s[i]; if ((b.close >= b.open) !== isUp) continue;
          const x = Math.floor(this.indexToX(i));
          const y0 = Math.round(this.priceToY(pane, Math.max(b.open, b.close))), y1 = Math.round(this.priceToY(pane, Math.min(b.open, b.close)));
          const h = Math.max(1, y1 - y0);
          if (hollow && isUp) ctx.strokeRect(x - half + 0.5, y0 + 0.5, bw - 1, Math.max(0, h - 1));
          else ctx.fillRect(x - half, y0, bw, h);
        }
      }
    }
    _drawBars(ctx, pane, s, vr) {
      const st = this.settings, tw = Math.max(1, Math.floor(this.spacing * 0.35)), lw = this.spacing > 12 ? 2 : 1;
      for (const isUp of [true, false]) {
        ctx.fillStyle = isUp ? st.upColor : st.downColor;
        for (let i = vr.from; i <= vr.to; i++) {
          const b = s[i]; if ((b.close >= b.open) !== isUp) continue;
          const x = Math.floor(this.indexToX(i));
          const yH = Math.round(this.priceToY(pane, b.high)), yL = Math.round(this.priceToY(pane, b.low));
          ctx.fillRect(x, yH, lw, Math.max(1, yL - yH));
          ctx.fillRect(x - tw, Math.round(this.priceToY(pane, b.open)), tw, lw);
          ctx.fillRect(x + lw, Math.round(this.priceToY(pane, b.close)), tw, lw);
        }
      }
    }
    _drawLine(ctx, pane, s, vr, area) {
      const th = this.theme;
      if (vr.to < vr.from) return;
      ctx.beginPath();
      for (let i = vr.from; i <= vr.to; i++) { const x = this.indexToX(i), y = this.priceToY(pane, s[i].close); i === vr.from ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = th.line; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      if (area) {
        ctx.lineTo(this.indexToX(vr.to), pane.top + pane.height); ctx.lineTo(this.indexToX(vr.from), pane.top + pane.height); ctx.closePath();
        const g = ctx.createLinearGradient(0, pane.top, 0, pane.top + pane.height);
        g.addColorStop(0, th.areaTop); g.addColorStop(1, th.areaBottom); ctx.fillStyle = g; ctx.fill();
      }
    }
    _drawVolume(ctx, pane, ind, vr) {
      const b = this.bars; if (!b.length) return;
      let vmax = 0; for (let i = vr.from; i <= vr.to; i++) if (b[i].volume > vmax) vmax = b[i].volume;
      if (!vmax) return;
      const st = this.settings, H = pane.height * 0.2, base = pane.top + pane.height, bw = this._bodyW(), half = Math.floor(bw / 2);
      const s = this.series();
      for (const isUp of [true, false]) {
        ctx.fillStyle = TV.hexA(isUp ? st.upColor : st.downColor, 0.45);
        for (let i = vr.from; i <= vr.to; i++) {
          if ((s[i].close >= s[i].open) !== isUp) continue;
          const h = Math.max(1, Math.round((b[i].volume / vmax) * H));
          ctx.fillRect(Math.floor(this.indexToX(i)) - half, base - h, Math.max(1, bw), h);
        }
      }
      const ma = ind.data && ind.data.ma, sty = ind.styles.ma;
      if (ind.inputs.showMA && ma && sty.visible) {
        ctx.beginPath(); let pen = false;
        for (let i = vr.from; i <= vr.to; i++) { const v = ma[i]; if (!(v === v)) { pen = false; continue; } const x = this.indexToX(i), y = base - (v / vmax) * H; pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
        ctx.strokeStyle = sty.color; ctx.lineWidth = sty.width; ctx.stroke();
      }
    }
    _drawFills(ctx, pane, ind, vr) {
      const def = TV.Indicators.get(ind.type); if (!def.fills) return;
      def.fills.forEach((f) => {
        if (!ind.styles[f.a].visible || !ind.styles[f.b].visible) return;
        const A = ind.data[f.a], B = ind.data[f.b]; if (!A || !B) return;
        const pa = def.plots.find((p) => p.key === f.a), off = this._plotOff(ind, pa);
        const lo = Math.max(0, vr.lf - off), hi = Math.min(A.length - 1, vr.lt - off);
        const paths = {};
        for (let i = lo; i < hi; i++) {
          const a0 = A[i], a1 = A[i + 1], b0 = B[i], b1 = B[i + 1];
          if (!(a0 === a0 && a1 === a1 && b0 === b0 && b1 === b1)) continue;
          const col = f.color || (a0 >= b0 ? f.colorUp : f.colorDown);
          const p = paths[col] || (paths[col] = new Path2D());
          const x0 = this.indexToX(i + off), x1 = this.indexToX(i + 1 + off);
          p.moveTo(x0, this.priceToY(pane, a0)); p.lineTo(x1, this.priceToY(pane, a1)); p.lineTo(x1, this.priceToY(pane, b1)); p.lineTo(x0, this.priceToY(pane, b0)); p.closePath();
        }
        Object.keys(paths).forEach((c) => { ctx.fillStyle = c; ctx.fill(paths[c]); });
      });
    }
    _drawPlots(ctx, pane, ind, vr) {
      const def = TV.Indicators.get(ind.type), data = ind.data || {};
      def.plots.forEach((pl) => {
        const st = ind.styles[pl.key]; if (!st || !st.visible) return;
        const arr = data[pl.key]; if (!arr) return;
        const colors = data[pl.key + 'Colors'];
        const off = this._plotOff(ind, pl);
        const lo = Math.max(0, vr.lf - off), hi = Math.min(arr.length - 1, vr.lt - off);
        const type = pl.type || 'line';
        if (type === 'histogram') {
          const y0 = this.priceToY(pane, 0), bw = Math.max(1, this._bodyW()), half = Math.floor(bw / 2);
          for (let i = lo; i <= hi; i++) {
            const v = arr[i]; if (!(v === v)) continue;
            const y = this.priceToY(pane, v);
            ctx.fillStyle = (colors && colors[i]) || st.color;
            ctx.fillRect(Math.floor(this.indexToX(i + off)) - half, Math.min(y, y0), bw, Math.max(1, Math.abs(y0 - y)));
          }
        } else if (type === 'cross' || type === 'circles') {
          ctx.fillStyle = st.color; ctx.strokeStyle = st.color; ctx.lineWidth = 1;
          const r = clamp(this.spacing * 0.22, 1, 3);
          for (let i = lo; i <= hi; i++) {
            const v = arr[i]; if (!(v === v)) continue;
            const x = this.indexToX(i + off), y = this.priceToY(pane, v);
            if (type === 'cross') { ctx.fillRect(x - r - 0.5, y - 0.5, r * 2 + 1, 1); ctx.fillRect(x - 0.5, y - r - 0.5, 1, r * 2 + 1); }
            else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
          }
        } else {
          ctx.beginPath(); let pen = false;
          for (let i = lo; i <= hi; i++) {
            const v = arr[i];
            if (!(v === v)) { pen = false; continue; }
            const x = this.indexToX(i + off), y = this.priceToY(pane, v);
            if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            pen = true;
          }
          ctx.strokeStyle = st.color; ctx.lineWidth = st.width || 1; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.stroke();
        }
      });
    }

    _axisLabel(ctx, y, text, bg, fg, sub) {
      const x = this.plotW, w = this.priceAxisW, h = sub ? 32 : 20;
      const top = clamp(Math.round(y - 10), 0, this.height - this.timeAxisH - h);
      ctx.fillStyle = bg; rrect(ctx, x + 1, top, w - 2, h, 2); ctx.fill();
      ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '12px ' + TV.FONT; ctx.fillText(text, x + 8, top + 10);
      if (sub) { ctx.font = '11px ' + TV.FONT; ctx.fillText(sub, x + 8, top + 24); }
    }
    _drawPriceAxis(ctx, pane, ax) {
      const th = this.theme, fmt = this._paneFmt(pane), PW = this.plotW;
      ctx.save(); ctx.beginPath(); ctx.rect(PW, pane.top, this.priceAxisW, pane.height); ctx.clip();
      ctx.font = '12px ' + TV.FONT; ctx.fillStyle = th.text; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      pane.ticks.forEach((v) => { const y = this.priceToY(pane, v); if (y > pane.top + 6 && y < pane.top + pane.height - 6) ctx.fillText(fmt(v), PW + 8, y); });
      if (pane.main && ax.pBand) {
        const y0 = this.priceToY(pane, ax.pBand[0]), y1 = this.priceToY(pane, ax.pBand[1]);
        ctx.fillStyle = th.selBand; ctx.fillRect(PW + 1, Math.min(y0, y1), this.priceAxisW, Math.abs(y1 - y0));
      }
      // 지표 마지막 값
      const n = this.bars.length;
      if (n && this.settings.indicatorLabels) this._paneInds(pane).forEach((ind) => {
        if (!ind.visible) return;
        const def = TV.Indicators.get(ind.type); if (def.special === 'volume') return;
        def.plots.forEach((pl) => {
          const st = ind.styles[pl.key]; if (!st.visible) return;
          const arr = ind.data[pl.key]; if (!arr) return;
          const off = this._plotOff(ind, pl); const v = arr[n - 1 - off];
          if (!(v === v)) return;
          const col = (ind.data[pl.key + 'Colors'] && ind.data[pl.key + 'Colors'][n - 1]) || st.color;
          this._axisLabel(ctx, this.priceToY(pane, v), pane.main ? this.fmtPrice(v) : this._fmtInd(def, v), col, '#fff');
        });
      });
      if (pane.main) {
        this.alerts.forEach((a) => this._axisLabel(ctx, this.priceToY(pane, a.price), this.fmtPrice(a.price), '#ff9800', '#fff'));
        if (n) {
          const b = this.bars[n - 1];
          let sub = null;
          if (this.settings.countdown) {
            const rem = b.time + this.interval - Date.now();
            if (rem > 0 && rem <= this.interval) {
              const sec = Math.floor(rem / 1000), d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
              sub = d ? `${d}일 ${h}시간` : h ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
            }
          }
          this._axisLabel(ctx, this.priceToY(pane, b.close), this.fmtPrice(b.close), b.close >= b.open ? this.settings.upColor : this.settings.downColor, '#fff', sub);
        }
        ax.prices.forEach((p) => this._axisLabel(ctx, this.priceToY(pane, p.p), this.fmtPrice(p.p), p.color, '#fff'));
      }
      const ch = this.crosshair;
      if (ch.visible && ch.pane === pane && this.crosshairMode !== 'arrow') this._axisLabel(ctx, ch.y, fmt(this.yToPrice(pane, ch.y)), th.labelBg, th.labelText);
      ctx.restore();
    }
    _timeBox(ctx, x, text, bg, fg) {
      ctx.font = '12px ' + TV.FONT;
      const w = ctx.measureText(text).width + 16, y = this.height - this.timeAxisH + 3;
      const l = clamp(x - w / 2, 0, this.plotW - w);
      ctx.fillStyle = bg; rrect(ctx, l, y, w, 21, 2); ctx.fill();
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, l + w / 2, y + 11);
    }
    _drawTimeAxis(ctx, ticks, ax) {
      const th = this.theme, y = this.height - this.timeAxisH / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, this.height - this.timeAxisH, this.plotW, this.timeAxisH); ctx.clip();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ticks.forEach((t) => { ctx.font = (t.w >= 80 ? '600 ' : '') + '12px ' + TV.FONT; ctx.fillStyle = th.text; ctx.fillText(t.label, t.x, y); });
      const withTime = this.interval < 86400e3;
      if (ax.tBand) {
        const x0 = this.timeToX(ax.tBand[0]), x1 = this.timeToX(ax.tBand[1]);
        ctx.fillStyle = th.selBand; ctx.fillRect(Math.min(x0, x1), this.height - this.timeAxisH + 1, Math.abs(x1 - x0), this.timeAxisH);
      }
      ax.times.forEach((t) => this._timeBox(ctx, this.timeToX(t.t), TV.fmt.time(t.t, withTime), t.color, '#fff'));
      const ch = this.crosshair;
      if (ch.visible && this.bars.length && this.crosshairMode !== 'arrow') this._timeBox(ctx, ch.x, TV.fmt.time(this.indexToTime(ch.index), withTime), th.labelBg, th.labelText);
      ctx.restore();
    }

    /* ---------- 상호작용 ---------- */
    _bind() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => this._down(e));
      c.addEventListener('pointermove', (e) => this._move(e));
      c.addEventListener('pointerup', (e) => this._up(e));
      c.addEventListener('pointercancel', (e) => this._up(e));
      c.addEventListener('pointerleave', (e) => {
        if (this._drag || e.pointerType !== 'mouse') return;
        this.crosshair.visible = false; this.drawings.hoverId = null; this._updateLegendValues(); this.invalidate();
        this.emit('crosshair', null);
      });
      c.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
      c.addEventListener('dblclick', (e) => this._dbl(e));
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); this._context(e); });
    }
    _pos(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    _region(p) {
      if (p.y >= this.height - this.timeAxisH) return { type: p.x < this.plotW ? 'time' : 'corner' };
      for (let i = 1; i < this.panes.length; i++) if (Math.abs(p.y - this.panes[i].top) <= 3) return { type: 'sep', index: i };
      const pane = this.panes.find((q) => p.y >= q.top && p.y < q.top + q.height) || this.mainPane;
      return { type: p.x >= this.plotW ? 'price' : 'plot', pane };
    }
    _setCrosshair(pos, r) {
      r = r || this._region(pos);
      const ch = this.crosshair;
      if (r.type !== 'plot') { if (ch.visible) { ch.visible = false; this._updateLegendValues(); } return; }
      ch.visible = true; ch.index = Math.round(this.xToIndex(pos.x)); ch.x = this.indexToX(ch.index); ch.y = pos.y; ch.pane = r.pane;
      if (this.magnet && r.pane.main && (this.drawings.tool || (this._drag && this._drag.type === 'edit' && this._drag.handle >= 0))) {
        const p = this.pointFromPx(pos, true); ch.y = this.priceToY(r.pane, p.p);
      }
      this._updateLegendValues();
      this.emit('crosshair', { index: ch.index, time: this.indexToTime(ch.index), price: this.yToPrice(r.pane, ch.y), pane: r.pane });
    }
    _down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.emit('pointerdown');
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      const pos = this._pos(e);
      this._pointers.set(e.pointerId, pos);
      if (this._pointers.size === 2) {
        const [a, b] = [...this._pointers.values()];
        this.drawings.cancel();
        this._drag = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, spacing: this.spacing, idx: this.xToIndex((a.x + b.x) / 2), cx: (a.x + b.x) / 2 };
        return;
      }
      const r = this._region(pos);
      if (r.type === 'sep') {
        this.panes.forEach((p) => (p.weight = p.height));
        const a = this.panes[r.index - 1], b = this.panes[r.index];
        this._drag = { type: 'sep', a, b, y0: pos.y, ha: a.height, hb: b.height };
      } else if (r.type === 'price') {
        this._drag = { type: 'pscale', pane: r.pane, y0: pos.y, tmin: r.pane.scale.tmin, tmax: r.pane.scale.tmax };
      } else if (r.type === 'time') {
        this._drag = { type: 'tscale', x0: pos.x, spacing: this.spacing, idx: this.xToIndex(this.plotW) };
      } else if (r.type === 'plot') {
        if (this.interceptClick) {
          const fn = this.interceptClick; this.interceptClick = null;
          fn({ index: Math.round(this.xToIndex(pos.x)), price: this.yToPrice(r.pane, pos.y) });
          return;
        }
        if (this.drawings.tool) {
          if (r.pane.main) { this.drawings.pointerDown(pos); this._drag = { type: 'draw' }; this._setCrosshair(pos, r); }
          this.invalidate();
          return;
        }
        if (r.pane.main) {
          const hit = this.drawings.hitTest(pos);
          if (hit) {
            this.drawings.select(hit.d.id);
            this.drawings.beginEdit(hit, pos);
            this._drag = { type: 'edit', handle: hit.handle };
            this.canvas.style.cursor = hit.d.locked ? 'not-allowed' : hit.handle >= 0 ? 'move' : 'grabbing';
            this.invalidate();
            return;
          }
          this.drawings.select(null);
        }
        this._drag = { type: 'pan', x0: pos.x, y0: pos.y, r0: this.rightIndex, pane: r.pane, tmin: r.pane.scale.tmin, tmax: r.pane.scale.tmax, moved: false };
        this.canvas.style.cursor = 'grabbing';
      }
      this.invalidate();
    }
    _move(e) {
      const pos = this._pos(e);
      if (this._pointers.has(e.pointerId)) this._pointers.set(e.pointerId, pos);
      const d = this._drag;
      if (d) {
        switch (d.type) {
          case 'pinch': {
            if (this._pointers.size < 2) break;
            const [a, b] = [...this._pointers.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            this.spacing = clamp(d.spacing * (dist / d.dist), 0.5, 80);
            const cx = (a.x + b.x) / 2;
            this.rightIndex = d.idx + (this.plotW - cx) / this.spacing;
            this._clampView(); this._checkHistory();
            break;
          }
          case 'sep': {
            const dy = pos.y - d.y0, na = clamp(d.ha + dy, 40, d.ha + d.hb - 40);
            d.a.weight = na; d.b.weight = d.ha + d.hb - na;
            break;
          }
          case 'pscale': {
            const f = Math.exp((pos.y - d.y0) * 0.005), mid = (d.tmin + d.tmax) / 2, half = ((d.tmax - d.tmin) / 2) * f;
            d.pane.scale.auto = false; d.pane.scale.tmin = mid - half; d.pane.scale.tmax = mid + half;
            this.emit('scaleChanged');
            break;
          }
          case 'tscale': {
            this.spacing = clamp(d.spacing * Math.exp((pos.x - d.x0) * 0.006), 0.5, 80);
            this.rightIndex = d.idx; this._clampView(); this._checkHistory();
            break;
          }
          case 'pan': {
            const dx = pos.x - d.x0, dy = pos.y - d.y0;
            if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
            this.rightIndex = d.r0 - dx / this.spacing; this._clampView();
            const sc = d.pane.scale;
            if (sc.auto && Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 2 && e.pointerType === 'mouse') {
              sc.auto = false; d.tmin = sc.tmin; d.tmax = sc.tmax; d.y0 = pos.y; this.emit('scaleChanged');
            } else if (!sc.auto) {
              const k = (d.tmax - d.tmin) / d.pane.height;
              sc.tmin = d.tmin + (pos.y - d.y0) * k; sc.tmax = d.tmax + (pos.y - d.y0) * k;
            }
            this._checkHistory();
            break;
          }
          case 'draw':
            this._setCrosshair(pos);
            this.drawings.pointerMove(pos);
            break;
          case 'edit':
            this._setCrosshair(pos);
            this.drawings.dragEdit(pos, e.shiftKey);
            break;
        }
        this.invalidate();
        return;
      }
      const r = this._region(pos);
      this._setCrosshair(pos, r);
      if (this.drawings.placing) this.drawings.pointerMove(pos);
      this._hover(pos, r);
      this.invalidate();
    }
    _hover(pos, r) {
      const c = this.canvas.style;
      if (r.type === 'sep') { c.cursor = 'row-resize'; return; }
      if (r.type === 'price') { c.cursor = 'ns-resize'; return; }
      if (r.type === 'time') { c.cursor = 'ew-resize'; return; }
      if (r.type !== 'plot') { c.cursor = 'default'; return; }
      if (this.drawings.tool) { c.cursor = 'crosshair'; this.drawings.hoverId = null; return; }
      const hit = r.pane.main ? this.drawings.hitTest(pos) : null;
      const prev = this.drawings.hoverId;
      this.drawings.hoverId = hit ? hit.d.id : null;
      if (prev !== this.drawings.hoverId) this.invalidate();
      c.cursor = hit ? (hit.handle >= 0 ? 'move' : 'pointer') : this.crosshairMode === 'arrow' ? 'default' : 'crosshair';
    }
    _up(e) {
      this._pointers.delete(e.pointerId);
      const d = this._drag; if (!d) return;
      const pos = this._pos(e);
      if (d.type === 'draw') this.drawings.pointerUp(pos);
      else if (d.type === 'edit') this.drawings.endEdit();
      else if (d.type === 'pinch') { if (this._pointers.size) { this._drag = null; return; } }
      this._drag = null;
      this._hover(pos, this._region(pos));
      if (d.type === 'sep') this.emit('layoutChanged');
      this.invalidate();
    }
    _wheel(e) {
      e.preventDefault();
      const pos = this._pos(e), r = this._region(pos);
      let dy = e.deltaY, dx = e.deltaX;
      if (e.deltaMode === 1) { dy *= 16; dx *= 16; }
      if (r.type === 'price' && r.pane) {
        const sc = r.pane.scale, f = Math.exp(clamp(dy, -100, 100) * 0.003), mid = (sc.tmin + sc.tmax) / 2, half = ((sc.tmax - sc.tmin) / 2) * f;
        sc.auto = false; sc.tmin = mid - half; sc.tmax = mid + half; this.emit('scaleChanged');
      } else if (Math.abs(dx) > Math.abs(dy) || e.shiftKey) {
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        this.rightIndex += delta / this.spacing; this._clampView();
      } else {
        this.zoomAt(r.type === 'plot' ? pos.x : this.plotW, Math.exp(-clamp(dy, -120, 120) * 0.0025));
      }
      this._checkHistory();
      this._setCrosshair(pos, r);
      this.invalidate();
    }
    zoomAt(x, f) {
      const idx = this.xToIndex(x);
      this.spacing = clamp(this.spacing * f, 0.5, 80);
      this.rightIndex = idx + (this.plotW - x) / this.spacing;
      this._clampView(); this._checkHistory(); this.invalidate();
    }
    scrollBars(k) { this.rightIndex += k; this._clampView(); this._checkHistory(); this.invalidate(); }
    _clampView() {
      const n = this.bars.length, vis = this.plotW / this.spacing;
      this.rightIndex = clamp(this.rightIndex, Math.min(n - 1, 5), Math.max(n - 1 + vis * 0.85, 10));
    }
    _checkHistory() { if (this.bars.length && this.xToIndex(0) < 60) this.emit('needHistory'); }
    _dbl(e) {
      const pos = this._pos(e), r = this._region(pos);
      if (r.type === 'price') { r.pane.scale.auto = true; this.emit('scaleChanged'); }
      else if (r.type === 'time') { this.spacing = 8; this.resetView(); }
      else if (r.type === 'plot') {
        if (this.drawings.placing && TV.TOOLS[this.drawings.cur.type].n === Infinity) this.drawings.finishPath();
        else if (!this.drawings.tool && r.pane.main) {
          const hit = this.drawings.hitTest(pos);
          if (hit) this.emit(TV.TOOLS[hit.d.type].editText ? 'editText' : 'drawingSettings', hit.d);
        }
      }
      this.invalidate();
    }
    _context(e) {
      const pos = this._pos(e), r = this._region(pos);
      if (this.drawings.placing) {
        if (TV.TOOLS[this.drawings.cur.type].n === Infinity) this.drawings.finishPath(); else this.drawings.cancel();
        return;
      }
      let hit = null;
      if (r.type === 'plot' && r.pane.main) { hit = this.drawings.hitTest(pos); this.drawings.select(hit ? hit.d.id : null); }
      this.emit('contextmenu', {
        clientX: e.clientX, clientY: e.clientY, region: r, drawing: hit ? hit.d : null,
        price: r.pane ? this.yToPrice(r.pane, pos.y) : null, time: this.indexToTime(Math.round(this.xToIndex(pos.x))), main: r.pane && r.pane.main,
      });
    }

    snapshot() {
      const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height + 40 * this.dpr;
      const x = c.getContext('2d'); x.fillStyle = this.theme.bg; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(this.canvas, 0, 40 * this.dpr);
      x.scale(this.dpr, this.dpr); x.fillStyle = this.theme.text; x.font = '600 15px ' + TV.FONT; x.textBaseline = 'middle';
      const b = this.bars[this.bars.length - 1];
      x.fillText(`${this.symbol} · ${this.intervalLabel} · ${this.exchange}   ${b ? this.fmtPrice(b.close) : ''}   ${TV.fmt.time(Date.now(), true)}`, 12, 20);
      return c.toDataURL('image/png');
    }
  }

  TV.Chart = Chart;
})();
