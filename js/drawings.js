/* 드로잉(선긋기) 도구 엔진 */
(function () {
  'use strict';
  const TV = (window.TV = window.TV || {});
  const TOL = 6;
  const uid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- 기하 유틸 ---------- */
  function distSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function far(a, b, env) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    if (l < 1e-9) return { x: b.x, y: b.y };
    const k = (3 * (env.W + env.H)) / l;
    return { x: b.x + dx * k, y: b.y + dy * k };
  }
  function inPoly(p, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  }
  function nearPoly(p, pts, closed) {
    for (let i = 0; i < pts.length - 1; i++) if (distSeg(p, pts[i], pts[i + 1]) < TOL) return true;
    return closed && pts.length > 2 && distSeg(p, pts[pts.length - 1], pts[0]) < TOL;
  }
  function inRect(p, x0, y0, x1, y1, pad = 0) {
    return p.x >= Math.min(x0, x1) - pad && p.x <= Math.max(x0, x1) + pad && p.y >= Math.min(y0, y1) - pad && p.y <= Math.max(y0, y1) + pad;
  }
  function dashArr(dash, w) {
    if (dash === 'dashed') return [6 + w * 2, 4 + w];
    if (dash === 'dotted') return [w, 2 + w * 1.5];
    return [];
  }
  function stroke(ctx, s, override) {
    ctx.strokeStyle = (override && override.color) || s.color;
    ctx.lineWidth = (override && override.width) || s.width || 1;
    ctx.setLineDash(dashArr((override && override.dash) || s.dash, ctx.lineWidth));
    ctx.lineCap = s.dash === 'dotted' ? 'round' : 'butt';
  }
  function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  function poly(ctx, pts, close) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); if (close) ctx.closePath(); }
  function arrowHead(ctx, a, b, size, color) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.setLineDash([]); ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - size * Math.cos(ang - 0.45), b.y - size * Math.sin(ang - 0.45));
    ctx.lineTo(b.x - size * Math.cos(ang + 0.45), b.y - size * Math.sin(ang + 0.45));
    ctx.closePath(); ctx.fill();
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /* 라벨 박스 (여러 줄) */
  function labelBox(ctx, lines, cx, y, bg, fg, anchor = 'center', valign = 'middle') {
    ctx.font = '12px ' + TV.FONT;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16, lh = 16, h = lines.length * lh + 8;
    let x = anchor === 'center' ? cx - w / 2 : anchor === 'left' ? cx : cx - w;
    let yy = valign === 'middle' ? y - h / 2 : valign === 'top' ? y : y - h;
    ctx.setLineDash([]);
    ctx.fillStyle = bg; rrect(ctx, x, yy, w, h, 4); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, x + w / 2, yy + 4 + lh * i + lh / 2));
    return { x, y: yy, w, h };
  }
  function fmtDur(ms) {
    const m = Math.round(Math.abs(ms) / 60000);
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    const out = [];
    if (d) out.push(d + '일'); if (h) out.push(h + '시간'); if (mm && d < 3) out.push(mm + '분');
    return out.join(' ') || '0분';
  }
  function hexA(c, a) {
    if (!c) return c;
    if (c.startsWith('rgba')) return c.replace(/[\d.]+\)$/, a + ')');
    if (c.startsWith('rgb(')) return c.replace('rgb(', 'rgba(').replace(')', ',' + a + ')');
    let h = c.replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  TV.hexA = hexA;

  const FIB_RET = [
    { v: 0, c: '#787b86' }, { v: 0.236, c: '#f23645' }, { v: 0.382, c: '#ff9800' }, { v: 0.5, c: '#4caf50' },
    { v: 0.618, c: '#089981' }, { v: 0.786, c: '#00bcd4' }, { v: 1, c: '#787b86' }, { v: 1.618, c: '#2962ff' },
    { v: 2.618, c: '#f23645' }, { v: 3.618, c: '#9c27b0' }, { v: 4.236, c: '#e91e63' },
  ];
  const FIB_EXT = [
    { v: 0, c: '#787b86' }, { v: 0.236, c: '#f23645' }, { v: 0.382, c: '#ff9800' }, { v: 0.5, c: '#4caf50' },
    { v: 0.618, c: '#089981' }, { v: 0.786, c: '#00bcd4' }, { v: 1, c: '#787b86' }, { v: 1.618, c: '#2962ff' },
    { v: 2.618, c: '#f23645' },
  ];

  const LINE = { color: '#2962ff', width: 2, dash: 'solid' };
  const THIN = { color: '#2962ff', width: 1, dash: 'solid' };

  function rectHandles(P) { const [a, b] = P; return [a, b, { x: a.x, y: b.y }, { x: b.x, y: a.y }, { x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, { x: a.x, y: (a.y + b.y) / 2 }, { x: b.x, y: (a.y + b.y) / 2 }]; }
  function rectDrag(d, h, pt) {
    const [a, b] = d.points;
    if (h === 0) { a.t = pt.t; a.p = pt.p; } else if (h === 1) { b.t = pt.t; b.p = pt.p; }
    else if (h === 2) { a.t = pt.t; b.p = pt.p; } else if (h === 3) { b.t = pt.t; a.p = pt.p; }
    else if (h === 4) a.p = pt.p; else if (h === 5) b.p = pt.p; else if (h === 6) a.t = pt.t; else if (h === 7) b.t = pt.t;
  }

  /* ---------- 도구 정의 ---------- */
  const TOOLS = {
    trendline: {
      name: '추세선', n: 2, style: LINE, kind: 'line',
      draw(ctx, d, P, env) {
        stroke(ctx, d.style);
        let a = P[0], b = P[1];
        if (d.style.extendLeft) a = far(P[1], P[0], env);
        if (d.style.extendRight) b = far(P[0], P[1], env);
        line(ctx, a, b);
        if (d.style.showInfo && env.selected) {
          const dp = d.points[1].p - d.points[0].p, pct = (dp / d.points[0].p) * 100;
          const bars = Math.round(env.c.timeToIndex(d.points[1].t) - env.c.timeToIndex(d.points[0].t));
          labelBox(ctx, [`${env.c.fmtPrice(dp)} (${pct.toFixed(2)}%)`, `${bars} 바, ${fmtDur(d.points[1].t - d.points[0].t)}`], P[1].x, P[1].y - 26, env.theme.labelBg, env.theme.labelText);
        }
      },
      hit(d, P, p, env) {
        let a = P[0], b = P[1];
        if (d.style.extendLeft) a = far(P[1], P[0], env);
        if (d.style.extendRight) b = far(P[0], P[1], env);
        return distSeg(p, a, b) < TOL;
      },
    },
    ray: {
      name: '레이', n: 2, style: LINE, kind: 'line',
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, P[0], far(P[0], P[1], env)); },
      hit: (d, P, p, env) => distSeg(p, P[0], far(P[0], P[1], env)) < TOL,
    },
    extended: {
      name: '연장선', n: 2, style: LINE, kind: 'line',
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, far(P[1], P[0], env), far(P[0], P[1], env)); },
      hit: (d, P, p, env) => distSeg(p, far(P[1], P[0], env), far(P[0], P[1], env)) < TOL,
    },
    infoline: {
      name: '정보선', n: 2, style: LINE, kind: 'line',
      draw(ctx, d, P, env) {
        stroke(ctx, d.style); line(ctx, P[0], P[1]);
        const c = env.c, dp = d.points[1].p - d.points[0].p, pct = (dp / d.points[0].p) * 100;
        const bars = Math.round(c.timeToIndex(d.points[1].t) - c.timeToIndex(d.points[0].t));
        const ang = (Math.atan2(-(P[1].y - P[0].y), P[1].x - P[0].x) * 180) / Math.PI;
        labelBox(ctx, [`${c.fmtPrice(dp)} (${pct.toFixed(2)}%)`, `${bars} 바, ${fmtDur(d.points[1].t - d.points[0].t)}`, `${ang.toFixed(1)}°`],
          (P[0].x + P[1].x) / 2, Math.max(P[0].y, P[1].y) + 36, env.theme.labelBg, env.theme.labelText);
      },
      hit: (d, P, p) => distSeg(p, P[0], P[1]) < TOL,
    },
    hline: {
      name: '수평선', n: 1, style: THIN, kind: 'line', priceLabel: true, moveY: true,
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, { x: 0, y: P[0].y }, { x: env.W, y: P[0].y }); drawText(ctx, d, env.W - 6, P[0].y - 4, 'right'); },
      hit: (d, P, p) => Math.abs(p.y - P[0].y) < TOL,
    },
    hray: {
      name: '수평 레이', n: 1, style: THIN, kind: 'line', priceLabel: true,
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, P[0], { x: env.W + 10, y: P[0].y }); drawText(ctx, d, P[0].x + 4, P[0].y - 4, 'left'); },
      hit: (d, P, p) => Math.abs(p.y - P[0].y) < TOL && p.x >= P[0].x - TOL,
    },
    vline: {
      name: '수직선', n: 1, style: THIN, kind: 'line', timeLabel: true,
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, { x: P[0].x, y: env.top }, { x: P[0].x, y: env.bottom }); },
      hit: (d, P, p) => Math.abs(p.x - P[0].x) < TOL,
    },
    crossline: {
      name: '교차선', n: 1, style: THIN, kind: 'line', priceLabel: true, timeLabel: true,
      draw(ctx, d, P, env) { stroke(ctx, d.style); line(ctx, { x: 0, y: P[0].y }, { x: env.W, y: P[0].y }); line(ctx, { x: P[0].x, y: env.top }, { x: P[0].x, y: env.bottom }); },
      hit: (d, P, p) => Math.abs(p.x - P[0].x) < TOL || Math.abs(p.y - P[0].y) < TOL,
    },
    channel: {
      name: '평행 채널', n: 3, style: Object.assign({ fill: 'rgba(41,98,255,0.15)' }, LINE), kind: 'shape',
      geom(P) {
        const [a, b, c] = P;
        const dy = Math.abs(b.x - a.x) < 1e-6 ? 0 : c.y - (a.y + ((c.x - a.x) * (b.y - a.y)) / (b.x - a.x));
        return { a, b, qa: { x: a.x, y: a.y + dy }, qb: { x: b.x, y: b.y + dy } };
      },
      draw(ctx, d, P, env) {
        const g = this.geom(P);
        let a = g.a, b = g.b, qa = g.qa, qb = g.qb;
        if (d.style.extendRight) { b = far(a, b, env); qb = far(qa, qb, env); }
        if (d.style.extendLeft) { a = far(g.b, g.a, env); qa = far(g.qb, g.qa, env); }
        if (d.style.fill) { ctx.fillStyle = d.style.fill; poly(ctx, [a, b, qb, qa], true); ctx.fill(); }
        stroke(ctx, d.style); line(ctx, a, b); line(ctx, qa, qb);
        stroke(ctx, d.style, { dash: 'dashed', width: 1 });
        line(ctx, { x: (a.x + qa.x) / 2, y: (a.y + qa.y) / 2 }, { x: (b.x + qb.x) / 2, y: (b.y + qb.y) / 2 });
      },
      handles(d, P) { const g = this.geom(P); return [g.a, g.b, { x: (g.qa.x + g.qb.x) / 2, y: (g.qa.y + g.qb.y) / 2 }, g.qa, g.qb]; },
      dragHandle(d, h, pt, orig, c) {
        if (h <= 1) { d.points[h] = pt; return; }
        // 평행선 이동: 두번째 선 위의 점으로 오프셋 설정
        d.points[2] = pt;
      },
      hit(d, P, p) { const g = this.geom(P); return distSeg(p, g.a, g.b) < TOL || distSeg(p, g.qa, g.qb) < TOL || (d.style.fill && inPoly(p, [g.a, g.b, g.qb, g.qa])); },
    },
    pitchfork: {
      name: '피치포크', n: 3, style: Object.assign({ fill: 'rgba(242,54,69,0.08)' }, LINE, { color: '#f23645' }), kind: 'shape',
      geom(P, env) {
        const [a, b, c] = P, m = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
        const dx = m.x - a.x, dy = m.y - a.y;
        const mf = far(a, m, env);
        return { a, b, c, m, mf, bf: far(b, { x: b.x + dx, y: b.y + dy }, env), cf: far(c, { x: c.x + dx, y: c.y + dy }, env) };
      },
      draw(ctx, d, P, env) {
        const g = this.geom(P, env);
        if (d.style.fill) { ctx.fillStyle = d.style.fill; poly(ctx, [g.b, g.bf, g.cf, g.c], true); ctx.fill(); }
        stroke(ctx, d.style); line(ctx, g.a, g.mf); line(ctx, g.b, g.c); line(ctx, g.b, g.bf); line(ctx, g.c, g.cf);
      },
      hit(d, P, p, env) { const g = this.geom(P, env); return distSeg(p, g.a, g.mf) < TOL || distSeg(p, g.b, g.c) < TOL || distSeg(p, g.b, g.bf) < TOL || distSeg(p, g.c, g.cf) < TOL; },
    },
    fib: {
      name: '피보나치 되돌림', n: 2, style: { color: '#787b86', width: 1, dash: 'solid', fill: true, extendRight: false }, kind: 'fib',
      lv(d, env) {
        const [p0, p1] = d.points;
        return (d.levels || FIB_RET).filter((l) => l.on !== false).map((l) => { const price = p1.p + (p0.p - p1.p) * l.v; return { ...l, price, y: env.c.priceToY(env.pane, price) }; });
      },
      draw(ctx, d, P, env) {
        const lv = this.lv(d, env);
        const x0 = Math.min(P[0].x, P[1].x), x1 = d.style.extendRight ? env.W : Math.max(P[0].x, P[1].x);
        const x0e = d.style.extendLeft ? 0 : x0;
        if (d.style.fill) {
          const sorted = lv.slice().sort((a, b) => a.v - b.v);
          for (let i = 0; i < sorted.length - 1; i++) {
            ctx.fillStyle = hexA(sorted[i + 1].c, 0.1);
            ctx.fillRect(x0e, Math.min(sorted[i].y, sorted[i + 1].y), x1 - x0e, Math.abs(sorted[i + 1].y - sorted[i].y));
          }
        }
        ctx.font = '11px ' + TV.FONT; ctx.textBaseline = 'middle';
        lv.forEach((l) => {
          stroke(ctx, d.style, { color: l.c });
          line(ctx, { x: x0e, y: l.y }, { x: x1, y: l.y });
          ctx.fillStyle = l.c; ctx.textAlign = 'right';
          ctx.fillText(`${l.v} (${env.c.fmtPrice(l.price)})`, x0e - 4, l.y);
        });
        stroke(ctx, d.style, { dash: 'dashed', color: hexA(d.style.color, 0.8) }); line(ctx, P[0], P[1]);
      },
      hit(d, P, p, env) {
        if (distSeg(p, P[0], P[1]) < TOL) return true;
        const x0 = d.style.extendLeft ? 0 : Math.min(P[0].x, P[1].x), x1 = d.style.extendRight ? env.W : Math.max(P[0].x, P[1].x);
        const lv = this.lv(d, env);
        if (p.x < x0 - TOL || p.x > x1 + TOL) return false;
        const ys = lv.map((l) => l.y);
        return lv.some((l) => Math.abs(l.y - p.y) < TOL) || (d.style.fill && p.y >= Math.min(...ys) && p.y <= Math.max(...ys));
      },
    },
    fibext: {
      name: '추세 기반 피보나치 확장', n: 3, style: { color: '#787b86', width: 1, dash: 'solid', fill: true }, kind: 'fib',
      lv(d, env) {
        const [a, b, c] = d.points;
        return (d.levels || FIB_EXT).filter((l) => l.on !== false).map((l) => { const price = c.p + (b.p - a.p) * l.v; return { ...l, price, y: env.c.priceToY(env.pane, price) }; });
      },
      range(P) { const x0 = P[2].x, x1 = Math.max(P[2].x + Math.abs(P[1].x - P[0].x), P[2].x + 40); return [x0, x1]; },
      draw(ctx, d, P, env) {
        const lv = this.lv(d, env), [x0, x1r] = this.range(P), x1 = d.style.extendRight ? env.W : x1r;
        if (d.style.fill) {
          const s = lv.slice().sort((a, b) => a.v - b.v);
          for (let i = 0; i < s.length - 1; i++) { ctx.fillStyle = hexA(s[i + 1].c, 0.1); ctx.fillRect(x0, Math.min(s[i].y, s[i + 1].y), x1 - x0, Math.abs(s[i + 1].y - s[i].y)); }
        }
        ctx.font = '11px ' + TV.FONT; ctx.textBaseline = 'middle';
        lv.forEach((l) => {
          stroke(ctx, d.style, { color: l.c }); line(ctx, { x: x0, y: l.y }, { x: x1, y: l.y });
          ctx.fillStyle = l.c; ctx.textAlign = 'right'; ctx.fillText(`${l.v} (${env.c.fmtPrice(l.price)})`, x0 - 4, l.y);
        });
        stroke(ctx, d.style, { dash: 'dashed' }); poly(ctx, P); ctx.stroke();
      },
      hit(d, P, p, env) {
        if (nearPoly(p, P)) return true;
        const [x0, x1] = this.range(P);
        return p.x >= x0 - TOL && p.x <= (d.style.extendRight ? env.W : x1) + TOL && this.lv(d, env).some((l) => Math.abs(l.y - p.y) < TOL);
      },
    },
    rect: {
      name: '사각형', n: 2, style: { color: '#9c27b0', width: 2, dash: 'solid', fill: 'rgba(156,39,176,0.2)' }, kind: 'shape',
      draw(ctx, d, P, env) {
        const [a, b] = P; const x1 = d.style.extendRight ? env.W : b.x;
        if (d.style.fill) { ctx.fillStyle = d.style.fill; ctx.fillRect(Math.min(a.x, x1), Math.min(a.y, b.y), Math.abs(x1 - a.x), Math.abs(b.y - a.y)); }
        stroke(ctx, d.style); ctx.strokeRect(Math.min(a.x, x1), Math.min(a.y, b.y), Math.abs(x1 - a.x), Math.abs(b.y - a.y));
        if (d.text) drawText(ctx, d, (a.x + b.x) / 2, (a.y + b.y) / 2, 'center', 'middle');
      },
      handles: (d, P) => rectHandles(P), dragHandle: rectDrag,
      hit(d, P, p, env) {
        const [a, b] = P; const x1 = d.style.extendRight ? env.W : b.x;
        if (d.style.fill) return inRect(p, a.x, a.y, x1, b.y, 3);
        return inRect(p, a.x, a.y, x1, b.y, TOL) && !inRect(p, a.x, a.y, x1, b.y, -TOL);
      },
    },
    ellipse: {
      name: '타원', n: 2, style: { color: '#ff9800', width: 2, dash: 'solid', fill: 'rgba(255,152,0,0.2)' }, kind: 'shape',
      draw(ctx, d, P) {
        const [a, b] = P, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(rx, 0.5), Math.max(ry, 0.5), 0, 0, Math.PI * 2);
        if (d.style.fill) { ctx.fillStyle = d.style.fill; ctx.fill(); }
        stroke(ctx, d.style); ctx.stroke();
        if (d.text) drawText(ctx, d, cx, cy, 'center', 'middle');
      },
      handles: (d, P) => rectHandles(P), dragHandle: rectDrag,
      hit(d, P, p) {
        const [a, b] = P, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(b.x - a.x) / 2 || 1, ry = Math.abs(b.y - a.y) / 2 || 1;
        const v = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
        return d.style.fill ? v <= 1.05 : Math.abs(v - 1) * Math.min(rx, ry) < TOL;
      },
    },
    triangle: {
      name: '삼각형', n: 3, style: { color: '#089981', width: 2, dash: 'solid', fill: 'rgba(8,153,129,0.2)' }, kind: 'shape',
      draw(ctx, d, P) { poly(ctx, P, true); if (d.style.fill) { ctx.fillStyle = d.style.fill; ctx.fill(); } stroke(ctx, d.style); ctx.stroke(); },
      hit: (d, P, p) => nearPoly(p, P, true) || (d.style.fill && inPoly(p, P)),
    },
    path: {
      name: '경로 (폴리라인)', n: Infinity, style: LINE, kind: 'line',
      draw(ctx, d, P) {
        stroke(ctx, d.style); poly(ctx, P); ctx.stroke();
        if (d.style.arrowEnd && P.length > 1) arrowHead(ctx, P[P.length - 2], P[P.length - 1], 10 + d.style.width * 2, d.style.color);
      },
      hit: (d, P, p) => nearPoly(p, P),
    },
    arrow: {
      name: '화살표', n: 2, style: LINE, kind: 'line',
      draw(ctx, d, P) {
        stroke(ctx, d.style);
        const ang = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x), s = 10 + d.style.width * 2;
        line(ctx, P[0], { x: P[1].x - Math.cos(ang) * s * 0.7, y: P[1].y - Math.sin(ang) * s * 0.7 });
        arrowHead(ctx, P[0], P[1], s, d.style.color);
      },
      hit: (d, P, p) => distSeg(p, P[0], P[1]) < TOL,
    },
    brush: {
      name: '브러시', n: Infinity, freehand: true, style: { color: '#2962ff', width: 2, dash: 'solid' }, kind: 'line',
      draw(ctx, d, P) {
        if (P.length < 2) return;
        stroke(ctx, d.style); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y);
        for (let i = 1; i < P.length - 1; i++) { const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; ctx.quadraticCurveTo(P[i].x, P[i].y, mx, my); }
        ctx.lineTo(P[P.length - 1].x, P[P.length - 1].y); ctx.stroke(); ctx.lineJoin = 'miter';
      },
      handles: (d, P) => (P.length ? [P[0], P[P.length - 1]] : []),
      dragHandle() {},
      hit: (d, P, p) => nearPoly(p, P),
    },
    highlighter: {
      name: '형광펜', n: Infinity, freehand: true, style: { color: 'rgba(255,235,59,0.45)', width: 14, dash: 'solid' }, kind: 'line',
      draw(ctx, d, P) { TOOLS.brush.draw(ctx, d, P); },
      handles: (d, P) => (P.length ? [P[0], P[P.length - 1]] : []), dragHandle() {},
      hit: (d, P, p) => P.some((q, i) => i && distSeg(p, P[i - 1], q) < d.style.width / 2 + 3),
    },
    text: {
      name: '텍스트', n: 1, style: { color: '#2962ff', width: 1, dash: 'solid', fontSize: 14, bold: false, bg: null }, kind: 'text', editText: true,
      box(ctx, d, P) {
        const fs = d.style.fontSize || 14; ctx.font = `${d.style.bold ? 'bold ' : ''}${fs}px ${TV.FONT}`;
        const lines = (d.text || '텍스트').split('\n'); const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
        return { x: P[0].x, y: P[0].y, w: w + 8, h: lines.length * fs * 1.25 + 6, lines, fs };
      },
      draw(ctx, d, P) {
        const b = this.box(ctx, d, P);
        if (d.style.bg) { ctx.fillStyle = d.style.bg; rrect(ctx, b.x, b.y, b.w, b.h, 3); ctx.fill(); }
        ctx.fillStyle = d.text ? d.style.color : hexA(d.style.color, 0.5); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        b.lines.forEach((l, i) => ctx.fillText(l, b.x + 4, b.y + 3 + i * b.fs * 1.25));
      },
      handles: (d, P) => [P[0]],
      hit(d, P, p, env) { const b = this.box(env.ctx, d, P); return inRect(p, b.x, b.y, b.x + b.w, b.y + b.h, 2); },
    },
    callout: {
      name: '말풍선', n: 2, style: { color: '#ffffff', width: 1, dash: 'solid', fontSize: 14, bg: '#2962ff' }, kind: 'text', editText: true,
      box(ctx, d, P) {
        const fs = d.style.fontSize || 14; ctx.font = `${fs}px ${TV.FONT}`;
        const lines = (d.text || '말풍선').split('\n'); const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
        return { x: P[1].x, y: P[1].y, w: w + 16, h: lines.length * fs * 1.25 + 12, lines, fs };
      },
      draw(ctx, d, P) {
        const b = this.box(ctx, d, P);
        ctx.fillStyle = d.style.bg || '#2962ff'; ctx.beginPath();
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.closePath(); ctx.fill();
        rrect(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
        ctx.fillStyle = d.style.color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        b.lines.forEach((l, i) => ctx.fillText(l, b.x + 8, b.y + 6 + i * b.fs * 1.25));
      },
      hit(d, P, p, env) { const b = this.box(env.ctx, d, P); return inRect(p, b.x, b.y, b.x + b.w, b.y + b.h, 2) || distSeg(p, P[0], { x: b.x + b.w / 2, y: b.y + b.h / 2 }) < TOL; },
    },
    pricenote: {
      name: '가격 메모', n: 2, style: { color: '#2962ff', width: 1, dash: 'solid' }, kind: 'line',
      draw(ctx, d, P, env) {
        stroke(ctx, d.style); line(ctx, P[0], P[1]);
        ctx.setLineDash([]); ctx.fillStyle = d.style.color; ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 3, 0, 7); ctx.fill();
        labelBox(ctx, [env.c.fmtPrice(d.points[0].p)], P[1].x, P[1].y, d.style.color, '#ffffff', P[1].x >= P[0].x ? 'left' : 'right');
      },
      hit(d, P, p) { return distSeg(p, P[0], P[1]) < TOL || inRect(p, P[1].x - 80, P[1].y - 12, P[1].x + 80, P[1].y + 12); },
    },
    arrowup: {
      name: '위쪽 화살표', n: 1, style: { color: '#089981', width: 1, dash: 'solid' }, kind: 'marker',
      draw(ctx, d, P) {
        const { x, y } = P[0]; ctx.setLineDash([]); ctx.fillStyle = d.style.color; ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 9, y + 10); ctx.lineTo(x + 4, y + 10); ctx.lineTo(x + 4, y + 24); ctx.lineTo(x - 4, y + 24); ctx.lineTo(x - 4, y + 10); ctx.lineTo(x - 9, y + 10); ctx.closePath(); ctx.fill();
        if (d.text) drawText(ctx, d, x, y + 28, 'center', 'top');
      },
      hit: (d, P, p) => inRect(p, P[0].x - 10, P[0].y, P[0].x + 10, P[0].y + 25),
    },
    arrowdown: {
      name: '아래쪽 화살표', n: 1, style: { color: '#f23645', width: 1, dash: 'solid' }, kind: 'marker',
      draw(ctx, d, P) {
        const { x, y } = P[0]; ctx.setLineDash([]); ctx.fillStyle = d.style.color; ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 9, y - 10); ctx.lineTo(x + 4, y - 10); ctx.lineTo(x + 4, y - 24); ctx.lineTo(x - 4, y - 24); ctx.lineTo(x - 4, y - 10); ctx.lineTo(x - 9, y - 10); ctx.closePath(); ctx.fill();
        if (d.text) drawText(ctx, d, x, y - 28, 'center', 'bottom');
      },
      hit: (d, P, p) => inRect(p, P[0].x - 10, P[0].y - 25, P[0].x + 10, P[0].y),
    },
    long: positionTool('롱 포지션', true),
    short: positionTool('숏 포지션', false),
    pricerange: rangeTool('가격 범위', true, false),
    daterange: rangeTool('날짜 범위', false, true),
    datepricerange: rangeTool('날짜 & 가격 범위', true, true),
  };

  function drawText(ctx, d, x, y, align = 'left', base = 'bottom') {
    if (!d.text) return;
    ctx.setLineDash([]);
    ctx.font = `${d.style.fontSize || 13}px ${TV.FONT}`;
    ctx.fillStyle = d.style.textColor || d.style.color; ctx.textAlign = align; ctx.textBaseline = base;
    ctx.fillText(d.text, x, y);
  }

  function positionTool(name, isLong) {
    return {
      name, n: 1, style: { color: '#787b86', width: 1, dash: 'solid', qty: 1 }, kind: 'position', noMoveConstraint: true,
      init(d, pt, c) {
        const pane = c.mainPane, y = c.priceToY(pane, pt.p), h = pane.height;
        const tp = c.yToPrice(pane, y + (isLong ? -1 : 1) * h * 0.12), sl = c.yToPrice(pane, y + (isLong ? 1 : -1) * h * 0.06);
        const end = c.indexToTime(Math.round(c.timeToIndex(pt.t)) + Math.max(10, Math.round(120 / c.spacing)));
        d.points = [{ t: pt.t, p: pt.p }, { t: end, p: tp }, { t: end, p: sl }];
      },
      draw(ctx, d, P, env) {
        const [e, t, s] = P, x0 = Math.min(e.x, t.x), w = Math.abs(t.x - e.x);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(8,153,129,0.22)'; ctx.fillRect(x0, Math.min(e.y, t.y), w, Math.abs(t.y - e.y));
        ctx.fillStyle = 'rgba(242,54,69,0.22)'; ctx.fillRect(x0, Math.min(e.y, s.y), w, Math.abs(s.y - e.y));
        ctx.strokeStyle = '#787b86'; ctx.lineWidth = 1; line(ctx, { x: x0, y: e.y }, { x: x0 + w, y: e.y });
        const ep = d.points[0].p, tp = d.points[1].p, sp = d.points[2].p, c = env.c;
        const tpPct = ((tp - ep) / ep) * 100, slPct = ((sp - ep) / ep) * 100;
        const rr = Math.abs(sp - ep) > 0 ? Math.abs(tp - ep) / Math.abs(sp - ep) : 0;
        const qty = d.style.qty || 1;
        if (env.selected || env.hover || w > 80) {
          const cx = x0 + w / 2;
          labelBox(ctx, [`목표: ${c.fmtPrice(tp)} (${tpPct.toFixed(2)}%)  ${c.fmtPrice(Math.abs(tp - ep) * qty)}`], cx, Math.min(e.y, t.y) + (isLong ? -14 : Math.abs(t.y - e.y) + 14), '#089981', '#fff');
          labelBox(ctx, [`손절: ${c.fmtPrice(sp)} (${slPct.toFixed(2)}%)  ${c.fmtPrice(Math.abs(sp - ep) * qty)}`], cx, Math.min(e.y, s.y) + (isLong ? Math.abs(s.y - e.y) + 14 : -14), '#f23645', '#fff');
          labelBox(ctx, [`${isLong ? '롱' : '숏'} 진입: ${c.fmtPrice(ep)}`, `손익비: ${rr.toFixed(2)}`], cx, e.y, isLong ? '#089981' : '#f23645', '#fff');
        }
      },
      handles(d, P) { return [P[0], { x: P[0].x, y: P[1].y }, { x: P[0].x, y: P[2].y }, { x: P[1].x, y: P[0].y }]; },
      dragHandle(d, h, pt) {
        if (h === 0) { d.points[0] = pt; } else if (h === 1) d.points[1].p = pt.p; else if (h === 2) d.points[2].p = pt.p;
        else if (h === 3) { d.points[1].t = pt.t; d.points[2].t = pt.t; }
      },
      axis(d) { return d.points.map((p) => p.p); },
      hit(d, P, p) { const [e, t, s] = P; return inRect(p, e.x, t.y, t.x, s.y) || inRect(p, e.x, s.y, t.x, t.y); },
    };
  }

  function rangeTool(name, price, date) {
    return {
      name, n: 2, style: { color: '#2962ff', width: 1, dash: 'solid', fill: 'rgba(41,98,255,0.2)' }, kind: 'measure',
      draw(ctx, d, P, env) {
        const [a, b] = P, c = env.c;
        const up = d.points[1].p >= d.points[0].p, fwd = b.x >= a.x;
        const col = price && !date ? d.style.color : date && !price ? d.style.color : up ? '#2962ff' : '#f23645';
        const fill = price && date ? hexA(col, 0.2) : d.style.fill;
        ctx.fillStyle = fill; ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([]);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (price) { line(ctx, { x: mx, y: a.y }, { x: mx, y: b.y }); if (Math.abs(b.y - a.y) > 8) arrowHead(ctx, { x: mx, y: a.y }, { x: mx, y: b.y }, 8, col); line(ctx, { x: a.x, y: a.y }, { x: b.x, y: a.y }); line(ctx, { x: a.x, y: b.y }, { x: b.x, y: b.y }); }
        if (date) { line(ctx, { x: a.x, y: my }, { x: b.x, y: my }); if (Math.abs(b.x - a.x) > 8) arrowHead(ctx, { x: a.x, y: my }, { x: b.x, y: my }, 8, col); line(ctx, { x: a.x, y: a.y }, { x: a.x, y: b.y }); line(ctx, { x: b.x, y: a.y }, { x: b.x, y: b.y }); }
        const lines = [];
        const dp = d.points[1].p - d.points[0].p;
        if (price) lines.push(`${c.fmtPrice(dp)} (${((dp / d.points[0].p) * 100).toFixed(2)}%)` + (date ? '' : `, ${Math.round(Math.abs(dp) / c.tickSize())} 틱`));
        if (date) {
          const bars = Math.round(c.timeToIndex(d.points[1].t) - c.timeToIndex(d.points[0].t));
          lines.push(`${bars} 바, ${fmtDur(d.points[1].t - d.points[0].t)}`);
        }
        if (price && date) {
          const i0 = Math.round(c.timeToIndex(d.points[0].t)), i1 = Math.round(c.timeToIndex(d.points[1].t));
          let vol = 0; for (let i = Math.max(0, Math.min(i0, i1)); i <= Math.min(c.bars.length - 1, Math.max(i0, i1)); i++) vol += c.bars[i].volume;
          lines.push(`거래량 ${TV.fmt.volume(vol)}`);
        }
        const below = price ? !up : true;
        labelBox(ctx, lines, mx, below ? Math.max(a.y, b.y) + 6 : Math.min(a.y, b.y) - 6, price && date ? col : env.theme.labelBg, price && date ? '#fff' : env.theme.labelText, 'center', below ? 'top' : 'bottom');
        void fwd;
      },
      handles: (d, P) => rectHandles(P), dragHandle: rectDrag,
      hit: (d, P, p) => inRect(p, P[0].x, P[0].y, P[1].x, P[1].y, 3),
    };
  }

  /* ---------- 매니저 ---------- */
  class DrawingManager {
    constructor(chart) {
      this.c = chart;
      this.list = [];
      this.tool = null; this.cur = null; this.idx = 0;
      this.selectedId = null; this.hoverId = null;
      this.undoStack = []; this.redoStack = [];
      this.stayMode = false; this.hidden = false; this.lockAll = false;
      this.edit = null; this.defaults = {};
    }
    get selected() { return this.list.find((d) => d.id === this.selectedId) || null; }
    setTool(t) {
      this.cancel();
      this.tool = t && TOOLS[t] ? t : null;
      this.c.emit('toolChanged', this.tool); this.c.invalidate();
    }
    select(id) {
      if (this.selectedId === id) return;
      this.selectedId = id; this.c.emit('selectionChanged', this.selected); this.c.invalidate();
    }
    snapshot() { return JSON.stringify(this.list, (k, v) => (k[0] === '_' ? undefined : v)); }
    toJSON() { return JSON.parse(this.snapshot()); }
    load(arr) { this.list = (arr || []).filter((d) => TOOLS[d.type]); this.undoStack = []; this.redoStack = []; this.selectedId = null; this.cur = null; this.c.emit('selectionChanged', null); this.c.invalidate(); }
    _pushUndo() { this.undoStack.push(this.snapshot()); if (this.undoStack.length > 200) this.undoStack.shift(); this.redoStack = []; }
    _changed() { if (!this.selected) this.selectedId = null; this.c.emit('selectionChanged', this.selected); this.c.emit('drawingsChanged'); this.c.invalidate(); }
    undo() { if (!this.undoStack.length) return; this.redoStack.push(this.snapshot()); this.list = JSON.parse(this.undoStack.pop()); this._changed(); }
    redo() { if (!this.redoStack.length) return; this.undoStack.push(this.snapshot()); this.list = JSON.parse(this.redoStack.pop()); this._changed(); }

    create(type, points) {
      const T = TOOLS[type];
      return { id: uid(), type, points, style: Object.assign({}, T.style, this.defaults[type] || {}), text: '', locked: false, hidden: false };
    }
    add(d) { this._pushUndo(); this.list.push(d); this.selectedId = d.id; this._changed(); return d; }
    remove(id) { const i = this.list.findIndex((d) => d.id === id); if (i < 0) return; this._pushUndo(); this.list.splice(i, 1); if (this.selectedId === id) this.selectedId = null; this._changed(); }
    removeAll() { if (!this.list.length) return; this._pushUndo(); this.list = []; this.selectedId = null; this._changed(); }
    update(id, fn) { const d = this.list.find((x) => x.id === id); if (!d) return; this._pushUndo(); fn(d); this._changed(); }
    setStyle(id, patch, remember = true) {
      this.update(id, (d) => { Object.assign(d.style, patch); if (remember) this.defaults[d.type] = Object.assign(this.defaults[d.type] || {}, patch); });
    }
    clone(id) {
      const d = this.list.find((x) => x.id === id); if (!d) return;
      const n = clone(d); n.id = uid(); n.locked = false;
      const c = this.c, shift = Math.max(3, Math.round(30 / c.spacing));
      n.points.forEach((p) => (p.t = c.indexToTime(c.timeToIndex(p.t) + shift)));
      return this.add(n);
    }
    bringFront(id) { this.update(id, () => { const i = this.list.findIndex((x) => x.id === id); this.list.push(this.list.splice(i, 1)[0]); }); }
    sendBack(id) { this.update(id, () => { const i = this.list.findIndex((x) => x.id === id); this.list.unshift(this.list.splice(i, 1)[0]); }); }

    /* ---- 배치 ---- */
    pointerDown(pos) {
      const T = TOOLS[this.tool]; if (!T) return;
      const pt = this.c.pointFromPx(pos, true);
      this._downPos = pos;
      if (T.freehand) { this.cur = this.create(this.tool, [pt]); this.mode = 'free'; return; }
      if (!this.cur) {
        const n = T.n === Infinity ? 2 : T.n;
        this.cur = this.create(this.tool, Array.from({ length: n }, () => ({ ...pt })));
        if (T.init) T.init(this.cur, pt, this.c);
        if (T.n === 1) return this._finish();
        this.idx = 1; this._fresh = true;
      } else {
        this.cur.points[this.idx] = pt; this.idx++;
        if (T.n !== Infinity && this.idx >= T.n) return this._finish();
        if (T.n === Infinity) this.cur.points.push({ ...pt });
        else for (let k = this.idx; k < T.n; k++) this.cur.points[k] = { ...pt };
        this._fresh = false;
      }
    }
    pointerMove(pos) {
      if (!this.cur) return;
      const T = TOOLS[this.cur.type];
      const pt = this.c.pointFromPx(pos, true);
      if (T.freehand) {
        const last = this.cur.points[this.cur.points.length - 1];
        const lx = this.c.timeToX(last.t), ly = this.c.priceToY(this.c.mainPane, last.p);
        const fp = this.c.pointFromPx(pos, false, true);
        if (Math.hypot(pos.x - lx, pos.y - ly) > 2) this.cur.points.push(fp);
        return;
      }
      const n = this.cur.points.length;
      for (let k = this.idx; k < n; k++) this.cur.points[k] = { ...pt };
    }
    pointerUp(pos) {
      if (!this.cur) return;
      const T = TOOLS[this.cur.type];
      if (T.freehand) { if (this.cur.points.length > 1) this._finish(); else this.cur = null; return; }
      if (this._fresh && this._downPos && Math.hypot(pos.x - this._downPos.x, pos.y - this._downPos.y) > 6) {
        this._fresh = false;
        const pt = this.c.pointFromPx(pos, true);
        this.cur.points[1] = pt; this.idx = 2;
        if (T.n !== Infinity && this.idx >= T.n) return this._finish();
        if (T.n === Infinity) this.cur.points.push({ ...pt });
        else for (let k = 2; k < T.n; k++) this.cur.points[k] = { ...pt };
      }
    }
    finishPath() {
      if (!this.cur || TOOLS[this.cur.type].n !== Infinity) return;
      const pts = this.cur.points.slice(0, this.idx), c = this.c; // 마우스를 따라오던 임시 점 제외
      const out = [];
      pts.forEach((p) => { const q = out[out.length - 1]; if (!q || Math.abs(c.timeToX(q.t) - c.timeToX(p.t)) > 2 || Math.abs(c.priceToY(c.mainPane, q.p) - c.priceToY(c.mainPane, p.p)) > 2) out.push(p); });
      this.cur.points = out;
      if (this.cur.points.length >= 2) this._finish(); else this.cancel();
    }
    _finish() {
      const d = this.cur; this.cur = null; this.mode = null;
      this.add(d);
      if (!this.stayMode) { this.tool = null; this.c.emit('toolChanged', null); }
      if (TOOLS[d.type].editText) this.c.emit('editText', d);
    }
    cancel() { if (this.cur) { this.cur = null; this.c.invalidate(); } }
    get placing() { return !!this.cur; }

    /* ---- 편집 ---- */
    beginEdit(hit, pos) {
      this.edit = { d: hit.d, handle: hit.handle, pos0: pos, orig: clone(hit.d.points), snap: this.snapshot(), moved: false };
    }
    dragEdit(pos, shift) {
      const e = this.edit; if (!e || e.d.locked || this.lockAll) return;
      const c = this.c, d = e.d, T = TOOLS[d.type];
      if (Math.hypot(pos.x - e.pos0.x, pos.y - e.pos0.y) < 2 && !e.moved) return;
      e.moved = true;
      if (e.handle >= 0) {
        const pt = c.pointFromPx(pos, true);
        if (T.dragHandle) T.dragHandle(d, e.handle, pt, e.orig, c);
        else d.points[e.handle] = pt;
      } else {
        const dI = Math.round((pos.x - e.pos0.x) / c.spacing), dy = pos.y - e.pos0.y;
        d.points = e.orig.map((o) => ({ t: c.indexToTime(c.timeToIndex(o.t) + (shift ? 0 : dI)), p: c.yToPrice(c.mainPane, c.priceToY(c.mainPane, o.p) + dy) }));
      }
      c.invalidate();
    }
    endEdit() {
      const e = this.edit; this.edit = null;
      if (e && e.moved) { this.undoStack.push(e.snap); this.redoStack = []; this.c.emit('drawingsChanged'); this.c.emit('selectionChanged', this.selected); }
    }

    /* ---- 렌더 / 히트 ---- */
    _px(d) { const c = this.c, pane = c.mainPane; return d.points.map((p) => ({ x: c.timeToX(p.t), y: c.priceToY(pane, p.p) })); }
    _env(ctx) {
      const c = this.c, pane = c.mainPane;
      return { c, ctx: ctx || c.ctx, pane, W: c.plotW, H: c.height, top: pane.top, bottom: pane.top + pane.height, theme: c.theme };
    }
    _handles(d, P) { const T = TOOLS[d.type]; return T.handles ? T.handles.call(T, d, P) : P; }
    hitTest(pos) {
      if (this.hidden) return null;
      const env = this._env();
      const order = this.list.slice().reverse();
      const sel = this.selected;
      if (sel) { order.splice(order.indexOf(sel), 1); order.unshift(sel); }
      for (const d of order) {
        if (d.hidden || (d.id !== this.selectedId && d.id !== this.hoverId)) continue;
        const hs = this._handles(d, this._px(d));
        for (let k = 0; k < hs.length; k++) if (Math.hypot(hs[k].x - pos.x, hs[k].y - pos.y) <= 7) return { d, handle: k };
      }
      for (const d of order) {
        if (d.hidden) continue;
        const T = TOOLS[d.type];
        try { if (T.hit.call(T, d, this._px(d), pos, env)) return { d, handle: -1 }; } catch (_) { /* 무시 */ }
      }
      return null;
    }
    render(ctx) {
      const env = this._env(ctx);
      const drawOne = (d, isCur) => {
        const T = TOOLS[d.type]; const P = this._px(d);
        env.selected = d.id === this.selectedId || isCur; env.hover = d.id === this.hoverId;
        ctx.save();
        try { T.draw.call(T, ctx, d, P, env); } catch (err) { /* 렌더 오류 무시 */ }
        ctx.restore();
        if (env.selected || env.hover) this._drawHandles(ctx, this._handles(d, P), d.locked || this.lockAll, env.selected);
      };
      if (!this.hidden) this.list.forEach((d) => !d.hidden && drawOne(d, false));
      if (this.cur) drawOne(this.cur, true);
    }
    _drawHandles(ctx, hs, locked, sel) {
      const th = this.c.theme;
      ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 1.5;
      hs.forEach((h) => {
        ctx.beginPath(); ctx.arc(h.x, h.y, sel ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = th.handleFill; ctx.fill(); ctx.strokeStyle = locked ? '#787b86' : th.handleStroke; ctx.stroke();
      });
      ctx.restore();
    }
    axisInfo() {
      const out = { prices: [], times: [], pBand: null, tBand: null };
      if (this.hidden) return out;
      this.list.forEach((d) => {
        if (d.hidden) return;
        const T = TOOLS[d.type];
        if (T.priceLabel) out.prices.push({ p: d.points[0].p, color: d.style.color });
        if (T.timeLabel && d.id !== this.selectedId) out.times.push({ t: d.points[0].t, color: d.style.color });
      });
      const s = this.cur || this.selected;
      if (s && !s.hidden) {
        const T = TOOLS[s.type];
        if (T.freehand) return out;
        const ps = T.axis ? T.axis(s) : T.timeLabel && !T.priceLabel ? [] : s.points.map((p) => p.p);
        const ts = T.priceLabel && !T.timeLabel ? [] : s.points.map((p) => p.t);
        ps.forEach((p) => out.prices.push({ p, color: '#2962ff', sel: true }));
        ts.forEach((t) => out.times.push({ t, color: '#2962ff', sel: true }));
        if (ps.length > 1) out.pBand = [Math.min(...ps), Math.max(...ps)];
        if (ts.length > 1) out.tBand = [Math.min(...ts), Math.max(...ts)];
      }
      return out;
    }
  }

  TV.TOOLS = TOOLS;
  TV.DrawingManager = DrawingManager;
  TV.FIB_RET = FIB_RET;
  TV.fmtDur = fmtDur;
})();
