/* 보조지표 계산 라이브러리 */
(function () {
  'use strict';
  const TV = (window.TV = window.TV || {});

  const N = (n) => new Array(n).fill(NaN);
  function source(bars, s) {
    const n = bars.length, o = new Array(n);
    for (let i = 0; i < n; i++) {
      const b = bars[i];
      switch (s) {
        case 'open': o[i] = b.open; break;
        case 'high': o[i] = b.high; break;
        case 'low': o[i] = b.low; break;
        case 'hl2': o[i] = (b.high + b.low) / 2; break;
        case 'hlc3': o[i] = (b.high + b.low + b.close) / 3; break;
        case 'ohlc4': o[i] = (b.open + b.high + b.low + b.close) / 4; break;
        default: o[i] = b.close;
      }
    }
    return o;
  }
  function firstValid(a) { for (let i = 0; i < a.length; i++) if (!isNaN(a[i])) return i; return a.length; }
  function sma(a, len) {
    const n = a.length, o = N(n), f = firstValid(a); let s = 0;
    for (let i = f; i < n; i++) { s += a[i]; if (i - f >= len) s -= a[i - len]; if (i - f >= len - 1) o[i] = s / len; }
    return o;
  }
  function emaK(a, len, k) {
    const n = a.length, o = N(n), f = firstValid(a);
    if (f + len > n) return o;
    let s = 0; for (let i = f; i < f + len; i++) s += a[i];
    let p = s / len; o[f + len - 1] = p;
    for (let i = f + len; i < n; i++) { p = a[i] * k + p * (1 - k); o[i] = p; }
    return o;
  }
  const ema = (a, len) => emaK(a, len, 2 / (len + 1));
  const rma = (a, len) => emaK(a, len, 1 / len);
  function wma(a, len) {
    const n = a.length, o = N(n), f = firstValid(a), den = (len * (len + 1)) / 2;
    for (let i = f + len - 1; i < n; i++) { let s = 0; for (let j = 0; j < len; j++) s += a[i - j] * (len - j); o[i] = s / den; }
    return o;
  }
  function stdev(a, len, ma) {
    const n = a.length, o = N(n);
    for (let i = 0; i < n; i++) {
      if (isNaN(ma[i])) continue;
      let s = 0; for (let j = 0; j < len; j++) { const d = a[i - j] - ma[i]; s += d * d; }
      o[i] = Math.sqrt(s / len);
    }
    return o;
  }
  function highest(a, len) { const n = a.length, o = N(n); for (let i = len - 1; i < n; i++) { let m = -Infinity; for (let j = 0; j < len; j++) if (a[i - j] > m) m = a[i - j]; o[i] = m; } return o; }
  function lowest(a, len) { const n = a.length, o = N(n); for (let i = len - 1; i < n; i++) { let m = Infinity; for (let j = 0; j < len; j++) if (a[i - j] < m) m = a[i - j]; o[i] = m; } return o; }
  function trueRange(b) {
    const n = b.length, o = new Array(n);
    for (let i = 0; i < n; i++) {
      if (i === 0) { o[i] = b[i].high - b[i].low; continue; }
      const pc = b[i - 1].close;
      o[i] = Math.max(b[i].high - b[i].low, Math.abs(b[i].high - pc), Math.abs(b[i].low - pc));
    }
    return o;
  }
  const maBy = (type, a, len) => (type === 'EMA' ? ema(a, len) : type === 'WMA' ? wma(a, len) : type === 'RMA' ? rma(a, len) : sma(a, len));
  const H = (b) => b.map((x) => x.high), L = (b) => b.map((x) => x.low), C = (b) => b.map((x) => x.close);

  const SRC = { key: 'source', label: '소스', type: 'select', options: ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'], def: 'close' };

  const DEFS = [
    {
      type: 'vol', name: '거래량 (Volume)', short: 'Vol', group: '거래량', overlay: true, special: 'volume', format: 'volume',
      inputs: [{ key: 'maLength', label: 'MA 길이', type: 'number', def: 20, min: 1 }, { key: 'showMA', label: '이동평균 표시', type: 'bool', def: false }],
      plots: [{ key: 'vol', label: '거래량', color: '#26a69a', type: 'volume' }, { key: 'ma', label: '거래량 MA', color: '#2962ff', type: 'line', width: 1 }],
      calc(b, p) { const v = b.map((x) => x.volume); return { vol: v, ma: p.showMA ? sma(v, p.maLength) : N(b.length) }; },
    },
    {
      type: 'sma', name: '이동평균 (MA)', short: 'MA', group: '추세', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 20, min: 1 }, SRC, { key: 'offset', label: '오프셋', type: 'number', def: 0 }],
      plots: [{ key: 'ma', label: 'MA', color: '#2962ff', width: 1, offset: (p) => p.offset }],
      calc(b, p) { return { ma: sma(source(b, p.source), p.length) }; },
    },
    {
      type: 'ema', name: '지수 이동평균 (EMA)', short: 'EMA', group: '추세', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 9, min: 1 }, SRC, { key: 'offset', label: '오프셋', type: 'number', def: 0 }],
      plots: [{ key: 'ma', label: 'EMA', color: '#ff9800', width: 1, offset: (p) => p.offset }],
      calc(b, p) { return { ma: ema(source(b, p.source), p.length) }; },
    },
    {
      type: 'wma', name: '가중 이동평균 (WMA)', short: 'WMA', group: '추세', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 9, min: 1 }, SRC],
      plots: [{ key: 'ma', label: 'WMA', color: '#e91e63', width: 1 }],
      calc(b, p) { return { ma: wma(source(b, p.source), p.length) }; },
    },
    {
      type: 'ma3', name: '이동평균 리본 (MA 3종)', short: 'MA Ribbon', group: '추세', overlay: true,
      inputs: [{ key: 'type', label: '종류', type: 'select', options: ['SMA', 'EMA', 'WMA'], def: 'SMA' }, { key: 'l1', label: '길이 1', type: 'number', def: 20 }, { key: 'l2', label: '길이 2', type: 'number', def: 60 }, { key: 'l3', label: '길이 3', type: 'number', def: 120 }],
      plots: [{ key: 'a', label: 'MA1', color: '#f23645', width: 1 }, { key: 'b', label: 'MA2', color: '#4caf50', width: 1 }, { key: 'c', label: 'MA3', color: '#2962ff', width: 1 }],
      calc(b, p) { const s = C(b); return { a: maBy(p.type, s, p.l1), b: maBy(p.type, s, p.l2), c: maBy(p.type, s, p.l3) }; },
    },
    {
      type: 'bb', name: '볼린저 밴드 (Bollinger Bands)', short: 'BB', group: '변동성', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 20, min: 1 }, SRC, { key: 'mult', label: '표준편차', type: 'number', def: 2, step: 0.1 }],
      plots: [{ key: 'basis', label: '기준선', color: '#ff6d00', width: 1 }, { key: 'upper', label: '상단', color: '#2962ff', width: 1 }, { key: 'lower', label: '하단', color: '#2962ff', width: 1 }],
      fills: [{ a: 'upper', b: 'lower', color: 'rgba(33,150,243,0.08)' }],
      calc(b, p) {
        const s = source(b, p.source), m = sma(s, p.length), d = stdev(s, p.length, m);
        return { basis: m, upper: m.map((v, i) => v + p.mult * d[i]), lower: m.map((v, i) => v - p.mult * d[i]) };
      },
    },
    {
      type: 'env', name: '엔벨로프 (Envelope)', short: 'Env', group: '변동성', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 20 }, { key: 'pct', label: '퍼센트', type: 'number', def: 10, step: 0.5 }, SRC],
      plots: [{ key: 'basis', label: '기준', color: '#ff6d00', width: 1 }, { key: 'upper', label: '상단', color: '#2962ff', width: 1 }, { key: 'lower', label: '하단', color: '#2962ff', width: 1 }],
      fills: [{ a: 'upper', b: 'lower', color: 'rgba(33,150,243,0.06)' }],
      calc(b, p) { const m = sma(source(b, p.source), p.length); return { basis: m, upper: m.map((v) => v * (1 + p.pct / 100)), lower: m.map((v) => v * (1 - p.pct / 100)) }; },
    },
    {
      type: 'donchian', name: '돈치안 채널 (Donchian)', short: 'DC', group: '변동성', overlay: true,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 20 }],
      plots: [{ key: 'upper', label: '상단', color: '#2962ff', width: 1 }, { key: 'basis', label: '기준', color: '#ff6d00', width: 1 }, { key: 'lower', label: '하단', color: '#2962ff', width: 1 }],
      fills: [{ a: 'upper', b: 'lower', color: 'rgba(33,150,243,0.06)' }],
      calc(b, p) { const u = highest(H(b), p.length), l = lowest(L(b), p.length); return { upper: u, lower: l, basis: u.map((v, i) => (v + l[i]) / 2) }; },
    },
    {
      type: 'vwap', name: 'VWAP', short: 'VWAP', group: '거래량', overlay: true,
      inputs: [{ key: 'source', label: '소스', type: 'select', options: ['hlc3', 'close', 'ohlc4'], def: 'hlc3' }],
      plots: [{ key: 'vwap', label: 'VWAP', color: '#2962ff', width: 1 }],
      calc(b, p) {
        const s = source(b, p.source), o = N(b.length); let pv = 0, vv = 0, day = -1;
        for (let i = 0; i < b.length; i++) {
          const d = Math.floor(b[i].time / 86400e3);
          if (d !== day) { day = d; pv = 0; vv = 0; }
          pv += s[i] * b[i].volume; vv += b[i].volume; o[i] = vv ? pv / vv : s[i];
        }
        return { vwap: o };
      },
    },
    {
      type: 'ichimoku', name: '일목균형표 (Ichimoku)', short: 'Ichimoku', group: '추세', overlay: true,
      inputs: [{ key: 'conv', label: '전환선', type: 'number', def: 9 }, { key: 'base', label: '기준선', type: 'number', def: 26 }, { key: 'spanB', label: '선행스팬2', type: 'number', def: 52 }, { key: 'disp', label: '이동', type: 'number', def: 26 }],
      plots: [
        { key: 'conv', label: '전환선', color: '#2962ff', width: 1 },
        { key: 'base', label: '기준선', color: '#b71c1c', width: 1 },
        { key: 'lag', label: '후행스팬', color: '#43a047', width: 1, offset: (p) => -(p.disp - 1) },
        { key: 'spanA', label: '선행스팬1', color: '#a5d6a7', width: 1, offset: (p) => p.disp - 1 },
        { key: 'spanB', label: '선행스팬2', color: '#ef9a9a', width: 1, offset: (p) => p.disp - 1 },
      ],
      fills: [{ a: 'spanA', b: 'spanB', colorUp: 'rgba(67,160,71,0.12)', colorDown: 'rgba(244,67,54,0.12)' }],
      calc(b, p) {
        const h = H(b), l = L(b);
        const dc = (n) => { const u = highest(h, n), d = lowest(l, n); return u.map((v, i) => (v + d[i]) / 2); };
        const conv = dc(p.conv), base = dc(p.base);
        return { conv, base, lag: C(b), spanA: conv.map((v, i) => (v + base[i]) / 2), spanB: dc(p.spanB) };
      },
    },
    {
      type: 'psar', name: '파라볼릭 SAR', short: 'SAR', group: '추세', overlay: true,
      inputs: [{ key: 'start', label: '시작', type: 'number', def: 0.02, step: 0.01 }, { key: 'inc', label: '증가', type: 'number', def: 0.02, step: 0.01 }, { key: 'max', label: '최대', type: 'number', def: 0.2, step: 0.01 }],
      plots: [{ key: 'sar', label: 'SAR', color: '#2962ff', type: 'cross' }],
      calc(b, p) {
        const n = b.length, o = N(n); if (n < 2) return { sar: o };
        let up = b[1].close >= b[0].close, af = p.start, ep = up ? b[0].high : b[0].low, sar = up ? b[0].low : b[0].high;
        for (let i = 1; i < n; i++) {
          sar = sar + af * (ep - sar);
          if (up) {
            sar = Math.min(sar, b[i - 1].low, i > 1 ? b[i - 2].low : b[i - 1].low);
            if (b[i].low < sar) { up = false; sar = ep; ep = b[i].low; af = p.start; }
            else if (b[i].high > ep) { ep = b[i].high; af = Math.min(af + p.inc, p.max); }
          } else {
            sar = Math.max(sar, b[i - 1].high, i > 1 ? b[i - 2].high : b[i - 1].high);
            if (b[i].high > sar) { up = true; sar = ep; ep = b[i].high; af = p.start; }
            else if (b[i].low < ep) { ep = b[i].low; af = Math.min(af + p.inc, p.max); }
          }
          o[i] = sar;
        }
        return { sar: o };
      },
    },
    {
      type: 'supertrend', name: '슈퍼트렌드 (Supertrend)', short: 'Supertrend', group: '추세', overlay: true,
      inputs: [{ key: 'atr', label: 'ATR 길이', type: 'number', def: 10 }, { key: 'factor', label: '배수', type: 'number', def: 3, step: 0.1 }],
      plots: [{ key: 'up', label: '상승', color: '#089981', width: 2 }, { key: 'dn', label: '하락', color: '#f23645', width: 2 }],
      calc(b, p) {
        const n = b.length, atr = rma(trueRange(b), p.atr), up = N(n), dn = N(n);
        let fu = NaN, fl = NaN, dir = 1;
        for (let i = 0; i < n; i++) {
          if (isNaN(atr[i])) continue;
          const hl2 = (b[i].high + b[i].low) / 2, bu = hl2 + p.factor * atr[i], bl = hl2 - p.factor * atr[i];
          const pc = i ? b[i - 1].close : b[i].close;
          const nfu = isNaN(fu) || bu < fu || pc > fu ? bu : fu;
          const nfl = isNaN(fl) || bl > fl || pc < fl ? bl : fl;
          if (!isNaN(fu)) { if (dir === -1 && b[i].close > fu) dir = 1; else if (dir === 1 && b[i].close < fl) dir = -1; }
          fu = nfu; fl = nfl;
          if (dir === 1) up[i] = fl; else dn[i] = fu;
        }
        return { up, dn };
      },
    },
    /* ---- 별도 패널 ---- */
    {
      type: 'rsi', name: '상대강도지수 (RSI)', short: 'RSI', group: '오실레이터', precision: 2,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 14, min: 1 }, SRC, { key: 'maLen', label: 'MA 길이', type: 'number', def: 14 }, { key: 'upper', label: '과매수', type: 'number', def: 70 }, { key: 'lower', label: '과매도', type: 'number', def: 30 }],
      plots: [{ key: 'rsi', label: 'RSI', color: '#7e57c2', width: 1 }, { key: 'ma', label: 'RSI MA', color: '#f7c600', width: 1 }],
      levels: (p) => [{ value: p.upper }, { value: 50 }, { value: p.lower }],
      band: (p) => ({ from: p.upper, to: p.lower, color: 'rgba(126,87,194,0.1)' }),
      calc(b, p) {
        const s = source(b, p.source), n = s.length, u = N(n), d = N(n);
        for (let i = 1; i < n; i++) { const c = s[i] - s[i - 1]; u[i] = Math.max(c, 0); d[i] = Math.max(-c, 0); }
        const ru = rma(u, p.length), rd = rma(d, p.length);
        const rsi = ru.map((v, i) => (rd[i] === 0 ? 100 : v === 0 ? 0 : 100 - 100 / (1 + v / rd[i])));
        return { rsi, ma: sma(rsi, p.maLen) };
      },
    },
    {
      type: 'macd', name: 'MACD', short: 'MACD', group: '오실레이터',
      inputs: [{ key: 'fast', label: '단기', type: 'number', def: 12 }, { key: 'slow', label: '장기', type: 'number', def: 26 }, { key: 'signal', label: '시그널', type: 'number', def: 9 }, SRC],
      plots: [{ key: 'hist', label: '히스토그램', color: '#26a69a', type: 'histogram' }, { key: 'macd', label: 'MACD', color: '#2962ff', width: 1 }, { key: 'sig', label: '시그널', color: '#ff6d00', width: 1 }],
      levels: () => [{ value: 0, solid: true }],
      calc(b, p) {
        const s = source(b, p.source), f = ema(s, p.fast), sl = ema(s, p.slow);
        const macd = f.map((v, i) => v - sl[i]), sig = ema(macd, p.signal), hist = macd.map((v, i) => v - sig[i]);
        const hc = hist.map((v, i) => { const pv = hist[i - 1]; return v >= 0 ? (pv === undefined || v >= pv ? '#26a69a' : '#b2dfdb') : (pv === undefined || v <= pv ? '#ff5252' : '#ffcdd2'); });
        return { macd, sig, hist, histColors: hc };
      },
    },
    {
      type: 'stoch', name: '스토캐스틱 (Stochastic)', short: 'Stoch', group: '오실레이터', precision: 2,
      inputs: [{ key: 'k', label: '%K 길이', type: 'number', def: 14 }, { key: 'smooth', label: '%K 스무딩', type: 'number', def: 1 }, { key: 'd', label: '%D 스무딩', type: 'number', def: 3 }],
      plots: [{ key: 'k', label: '%K', color: '#2962ff', width: 1 }, { key: 'd', label: '%D', color: '#ff6d00', width: 1 }],
      levels: () => [{ value: 80 }, { value: 50 }, { value: 20 }],
      band: () => ({ from: 80, to: 20, color: 'rgba(33,150,243,0.08)' }),
      calc(b, p) {
        const hh = highest(H(b), p.k), ll = lowest(L(b), p.k);
        const raw = b.map((x, i) => (hh[i] === ll[i] ? 50 : (100 * (x.close - ll[i])) / (hh[i] - ll[i])));
        const k = sma(raw, p.smooth); return { k, d: sma(k, p.d) };
      },
    },
    {
      type: 'stochrsi', name: '스토캐스틱 RSI', short: 'Stoch RSI', group: '오실레이터', precision: 2,
      inputs: [{ key: 'k', label: 'K', type: 'number', def: 3 }, { key: 'd', label: 'D', type: 'number', def: 3 }, { key: 'rsi', label: 'RSI 길이', type: 'number', def: 14 }, { key: 'stoch', label: '스토캐스틱 길이', type: 'number', def: 14 }],
      plots: [{ key: 'k', label: 'K', color: '#2962ff', width: 1 }, { key: 'd', label: 'D', color: '#ff6d00', width: 1 }],
      levels: () => [{ value: 80 }, { value: 50 }, { value: 20 }],
      band: () => ({ from: 80, to: 20, color: 'rgba(33,150,243,0.08)' }),
      calc(b, p) {
        const r = DEFS.find((d) => d.type === 'rsi').calc(b, { length: p.rsi, source: 'close', maLen: 1 }).rsi;
        const hh = highest(r, p.stoch), ll = lowest(r, p.stoch);
        const raw = r.map((v, i) => (isNaN(hh[i]) ? NaN : hh[i] === ll[i] ? 50 : (100 * (v - ll[i])) / (hh[i] - ll[i])));
        const k = sma(raw, p.k); return { k, d: sma(k, p.d) };
      },
    },
    {
      type: 'cci', name: 'CCI', short: 'CCI', group: '오실레이터', precision: 2,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 20 }],
      plots: [{ key: 'cci', label: 'CCI', color: '#2962ff', width: 1 }],
      levels: () => [{ value: 100 }, { value: 0 }, { value: -100 }],
      band: () => ({ from: 100, to: -100, color: 'rgba(33,150,243,0.08)' }),
      calc(b, p) {
        const tp = source(b, 'hlc3'), m = sma(tp, p.length), o = N(b.length);
        for (let i = 0; i < b.length; i++) { if (isNaN(m[i])) continue; let md = 0; for (let j = 0; j < p.length; j++) md += Math.abs(tp[i - j] - m[i]); md /= p.length; o[i] = md ? (tp[i] - m[i]) / (0.015 * md) : 0; }
        return { cci: o };
      },
    },
    {
      type: 'willr', name: '윌리엄스 %R', short: '%R', group: '오실레이터', precision: 2,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 14 }],
      plots: [{ key: 'r', label: '%R', color: '#7e57c2', width: 1 }],
      levels: () => [{ value: -20 }, { value: -50 }, { value: -80 }],
      band: () => ({ from: -20, to: -80, color: 'rgba(126,87,194,0.1)' }),
      calc(b, p) { const hh = highest(H(b), p.length), ll = lowest(L(b), p.length); return { r: b.map((x, i) => (hh[i] === ll[i] ? -50 : (100 * (x.close - hh[i])) / (hh[i] - ll[i]))) }; },
    },
    {
      type: 'mom', name: '모멘텀 (Momentum)', short: 'Mom', group: '오실레이터',
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 10 }, SRC],
      plots: [{ key: 'm', label: 'Mom', color: '#2962ff', width: 1 }],
      levels: () => [{ value: 0 }],
      calc(b, p) { const s = source(b, p.source); return { m: s.map((v, i) => (i >= p.length ? v - s[i - p.length] : NaN)) }; },
    },
    {
      type: 'dmi', name: 'DMI / ADX', short: 'DMI', group: '추세', precision: 2,
      inputs: [{ key: 'length', label: 'DI 길이', type: 'number', def: 14 }, { key: 'adx', label: 'ADX 스무딩', type: 'number', def: 14 }],
      plots: [{ key: 'adx', label: 'ADX', color: '#f23645', width: 1 }, { key: 'plus', label: '+DI', color: '#2962ff', width: 1 }, { key: 'minus', label: '-DI', color: '#ff6d00', width: 1 }],
      calc(b, p) {
        const n = b.length, pdm = N(n), mdm = N(n);
        for (let i = 1; i < n; i++) { const up = b[i].high - b[i - 1].high, dn = b[i - 1].low - b[i].low; pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0; }
        const tr = trueRange(b); tr[0] = NaN;
        const atr = rma(tr, p.length), ps = rma(pdm, p.length), ms = rma(mdm, p.length);
        const plus = ps.map((v, i) => (100 * v) / atr[i]), minus = ms.map((v, i) => (100 * v) / atr[i]);
        const dx = plus.map((v, i) => { const s = v + minus[i]; return isNaN(s) ? NaN : (100 * Math.abs(v - minus[i])) / (s || 1); });
        return { plus, minus, adx: rma(dx, p.adx) };
      },
    },
    {
      type: 'atr', name: '평균 실제 범위 (ATR)', short: 'ATR', group: '변동성',
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 14 }, { key: 'smooth', label: '스무딩', type: 'select', options: ['RMA', 'SMA', 'EMA', 'WMA'], def: 'RMA' }],
      plots: [{ key: 'atr', label: 'ATR', color: '#b71c1c', width: 1 }],
      calc(b, p) { return { atr: maBy(p.smooth, trueRange(b), p.length) }; },
    },
    {
      type: 'obv', name: '온밸런스 볼륨 (OBV)', short: 'OBV', group: '거래량', format: 'volume',
      inputs: [],
      plots: [{ key: 'obv', label: 'OBV', color: '#2962ff', width: 1 }],
      calc(b) { const o = new Array(b.length); let s = 0; for (let i = 0; i < b.length; i++) { if (i) s += b[i].close > b[i - 1].close ? b[i].volume : b[i].close < b[i - 1].close ? -b[i].volume : 0; o[i] = s; } return { obv: o }; },
    },
    {
      type: 'mfi', name: '자금 흐름 지수 (MFI)', short: 'MFI', group: '거래량', precision: 2,
      inputs: [{ key: 'length', label: '길이', type: 'number', def: 14 }],
      plots: [{ key: 'mfi', label: 'MFI', color: '#7e57c2', width: 1 }],
      levels: () => [{ value: 80 }, { value: 20 }],
      band: () => ({ from: 80, to: 20, color: 'rgba(126,87,194,0.1)' }),
      calc(b, p) {
        const tp = source(b, 'hlc3'), n = b.length, o = N(n);
        for (let i = p.length; i < n; i++) {
          let pos = 0, neg = 0;
          for (let j = i - p.length + 1; j <= i; j++) { const mf = tp[j] * b[j].volume; if (tp[j] > tp[j - 1]) pos += mf; else if (tp[j] < tp[j - 1]) neg += mf; }
          o[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
        }
        return { mfi: o };
      },
    },
  ];

  const byType = {};
  DEFS.forEach((d) => (byType[d.type] = d));

  TV.Indicators = {
    list: DEFS,
    get: (t) => byType[t],
    defaultInputs(def) { const o = {}; def.inputs.forEach((i) => (o[i.key] = i.def)); return o; },
    defaultStyles(def) { const o = {}; def.plots.forEach((p) => (o[p.key] = { color: p.color, width: p.width || 1, visible: true })); return o; },
    title(ind) {
      const def = byType[ind.type]; if (!def) return ind.type;
      const vals = def.inputs.filter((i) => i.type !== 'bool' && !(i.key === 'offset' && !ind.inputs[i.key])).map((i) => ind.inputs[i.key]);
      return def.short + (vals.length ? ' ' + vals.join(' ') : '');
    },
    fn: { sma, ema, rma, wma, stdev, highest, lowest, trueRange, source },
  };
})();
