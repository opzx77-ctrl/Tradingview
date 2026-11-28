/* 데이터 피드: Binance 실시간(REST + WebSocket) / 오프라인 데모 피드 */
(function () {
  'use strict';
  const TV = (window.TV = window.TV || {});

  const INTERVALS = [
    { key: '1m', label: '1분', short: '1m', ms: 60e3 },
    { key: '3m', label: '3분', short: '3m', ms: 180e3 },
    { key: '5m', label: '5분', short: '5m', ms: 300e3 },
    { key: '15m', label: '15분', short: '15m', ms: 900e3 },
    { key: '30m', label: '30분', short: '30m', ms: 1800e3 },
    { key: '1h', label: '1시간', short: '1H', ms: 3600e3 },
    { key: '2h', label: '2시간', short: '2H', ms: 7200e3 },
    { key: '4h', label: '4시간', short: '4H', ms: 14400e3 },
    { key: '6h', label: '6시간', short: '6H', ms: 21600e3 },
    { key: '12h', label: '12시간', short: '12H', ms: 43200e3 },
    { key: '1d', label: '1일', short: 'D', ms: 86400e3 },
    { key: '3d', label: '3일', short: '3D', ms: 259200e3 },
    { key: '1w', label: '1주', short: 'W', ms: 604800e3 },
    { key: '1M', label: '1달', short: 'M', ms: 2629800e3 },
  ];
  TV.INTERVALS = INTERVALS;
  TV.intervalByKey = (k) => INTERVALS.find((i) => i.key === k) || INTERVALS[5];

  const QUOTES = ['USDT', 'FDUSD', 'USDC', 'TUSD', 'BUSD', 'BTC', 'ETH', 'BNB', 'TRY', 'EUR', 'BRL', 'JPY', 'KRW', 'DAI', 'USD'];
  function splitSymbol(s) {
    for (const q of QUOTES) if (s.endsWith(q) && s.length > q.length) return { base: s.slice(0, -q.length), quote: q };
    return { base: s, quote: '' };
  }
  TV.splitSymbol = splitSymbol;

  function fetchTimeout(url, ms = 8000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    return fetch(url, { signal: ctl.signal }).finally(() => clearTimeout(t));
  }

  /* 자동 재연결 WebSocket */
  class Sock {
    constructor(url, onMsg, onState) {
      this.url = url; this.onMsg = onMsg; this.onState = onState || (() => {});
      this.closed = false; this.retry = 0;
      this._open();
    }
    _open() {
      if (this.closed) return;
      try { this.ws = new WebSocket(this.url); } catch (e) { return this._again(); }
      this.ws.onopen = () => { this.retry = 0; this.onState('open'); };
      this.ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } this.onMsg(m); };
      this.ws.onclose = () => { this.onState('closed'); this._again(); };
      this.ws.onerror = () => { try { this.ws.close(); } catch (_) {} };
    }
    _again() {
      if (this.closed) return;
      clearTimeout(this.t);
      this.t = setTimeout(() => this._open(), Math.min(15000, 1500 * ++this.retry));
    }
    close() {
      this.closed = true; clearTimeout(this.t);
      if (this.ws) { this.ws.onclose = null; this.ws.onerror = null; try { this.ws.close(); } catch (_) {} }
    }
  }

  /* ---------------- Binance ---------------- */
  class BinanceFeed {
    constructor() {
      this.name = 'BINANCE';
      this.live = true;
      this.restBases = ['https://api.binance.com', 'https://data-api.binance.vision', 'https://api1.binance.com'];
      this.wsBases = ['wss://stream.binance.com:9443', 'wss://data-stream.binance.vision'];
      this.rest = this.restBases[0];
      this.wsBase = this.wsBases[0];
      this._all = null;
    }
    async init() {
      for (let i = 0; i < this.restBases.length; i++) {
        try {
          const r = await fetchTimeout(this.restBases[i] + '/api/v3/ping', 4500);
          if (r.ok) {
            this.rest = this.restBases[i];
            this.wsBase = this.wsBases[i === 1 ? 1 : 0];
            return true;
          }
        } catch (_) { /* 다음 시도 */ }
      }
      return false;
    }
    async getBars(symbol, ivKey, opt = {}) {
      const limit = opt.limit || 1000;
      let url = `${this.rest}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${ivKey}&limit=${limit}`;
      if (opt.endTime) url += `&endTime=${Math.floor(opt.endTime)}`;
      const r = await fetchTimeout(url, 12000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      return j.map((k) => ({ time: k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }));
    }
    subscribeBars(symbol, ivKey, cb, onState) {
      const s = new Sock(`${this.wsBase}/ws/${symbol.toLowerCase()}@kline_${ivKey}`, (m) => {
        const k = m.k; if (!k) return;
        cb({ time: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v });
      }, onState);
      return () => s.close();
    }
    async getTickers(symbols) {
      if (!symbols.length) return [];
      const url = `${this.rest}/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(symbols))}`;
      const r = await fetchTimeout(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      return j.map((t) => ({ symbol: t.symbol, last: +t.lastPrice, open: +t.openPrice, high: +t.highPrice, low: +t.lowPrice, volume: +t.volume, quoteVolume: +t.quoteVolume }));
    }
    subscribeTickers(symbols, cb) {
      if (!symbols.length) return () => {};
      const streams = symbols.map((s) => s.toLowerCase() + '@miniTicker').join('/');
      const s = new Sock(`${this.wsBase}/stream?streams=${streams}`, (m) => {
        const d = m.data; if (!d || !d.s) return;
        cb({ symbol: d.s, last: +d.c, open: +d.o, high: +d.h, low: +d.l, volume: +d.v, quoteVolume: +d.q });
      });
      return () => s.close();
    }
    async allSymbols() {
      if (this._all) return this._all;
      const r = await fetchTimeout(`${this.rest}/api/v3/ticker/24hr?type=MINI`, 15000);
      const j = await r.json();
      const rank = (q) => { const i = ['USDT', 'FDUSD', 'USDC', 'BTC', 'ETH', 'BNB'].indexOf(q); return i < 0 ? 9 : i; };
      this._all = j
        .filter((t) => +t.quoteVolume > 0)
        .map((t) => { const sp = splitSymbol(t.symbol); return { symbol: t.symbol, base: sp.base, quote: sp.quote, last: +t.lastPrice, open: +t.openPrice, qv: +t.quoteVolume, desc: `${sp.base} / ${sp.quote}`, type: '크립토' }; })
        .sort((a, b) => rank(a.quote) - rank(b.quote) || b.qv - a.qv);
      return this._all;
    }
    async searchSymbols(q) {
      const all = await this.allSymbols();
      q = (q || '').trim().toUpperCase().replace(/[\s/:-]/g, '');
      if (!q) return all.slice(0, 80);
      const starts = [], contains = [];
      for (const s of all) {
        if (s.symbol.startsWith(q) || s.base === q) starts.push(s);
        else if (s.symbol.includes(q)) contains.push(s);
        if (starts.length > 120) break;
      }
      return starts.concat(contains).slice(0, 120);
    }
  }

  /* ---------------- 데모 (오프라인) ---------------- */
  const DEMO_SYMBOLS = [
    { symbol: 'BTCUSDT', base: 68000, desc: 'Bitcoin / TetherUS', type: '크립토' },
    { symbol: 'ETHUSDT', base: 3400, desc: 'Ethereum / TetherUS', type: '크립토' },
    { symbol: 'SOLUSDT', base: 150, desc: 'Solana / TetherUS', type: '크립토' },
    { symbol: 'BNBUSDT', base: 580, desc: 'BNB / TetherUS', type: '크립토' },
    { symbol: 'XRPUSDT', base: 0.62, desc: 'XRP / TetherUS', type: '크립토' },
    { symbol: 'DOGEUSDT', base: 0.15, desc: 'Dogecoin / TetherUS', type: '크립토' },
    { symbol: 'ADAUSDT', base: 0.45, desc: 'Cardano / TetherUS', type: '크립토' },
    { symbol: 'AAPL', base: 190, desc: 'Apple Inc.', type: '주식' },
    { symbol: 'TSLA', base: 240, desc: 'Tesla, Inc.', type: '주식' },
    { symbol: 'NVDA', base: 120, desc: 'NVIDIA Corporation', type: '주식' },
    { symbol: '005930', base: 72000, desc: '삼성전자', type: '주식' },
    { symbol: 'KOSPI', base: 2650, desc: '코스피 지수', type: '지수' },
    { symbol: 'NDX', base: 18500, desc: 'Nasdaq 100', type: '지수' },
    { symbol: 'EURUSD', base: 1.085, desc: 'Euro / U.S. Dollar', type: '외환' },
    { symbol: 'XAUUSD', base: 2350, desc: 'Gold / U.S. Dollar', type: '원자재' },
  ];

  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  function rnd(i, seed) { const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); }
  function vnoise(x, seed) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); const a = rnd(i, seed), b = rnd(i + 1, seed); return (a + (b - a) * u) * 2 - 1; }
  const OCT = [
    [90 * 86400e3, 0.38], [21 * 86400e3, 0.16], [5 * 86400e3, 0.075], [86400e3, 0.035], [6 * 3600e3, 0.016],
    [3600e3, 0.008], [15 * 60e3, 0.0045], [3 * 60e3, 0.0022], [40e3, 0.0011], [9e3, 0.0005],
  ];

  function alignTime(t, iv) {
    if (iv.key === '1M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
    if (iv.key === '1w') { const off = 4 * 86400e3; return Math.floor((t - off) / iv.ms) * iv.ms + off; }
    return Math.floor(t / iv.ms) * iv.ms;
  }
  function stepTime(t, iv, dir) {
    if (iv.key === '1M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + dir, 1); }
    return t + dir * iv.ms;
  }

  class DemoFeed {
    constructor() { this.name = 'DEMO'; this.live = false; }
    async init() { return true; }
    _meta(symbol) {
      return DEMO_SYMBOLS.find((s) => s.symbol === symbol) || { symbol, base: 50 + hashStr(symbol) * 500, desc: symbol, type: '데모' };
    }
    _price(symbol, t) {
      const m = this._meta(symbol); const seed = hashStr(symbol) * 1000;
      let s = 0;
      for (let k = 0; k < OCT.length; k++) s += OCT[k][1] * vnoise(t / OCT[k][0], seed + k * 17.31);
      return m.base * Math.exp(s);
    }
    _bar(symbol, t, iv, now) {
      const end = Math.min(stepTime(t, iv, 1), now || Infinity);
      const span = end - t;
      const ns = Math.max(4, Math.min(48, Math.round(span / 20e3)));
      const open = this._price(symbol, t);
      let hi = open, lo = open, close = open;
      for (let k = 1; k <= ns; k++) {
        const p = this._price(symbol, t + (span * k) / ns);
        if (p > hi) hi = p; if (p < lo) lo = p; close = p;
      }
      const seed = hashStr(symbol) * 99;
      const r = rnd(Math.floor(t / 60000), seed);
      const vol = (this._meta(symbol).base > 1000 ? 40 : 4e5 / Math.max(0.01, this._meta(symbol).base)) *
        Math.pow(iv.ms / 60000, 0.92) * (0.4 + r * 1.2) * (1 + 40 * Math.abs(close - open) / open) * (span / iv.ms);
      return { time: t, open, high: hi, low: lo, close, volume: vol };
    }
    async getBars(symbol, ivKey, opt = {}) {
      const iv = TV.intervalByKey(ivKey); const limit = opt.limit || 1000;
      const now = Date.now();
      let t = alignTime(opt.endTime ? Math.min(opt.endTime, now) : now, iv);
      if (opt.endTime && t > opt.endTime) t = stepTime(t, iv, -1);
      const out = [];
      const minT = Date.UTC(2012, 0, 1);
      for (let k = 0; k < limit && t >= minT; k++) { out.push(this._bar(symbol, t, iv, now)); t = stepTime(t, iv, -1); }
      await new Promise((r) => setTimeout(r, 120));
      return out.reverse();
    }
    subscribeBars(symbol, ivKey, cb, onState) {
      const iv = TV.intervalByKey(ivKey);
      onState && setTimeout(() => onState('open'), 0);
      const tick = () => { const now = Date.now(); cb(this._bar(symbol, alignTime(now, iv), iv, now)); };
      const h = setInterval(tick, 1000);
      return () => clearInterval(h);
    }
    _ticker(symbol) {
      const now = Date.now();
      const last = this._price(symbol, now), open = this._price(symbol, now - 86400e3);
      let hi = Math.max(last, open), lo = Math.min(last, open);
      for (let k = 1; k < 48; k++) { const p = this._price(symbol, now - k * 1800e3); if (p > hi) hi = p; if (p < lo) lo = p; }
      return { symbol, last, open, high: hi, low: lo, volume: 0, quoteVolume: 0 };
    }
    async getTickers(symbols) { return symbols.map((s) => this._ticker(s)); }
    subscribeTickers(symbols, cb) {
      const h = setInterval(() => symbols.forEach((s) => cb(this._ticker(s))), 1500);
      return () => clearInterval(h);
    }
    async searchSymbols(q) {
      q = (q || '').trim().toUpperCase();
      const list = DEMO_SYMBOLS.map((s) => ({ symbol: s.symbol, desc: s.desc, type: s.type, last: this._price(s.symbol, Date.now()) }));
      if (!q) return list;
      const score = (s) => (s.symbol.startsWith(q) ? 0 : s.symbol.includes(q) ? 1 : s.desc.toUpperCase().includes(q) ? 2 : 9);
      const r = list.filter((s) => score(s) < 9).sort((a, b) => score(a) - score(b));
      if (!r.length && /^[A-Z0-9]{2,12}$/.test(q)) r.push({ symbol: q, desc: '데모 심볼', type: '데모', last: this._price(q, Date.now()) });
      return r;
    }
  }

  TV.BinanceFeed = BinanceFeed;
  TV.DemoFeed = DemoFeed;
  TV.fetchTimeout = fetchTimeout;
})();
