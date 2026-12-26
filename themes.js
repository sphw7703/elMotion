/* elMotion 게이지 테마 렌더러 (2026-12-07 시안 확정). 값(v, main, unit)에 따라 SVG를 그린다. 자동 생성 — 시안 gauges.js에서 */
(function () {
// elMotion 게이지 9종 시안 렌더러 (원형 c / 경사형 t)
const PI = Math.PI;
const hx = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
const toHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
const rgba = (h, a) => { const c = hx(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const lum = h => { const [r, g, b] = hx(h).map(v => v / 255); return .2126 * r + .7152 * g + .0722 * b; };
const F = n => +n.toFixed(2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let UID = 0; const uid = p => p + (++UID);

/* ---------- 형태: 원형 호(270°) / 경사형 직각삼각형 ---------- */
const TA = [80, 18], TB = [80, 246], TC = [292, 246];
const TR = (() => { const a = TB[1] - TA[1], b = TC[0] - TB[0], c = Math.hypot(a, b); const r = (a + b - c) / 2; return { r, I: [TB[0] + r, TB[1] - r] }; })();
const triV = d => { const k = (TR.r - d) / TR.r; return [TA, TB, TC].map(V => [TR.I[0] + (V[0] - TR.I[0]) * k, TR.I[1] + (V[1] - TR.I[1]) * k]); };
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]], add2 = (a, b) => [a[0] + b[0], a[1] + b[1]], mul2 = (a, k) => [a[0] * k, a[1] * k];
const unit = (a, b) => { const d = sub2(b, a), l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
const CUT = 30;
const cutAt = d => CUT * Math.max(.15, (TR.r - d) / TR.r);
const P = p => `${F(p[0])} ${F(p[1])}`;
function rpoly(V, cut) {
  let d = ''; const n = V.length;
  for (let i = 0; i < n; i++) {
    const P0 = V[(i - 1 + n) % n], P1 = V[i], P2 = V[(i + 1) % n];
    const a = add2(P1, mul2(unit(P1, P0), cut)), b = add2(P1, mul2(unit(P1, P2), cut));
    d += (i ? 'L' : 'M') + P(a) + 'Q' + P(P1) + ' ' + P(b);
  }
  return d + 'Z';
}
const triPath = d => rpoly(triV(d), cutAt(d));
function mkTrack(pts) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const T = L[L.length - 1];
  function idx(s) { let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } return lo; }
  function at(t) {
    t = clamp(t, 0, 1); const s = t * T, i = Math.min(idx(s), pts.length - 2), k = (s - L[i]) / ((L[i + 1] - L[i]) || 1);
    const p = pts[i], q = pts[i + 1], tx = q[0] - p[0], ty = q[1] - p[1], l = Math.hypot(tx, ty) || 1;
    return { x: p[0] + tx * k, y: p[1] + ty * k, tx: tx / l, ty: ty / l, nx: -ty / l, ny: tx / l };
  }
  function d(t0, t1) {
    t0 = clamp(t0, 0, 1); t1 = clamp(t1, 0, 1); if (t1 <= t0) t1 = t0 + 1e-4;
    const a = at(t0), b = at(t1); let s = `M${F(a.x)} ${F(a.y)}`;
    for (let i = 0; i < pts.length; i++) { const li = L[i] / T; if (li > t0 && li < t1) s += `L${F(pts[i][0])} ${F(pts[i][1])}`; }
    return s + `L${F(b.x)} ${F(b.y)}`;
  }
  return { at, d, T };
}
function trackC(R, a0 = 135, sweep = 270) { const pts = []; const N = 540; for (let i = 0; i <= N; i++) { const a = (a0 + sweep * i / N) * PI / 180; pts.push([150 + R * Math.cos(a), 150 + R * Math.sin(a)]); } return mkTrack(pts); }
function trackT(dIn) {
  const [A, B, C] = triV(dIn), cut = cutAt(dIn), pts = [];
  const s = add2(B, mul2(unit(B, A), cut)), a1 = add2(A, mul2(unit(A, B), cut)), a2 = add2(A, mul2(unit(A, C), cut)), e = add2(C, mul2(unit(C, A), cut));
  const line = (p, q) => { const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)); for (let i = 0; i < n; i++) pts.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); };
  line(s, a1);
  for (let i = 0; i < 40; i++) { const t = i / 40, u = 1 - t; pts.push([u * u * a1[0] + 2 * u * t * A[0] + t * t * a2[0], u * u * a1[1] + 2 * u * t * A[1] + t * t * a2[1]]); }
  line(a2, e); pts.push(e);
  return mkTrack(pts);
}
// 원형의 반지름 R을 경사형의 안쪽 여백으로 옮김
const KT = .46;
function G(shape) {
  const c = shape === 'c';
  return {
    c, track: R => c ? trackC(R) : trackT((140 - R) * KT),
    body: R => c ? `M${150 - R} 150a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z` : triPath((140 - R) * KT),
    w: v => c ? v : v * .62,
  };
}

/* ---------- 호를 따라 색이 바뀌는 선 (조각 겹쳐 그리기) ---------- */
function gradStroke(tk, t0, t1, w, stops, opt = {}) {
  const N = opt.n || 90, cap = opt.cap || 'round'; let s = '';
  const col = t => { const x = clamp((t - t0) / ((t1 - t0) || 1), 0, 1) * (stops.length - 1), i = Math.min(Math.floor(x), stops.length - 2); return mix(stops[i], stops[i + 1], x - i); };
  const span = t1 - t0, ov = .6 / tk.T;
  for (let i = 0; i < N; i++) {
    const a = t0 + span * i / N, b = t0 + span * (i + 1) / N;
    const lc = (i === 0 || i === N - 1) ? cap : 'butt';
    s += `<path d="${tk.d(a, Math.min(t1, b + ov))}" stroke="${col((a + b) / 2)}" stroke-width="${w}" fill="none" stroke-linecap="${lc}"/>`;
  }
  return s;
}
function alphaStroke(tk, t0, t1, w, color, a0, a1, n = 60, cap = 'butt') {
  let s = ''; const span = t1 - t0;
  for (let i = 0; i < n; i++) { const a = t0 + span * i / n, b = t0 + span * (i + 1) / n, al = a0 + (a1 - a0) * (i + .5) / n; s += `<path d="${tk.d(a, b + .4 / tk.T)}" stroke="${rgba(color, F(al))}" stroke-width="${w}" fill="none" stroke-linecap="${i === n - 1 ? 'round' : cap}"/>`; }
  return s;
}
const blur = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

/* ---------- 숫자 글꼴: 글자 / 픽셀 / 도트 ---------- */
const FONT5x7 = {
  '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['0', '0', '0', '0', '0', '0', '1'], '-': ['000', '000', '000', '111', '000', '000', '000'],
};
function textW(str, h, kind) {
  if (kind === 'pixel' || kind === 'dot') { const cell = h / 7; let w = 0; for (const ch of str) w += ((FONT5x7[ch] || FONT5x7['0'])[0].length + 1) * cell; return w - cell; }
  return 0;
}
// 가운데 정렬 기준 x (anchor: middle/start/end)
let CURD = null;   // 지금 그리는 게이지의 값 (main2가 있으면 숫자를 두 줄로: 위 = main(가속), 아래 = main2(감속))
/* 두 줄 숫자 (2026-12-11): 안쪽 도형(원 r · 삼각형 tri)에 최소 여백(MARG)만 두고 두 줄이 들어가는 가장 큰 높이로 키운다.
   단위 글자가 숫자 아래 가운데에 오는 테마는 그 자리를 뺀 만큼 숫자를 위로 올리고 단위를 숫자 밑으로 내린다(CURD.ub). 단위가 숫자 오른쪽 옆인 테마(anchor end)는 아랫줄 밑에 맞춘다.
   o.k2 = 두 줄일 때 처음 높이 배수(기본 1.25) · o.u2 = 두 줄일 때 단위를 더 내리는 거리 */
const MARG = 2, UROW = 25;
function fitAny(kind, str, x, base, h, o) { return o.r ? fitR(kind, str, x, base, h, o) : o.tri ? fitTri(kind, str, x, base, h, o) : fitH(kind, str, h, o); }
/* 글자 자리 조절값 (2026-12-26): TUNE[테마] = { c: 원형 한 줄, c2: 원형 두 줄, t: 경사형 }, 칸 좌표(0~300) 기준.
   x·y 숫자 자리(y는 글자 밑줄, 두 줄이면 y2가 아랫줄) · h 숫자 높이 · ls 자간 · ux·uy 단위 자리 · us 단위 크기 · ul 단위 자간 · w 숫자 굵기 · uw 단위 굵기(100~900, 0이면 테마 굵기. 도트 숫자에 w를 주면 나눔스퀘어네오로 바뀐다). 값이 없는 테마는 그림에 적힌 자리를 쓴다 */
const TUNE = {   // 샛노을·새벽별·자운·달무리는 사용자가 편집 화면에서 직접 맞춘 값 (2026-12-26)
  N3: {
    c: { x: 150, y: 164.57, h: 38.17, ls: .6, w: 500, ux: 150, uy: 210.5, us: 17, ul: .6 },
    c2: { x: 150, y: 131, y2: 182.07, h: 37.07, ls: 2.2, w: 500, ux: 150, uy: 216, us: 17, ul: .6 },
    t: { x: 149, y: 197.93, h: 25.14, ls: -.5, w: 500, ux: 149, uy: 219, us: 12, ul: .46 },
  },
  L1: {
    c: { x: 192, y: 171.68, h: 39.36, ls: -1, w: 100, ux: 197, uy: 176, us: 16, ul: 0 },
    c2: { x: 182.5, y: 143.48, y2: 203, h: 42.48, ls: -.4, w: 100, ux: 197, uy: 203.77, us: 16, ul: 0 },
    t: { x: 191, y: 204.25, h: 25.29, ls: -.5, w: 100, ux: 196, uy: 204, us: 11.5, ul: 0 },
  },
  L2: {
    c: { x: 150, y: 163.08, h: 34.92, ls: 1, w: 100, ux: 150, uy: 189, us: 14.5, ul: .8 },
    c2: { x: 150, y: 139.02, y2: 187.43, h: 32.45, ls: .6, w: 100, ux: 150, uy: 213, us: 14.5, ul: .8 },
    t: { x: 147.5, y: 196.14, h: 20.52, ls: -.5, w: 100, ux: 184, uy: 208, us: 10.5, ul: .4 },
  },
  D2: {
    c: { x: 150, y: 169.2, h: 50.4, ls: 0, ux: 150, uy: 202.5, us: 17, ul: 0 },
    c2: { x: 149.5, y: 136.67, y2: 194.41, h: 46.1, ls: 0, ux: 150, uy: 222.27, us: 18.02, ul: .5 },
    t: { x: 154, y: 213.52, h: 29.05, ls: 0, ux: 202.5, uy: 230.5, us: 12, ul: .2 },
  },
};
// 바늘·점·얼굴처럼 또렷한 표식이 도는 테마: 이웃 두 단계를 섞으면 표식이 두 개로 보이므로 섞지 않고 촘촘한 단계 중 가장 가까운 것을 쓴다 (app.js GTS·render.js TG)
const SNAP = { A1: 1, A2: 1, A3: 1, A4: 1 };
const tuneOf = (id, shape, D) => (TUNE[id] || 0)[shape === 't' ? 't' : D.main2 != null && D.main2 !== '' ? 'c2' : 'c'];
const digits = (...a) => {
  const D = CURD, U = D && D.tune;
  if (U && String(a[1]) === String(D.main)) {   // 다섯 자보다 긴 수는 '888.8' 너비에 맞춰 줄인다
    const k = U.w ? 'light' : a[0], one = (s, y) => cap(digits0(k, s, U.x, y, U.h * Math.min(1, numW('888.8', U.h, k, U.ls) / numW(s, U.h, k, U.ls)), a[5], Object.assign({}, a[6], { r: 0, tri: 0, fix: 1, ls: U.ls, wt: U.w })));
    return one(String(D.main), U.y) + (U.y2 != null && D.main2 != null && D.main2 !== '' ? one(String(D.main2), U.y2) : '');
  }
  if (D && D.main2 != null && D.main2 !== '' && String(a[1]) === String(D.main)) {
    const [kind, , x, base, h0, color, o = {}] = a, s1 = String(D.main), s2 = String(D.main2), side = o.anchor === 'end' || o.anchor === 'start', U = side ? 0 : o.tri ? 13 : UROW + (o.u2 || 0), gapK = .34;   // 삼각형은 안쪽이 좁아 단위 자리를 덜 잡는다
    const om = o.r ? Object.assign({}, o, { r: o.r - MARG }) : o.tri ? Object.assign({}, o, { tri: [o.tri[0], o.tri[1] + MARG] }) : o, cy0 = base - h0 / 2;
    let h2 = h0 * (o.k2 || 1.25), Bb, Bt;
    for (let i = 0; i < 80; i++) {
      const tot = 2 * h2 + h2 * gapK; Bb = cy0 + (tot - U) / 2; Bt = Bb - tot;
      if ((!o.wmax || Math.max(textW(s1, h2, kind), textW(s2, h2, kind)) <= o.wmax) && fitAny(kind, s1, x, Bt + h2, h2, om) >= h2 - 1e-6 && fitAny(kind, s2, x, Bb, h2, om) >= h2 - 1e-6) break;
      h2 *= .97;
    }
    D.ub = Bb + (o.u2 || 0); D.side = side; D.h2 = h2;
    return cap(digits0(kind, a[1], x, Bt + h2, h2, color, o)) + cap(digits0(kind, D.main2, x, Bb, h2, color, o));
  }
  return cap(digits0(...a));
};
/* 긴 숫자 맞춤 (2026-12-07): 숫자 높이는 시안의 짧은 숫자(87.4 따위) 기준이라 분속 1000 m 이상(1000.0)이면 게이지 밖으로 나갔다.
   o.ref자(기본 5자, '888.8')를 넘는 숫자는 폭이 그 자리에 들어가도록 높이를 줄인다. 글자꼴 숫자 폭은 NanumSquareNeo 실측(em 단위) */
const NUMW = [.71, .46, .67, .69, .72, .67, .69, .63, .72, .69];
function numW(str, h, kind, ls) {
  if (kind === 'pixel' || kind === 'dot') return textW(str, h, kind);
  const fs = h / .727; let w = 0; for (const ch of str) w += (ch >= '0' && ch <= '9' ? NUMW[+ch] : ch === '.' ? .24 : ch === '-' ? .46 : .6) * fs + ls;
  return w;
}
function fitH(kind, str, h, o) {
  const m = o.ref === 4 ? 4 : 5; if (str.length <= m) return h;   // 시안이 받쳐 주는 자릿수까지는 그대로
  const ls = o.ls || (kind === 'bold' ? -1 : -.5), W = numW(str, h, kind, ls), R = numW(m === 4 ? '88.8' : '888.8', h, kind, ls) * .88;
  return W > R ? h * R / W : h;
}
/* 원형 안쪽 글자 맞춤 (2026-12-07): o.r = 글자가 들어가야 할 안쪽 원 반지름(중심 150,150). 글자 네 모서리가 모두 원 안에 들어올 때까지 높이를 줄인다.
   자릿수 기준(ref)이 아니라 테마마다 다른 안쪽 원 크기로 맞추므로 550.5(5자)도, 1000 m/min 이상(6자)도 넘치지 않는다 */
function fitR(kind, str, x, base, h, o) {
  const anchor = o.anchor || 'middle', ls = o.ls || (kind === 'bold' ? -1 : -.5);
  for (let i = 0; i < 60; i++) {
    const W = numW(str, h, kind, ls), x0 = anchor === 'middle' ? x - W / 2 : anchor === 'end' ? x - W : x;
    const dx = Math.max(Math.abs(x0 - 150), Math.abs(x0 + W - 150)), dy = Math.max(Math.abs(base - 150), Math.abs(base - h - 150));
    if (Math.hypot(dx, dy) <= o.r) return h;
    h *= .97;
  }
  return h;
}
/* 경사형 안쪽 글자 맞춤: o.tri = [d, m] — 안쪽 삼각형(바깥에서 d만큼 들어간 삼각형)에서 m 더 들어간 안에 글자 네 모서리가 들어오게 높이를 줄인다 */
function fitTri(kind, str, x, base, h, o) {
  const anchor = o.anchor || 'middle', ls = o.ls || (kind === 'bold' ? -1 : -.5), V = triV(o.tri[0]), m = o.tri[1];
  const ctr = [(V[0][0] + V[1][0] + V[2][0]) / 3, (V[0][1] + V[1][1] + V[2][1]) / 3];
  const E = [[V[0], V[1]], [V[1], V[2]], [V[2], V[0]]].map(([a, b]) => { let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; if ((ctr[0] - a[0]) * nx + (ctr[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; } return { a, nx, ny }; });
  const inside = (px, py) => E.every(e => (px - e.a[0]) * e.nx + (py - e.a[1]) * e.ny >= m);
  for (let i = 0; i < 60; i++) {
    const W = numW(str, h, kind, ls), x0 = anchor === 'middle' ? x - W / 2 : anchor === 'end' ? x - W : x;
    if (inside(x0, base) && inside(x0 + W, base) && inside(x0, base - h) && inside(x0 + W, base - h)) return h;
    h *= .97;
  }
  return h;
}
function digits0(kind, str, x, base, h, color, o = {}) {
  const anchor = o.anchor || 'middle'; h = o.fix ? h : o.r ? fitR(kind, String(str), x, base, h, o) : o.tri ? fitTri(kind, String(str), x, base, h, o) : fitH(kind, String(str), h, o);
  if (kind === 'thin' || kind === 'light' || kind === 'bold' || kind === 'regular') {
    const wt = o.wt || { thin: 200, light: 300, regular: 400, bold: 700 }[kind];
    return `<text x="${F(x)}" y="${F(base)}" font-size="${F(h / .727)}" font-weight="${wt}" fill="${color}" text-anchor="${anchor}" letter-spacing="${o.fix ? o.ls : o.ls || (kind === 'bold' ? -1 : -.5)}" style="font-feature-settings:'tnum' 0,'ss01' 0">${str}</text>`;
  }
  const W = textW(str, h, kind); let x0 = anchor === 'middle' ? x - W / 2 : anchor === 'end' ? x - W : x; const top = base - h; let s = '';
  if (kind === 'pixel' || kind === 'dot') {
    const cell = h / 7;
    for (const ch of str) {
      const g = FONT5x7[ch] || FONT5x7['0'];
      g.forEach((row, r) => [...row].forEach((b, c) => {
        const on = b === '1'; if (!on && !(o.off && ch !== '.')) return;
        const fill = on ? color : o.off;
        if (kind === 'pixel') s += `<rect x="${F(x0 + c * cell + cell * .07)}" y="${F(top + r * cell + cell * .07)}" width="${F(cell * .86)}" height="${F(cell * .86)}" rx="${F(cell * .12)}" fill="${fill}"/>`;
        else s += `<circle${o.cls ? ` class="${o.cls}" style="--c:${F(cell)}px"` : ''} cx="${F(x0 + c * cell + cell / 2)}" cy="${F(top + r * cell + cell / 2)}" r="${F(cell * (o.dr || .36))}" fill="${fill}"/>`;
      }));
      x0 += (g[0].length + 1) * cell;
    }
    return s;
  }
  return '';
}
let MODE = 0, COL = [];
const cap = r => { if (MODE === 1) return ''; if (MODE === 2) { COL.push(r); return ''; } return r; };
const T = (...a) => {
  const D = CURD;   // 두 줄 숫자일 때 단위 글자 자리 (위 digits 주석)
  if (D && D.tune && a[2] === D.unit) { const U = D.tune; a[0] = U.ux; a[1] = U.uy; a[3] = U.us; a[4] = U.uw || a[4]; a[6] = Object.assign({}, a[6], { ls: U.ul }); }
  else if (D && D.ub != null && typeof a[2] === 'string' && a[2].toUpperCase() === String(D.unit).toUpperCase()) a[1] = D.side ? D.ub : Math.max(a[1], D.ub + 10 + a[3] * .8);
  return cap(T0(...a));
};
const T0 = (x, y, str, fs, wt, fill, o = {}) => `<text x="${F(x)}" y="${F(y)}" font-size="${fs}" font-weight="${wt}" fill="${fill}" text-anchor="${o.a || 'middle'}" letter-spacing="${o.ls || 0}">${str}</text>`;

/* ---------- 측정값 ---------- */
const DATA = {
  c: {
    spd: { v: .73, main: '87.4', unit: 'm/min', up: '▲ 상승', sub: '거리 38.6 m', a: ['38.6', '거리 m'], b: ['92.0', '최고 m/min'], scale: [0, 20, 40, 60, 80, 100, 120] },
    acc: { v: .52, main: '0.62', unit: 'm/s²', up: '가속', sub: '최대 0.71', a: ['0.71', '최대 가속'], b: ['0.66', '최대 감속'], scale: ['0', '.2', '.4', '.6', '.8', '1.0', '1.2'] },
    lat: { v: .28, main: '8.4', unit: 'gal', up: '종합', sub: '3축 평균', a: ['', ''], b: ['', ''], scale: [0, 5, 10, 15, 20, 25, 30] },
    latI: { v: .40, main: '31.6', unit: 'gal', up: '앞뒤', sub: '좌우 12.0', a: ['12.0', '좌우'], b: ['21.4', '상하'], scale: [0, 20, 40, 60, 80] },
  },
  t: {
    spd: { v: .64, main: '57.5', unit: 'm/min', cap: '경사 방향', left: ['15.8', '수직'], bot: ['55.3', '앞뒤'], scale: [0, 30, 60, 90] },
    acc: { v: .58, main: '0.58', unit: 'm/s²', cap: '앞뒤', left: ['0.21', '수직'], scale: ['0', '.5', '1.0'] },
    lat: { v: .28, main: '16.8', unit: 'gal', cap: '종합', scale: [0, 20, 40, 60] },
  },
};
// 경사형 바깥 글(수직·앞뒤)
function triOut(D, ink, dim, vf = 'bold') {
  let s = '';
  if (D.left) s += digits(vf === 'thin' ? 'light' : vf === 'light' ? 'regular' : 'bold', D.left[0], 68, 140, 15, ink, { anchor: 'end' }) + T(68, 156, D.left[1], 10, 600, dim, { a: 'end' });
  if (D.bot) s += digits(vf === 'thin' ? 'light' : vf === 'light' ? 'regular' : 'bold', D.bot[0], 180, 273, 15, ink, { anchor: 'end' }) + T(186, 273, D.bot[1], 10, 600, dim, { a: 'start' });
  return s;
}
// 경사형 안쪽 글 자리
const TX = { cap: [146, 160], main: [149, 197], unit: [149, 213.5], h: 24, fs: 12 };   // 단위 글자 fs: 작은 화면에서도 읽히게 12 (2026-12-26, 예전 9.5~10)

/* ================= 스타일 ================= */
const STYLES = {};

// G1 프로스트 아치 — 반투명 파스텔 아치, 서리 유리 원판, 가는 숫자
STYLES.G1 = { name: '프로스트 아치', def: { c: '#a98cff', bg: '#eef2f8' }, vars: [{ c: '#ff5fa2', bg: '#f7f8fc' }, { c: '#2fb7a8', bg: '#20242c' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), dark = lum(bg) < .35, ink = dark ? '#ffffff' : '#2a2e38', dim = dark ? 'rgba(255,255,255,.62)' : 'rgba(42,46,56,.62)';
    const R = 124, W = g.w(30), tk = g.track(R), f1 = uid('b'), f2 = uid('b'), gid = uid('g'), cg = uid('g');
    let s = `<defs>${blur(f1, 7)}${blur(f2, 2.2)}
      <radialGradient id="${cg}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity="${dark ? .16 : .62}"/><stop offset=".7" stop-color="${dark ? '#3a4150' : '#fff'}" stop-opacity="${dark ? .5 : .26}"/><stop offset="1" stop-color="${dark ? '#1a1d24' : '#dfe6f0'}" stop-opacity="${dark ? .62 : .38}"/></radialGradient>
      <radialGradient id="${cg}m" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity="${VG}"/><stop offset="1" stop-color="#fff" stop-opacity="${VG}"/></radialGradient>
      <filter id="${cg}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="7" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 -.5"/></filter>
      <clipPath id="${cg}c"><path d="${g.body(88)}"/></clipPath></defs>`;
    // 바깥 번짐
    s += `<path d="${tk.d(0, D.vid ? D.v : 1)}" stroke="#fff" stroke-opacity="${dark ? .14 : .55}" stroke-width="${W + 10}" fill="none" stroke-linecap="round" filter="url(#${f1})"/>`;
    s += `<path d="${tk.d(0, D.v)}" stroke="${c}" stroke-opacity=".55" stroke-width="${W}" fill="none" stroke-linecap="round" filter="url(#${f1})"/>`;
    // 남은 구간: 서리 유리
    s += `<path d="${tk.d(D.v - .02, 1)}" stroke="#fff" stroke-opacity="${D.vid ? VG : dark ? .16 : .5}" stroke-width="${W}" fill="none" stroke-linecap="round"/>`;
    // 채워진 구간: 반투명 파스텔 그라데이션
    s += `<g opacity="${dark ? .9 : .82}">${gradStroke(tk, 0, D.v, W, [mix(c, '#ffffff', .78), mix(c, '#ffffff', .4), c, mix(c, '#ffffff', .15)])}</g>`;
    // 유리 가장자리 빛
    const tO = g.track(R + W / 2 - 1.5), tI = g.track(R - W / 2 + 1.5);
    if (D.vid) {   // 영상 전용: 채워진 구간은 그대로, 남은 구간(유리)은 가장자리 빛을 약하게
      s += `<path d="${tO.d(0, D.v)}" stroke="#fff" stroke-opacity=".85" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="${tO.d(D.v, 1)}" stroke="#fff" stroke-opacity=".3" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
      s += `<path d="${tI.d(0, D.v)}" stroke="#fff" stroke-opacity=".45" stroke-width="1" fill="none" stroke-linecap="round"/><path d="${tI.d(D.v, 1)}" stroke="#fff" stroke-opacity=".16" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    } else {
      s += `<path d="${tO.d(0, 1)}" stroke="#fff" stroke-opacity=".85" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
      s += `<path d="${tI.d(0, 1)}" stroke="#fff" stroke-opacity=".45" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    }
    s += `<path d="${g.track(R + W * .18).d(0, D.v)}" stroke="#fff" stroke-opacity=".35" stroke-width="${W * .22}" fill="none" stroke-linecap="round" filter="url(#${f2})"/>`;
    // 서리 원판
    const RD = 88;
    s += `<path d="${g.body(RD)}" fill="url(#${cg}${D.vid ? 'm' : ''})"/>`;
    if (D.vid) s += `<g clip-path="url(#${cg}c)" opacity=".22"><rect x="0" y="0" width="300" height="300" filter="url(#${cg}n)"/></g>`;   // 매트: 고운 낟알
    s += `<path d="${g.body(RD)}" fill="none" stroke="${dark ? 'rgba(0,0,0,.45)' : 'rgba(70,78,96,.5)'}" stroke-width="3"/>`;
    s += `<path d="${g.body(RD - 2)}" fill="none" stroke="#fff" stroke-opacity="${dark ? .2 : .7}" stroke-width="1.2"/>`;
    if (g.c) {
      s += digits('thin', D.main, 150, 166, 44, ink, { r: 75 });
      s += T(150, 193, D.unit, 17, 400, ink);
      s += T(118, 222, D.a[0], 17, 600, ink) + T(118, 233, D.a[1], 7.5, 600, dim, { ls: .6 });
      s += T(182, 222, D.b[0], 17, 600, ink) + T(182, 233, D.b[1], 7.5, 600, dim, { ls: .6 });
    } else {
      s += T(...TX.cap, D.cap, 10, 600, dim) + digits('thin', D.main, ...TX.main, TX.h + 3, ink, { tri: [24, 5] }) + T(...TX.unit, D.unit, TX.fs, 400, ink);
      s += triOut(D, ink, dim, 'light');
    }
    return s;
  } };

// G3 유리 타일 — 둥근 유리판, 가는 눈금, 혜성 꼬리 바늘, 도트 숫자
STYLES.G3 = { name: '유리 타일', def: { c: '#ffffff', bg: '#aebdd0' }, vars: [{ c: '#ffe27a', bg: '#ffffff' }, { c: '#ffffff', bg: '#1d2a44' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), sh = uid('b'), gl = uid('g'), hl = uid('g');
    const wh = false, tint = lum(bg) > .4 ? '#5f7596' : bg, tileA = lum(bg) > .4 ? .6 : .5;   // 타일은 유리 그대로, 글자만 흰색 (2026-12-07)
    let s = `<defs>${blur(sh, 10)}
      <linearGradient id="${gl}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="${tint}" stop-opacity="${tileA}"/><stop offset="1" stop-color="${mix(tint, '#000', wh ? .07 : .25)}" stop-opacity="${wh ? .95 : tileA + .15}"/></linearGradient>
      <linearGradient id="${hl}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".75"/></linearGradient></defs>`;
    const tile = g.c ? `M74 14H226A60 60 0 0 1 286 74V226A60 60 0 0 1 226 286H74A60 60 0 0 1 14 226V74A60 60 0 0 1 74 14Z` : triPath(-6);
    s += `<path d="${tile}" fill="#000" fill-opacity=".18" transform="translate(3 8)" filter="url(#${sh})"/>`;
    s += `<path d="${tile}" fill="url(#${gl})"/>`;
    s += `<path d="${tile}" fill="none" stroke="url(#${hl})" stroke-width="2.2"/>`;
    s += `<path d="${tile}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" transform="translate(0 0)" style="mix-blend-mode:soft-light"/>`;
    // 눈금 (켜진 눈금과 바늘을 더 밝고 또렷하게: 2026-12-07)
    const R = g.c ? 108 : 132, tk = g.track(R), N = g.c ? 64 : 46; let tick = '', glow = '';
    const on = lum(c) < .85 ? mix(c, '#ffffff', .45) : '#ffffff', fgl = uid('b');
    s = s.replace('</defs>', `${blur(fgl, 2.4)}</defs>`);
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = tk.at(t), L = (g.c ? 9 : 6) * (i % 4 === 0 ? 1.35 : 1), lit = t <= D.v, wd = (i % 4 === 0 ? 1.6 : 1.1) + (lit ? .5 : 0);
      tick += `<line x1="${F(p.x)}" y1="${F(p.y)}" x2="${F(p.x + p.nx * L)}" y2="${F(p.y + p.ny * L)}" stroke="${lit ? on : c}" stroke-opacity="${lit ? 1 : .5}" stroke-width="${wd}" stroke-linecap="round"/>`;
    }
    // 혜성 꼬리 바늘 (값 위치에 촘촘한 선 다발) + 번짐
    for (let k = 0; k < 14; k++) {
      const t = D.v - k * .0045, p = tk.at(t), L = (g.c ? 24 : 15) * (1 - k / 18), o = Math.max(.55, 1 - k * .03);
      const ln = (w, op, col) => `<line x1="${F(p.x + p.nx * -3)}" y1="${F(p.y + p.ny * -3)}" x2="${F(p.x + p.nx * L)}" y2="${F(p.y + p.ny * L)}" stroke="${col}" stroke-opacity="${F(op)}" stroke-width="${w}" stroke-linecap="round"/>`;
      glow += ln(3.4, o * .55, on); tick += ln(1.7, o, on);
    }
    s += `<g filter="url(#${fgl})">${glow}</g>` + tick;
    // 글자: 어두운·중간 유리 위는 흰색, 흰 유리 위는 짙은 회청색 (노란 글자는 잘 안 보임). 강조색은 눈금·바늘에만
    const ink = '#ffffff';
    if (g.c) {
      s += digits('dot', D.main.replace('.', '.'), 150, 166, 44, ink, { dr: .43, r: 90 });
      s += T(150, 195, D.unit, 17, 700, ink);
    } else {
      s += digits('dot', D.main, ...TX.main, TX.h + 2, ink, { dr: .43, tri: [12, 3] }) + T(...TX.unit, D.unit, TX.fs, 700, ink);
    }
    return s;
  } };

// 어두운 원판·삼각판과 가운데 숫자 (N3, 2026-12-22)
const plate = (g, dg, c, rim = .28) => `<path d="${g.body(141)}" fill="url(#${dg})"/><path d="${g.body(140.4)}" fill="none" stroke="${c}" stroke-opacity="${rim}" stroke-width="1.4"/>`;
const plateDef = (id, c, bg) => `<radialGradient id="${id}" cx="50%" cy="50%" r="55%"><stop offset="0" stop-color="${mix(bg, '#000', .45)}" stop-opacity=".94"/><stop offset=".7" stop-color="${mix(c, bg, .93)}" stop-opacity=".92"/><stop offset="1" stop-color="${mix(c, bg, .84)}" stop-opacity=".9"/></radialGradient>`;
const numC = (D, k, h, y, col, uc, o = {}) => digits(k, D.main, 150, y, h, col, Object.assign({ r: 78 }, o)) + T(150, y + 27, D.unit, 17, 600, uc, { ls: o.ls || 0 });
const numT = (D, k, col, uc, o = {}) => digits(k, D.main, ...TX.main, TX.h, col, { tri: [24, 4] }) + T(...TX.unit, D.unit, TX.fs, 600, uc, { ls: (o.ls || 0) * .6 }) + triOut(D, '#fff', uc, k);

// N3 겹노을 (2026-12-22 시안 3안 확정) — 여러 겹의 선이 안쪽일수록 짧게 뻗는다. 노을은 두 색: 게이지 색 → 안쪽 짝색
const DUSK = { '#45c8ff': '#6a4dff', '#ffb02e': '#ff3868', '#ff4fd8': '#ff7a3c' }, duo = c => DUSK[c] || c;
STYLES.N3 = { name: '겹노을', def: { c: '#45c8ff', bg: '#04121c' }, vars: [{ c: '#ffb02e', bg: '#140c02' }, { c: '#ff4fd8', bg: '#12041a' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), dg = uid('g'), f1 = uid('b'), e = duo(c), N = g.c ? 7 : 6; let off = '', on = '', glow = '', tips = '';
    for (let j = 0; j < N; j++) {
      const x = j / (N - 1), tk = g.track(134 - j * (g.c ? 8 : 8.6)), w = (g.c ? 5.2 : 3.2) * (1 - .55 * x), v = D.v * (1 - .5 * Math.pow(x, 1.25)), col = mix(c, e, x);
      off += `<path d="${tk.d(0, 1)}" stroke="${c}" stroke-opacity="${F(.17 - .08 * x)}" stroke-width="${F(w * .7)}"/>`;
      if (v < .004) continue;
      glow += `<path d="${tk.d(v * .3, v)}" stroke="${mix(col, '#fff', .12)}" stroke-width="${F(w)}"/>`;   // 번지는 빛은 줄마다 한 획 (그라데이션 조각을 두 번 그리지 않게)
      on += gradStroke(tk, 0, v, F(w), [mix(col, bg, .72), col, mix(col, '#fff', .6 * (1 - x) + .12)], { n: 18 });
      const p = tk.at(v); tips += `<circle cx="${F(p.x)}" cy="${F(p.y)}" r="${F(w * .82)}" fill="${mix(col, '#fff', .85 - .4 * x)}"/>`;
    }
    let s = `<defs>${blur(f1, 6)}${plateDef(dg, e, bg)}</defs>` + plate(g, dg, c, .25);
    s += `<g fill="none" stroke-linecap="round">${off}<g filter="url(#${f1})" opacity=".7">${glow}</g>${on}</g>${tips}`;
    return s + (g.c ? numC(D, 'light', 44, 165, '#fff', 'rgba(255,255,255,.92)', { ls: .6, r: 71 }) : numT(D, 'light', '#fff', 'rgba(255,255,255,.92)', { ls: .6 }));
  } };

// L1 빛줄기 — 혜성처럼 모이는 빛 가닥, 반짝이는 머리, 아주 가는 숫자
STYLES.L1 = { name: '빛줄기', def: { c: '#b89cff', bg: '#04040a' }, vars: [{ c: '#7ad7ff', bg: '#000000' }, { c: '#ffb36b', bg: '#0b0502' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), dg = uid('g'), f1 = uid('b'), f2 = uid('b'), f3 = uid('b'), lg = uid('g');
    // 영상 전용(D.vid, 2026-12-11): 검은 원판은 검정 불투명도 55%
    const dgStops = D.vid ? `<stop offset="0" stop-color="#000" stop-opacity="${VK}"/><stop offset=".85" stop-color="#000" stop-opacity="${VK}"/><stop offset="1" stop-color="#000" stop-opacity="0"/>`
      : `<stop offset="0" stop-color="${mix(bg, '#000', .3)}" stop-opacity=".88"/><stop offset=".85" stop-color="${mix(bg, '#000', .2)}" stop-opacity=".7"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/>`;
    const defs = `<defs>${blur(f1, 8)}${blur(f2, 2.5)}${blur(f3, 1)}
      <radialGradient id="${dg}" cx="50%" cy="50%" r="50%">${dgStops}</radialGradient>
      <linearGradient id="${lg}" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset=".5" stop-color="${mix(c, '#fff', .3)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`;
    let s = `<path d="${g.body(132)}" fill="url(#${dg})"/>`;
    s += `<path d="${g.body(122)}" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width="1"/>`;
    const base = s; s = '';
    // 원형은 머리가 12시인 그림(u=.8)을 한 번 그려 두고 통째로 돌린다 (2026-12-09)
    const v = g.c ? .8 : D.v, trk = R => g.c ? trackC(R, -306, 270) : g.track(R);
    // 가닥: 꼬리 쪽은 벌어지고 머리 쪽에서 모임
    const t0 = Math.max(0, v - .62), strands = [[-9, .7, .35], [-5, 1, .55], [-2, 1.4, .8], [1, 1.1, .7], [4, .8, .5], [8, .6, .35], [12, .5, .22]];
    let st = '';
    for (const [dr, w, al] of strands) {
      const n = 46; for (let i = 0; i < n; i++) {
        const a = t0 + (v - t0) * i / n, b = t0 + (v - t0) * (i + 1) / n, k = (i + .5) / n, R = 124 + dr * (1 - k) * 1.6;
        const tk = trk(R); st += `<path d="${tk.d(a, b + .002)}" stroke="${mix(c, '#fff', .15 + .5 * k * k)}" stroke-opacity="${F(al * Math.pow(k, 1.4))}" stroke-width="${F(w * (.6 + .6 * k))}" fill="none"/>`;
      }
    }
    const core = trk(124);
    s += `<g filter="url(#${f2})" opacity=".9">${alphaStroke(core, v - .3, v, g.w(7), c, 0, .8, 40)}</g>`;
    s += `<g filter="url(#${f1})" opacity=".7">${alphaStroke(core, v - .18, v, g.w(12), c, 0, .9, 30)}</g>`;
    s += st + alphaStroke(core, v - .34, v, 2.2, '#ffffff', 0, 1, 50);
    // 머리 + 반짝임
    const spin = s; s = '';
    const h = g.c ? { x: 150, y: 150 } : core.at(v), hx2 = h.x, hy = h.y;   // 원형: 가운데에 그려 두고 머리 자리로 옮긴다(십자 반짝임은 늘 똑바로)
    s += `<circle cx="${F(hx2)}" cy="${F(hy)}" r="16" fill="${c}" opacity=".55" filter="url(#${f1})"/><circle cx="${F(hx2)}" cy="${F(hy)}" r="5.5" fill="#fff" filter="url(#${f2})"/><circle cx="${F(hx2)}" cy="${F(hy)}" r="2.6" fill="#fff"/>`;
    s += `<path d="M${F(hx2 - 15)} ${F(hy)}L${F(hx2 + 15)} ${F(hy)}M${F(hx2)} ${F(hy - 15)}L${F(hx2)} ${F(hy + 15)}" stroke="#fff" stroke-width=".9" stroke-opacity=".85" filter="url(#${f3})"/>`;
    const head = s;
    if (g.c) {
      const top = `<rect x="78" y="233" width="144" height="1.2" fill="url(#${lg})"/>`;
      if (D.layer) return defs + ({ base, spin, head, top }[D.layer] || '');
      const a = 135 + 270 * clamp(D.v, 0, 1), cp = uid('c'), at = d => `${F(150 + 200 * Math.cos(d * PI / 180))} ${F(150 + 200 * Math.sin(d * PI / 180))}`;
      s = defs + `<defs><clipPath id="${cp}"><path d="M150 150L${at(135)}A200 200 0 ${a - 105 > 180 ? 1 : 0} 1 ${at(a + 30)}Z"/></clipPath></defs>` + base +
        `<g clip-path="url(#${cp})"><g transform="rotate(${F(a + 90)} 150 150)">${spin}</g></g><g transform="translate(${F(124 * Math.cos(a * PI / 180))} ${F(124 * Math.sin(a * PI / 180))})">${head}</g>` + top;
      s += digits('thin', D.main, 192, 176, 48, '#fff', { ls: -1, anchor: 'end', r: 118 });
      s += T(197, 176, D.unit, 16, 400, 'rgba(255,255,255,.88)', { a: 'start' });
      s += T(92, 222, D.sub, 11.5, 400, 'rgba(255,255,255,.85)', { a: 'start' });
    } else {
      s = defs + base + spin + head;
      s += T(...TX.cap, D.cap, 9.5, 400, 'rgba(255,255,255,.75)') + digits('thin', D.main, 178, 204, TX.h + 4, '#fff', { anchor: 'end', tri: [14, 2] }) + T(181, 204, D.unit, 11.5, 400, 'rgba(255,255,255,.9)', { a: 'start' });
      s += triOut(D, '#fff', mix(c, '#fff', .35), 'thin');
    }
    return s;
  } };

// D2 픽셀 숫자 + 노브 — 유광 원판, 굵은 그라데이션 호, 흰 노브, 아래 광채
STYLES.D2 = { name: '픽셀 숫자 + 노브', def: { c: '#a57bff', bg: '#120a26' }, vars: [{ c: '#2fd6ff', bg: '#061420' }, { c: '#ff6a3d', bg: '#1c0b06' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), dg = uid('g'), rg = uid('g'), f1 = uid('b'), f2 = uid('b');
    let s = `<defs>${blur(f1, 6)}${blur(f2, 4)}
      <radialGradient id="${dg}" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="${mix(c, bg, .8)}"/><stop offset=".7" stop-color="${mix(c, bg, .92)}"/><stop offset="1" stop-color="${mix(bg, '#000', .35)}"/></radialGradient>
      <linearGradient id="${rg}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset=".8" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient></defs>`;
    const tk = g.track(112);
    s += `<path d="${g.body(137)}" fill="${mix(c, '#fff', .15)}" opacity=".5" filter="url(#${f1})"/>`;
    s += `<path d="${g.body(138)}" fill="url(#${dg})" fill-opacity=".93"/>`;
    s += `<path d="${g.body(138)}" fill="none" stroke="url(#${rg})" stroke-width="5"/>`;
    s += `<path d="${g.body(133)}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`;
    const W = g.w(20);
    s += `<path d="${tk.d(0, 1)}" stroke="${mix(c, bg, .62)}" stroke-width="${W}" fill="none" stroke-linecap="round" opacity=".8"/>`;
    s += `<path d="${tk.d(0, D.v)}" stroke="${c}" stroke-width="${W}" fill="none" stroke-linecap="round" opacity=".6" filter="url(#${f2})"/>`;
    s += gradStroke(tk, 0, D.v, W, ['#ffffff', mix(c, '#fff', .55), mix(c, '#fff', .2), c]);
    const k = tk.at(D.v);
    s += `<circle cx="${F(k.x)}" cy="${F(k.y)}" r="${g.c ? 17 : 12}" fill="#fff" opacity=".7" filter="url(#${f2})"/><circle cx="${F(k.x)}" cy="${F(k.y)}" r="${g.c ? 12.5 : 9}" fill="#fff"/>`;
    if (g.c) {
      s += digits('pixel', D.main, 150, 164, 42, '#fff', { r: 86 });
      s += T(150, 193, D.unit, 17, 800, mix(c, '#fff', .45)) + T(150, 207, D.sub, 10.5, 600, rgba(mix(c, '#fff', .3), .85));
    } else {
      s += T(...TX.cap, D.cap, 9.5, 800, mix(c, '#fff', .25)) + digits('pixel', D.main, ...TX.main, TX.h, '#fff', { tri: [20, 3] }) + T(...TX.unit, D.unit, TX.fs, 800, mix(c, '#fff', .45));
      s += triOut(D, '#fff', mix(c, '#fff', .35));
    }
    return s;
  } };

/* ---------- L2 실크 리본 (2026-12-07 레퍼런스 분석) ----------
   · 검은 원판 + 한쪽이 밝은 가는 라벤더 테두리  · 바깥에 겹겹의 반투명 비단 리본: 머리 쪽에서 두꺼워지고 접히며 분홍·흰빛으로 달아오름
   · 머리에서 뻗는 얇고 뾰족한 흰 바늘(약간 기울어짐) + 뿌리의 빛번짐  · 리본 바깥에 짧은 눈금  · 초경량 큰 숫자(흰→라벤더 그라데이션) + 자간 넓은 대문자 단위 */
function hsl(c) { const [r, g, b] = hx(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0, s = 0; const l = (mx + mn) / 2;
  if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function fromHsl(h, s, l) { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex([f(0) * 255, f(8) * 255, f(4) * 255]); }
const hotOf = c => { const [h, s, l] = hsl(c), cool = h > 160 && h < 300; return fromHsl(h + (cool ? 58 : -34), Math.max(.7, s), Math.max(.68, l + .16)); };
/* L2 원형 고리: 조각(사각형)으로 칠하면 바늘 둘레가 뚝뚝 끊겨 보여서, 화소마다 색을 계산해 바늘이 12시인 그림 한 장을 만들고 돌려 쓴다 (2026-12-09) */
const VK = .55;   // 영상 전용 검정 불투명도 (자운·새벽별, 2026-12-11: 60→55%)
const VG = .28;   // 영상 전용 서리 유리 불투명도 (하늬서리, 2026-12-11: 10→28%)
const L2RING = new Map();
function l2Ring(c, vid) {
  const ck = vid ? c + '|v' : c; let url = L2RING.get(ck); if (url) return url;   // vid: 영상 전용 — 검은 바탕은 검정 60%, 빛나는 리본은 그대로 (2026-12-11)
  const N = 800, RO = 134, RD = 78, DEP = RO - RD, W = .75, VB = 288, px = N / VB;
  const hot = hotOf(c), lav = mix(c, '#ffffff', .72);
  const K = hx('#010104'), WH = [255, 255, 255], C0 = hx(c), HC = hx(mix(hot, lav, .2));
  const C1 = hx(mix(c, '#2a1ad8', .22)), C2 = hx(mix(c, '#c9a6ff', .45)), C3 = hx(mix(c, '#ffffff', .05));
  const mx = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sm = x => x * x * (3 - 2 * x), g = (x, w) => Math.exp(-Math.pow(x / w, 2));
  const VC = -.006 * W, notch = x => 22 * g(x - VC, (x < VC ? .036 : .032) * W);
  const lip = (x, n, e0, w0) => { const w = w0 * W, t = clamp((x + w) / w, 0, 1), e = n + e0 - 1.5 * g(x + w * 1.05, w * .3); return e + Math.max(0, DEP - 3 - e) * Math.pow(sm(t), 1.25); };
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), im = cx.createImageData(N, N), D = im.data;
  for (let py = 0; py < N; py++) for (let qx = 0; qx < N; qx++) {
    const X = (qx + .5) / px - VB / 2, Y = (py + .5) / px - VB / 2, r = Math.hypot(X, Y), d = RO - r;
    if (d < -1 || r < RD - 1) continue;
    const x = Math.atan2(X, -Y) / (2 * PI);                      // 바늘(12시)에서 잰 각도: 뒤쪽이 음수
    const n = notch(x), cov = clamp((d - n) * px + .5, 0, 1); if (!cov) continue;
    const h = g(x, (x < 0 ? .07 : .1) * W), rf = Math.pow(clamp(d / DEP, 0, 1), .8);
    const hc = mx(HC, WH, clamp(h * h * Math.pow(rf, 1.5), 0, 1) * .92), hk = clamp(h * (.44 + .56 * rf), 0, 1);
    const over = col => mx(col, hc, hk);
    // 한 겹: t = 가장자리에서 안쪽으로 잰 깊이
    const band = (col, e, C, Wd, rim, al, dim = 1, crest = 0) => {
      const t = d - e, a = al * clamp(t * px + .5, 0, 1); if (a <= 0 || t >= Wd) return col;
      let c2 = mx(C, K, Math.pow(clamp(t / Wd, 0, 1), .85));
      const rw = 1 + 1.5 * crest; if (t < rw) c2 = mx(c2, WH, clamp((rim + crest) * (1 - Math.max(0, t) / rw), 0, 1));
      return mx(col, over(dim < 1 ? mx(K, c2, dim) : c2), a);
    };
    let col = over(K);
    col = band(col, n, C0, 36, .06, 1, 1, x > 0 ? .55 * g(x - VC - .022 * W, .02 * W) : 0);
    const back = sm(clamp((.004 - x) / .012, 0, 1)), tail = sm(clamp((x + .3) / .16, 0, 1)) * back;
    if (tail > 0) {
      const near = sm(clamp((x + .12 * W) / (.09 * W), 0, 1));
      col = band(col, n, C1, 40, .1, tail, .2 + .8 * near);
      col = band(col, Math.max(lip(x, n, 7, .04), n + 3), C2, 26, .2, tail * near);
      col = band(col, Math.max(lip(x, n, 14, .058), n + 7), C3, 32, .14, tail);
    }
    const o = (py * N + qx) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; let al = 255;
    if (vid) { const m = clamp(Math.max(col[0], col[1], col[2]) / 190, 0, 1); al = 255 * (VK + (1 - VK) * m); }   // 어두울수록 검정 60%, 밝을수록 불투명
    D[o + 3] = al * cov * clamp(d * px + .5, 0, 1);
  }
  cx.putImageData(im, 0, 0); url = cv.toDataURL('image/png'); L2RING.set(ck, url); return url;
}
/* 아랫부분 'B 어둠에 잠김' (2026-12-09 사용자 선택): 두께는 두고 6시로 갈수록 빛만 줄인다. 직선 경계가 없다.
   화면에 고정한 가리개 그림(흰색 + 불투명도). phi = 6시에서 잰 각도(도). ring: 도는 고리용, base: 그 밑의 검은 바탕·가는 선용 */
const L2MASK = {};
function l2Mask(kind) {
  if (L2MASK[kind]) return L2MASK[kind];
  const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const rm = phi => .04 + .96 * Math.pow(sm(phi / 90), 1.5);
  // basev(영상): 고리와 겹쳐도 검정이 VK 하나로 보이게 — 고리 쪽이 이미 깔아 둔 만큼 바탕을 덜 깐다 (1-(1-b)(1-VK·고리) = VK)
  const fn = kind === 'ring' ? rm : kind === 'basev' ? phi => Math.max(0, (1 - (1 - VK) / (1 - VK * rm(phi))) / VK) : phi => 1 - sm((phi - 88) / 14);
  const N = 600, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), im = cx.createImageData(N, N), D = im.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + .5) * 340 / N - 170, Y = (y + .5) * 340 / N - 170, o = (y * N + x) * 4;
    D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = 255 * fn(Math.abs(Math.atan2(X, Y)) * 180 / PI);
  }
  cx.putImageData(im, 0, 0); return (L2MASK[kind] = cv.toDataURL('image/png'));
}
STYLES.L2 = { name: '실크 리본', def: { c: '#5b42ff', bg: '#0b0e14' }, vars: [{ c: '#ff6a9e', bg: '#0b0e14' }, { c: '#38d0ff', bg: '#0b0e14' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), RO = 134, RD = 78, DEP = RO - RD, full = g.c, W = full ? .75 : 1,   // full: 원형은 360° 고리 (2026-12-09)
      head = 135 + 270 * clamp(D.v, 0, 1),                  // 원형: 바늘 각도
      v = full ? .5 : clamp(D.v, .06, .97),                 // 원형: 바늘이 u=.5(12시)인 좌표로 그리고 통째로 돌린다
      hot = hotOf(c), lav = mix(c, '#ffffff', .72), K = '#010104', KF = D.vid ? `fill="#000" fill-opacity="${VK}"` : `fill="${K}"`;   // 영상 전용(D.vid): 검정 불투명도 55%
    const sm = x => x * x * (3 - 2 * x), fb = uid('b'), fb2 = uid('b'), gr = uid('g'), gn = uid('g'), gh = uid('g'), gb = uid('g'), fb3 = uid('b'), fb4 = uid('b');
    // 깊이별 트랙(바깥 가장자리 0 → 원판 DEP)을 미리 만들어 보간: 삼각형도 안쪽으로 접히지 않음
    const DK = 2, NT = Math.ceil(DEP / DK) + 1, tr = []; for (let k = 0; k < NT; k++) tr.push(full ? trackC(RO - k * DK, -270, 360) : g.track(RO - k * DK));
    const us = new Set(); const NS = D.lite ? 72 : 160; for (let i = 0; i <= NS; i++) us.add(+(i / NS).toFixed(4));
    for (let x = Math.max(0, v - .15 * W); x <= Math.min(1, v + .07 * W); x += D.lite ? .007 : .0025) us.add(+x.toFixed(4));
    const vk = +v.toFixed(4); us.add(vk); const U = [...us].sort((a, b) => a - b), iv = U.indexOf(vk), NU = U.length;
    const grid = tr.map(t => U.map(u => t.at(u)));
    const lerpP = (a, b, f) => [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f];
    const kf = d => { const x = clamp(d / DK, 0, NT - 1.0001), k = Math.floor(x); return [k, x - k]; };
    const P = (i, d) => { const [k, f] = kf(d); return lerpP(grid[k][i], grid[k + 1][i], f); };
    const Pu = (u, d) => { const [k, f] = kf(d); return lerpP(tr[k].at(u), tr[k + 1].at(u), f); };
    // 바깥 윤곽: 턱 없이 매끄러운 U자 — 바늘 조금 앞이 가장 깊고, 왼쪽은 완만히 내려가며 오른쪽은 둥글게 솟아오름
    const VC = v - .006 * W, VD = 22, notch = u => VD * Math.exp(-Math.pow((u - VC) / ((u < VC ? .036 : .032) * W), 2));
    const near = u => sm(clamp((u - (v - .12 * W)) / (.09 * W), 0, 1));   // 바늘 근처 1 → 멀어지면 0
    // 값 구간의 안쪽 겹: 바늘에 가까워지면 가장자리가 살짝 부풀었다가 원판 쪽으로 감겨 들어감
    const lip = (e0, w0) => u => { const w = w0 * W; const n = notch(u), t = clamp((u - (v - w)) / w, 0, 1), e = n + e0 - 1.5 * Math.exp(-Math.pow((u - (v - w * 1.05)) / (w * .3), 2)); return e + Math.max(0, DEP - 3 - e) * Math.pow(sm(t), 1.25); };
    const heat = u => Math.exp(-Math.pow((u - v) / ((u < v ? .07 : .1) * W), 2));
    const over = (col, u, d) => { const h = heat(u); if (h < .004) return col; const rf = Math.pow(clamp(d / DEP, 0, 1), .8), hc = mix(mix(hot, lav, .2), '#ffffff', clamp(h * h * Math.pow(rf, 1.5), 0, 1) * .92); return mix(col, hc, clamp(h * (.44 + .56 * rf), 0, 1)); };
    const fade = u => full ? 1 : (.12 + .88 * sm(clamp(u / .1, 0, 1))) * (1 - .6 * sm(clamp((u - .9) / .1, 0, 1)));
    const colAt = (L, t, u, d) => { let col = mix(L.C, K, Math.pow(clamp(t / L.W, 0, 1), .85)); const rim = L.rim + (L.crest ? L.crest(u) : 0), rw = L.crest ? 1 + 1.5 * L.crest(u) : 1; if (t < rw) col = mix(col, '#ffffff', clamp(rim * (1 - t / rw), 0, 1)); return over(mix(K, col, fade(u) * (L.dim ? L.dim(u) : 1)), u, d); };
    const quad = (a, b, p, q, fill, al = 1) => `<path d="M${F(a[0])} ${F(a[1])}L${F(b[0])} ${F(b[1])}L${F(p[0])} ${F(p[1])}L${F(q[0])} ${F(q[1])}Z" fill="${fill}"${al < .999 ? ` fill-opacity="${F(al)}"` : ` stroke="${fill}" stroke-width=".35" stroke-linejoin="round"`}/>`;
    const strips = (ia, ib, edge, L, S, tmax, pw = 1.35) => { let o = ''; const tb = j => tmax * Math.pow(j / S, pw);
      for (let j = 0; j < S; j++) { const t0 = tb(j), t1 = tb(j + 1);
        for (let i = ia; i < ib; i++) { const ea = edge(U[i]), eb = edge(U[i + 1]); if (ea + t0 >= DEP && eb + t0 >= DEP) continue;
          const um = (U[i] + U[i + 1]) / 2, dm = (ea + eb + t0 + t1) / 2, al = L && L.op ? L.op(um) : 1; if (al < .01) continue;
          o += quad(P(i, ea + t0), P(i + 1, eb + t0), P(i + 1, eb + t1), P(i, ea + t1), L ? colAt(L, (t0 + t1) / 2, um, dm) : over(K, um, dm), al); } }
      return o; };
    let s = `<defs>${blur(fb, 1.6)}${blur(fb2, .8)}${blur(fb3, .42)}${blur(fb4, 7)}
      <linearGradient id="${gr}" gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="260" y2="270"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="${lav}" stop-opacity=".55"/><stop offset="1" stop-color="${lav}" stop-opacity=".22"/></linearGradient>
      <linearGradient id="${gn}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#f1f0fb"/><stop offset="1" stop-color="${mix('#a6a3d3', c, .12)}"/></linearGradient>
      <radialGradient id="${gh}"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${mix(hot, '#fff', .4)}" stop-opacity=".8"/><stop offset="1" stop-color="${hot}" stop-opacity="0"/></radialGradient></defs>`;
    const defs = s, LY = {};   // 원형은 겹(base·spin·mask·mid·head·top)을 따로 꺼낼 수 있다: 겹은 바늘이 12시인 채로 두고 앱이 돌린다
    const rot = o => full && !D.layer ? `<g class="l2rot" transform="rotate(${F(head + 90)} 150 150)">${o}</g>` : o;
    if (full) {
      // 아랫부분: 가리개는 화면에 고정, 고리 그림만 돈다
      const m1 = uid('m'), m2 = uid('m');
      const mask = (id, kind) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="340">${MODE === 2 ? '' : `<image href="${l2Mask(kind)}" x="-20" y="-20" width="340" height="340"/>`}</mask>`;
      const bk = D.vid ? 'basev' : 'base';
      s += `<defs>${mask(m1, 'ring')}${mask(m2, bk)}</defs>`;
      const ring = MODE === 2 ? '' : `<image href="${l2Ring(c, D.vid)}" x="6" y="6" width="288" height="288"/>`;
      const baseK = D.vid ? `<path d="${g.body(RO)} ${g.body(RD)}" fill-rule="evenodd" ${KF}/>` : `<circle cx="150" cy="150" r="${RO}" ${KF}/>`;   // 영상: 원판(mid)과 겹쳐 .84가 되지 않게 고리 부분만
      LY.base = `<defs>${mask(m2, bk)}</defs><g mask="url(#${m2})">${baseK}<circle cx="150" cy="150" r="${RO - 1}" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity=".9"/></g>`;
      LY.spin = ring; if (D.layer === 'mask') LY.mask = `<image href="${l2Mask('ring')}" x="-20" y="-20" width="340" height="340"/>`;
      s += `<g mask="url(#${m2})">${baseK}<circle cx="150" cy="150" r="${RO - 1}" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity=".9"/></g>`;
      s += `<g mask="url(#${m1})">${ring && rot(ring)}</g>`;
      s += `<path d="${g.body(RD)}" ${KF}/>`;
    } else {
    // 검은 바탕 (윤곽 안쪽 전체)
    let base = ''; for (let i = 0; i < NU; i++) { const p = P(i, notch(U[i])); base += (i ? 'L' : 'M') + F(p[0]) + ' ' + F(p[1]); }
    for (let i = NU - 1; i >= 0; i--) { const p = P(i, DEP); base += 'L' + F(p[0]) + ' ' + F(p[1]); }
    s += `<path d="${base}Z" ${KF}/><path d="${g.body(RD)}" ${KF}/>`;
    // 바늘 둘레 달아오름 (띠가 바랜 안쪽까지 원판 가장자리로 번짐)
    s += `<g>`;
    const ga = U.findIndex(u => u >= v - .16 * W), gz = U.findIndex(u => u >= Math.min(1, v + .24 * W)); s += strips(Math.max(0, ga), gz < 0 ? NU - 1 : gz, notch, null, D.lite ? 12 : 30, DEP, 1);
    // 값 구간: 3겹 리본 (바깥 → 안쪽, 안쪽 겹이 위에)
    const LAY = [[notch, { C: mix(c, '#2a1ad8', .22), W: 40, rim: .1, dim: u => .2 + .8 * near(u) }], [(f => u => Math.max(f(u), notch(u) + 3))(lip(7, .04)), { C: mix(c, '#c9a6ff', .45), W: 26, rim: .2, op: near }], [(f => u => Math.max(f(u), notch(u) + 7))(lip(14, .058)), { C: mix(c, '#ffffff', .05), W: 32, rim: .14 }]];
    const rest = { C: c, W: 36, rim: .06, crest: u => .55 * Math.exp(-Math.pow((u - (VC + .022 * W)) / (.02 * W), 2)) };
    LAY.forEach(([e, L]) => { s += strips(0, iv, e, L, D.lite ? 9 : 22, L.W); });
    s += strips(iv, NU - 1, notch, rest, D.lite ? 10 : 24, 36) + '</g>';
    }
    // 원판 테두리 + 바늘 뿌리 쪽 밝은 테두리
    const discRim = `<path d="${g.body(RD)}" fill="none" stroke="url(#${gr})" stroke-width="1.2"/>`;
    s += discRim;
    const nd = s.length;   // 여기부터 바늘까지는 함께 돈다
    const tD = tr[NT - 1]; s += `<path d="${tD.d(clamp(v - .08 * W, 0, 1), clamp(v + .12 * W, 0, 1))}" stroke="#fff" stroke-opacity=".85" stroke-width="1.5" fill="none" filter="url(#${fb2})"/>`;
    // 바늘: 원판 가장자리에서 반지름 방향으로 띠 바깥까지
    const b0 = P(iv, DEP), o0 = P(iv, 0), L0 = Math.hypot(o0[0] - b0[0], o0[1] - b0[1]), dir = [(o0[0] - b0[0]) / L0, (o0[1] - b0[1]) / L0], len = L0 + (g.c ? 11 : 7), hw = g.c ? 1.1 : .8;
    const tip = [b0[0] + dir[0] * len, b0[1] + dir[1] * len], pe = [-dir[1], dir[0]];
    const blade = `M${F(b0[0] + pe[0] * hw)} ${F(b0[1] + pe[1] * hw)}L${F(tip[0])} ${F(tip[1])}L${F(b0[0] - pe[0] * hw)} ${F(b0[1] - pe[1] * hw)}Z`;
    s += `<defs><linearGradient id="${gb}" gradientUnits="userSpaceOnUse" x1="${F(b0[0])}" y1="${F(b0[1])}" x2="${F(tip[0])}" y2="${F(tip[1])}"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#eee8ff" stop-opacity=".92"/><stop offset="1" stop-color="#d9d0ff" stop-opacity=".35"/></linearGradient></defs>`;
    s += `<path d="${blade}" fill="#fff" opacity=".45" filter="url(#${fb})"/><path d="${blade}" fill="url(#${gb})"/>`;
    s += `<circle cx="${F(b0[0] + dir[0] * 6)}" cy="${F(b0[1] + dir[1] * 6)}" r="${g.c ? 16 : 10}" fill="${rgba(mix(hot, '#fff', .3), .55)}" filter="url(#${fb4})"/>`;
    s += `<circle cx="${F(b0[0])}" cy="${F(b0[1])}" r="${g.c ? 7 : 5}" fill="url(#${gh})" filter="url(#${fb2})"/>`;
    if (full) { LY.mid = `<path d="${g.body(RD)}" ${KF}/>` + discRim; LY.head = s.slice(nd); s = s.slice(0, nd) + rot(LY.head); }
    // 눈금: 바깥 가장자리 바로 안쪽, 약 20°마다
    let ticks = '';
    for (let i = 0; i < (full ? 16 : 15); i++) { const A = (135 + i * 22.5) * PI / 180, at = d => [150 + (RO - d) * Math.cos(A), 150 + (RO - d) * Math.sin(A)];
      const a = full ? at(1.6) : Pu(i / 14, 1.6), b = full ? at(7.5) : Pu(i / 14, 9); ticks += `<path d="M${F(a[0])} ${F(a[1])}L${F(b[0])} ${F(b[1])}" stroke="#fff" stroke-opacity=".88" stroke-width="1.3" stroke-linecap="round"/>`; }
    s += ticks;
    if (full && D.layer) { LY.top = ticks; return defs + (LY[D.layer] || ''); }
    // 숫자: 아주 가는 숫자, 위는 흰색 → 아래는 채도 낮은 라벤더 회색 / 단위는 자간 넓은 대문자
    const unit = D.unit;   // m/s²·gal은 대문자로 쓰면 다른 뜻이라 원래 표기로 (2026-12-26)
    if (g.c) {
      s += digits('thin', D.main, 150, 165, 40, `url(#${gn})`, { ls: -.5, r: 68 });
      s += T(150, 189, unit, 14.5, 400, '#dddbea', { ls: .8 });
      if (D.sub) s += T(150, 206, D.sub, 8.5, 400, 'rgba(255,255,255,.4)', { ls: .3 });
    } else {
      s += T(TX.cap[0], TX.cap[1] - 6, D.cap, 9, 400, 'rgba(255,255,255,.7)', { ls: 1.6 }) + digits('thin', D.main, TX.main[0], TX.main[1] - 9, TX.h - 2, `url(#${gn})`, { tri: [28.5, 4] }) + T(TX.unit[0], TX.unit[1] - 11, unit, 10.5, 400, '#dddbea', { ls: .4 });
      s += triOut(D, '#fff', mix(c, '#fff', .45), 'thin');
    }
    return s;
  } };

/* ================= 애플 디자인 어워드 수상작의 특징을 옮긴 테마 4종 (2026-12-26) =================
   A1 물마루: 화면을 채우는 물결 그래프와 하늘빛 (2026 Visuals and Graphics 수상작의 특징)
   A2 볕뉘:   숫자를 다그치지 않고 풀어 주는 따뜻한 그림체 (2023·2024 Social Impact)
   A3 길눈:   공항 안내판처럼 꼭 볼 것만 크게 (2023 Interaction)
   A4 조약돌: 만지고 싶은 손잡이와 강조색 하나 (2022 Visuals and Graphics · Delight and Fun) */
// A1 물마루 — 물때표처럼 물결 하나가 판을 가로지르고, 흰 점이 물마루에 올라 벽을 타고 오른다(경사형은 비탈을 오른다)
STYLES.A1 = { name: '물마루', def: { c: '#4cc9ff', bg: '#0b2350' }, vars: [{ c: '#ffb27a', bg: '#2a1f4d' }, { c: '#5fe6c4', bg: '#0a2f45' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), sk = uid('g'), rim = uid('g'), w1 = uid('g'), w2 = uid('g'), cp = uid('c'), f1 = uid('b'), v = clamp(D.v, 0, 1);
    const top = g.c ? 54 : 58, bot = g.c ? 252 : 231, y = bot - v * (bot - top), xc = g.c ? 150 + Math.sqrt(Math.max(0, 119 * 119 - (y - 150) * (y - 150))) : 80 + (y - 18) / 228 * 212 - 23, LEN = g.c ? 214 : 168, A = g.c ? 12.5 : 8;
    const x0 = g.c ? 4 : 74, x1 = 296, line = (dy, ph, a, len) => { let d = ''; for (let x = x0; x <= x1; x += 4) d += (d ? 'L' : 'M') + F(x) + ' ' + F(y + dy + a * (1 - Math.cos(2 * PI * ((x - xc) / len + ph)))); return d; };
    const front = line(0, 0, A, LEN), close = `L${x1} 300L${x0} 300Z`, sf = mix(c, bg, .56), li = uid('g'), near = 1 - .78 * Math.exp(-Math.pow((y + (g.c ? A : A * .6) - (g.c ? 162 : 193)) / (g.c ? 44 : 23), 4)), mx = g.c ? [58, 92, 200, 226] : [100, 116, 176, 190], hi = mix(c, '#fff', .62);   // near: 물결선이 숫자 뒤를 지날 때만 가운데를 흐리게
    let s = `<defs>${blur(f1, 4)}<clipPath id="${cp}"><path d="${g.body(141)}"/></clipPath>
      <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(bg, c, .34)}"/><stop offset=".6" stop-color="${bg}"/><stop offset="1" stop-color="${mix(bg, '#000', .3)}"/></linearGradient>
      <linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="${c}" stop-opacity=".5"/></linearGradient>
      <linearGradient id="${w1}" gradientUnits="userSpaceOnUse" x1="0" y1="${F(y)}" x2="0" y2="${F(y + (g.c ? 128 : 96))}"><stop offset="0" stop-color="${sf}" stop-opacity=".96"/><stop offset="1" stop-color="${mix(c, bg, .84)}" stop-opacity=".92"/></linearGradient>
      <linearGradient id="${w2}" gradientUnits="userSpaceOnUse" x1="0" y1="${F(y)}" x2="0" y2="${F(y + 70)}"><stop offset="0" stop-color="${c}" stop-opacity=".3"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>
      <linearGradient id="${li}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="0">${mx.map((x, i) => `<stop offset="${F(x / 300)}" stop-color="${hi}" stop-opacity="${i % 3 ? F(near) : 1}"/>`).join('')}</linearGradient></defs>`;
    s += `<path d="${g.body(142)}" fill="url(#${sk})" fill-opacity=".96"/><g clip-path="url(#${cp})">`;
    // 물때표 눈금: 다섯 칸의 가는 가로선
    for (let i = 1; i < 5; i++) { const yy = bot - i / 5 * (bot - top); s += `<path d="M${x0} ${F(yy)}H${x1}" stroke="#fff" stroke-opacity=".07" stroke-width="1"/>`; }
    s += `<path d="${line(-6, .3, A * 1.15, LEN * 1.18)}${close}" fill="${mix(c, bg, .5)}" fill-opacity=".34"/><path d="${line(-1, .56, A * .9, LEN * .94)}${close}" fill="${mix(c, bg, .45)}" fill-opacity=".42"/>`;
    s += `<path d="${front}${close}" fill="url(#${w1})"/><path d="${front}${close}" fill="url(#${w2})"/><path d="${front}" fill="none" stroke="${c}" stroke-opacity="${F(.6 * near)}" stroke-width="${g.c ? 6 : 4}" filter="url(#${f1})"/><path d="${front}" fill="none" stroke="url(#${li})" stroke-width="${g.c ? 2.8 : 2}"/></g>`;
    s += `<path d="${g.body(141.2)}" fill="none" stroke="url(#${rim})" stroke-width="1.8"/>`;
    const rr = g.c ? 8 : 5.6;
    s += `<circle cx="${F(xc)}" cy="${F(y)}" r="${rr * 1.7}" fill="${c}" opacity=".8" filter="url(#${f1})"/><circle cx="${F(xc)}" cy="${F(y)}" r="${rr}" fill="#fff"/><circle cx="${F(xc)}" cy="${F(y)}" r="${F(rr * .42)}" fill="${mix(c, bg, .5)}"/>`;
    const uc = mix(c, '#fff', .72);
    return s + (g.c ? digits('bold', D.main, 147, 164, 45, '#fff', { r: 102, ls: -1.2, k2: .85, u2: 4 }) + T(147, 191, D.unit, 17, 700, uc) : digits('bold', D.main, ...TX.main, TX.h, '#fff', { tri: [10, 3], ls: -.7 }) + T(...TX.unit, D.unit, TX.fs, 700, uc));
  } };

// A2 볕뉘 — 도톰한 색 고리를 따라 해가 떠오른다. 값이 커질수록 해의 얼굴이 깨어난다
STYLES.A2 = { name: '볕뉘', def: { c: '#59b877', bg: '#fff8ea' }, vars: [{ c: '#ff9a52', bg: '#fff8ea' }, { c: '#f2809c', bg: '#fff8ea' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), f1 = uid('b'), f2 = uid('b'), R = g.c ? 116 : 113, W = g.c ? 32 : 19, tk = g.track(R), v = clamp(D.v, 0, 1), ink = '#43362a', sun = '#ffcf4a', face = '#5b3b16';
    let s = `<defs>${blur(f1, 7)}${blur(f2, 3)}</defs>`;
    s += `<path d="${g.body(140)}" fill="#a9834a" fill-opacity=".26" transform="translate(0 5)" filter="url(#${f1})"/><path d="${g.body(140)}" fill="${bg}"/>`;
    s += `<path d="${tk.d(0, 1)}" stroke="${mix(c, bg, .8)}" stroke-width="${W}" fill="none" stroke-linecap="round"/>`;
    s += `<path d="${tk.d(0, Math.max(v, .001))}" stroke="${c}" stroke-width="${W}" fill="none" stroke-linecap="round"/>`;
    if (v > .03) s += `<path d="${g.track(R + W * .24).d(.004, Math.max(.006, v - .012))}" stroke="#fff" stroke-opacity=".34" stroke-width="${F(W * .17)}" fill="none" stroke-linecap="round"/>`;
    // 해: 살(여덟 잎)과 얼굴
    const p = tk.at(v), q = g.c ? 1 : .64, wake = clamp(v / .85, 0, 1), rr = 21 * q, rot = v * 180;
    let ray = ''; for (let i = 0; i < 10; i++) { const a = (rot + i * 36) * PI / 180, l = (25.5 + 3 * wake) * q; ray += `<circle cx="${F(p.x + Math.cos(a) * l)}" cy="${F(p.y + Math.sin(a) * l)}" r="${F(2.7 * q)}"/>`; }
    s += `<circle cx="${F(p.x)}" cy="${F(p.y + 2 * q)}" r="${F(rr + 1)}" fill="#8a5a10" opacity=".3" filter="url(#${f2})"/><g fill="${mix(sun, '#ff9d2e', .35)}">${ray}</g><circle cx="${F(p.x)}" cy="${F(p.y)}" r="${F(rr)}" fill="${sun}"/><circle cx="${F(p.x)}" cy="${F(p.y)}" r="${F(rr - 1.2 * q)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${F(1.6 * q)}"/>`;
    const X = d => F(p.x + d * q), Y = d => F(p.y + d * q), st = `fill="none" stroke="${face}" stroke-width="${F(2.1 * q)}" stroke-linecap="round" stroke-linejoin="round"`;
    s += wake < .12 ? `<path d="M${X(-9.5)} ${Y(-2)}Q${X(-6.5)} ${Y(1.6)} ${X(-3.5)} ${Y(-2)}M${X(3.5)} ${Y(-2)}Q${X(6.5)} ${Y(1.6)} ${X(9.5)} ${Y(-2)}" ${st}/>` : `<g fill="${face}"><ellipse cx="${X(-6.5)}" cy="${Y(-2.5)}" rx="${F(2 * q)}" ry="${F((1.7 + 1.2 * wake) * q)}"/><ellipse cx="${X(6.5)}" cy="${Y(-2.5)}" rx="${F(2 * q)}" ry="${F((1.7 + 1.2 * wake) * q)}"/></g>`;
    s += wake > .62 ? `<path d="M${X(-5.5)} ${Y(4)}Q${X(0)} ${Y(5.2)} ${X(5.5)} ${Y(4)}Q${X(4.6)} ${Y(11.6)} ${X(0)} ${Y(11.6)}Q${X(-4.6)} ${Y(11.6)} ${X(-5.5)} ${Y(4)}Z" fill="${face}"/><path d="M${X(-2.8)} ${Y(10.2)}Q${X(0)} ${Y(7.6)} ${X(2.8)} ${Y(10.2)}Q${X(0)} ${Y(12)} ${X(-2.8)} ${Y(10.2)}Z" fill="#ff7d6b"/>` : `<path d="M${X(-4.6)} ${Y(4.6)}Q${X(0)} ${Y(4.6 + 5.5 * Math.max(.45, wake * 1.4))} ${X(4.6)} ${Y(4.6)}" ${st}/>`;
    s += `<g fill="#ff8f5a" opacity=".55"><circle cx="${X(-12)}" cy="${Y(3.6)}" r="${F(2.7 * q)}"/><circle cx="${X(12)}" cy="${Y(3.6)}" r="${F(2.7 * q)}"/></g>`;
    const uc = mix(ink, c, .3);
    return s + (g.c ? digits('bold', D.main, 150, 166, 42, ink, { r: 82, ls: -1.2, k2: .8, u2: 3 }) + T(150, 192, D.unit, 17, 700, uc) : digits('bold', D.main, ...TX.main, TX.h - 1, ink, { tri: [30, 2] }) + T(...TX.unit, D.unit, TX.fs, 700, uc));
  } };

// A3 길눈 — 검은 안내판, 넘김판 위의 큰 숫자, 색 표찰에 담은 단위
STYLES.A3 = { name: '길눈', def: { c: '#ffd21f', bg: '#0e0f11' }, vars: [{ c: '#3ddc84', bg: '#0e0f11' }, { c: '#5db8ff', bg: '#0e0f11' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), pg = uid('g'), R = g.c ? 127 : 124, W = g.c ? 13 : 8.5, tk = g.track(R), v = clamp(D.v, 0, 1), two = D.main2 != null && D.main2 !== '';
    let s = `<defs><linearGradient id="${pg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2d32"/><stop offset=".495" stop-color="#25272b"/><stop offset=".505" stop-color="#1b1c20"/><stop offset="1" stop-color="#1f2125"/></linearGradient></defs>`;
    s += `<path d="${g.body(142)}" fill="${bg}"/><path d="${g.body(141.4)}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="1.2"/>`;
    s += `<path d="${tk.d(0, 1)}" stroke="#2c2f34" stroke-width="${W}" fill="none" stroke-linecap="round"/><path d="${tk.d(0, Math.max(v, .001))}" stroke="${c}" stroke-width="${W}" fill="none" stroke-linecap="round"/>`;
    // 맨 앞: 가는 쪽을 가리키는 화살표 표찰
    const p = tk.at(v), a = Math.atan2(p.ty, p.tx) * 180 / PI, q = g.c ? 1 : .66;
    s += `<g transform="translate(${F(p.x)} ${F(p.y)}) rotate(${F(a)}) scale(${q})"><rect x="-13" y="-12" width="26" height="24" rx="6.5" fill="${c}" stroke="${bg}" stroke-width="4"/><path d="M-4 -5.5L3 0L-4 5.5" fill="none" stroke="${bg}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const U = D.tune || {}, flap = (str, base, h) => { const ls = U.ls == null ? -1.2 : U.ls, k = Math.min(1, (U.h ? 164 * U.h / (two ? 34 : 48) : 164) / numW(String(str), h, 'bold', ls)); return cap(`<text x="${F(U.x || 150)}" y="${F(base - h * (1 - k) / 2)}" font-size="${F(h * k / .727)}" font-weight="${U.w || 700}" fill="#fff" text-anchor="middle" letter-spacing="${ls}" style="font-feature-settings:'tnum' 0,'ss01' 0">${str}</text>`); };   // 넘김판 너비에 맞춘 숫자
    const uw = D.unit === 'gal' ? 40 : 60, tag = (x, y, w, h, rx) => cap(`<rect x="${F(x - w / 2)}" y="${F(y)}" width="${F(w)}" height="${F(h)}" rx="${F(rx)}" fill="${c}"/>`);
    // 단위 표찰: 글자 자리(x, y)와 크기(fs)를 따라 표찰도 같이 움직인다
    const lab = (x, y, fs, w, h, up, rx, f0) => { const k = (U.us || fs) / f0, X = U.us ? U.ux : x, Y = U.us ? U.uy : y; return tag(X, Y - up * k, w * k, h * k, rx * k) + cap(T0(X, Y, D.unit, U.us || fs, U.uw || 800, bg, { ls: U.ul })); };
    if (g.c) {
      const y0 = two ? 76 : 97, h = two ? 118 : 76, uy = y0 + h + 9;   // 넘김판: 두 줄이면 위아래 칸
      const mid = y0 + h / 2;   // 틈과 경첩은 숫자 밑에: 작은 화면에서 숫자에 줄이 그어진 것처럼 보이지 않게
      // 숫자를 옮기거나 키우면 넘김판도 따라간다 (TUNE)
      const cy = U.h ? (two ? (U.y + U.y2 - U.h) / 2 + 2 : U.y - U.h / 2) : mid, kx = U.h ? U.h / (two ? 34 : 48) : 1, ky = U.h && two ? (U.y2 - U.y) / 60 : kx, mv = U.h ? ` transform="translate(${F(U.x)} ${F(cy)}) scale(${kx.toFixed(3)} ${ky.toFixed(3)}) translate(-150 ${-mid})"` : '';
      s += cap(`<g${mv}><rect x="58" y="${y0}" width="184" height="${h}" rx="13" fill="#24262a"/><rect x="58" y="${mid}" width="184" height="${h / 2}" rx="13" fill="#191a1d"/><rect x="58" y="${mid}" width="184" height="14" fill="#191a1d"/><rect x="58" y="${mid - 1}" width="184" height="2" fill="${bg}"/><rect x="58" y="${mid - 7}" width="5" height="14" rx="1.5" fill="${bg}"/><rect x="237" y="${mid - 7}" width="5" height="14" rx="1.5" fill="${bg}"/></g>`);
      s += two ? flap(D.main, U.y || y0 + 46, U.h || 34) + flap(D.main2, U.y2 || y0 + 106, U.h || 34) : flap(D.main, U.y || mid + 24, U.h || 48);
      s += lab(150, uy + 17.4, 15.5, uw + 14, 24, 17.4, 7, 15.5);
    } else {
      s += digits('bold', D.main, TX.main[0], TX.main[1] - 4, TX.h + 1, '#fff', { tri: [18, 3], ls: -.8 }) + lab(TX.unit[0], TX.unit[1] + 2.8, 11.5, uw - 8, 16.5, 12.3, 5, 11.5);
    }
    return s;
  } };

// A4 조약돌 — 도자기 판 위의 둥근 손잡이. 색은 하나만, 지금 자리를 가리킬 때 쓴다
STYLES.A4 = { name: '조약돌', def: { c: '#ff4b2b', bg: '#e9e8e4' }, vars: [{ c: '#ff4b2b', bg: '#e9e8e4' }, { c: '#ff4b2b', bg: '#e9e8e4' }],
  draw(shape, D, { c, bg }) {
    const g = G(shape), f1 = uid('b'), f2 = uid('b'), f3 = uid('b'), p1 = uid('g'), k1 = uid('g'), k2 = uid('g'), k3 = uid('g'), ink = '#2b2c2f', v = clamp(D.v, 0, 1), RK = g.c ? 98 : 109, m = g.c ? 1 : .6;
    const lin = (id, a, b, x = '') => `<linearGradient id="${id}" x1=".2" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="${a}"/>${x}<stop offset="1" stop-color="${b}"/></linearGradient>`;
    let s = `<defs>${blur(f1, 7)}${blur(f2, 8 * m)}${blur(f3, 2)}${lin(p1, '#fbfaf7', '#d9d7d1')}${lin(k1, '#ffffff', '#c4c2bc')}${lin(k2, '#dcdad5', '#f6f5f2')}${lin(k3, '#ffffff', '#b3b1ab')}</defs>`;
    s += `<path d="${g.body(139)}" fill="#3a3832" fill-opacity=".34" transform="translate(0 6)" filter="url(#${f1})"/><path d="${g.body(140)}" fill="url(#${p1})"/><path d="${g.body(139)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.6"/>`;
    // 새긴 눈금: 지나온 곳은 짙게, 지금 자리는 색으로
    const N = 40, tk = g.track(g.c ? 131 : 130), at = Math.round(v * N); let on = '', off = '', lit = '';
    for (let i = 0; i <= N; i++) { const p = tk.at(i / N), l = (i % 5 ? 8 : 14) * (g.c ? 1 : .55), d = `M${F(p.x)} ${F(p.y)}L${F(p.x + p.nx * l)} ${F(p.y + p.ny * l)}`; off += d; if (i <= at) on += d; }
    s += `<path d="${off}" stroke="#fff" stroke-width="${F(2 * Math.max(m, .75))}" transform="translate(.8 1)" stroke-linecap="round"/><path d="${off}" stroke="#a9a79f" stroke-width="${F(2 * Math.max(m, .75))}" stroke-linecap="round"/><path d="${on}" stroke="${ink}" stroke-width="${F(2.4 * Math.max(m, .75))}" stroke-linecap="round"/>`;
    // 손잡이: 그림자 → 널링 옆면 → 윗면 → 오목한 접시
    s += `<path d="${g.body(RK)}" fill="#35332c" fill-opacity=".5" transform="translate(${3 * m} ${10 * m})" filter="url(#${f2})"/><path d="${g.body(RK)}" fill="url(#${k3})"/>`;
    const kn = g.track(RK), NK = g.c ? 132 : 100, cir = g.c ? trackC(RK, 0, 360) : null; let kd = '';
    if (cir) for (let i = 0; i < NK; i++) { const p = cir.at(i / NK); kd += `M${F(p.x)} ${F(p.y)}L${F(p.x + p.nx * 6)} ${F(p.y + p.ny * 6)}`; }
    s += kd ? `<path d="${kd}" stroke="#55534c" stroke-opacity=".5" stroke-width="1.5"/>` : '';
    s += `<path d="${g.body(RK - 6)}" fill="url(#${k1})"/><path d="${g.body(RK - 7)}" fill="none" stroke="#fff" stroke-width="${F(1.8 * m)}" stroke-opacity=".95"/><path d="${g.body(RK - (g.c ? 24 : 19))}" fill="url(#${k2})"/>`;
    // 지금 자리: 손잡이 가장자리의 색 홈
    const q = kn.at(v), l0 = g.c ? 5 : 2.6, l1 = g.c ? 20 : 8.5, ln = `M${F(q.x + q.nx * l0)} ${F(q.y + q.ny * l0)}L${F(q.x + q.nx * l1)} ${F(q.y + q.ny * l1)}`, o = tk.at(v), lo = g.c ? 15 : 8.5;
    s += `<path d="${ln}" stroke="#fff" stroke-width="${F(8.4 * m)}" stroke-linecap="round" transform="translate(.6 1)" opacity=".9"/><path d="${ln}" stroke="${mix(c, '#000', .12)}" stroke-width="${F(7 * m)}" stroke-linecap="round"/><path d="${ln}" stroke="${c}" stroke-width="${F(5.2 * m)}" stroke-linecap="round"/>`;
    s += `<path d="M${F(o.x)} ${F(o.y)}L${F(o.x + o.nx * lo)} ${F(o.y + o.ny * lo)}" stroke="${c}" stroke-width="${F(3.8 * Math.max(m, .75))}" stroke-linecap="round"/>`;
    const uc = '#6d6b65';
    return s + (g.c ? digits('regular', D.main, 150, 163, 38, ink, { r: 71, ls: -.6, u2: 2 }) + T(150, 188, D.unit, 17, 600, uc) : digits('regular', D.main, ...TX.main, TX.h - 1, ink, { tri: [31, 1] }) + T(...TX.unit, D.unit, TX.fs - .5, 600, uc));
  } };

const META = {"G1": {"name": "하늬서리", "dark": false, "core": "#a98cff", "ink": "#262a35", "base": "#eef2f8", "p": {"fam": "frost", "tw": 300, "r": 999, "bar": 32, "glow": 0}, "col": {"spd": {"c": "#2fb7a8", "bg": "#eef2f8"}, "acc": {"c": "#a98cff", "bg": "#eef2f8"}, "lat": {"c": "#ff5fa2", "bg": "#f7f8fc"}}, "page": "radial-gradient(60% 18% at 22% 7%,rgba(255,255,255,0.9),transparent 70%),radial-gradient(48% 16% at 88% 15%,rgba(255,255,255,0.75),transparent 70%),radial-gradient(42% 22% at 12% 34%,rgba(169,140,255,0.45),transparent 72%),radial-gradient(40% 20% at 92% 44%,rgba(110,214,186,0.4),transparent 72%),radial-gradient(46% 18% at 30% 70%,rgba(169,140,255,0.35),transparent 72%),radial-gradient(40% 16% at 85% 70%,rgba(255,95,162,0.38),transparent 72%),linear-gradient(180deg,#b7d1ee 0%,#eef2f8 46%,#e2e0f9 100%)", "vars": [["#ff5fa2", "#f7f8fc"], ["#2fb7a8", "#20242c"]]}, "G3": {"name": "살얼음", "dark": false, "core": "#ffffff", "ink": "#262a35", "base": "#aebdd0", "p": {"fam": "tile", "tw": 700, "r": 16, "bar": 24, "glow": 0}, "col": {"spd": {"c": "#ffffff", "bg": "#1d2a44"}, "acc": {"c": "#ffffff", "bg": "#aebdd0"}, "lat": {"c": "#ffe27a", "bg": "#ffffff"}}, "page": "radial-gradient(60% 18% at 22% 7%,rgba(255,255,255,0.9),transparent 70%),radial-gradient(48% 16% at 88% 15%,rgba(255,255,255,0.75),transparent 70%),radial-gradient(42% 22% at 12% 34%,rgba(157,183,255,0.45),transparent 72%),radial-gradient(40% 20% at 92% 44%,rgba(110,214,186,0.4),transparent 72%),radial-gradient(46% 18% at 30% 70%,rgba(157,183,255,0.35),transparent 72%),radial-gradient(40% 16% at 85% 70%,rgba(255,226,122,0.38),transparent 72%),linear-gradient(180deg,#a4c1e2 0%,#aebdd0 46%,#bdcadb 100%)", "vars": [["#ffe27a", "#ffffff"], ["#ffffff", "#1d2a44"]]}, "N3": {"name": "샛노을", "dark": true, "core": "#45c8ff", "ink": "#ffffff", "base": "#04121c", "p": {"fam": "night", "tw": 300, "r": 999, "bar": 32, "glow": 1, "caps": 1, "outline": 1}, "col": {"spd": {"c": "#ffb02e", "bg": "#140c02"}, "acc": {"c": "#45c8ff", "bg": "#04121c"}, "lat": {"c": "#ff4fd8", "bg": "#12041a"}}, "page": "url(assets/themes/N3-p.webp) center/cover no-repeat,#04121c", "vars": [["#ffb02e", "#140c02"], ["#ff4fd8", "#12041a"]]}, "L1": {"name": "새벽별", "dark": true, "core": "#b89cff", "ink": "#ffffff", "base": "#04040a", "p": {"fam": "night", "tw": 200, "r": 999, "bar": 32, "glow": 1, "outline": 1, "hair": 1}, "col": {"spd": {"c": "#b89cff", "bg": "#04040a"}, "acc": {"c": "#7ad7ff", "bg": "#000000"}, "lat": {"c": "#ffb36b", "bg": "#0b0502"}}, "page": "radial-gradient(circle at 8% 36%,rgba(255,176,72,.75) 0 4%,transparent 6.5%),radial-gradient(circle at 22% 41%,rgba(255,150,60,.6) 0 3%,transparent 5.5%),radial-gradient(circle at 90% 33%,rgba(255,200,120,.55) 0 3.5%,transparent 6.0%),radial-gradient(circle at 78% 44%,rgba(255,70,60,.5) 0 2.5%,transparent 5.0%),radial-gradient(circle at 4% 60%,rgba(255,186,90,.6) 0 3%,transparent 5.5%),radial-gradient(circle at 95% 66%,rgba(255,176,72,.75) 0 4%,transparent 6.5%),radial-gradient(circle at 14% 74%,rgba(255,150,60,.6) 0 2.6%,transparent 5.1%),radial-gradient(circle at 88% 80%,rgba(255,200,120,.55) 0 3%,transparent 5.5%),radial-gradient(circle at 60% 47%,rgba(255,70,60,.5) 0 2%,transparent 4.5%),radial-gradient(circle at 35% 57%,rgba(255,186,90,.6) 0 2.2%,transparent 4.7%),radial-gradient(70% 30% at 50% 30%,rgba(184,156,255,0.2),transparent 70%),radial-gradient(40% 22% at 18% 62%,rgba(122,215,255,0.16),transparent 70%),radial-gradient(40% 22% at 82% 62%,rgba(255,179,107,0.16),transparent 70%),linear-gradient(180deg,#0c0f1d 0%,#04040a 52%,#020206 100%)", "vars": [["#7ad7ff", "#000000"], ["#ffb36b", "#0b0502"]]}, "L2": {"name": "자운", "dark": true, "core": "#6b4bff", "ink": "#ffffff", "base": "#0b0e14", "p": {"fam": "night", "tw": 200, "r": 999, "bar": 32, "glow": 1, "hair": 1, "silk": 1}, "col": {"spd": {"c": "#5b42ff", "bg": "#0b0e14"}, "acc": {"c": "#38d0ff", "bg": "#0b0e14"}, "lat": {"c": "#ff6a9e", "bg": "#0b0e14"}}, "page": "radial-gradient(circle at 8% 36%,rgba(150,110,255,.75) 0 4%,transparent 6.5%),radial-gradient(circle at 22% 41%,rgba(178,132,255,.6) 0 3%,transparent 5.5%),radial-gradient(circle at 90% 33%,rgba(208,170,255,.55) 0 3.5%,transparent 6.0%),radial-gradient(circle at 78% 44%,rgba(120,92,255,.5) 0 2.5%,transparent 5.0%),radial-gradient(circle at 4% 60%,rgba(190,150,255,.6) 0 3%,transparent 5.5%),radial-gradient(circle at 95% 66%,rgba(150,110,255,.75) 0 4%,transparent 6.5%),radial-gradient(circle at 14% 74%,rgba(178,132,255,.6) 0 2.6%,transparent 5.1%),radial-gradient(circle at 88% 80%,rgba(208,170,255,.55) 0 3%,transparent 5.5%),radial-gradient(circle at 60% 47%,rgba(120,92,255,.5) 0 2%,transparent 4.5%),radial-gradient(circle at 35% 57%,rgba(190,150,255,.6) 0 2.2%,transparent 4.7%),radial-gradient(70% 30% at 50% 30%,rgba(107,75,255,0.2),transparent 70%),radial-gradient(40% 22% at 18% 62%,rgba(56,208,255,0.16),transparent 70%),radial-gradient(40% 22% at 82% 62%,rgba(255,106,158,0.16),transparent 70%),linear-gradient(180deg,#111623 0%,#0b0e14 52%,#07080c 100%)", "vars": [["#ff6a9e", "#0b0e14"], ["#38d0ff", "#0b0e14"]]}, "D2": {"name": "달무리", "dark": true, "core": "#a57bff", "ink": "#ffffff", "base": "#120a26", "p": {"fam": "night", "tw": 800, "r": 999, "bar": 32, "glow": 1, "grad": 1}, "col": {"spd": {"c": "#a57bff", "bg": "#120a26"}, "acc": {"c": "#2fd6ff", "bg": "#061420"}, "lat": {"c": "#ff6a3d", "bg": "#1c0b06"}}, "page": "url(assets/themes/D2-p.webp) center/cover no-repeat,#120a26", "vars": [["#2fd6ff", "#061420"], ["#ff6a3d", "#1c0b06"]]}, "A1": {"name": "물마루", "dark": true, "core": "#4cc9ff", "ink": "#ffffff", "base": "#0b2350", "p": {"fam": "night", "tw": 600, "r": 999, "bar": 32, "glow": 1}, "col": {"spd": {"c": "#4cc9ff", "bg": "#0b2350"}, "acc": {"c": "#ffb27a", "bg": "#2a1f4d"}, "lat": {"c": "#5fe6c4", "bg": "#0a2f45"}}, "page": "radial-gradient(90% 34% at 50% 0%,rgba(255,196,150,.5),transparent 72%),linear-gradient(180deg,#5b6aa8 0%,#27508f 34%,#12356e 62%,#081c42 100%)", "vars": [["#ffb27a", "#2a1f4d"], ["#5fe6c4", "#0a2f45"]]}, "A2": {"name": "볕뉘", "dark": false, "core": "#59b877", "ink": "#43362a", "base": "#fdf0da", "p": {"fam": "frost", "tw": 700, "r": 999, "bar": 32, "glow": 0}, "col": {"spd": {"c": "#59b877", "bg": "#fff8ea"}, "acc": {"c": "#ff9a52", "bg": "#fff8ea"}, "lat": {"c": "#f2809c", "bg": "#fff8ea"}}, "page": "radial-gradient(38% 20% at 16% 12%,rgba(255,224,140,.75),transparent 72%),radial-gradient(34% 18% at 86% 30%,rgba(196,226,170,.7),transparent 72%),radial-gradient(44% 20% at 20% 64%,rgba(255,205,170,.55),transparent 72%),radial-gradient(40% 18% at 90% 82%,rgba(255,226,150,.6),transparent 72%),linear-gradient(180deg,#fff6e0 0%,#fdf0da 55%,#f8e6cc 100%)", "vars": [["#ff9a52", "#fff8ea"], ["#f2809c", "#fff8ea"]]}, "A3": {"name": "길눈", "dark": true, "core": "#ffd21f", "ink": "#ffffff", "base": "#15171a", "p": {"fam": "lcd", "tw": 800, "r": 10, "bar": 14, "glow": 0}, "col": {"spd": {"c": "#ffd21f", "bg": "#0e0f11"}, "acc": {"c": "#3ddc84", "bg": "#0e0f11"}, "lat": {"c": "#5db8ff", "bg": "#0e0f11"}}, "page": "repeating-linear-gradient(180deg,rgba(255,255,255,.028) 0 1px,transparent 1px 64px),linear-gradient(180deg,#1c1e22 0%,#15171a 50%,#101113 100%)", "vars": [["#3ddc84", "#0e0f11"], ["#5db8ff", "#0e0f11"]]}, "A4": {"name": "조약돌", "dark": false, "core": "#ff4b2b", "ink": "#2b2c2f", "base": "#dedcd6", "p": {"fam": "tile", "tw": 600, "r": 18, "bar": 24, "glow": 0}, "col": {"spd": {"c": "#ff4b2b", "bg": "#e9e8e4"}, "acc": {"c": "#ff4b2b", "bg": "#e9e8e4"}, "lat": {"c": "#ff4b2b", "bg": "#e9e8e4"}}, "page": "radial-gradient(80% 40% at 20% 0%,rgba(255,255,255,.9),transparent 70%),linear-gradient(160deg,#eceae6 0%,#dedcd6 55%,#cfccc5 100%)", "vars": [["#ff4b2b", "#e9e8e4"], ["#ff4b2b", "#e9e8e4"]]}};
const ORDER = ["A1", "A2", "A3", "A4", "G1", "G3", "N3", "L1", "L2", "D2"];

/** 한 게이지의 SVG 문자열. shape: 'c' 원형 / 't' 경사형, kind: spd·acc·lat, D: { v: 0~1, main: '문자', unit } */
function gaugeSvg(id, shape, kind, D) {
  const S = STYLES[id], M = META[id], col = M.col[kind];
  const base = DATA[shape][kind], d = Object.assign({}, base, { a: ['', ''], b: ['', ''], sub: '', cap: '', up: '', left: null, bot: null, lite: true, kind }, D); d.tune = tuneOf(id, shape, d);
  // 원형은 viewBox 전체, 경사형은 삼각형(80~292, 18~246) 둘레만 잘라 앱의 정사각 칸에 꽉 차게
  const vb = shape === 'c' ? '6 6 288 288' : '62 8 248 248';
  CURD = d; let body; try { body = S.draw(shape, d, col); } finally { CURD = null; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" style="overflow:visible" aria-hidden="true">${body}</svg>`;
}
/** 영상용: 글자·숫자를 뺀 게이지 몸통(PNG로 바꿀 SVG)과, 글자·숫자 조각들(SVG 조각 문자열) */
function drawIn(id, shape, kind, D, mode) {
  const S = STYLES[id], M = META[id], base = DATA[shape][kind], d = Object.assign({}, base, { a: ['', ''], b: ['', ''], sub: '', cap: '', up: '', left: null, bot: null, lite: true }, D); d.tune = tuneOf(id, shape, d);
  MODE = mode; COL = []; CURD = d; let s; try { s = S.draw(shape, d, M.col[kind]); } finally { MODE = 0; CURD = null; } const out = COL; COL = [];
  return mode === 1 ? s : out;
}
const VB = { c: [6, 6, 288], t: [62, 8, 248] };
/** pad: 칸 바깥으로 넓혀 그리는 비율(한쪽). 빛 번짐이 네모나게 잘리지 않게 (2026-12-26) */
function gaugeBody(id, shape, kind, D, px, pad = 0) {
  const b = VB[shape], v = [b[0] - b[2] * pad, b[1] - b[2] * pad, b[2] * (1 + 2 * pad)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${v[0]} ${v[1]} ${v[2]} ${v[2]}">${drawIn(id, shape, kind, D, 1)}</svg>`;
}
/* 글자·숫자 조각. 숫자가 바뀔 때마다 게이지 전체 그리기를 다시 돌리면 L1·L2에서 매우 느리다(2026-12-07 프로파일).
   숫자가 <text>로 그려지는 테마는 같은 자릿수 모양(숫자를 8로 바꾼 것)으로 한 번만 그려 두고 숫자만 바꿔 끼운다.
   (점·픽셀 숫자는 글자마다 모양이 달라 그대로 그린다: 가벼운 테마들) */
const TEXTY = { G1: 1, N3: 1, L1: 1, L2: 1, A1: 1, A2: 1, A3: 1, A4: 1 }, TT = new Map(), NUMRE = /(font-feature-settings:'tnum' 0,'ss01' 0">)[^<]*(<\/text>)/;
function gaugeTexts(id, shape, kind, D) {
  if (!TEXTY[id]) return drawIn(id, shape, kind, D, 2);
  const main = String(D.main == null ? '' : D.main), pat = main.replace(/[0-9]/g, '8'), m2 = D.main2 == null || D.main2 === '' ? null : String(D.main2), pat2 = m2 == null ? '' : m2.replace(/[0-9]/g, '8'), key = `${id}|${shape}|${kind}|${D.unit}|${pat}|${pat2}`;
  let t = TT.get(key); if (!t) { t = drawIn(id, shape, kind, Object.assign({}, D, { main: pat, main2: m2 == null ? null : pat2 }), 2); if (TT.size > 300) TT.clear(); TT.set(key, t); }
  let n = 0;   // 두 줄이면 숫자 조각이 위·아래 순서로 번갈아 나온다
  return t.map(f => NUMRE.test(f) ? f.replace(NUMRE, (m, a, b) => a + (m2 != null && n++ % 2 ? m2 : main) + b) : f);
}
/** 돌려 그리는 원형(L1·L2)의 겹 하나. name: base·spin·mask·mid·head·top */
const gaugeLayer = (id, kind, name, px, vid) => gaugeBody(id, 'c', kind, { v: .5, layer: name, vid: vid ? 1 : 0 }, px);   // vid: 영상 전용 그림
/* ---------- 테마 그림 (2026-12-26): 하단 메뉴의 돋보기·계기·톱니, 대기 화면의 엘리베이터 ----------
   예전에는 모든 테마가 같은 파란 유리 그림을 썼다. 이제 게이지를 그리는 법(조각·물방울·픽셀·겹선…)으로 같은 모양을 그린다.
   모양은 획(점 목록)으로 한 번만 정하고, 테마마다 획을 그리는 붓(PEN)만 다르다. on = 고른 탭(켜진 눈금), 아니면 꺼진 눈금 */
const IC = {   // 48×48. [점 목록, 굵기 배율, 역할]  역할 k: 켜질 때 짝색으로 강조하는 획
  arc: (x, y, r, a0, a1, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * PI / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }),
  line: (x1, y1, x2, y2, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]),
  gear(x, y, r0, r1, n = 8) { const p = []; for (let i = 0; i < n; i++) for (const [f, r] of [[-.29, r0], [-.2, r1], [.2, r1], [.29, r0]]) { const a = (i + f) / n * 2 * PI - PI / 2; p.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
    p.push(p[0]); const o = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 5; k++) o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * k / 5, p[i][1] + (p[i + 1][1] - p[i][1]) * k / 5]); o.push(p[0]); return o; },
};
const SHAPE = {
  records: () => [[IC.arc(20.5, 20.5, 12.5, 45, 405), 1], [IC.line(30.6, 30.6, 40, 40), 1.25, 'k']],
  measure: () => [[IC.arc(24, 25.5, 16.5, 140, 400), 1], [IC.line(24, 25.5, 32.2, 17.3), .85, 'k']],
  settings: () => [[IC.gear(24, 24, 13.2, 17.6), .85], [IC.arc(24, 24, 5.6, -90, 270, 40), .85, 'k']],
};
// 눈금·조각·물방울·겹선 붓은 톱니 윤곽이 뭉개지므로 고리와 여덟 살로 그린다
const cog = (r, a, b, w) => () => [[IC.arc(24, 24, r, -90, 270), 1], ...Array.from({ length: 8 }, (_, i) => { const t = (i * 45 + 22.5) * PI / 180; return [IC.line(24 + a * Math.cos(t), 24 + a * Math.sin(t), 24 + b * Math.cos(t), 24 + b * Math.sin(t), 4), w]; }), [IC.arc(24, 24, 3.9, -90, 270, 40), .8, 'k']];
const COG = { G3: cog(11, 15.2, 19.4, .7), N3: cog(12.4, 17, 20.2, .8) };
// 픽셀·도트 테마의 13×13 그림. 1 = 몸, 2 = 강조
const BITS = {
  records: ['0001111000000', '0110000110000', '0100000010000', '1000000001000', '1000000001000', '1000000001000', '1000000001000', '0100000010000', '0110000110000', '0001111022000', '0000000002200', '0000000000220', '0000000000022'],
  measure: ['0000111110000', '0011000001100', '0100000000010', '0100000002010', '1000000020001', '1000000200001', '1000002000001', '1000022000001', '1000000000001', '0100000000010', '0100000000010', '0010000000100', '0000000000000'],
  settings: ['0000011100000', '0110010100110', '0101110111010', '0010000000100', '0010002000100', '1110020200111', '1000200020001', '1110020200111', '0010002000100', '0010000000100', '0101110111010', '0110010100110', '0000011100000'],
};
const loop = p => Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1;   // 닫힌 획: 색이 시작점에서 끊겨 보이지 않게 대칭으로 칠한다
const stroke = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${F(w)}" stroke-linejoin="round" ${x}/>`, RC = 'stroke-linecap="round"';
// 획을 안쪽(중심 쪽)으로 d만큼 나란히 옮긴다
const inset = (pts, d) => { const tk = mkTrack(pts), n = pts.length; return pts.map((_, i) => { const p = tk.at(i / (n - 1)); return [p.x + p.nx * d, p.y + p.ny * d]; }); };
const PEN = {
  // 하늬서리: 우윳빛 유리 관 위에 파스텔 빛
  G1: (S, c, e, on, z) => S.map(([p, w, k]) => { const tk = mkTrack(p), d = tk.d(0, 1), W = 4.6 * w * z; return stroke(d, '#fff', W + 1.6 * z, RC + ' opacity=".95"') + (on ? gradStroke(tk, 0, 1, F(W), k ? (loop(p) ? [e, mix(e, '#fff', .35), e] : [mix(e, '#fff', .35), e]) : loop(p) ? [c, mix(c, '#fff', .5), c] : [mix(c, '#fff', .55), c, mix(c, '#fff', .15)], { n: 28 }) : stroke(d, '#66708c', W, RC + ' opacity=".72"')) + stroke(mkTrack(inset(p, -W * .22)).d(.02, .98), '#fff', .9 * z, RC + ' opacity=".7"'); }).join(''),
  // 살얼음: 가는 눈금을 촘촘히 세운 획
  G3: (S, c, e, on, z) => S.map(([p, w, k]) => { const tk = mkTrack(p), n = Math.round(tk.T / (2.15 * z)), L = 2.5 * w * z; let s = ''; for (let i = 0; i <= n; i++) { const t = i / n, q = tk.at(t), l = L * (on && !k ? .75 + .6 * t : 1); s += `<line x1="${F(q.x - q.nx * l)}" y1="${F(q.y - q.ny * l)}" x2="${F(q.x + q.nx * l)}" y2="${F(q.y + q.ny * l)}"/>`; } return `<g stroke="${on ? (k ? e : c) : '#56657f'}" stroke-opacity="${on ? 1 : .78}" stroke-width="${F(1.2 * z)}" stroke-linecap="round">${s}</g>`; }).join(''),
  // 샛노을: 안쪽일수록 짧고 가는 세 겹 선, 끝에 점
  N3: (S, c, e, on, z, f) => S.map(([p, w, k]) => (mkTrack(p).T < 6 * z ? [1] : [0, 1, 2]).map(j => { const x = j / 2, C = mix(c, e, k ? .35 + .65 * x : x), tk = mkTrack(inset(p, (j - 1) * 2.55 * z)), v = 1 - .2 * j, W = (1.9 - .45 * j) * z, h = tk.at(v); if (!on) return stroke(tk.d(0, v), '#fff', W * .9, RC + ` opacity="${F(.8 - .16 * j)}"`); return gradStroke(tk, 0, v, F(W), [mix(C, '#000', .12), C, mix(C, '#fff', .5)], { n: 16 }) + `<circle cx="${F(h.x)}" cy="${F(h.y)}" r="${F(W * .85)}" fill="${mix(C, '#fff', .75)}"/>`; }).join('')).join(''),
  // 새벽별: 꼬리에서 머리로 밝아지는 실금과 네 갈래 별
  L1: (S, c, e, on, z, f) => S.map(([p, w, k]) => { const tk = mkTrack(p), h = k && loop(p) && z === 1 ? { x: 37, y: 11 } : tk.at(1), R = 6.4 * z, q = 1.05 * z, star = `<path d="M${F(h.x)} ${F(h.y - R)}Q${F(h.x + q * .3)} ${F(h.y - q * .3)} ${F(h.x + R)} ${F(h.y)}Q${F(h.x + q * .3)} ${F(h.y + q * .3)} ${F(h.x)} ${F(h.y + R)}Q${F(h.x - q * .3)} ${F(h.y + q * .3)} ${F(h.x - R)} ${F(h.y)}Q${F(h.x - q * .3)} ${F(h.y - q * .3)} ${F(h.x)} ${F(h.y - R)}Z" fill="#fff"/>`;
    const lo = on ? mix(c, '#0a0814', .5) : '#6d6a80', hi = on ? '#ffffff' : '#b9b7c9', body = gradStroke(tk, 0, 1, F(1.5 * w * z), loop(p) ? [hi, lo, hi] : [lo, hi], { n: 40 }); return (on ? `<g filter="url(#${f})">${stroke(tk.d(.35, 1), c, 2.4 * z, RC)}${k ? `<circle cx="${F(h.x)}" cy="${F(h.y)}" r="${F(4 * z)}" fill="${e}"/>` : ''}</g>` : '') + body + (k && on ? star : ''); }).join(''),
  // 자운: 바깥이 밝고 안쪽은 어둠에 잠기는 비단 띠
  L2: (S, c, e, on, z, f) => S.map(([p, w, k]) => { let s = ''; const C = k ? e : c; for (let j = 0; j < 5; j++) s += stroke(mkTrack(inset(p, j * .95 * z)).d(0, 1), on ? mix(C, '#fff', .42 - .1 * j) : '#cfd0ea', 1.2 * z, RC + ` opacity="${F((on ? 1 : .62) * Math.pow(1 - j / 5.4, 1.5))}"`); return (on ? `<g filter="url(#${f})" opacity=".8">${stroke(mkTrack(p).d(0, 1), C, 2.6 * z, RC)}</g>` : '') + s + stroke(mkTrack(p).d(0, 1), '#fff', .65 * z, RC + ` opacity="${on ? .9 : .5}"`); }).join(''),
  // 물마루: 위는 햇살에 밝고 아래는 깊어지는 물빛 획
  A1: (S, c, e, on, z, f) => { const H = z > 1.5 ? 212 : 48, a = uid('g'), b = uid('g'), G1 = (id, C) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${H * .1}" x2="0" y2="${H * .9}"><stop offset="0" stop-color="${mix(C, '#fff', .8)}"/><stop offset=".5" stop-color="${C}"/><stop offset="1" stop-color="${mix(C, '#0b2350', .3)}"/></linearGradient>`;
    return (on ? `<defs>${G1(a, c)}${G1(b, e)}</defs>` : '') + S.map(([p, w, k]) => { const d = mkTrack(p).d(0, 1), W = 3.9 * w * (z > 1.5 ? 1.5 : 1); return (on ? `<g filter="url(#${f})" opacity=".65">${stroke(d, k ? e : c, W, RC)}</g>` : '') + stroke(d, on ? `url(#${k ? b : a})` : '#c3d3ee', W, RC + (on ? '' : ' opacity=".82"')); }).join(''); },
  // 볕뉘: 도톰한 색 획과 살짝 비친 윤기
  A2: (S, c, e, on, z) => S.map(([p, w, k]) => { const tk = mkTrack(p), W = 5.4 * w * z, C = on ? (k ? e : c) : '#b49f82'; return stroke(tk.d(0, 1), C, W, RC) + (tk.T > 12 * z ? stroke(mkTrack(inset(p, -W * .2)).d(.05, .95), '#fff', 1.1 * z, RC + ' opacity=".42"') : ''); }).join(''),
  // 길눈: 표지판 그림처럼 굵고 각진 한 획
  A3: (S, c, e, on, z) => S.map(([p, w, k]) => { const tk = mkTrack(p), W = 4.5 * w * z; return stroke(tk.d(0, 1), on ? c : '#c4c8ce', W, loop(p) ? 'stroke-linecap="round"' : 'stroke-linecap="butt"'); }).join(''),
  // 조약돌: 눌러 새긴 홈. 강조색은 하나
  A4: (S, c, e, on, z) => S.map(([p, w, k]) => { const d = mkTrack(p).d(0, 1), W = 4.2 * w * z; return `<g transform="translate(${F(.7 * z)} ${F(1 * z)})">${stroke(d, '#fff', W, RC + ' opacity=".95"')}</g>` + stroke(d, on ? (k ? e : c) : '#85837c', W, RC); }).join(''),
};
const bitPen = (rows, c, e, on) => { const n = rows.length, q = 48 / (n + 1), o = q / 2; let s = ''; rows.forEach((r, y) => [...r].forEach((b, x) => { if (b === '0') return; const f = on ? (b === '2' ? e : mix('#ffffff', c, .1 + .75 * y / n)) : '#fff', op = on ? 1 : b === '2' ? .9 : .68;
  s += `<rect x="${F(o + x * q + q * .06)}" y="${F(o + y * q + q * .06)}" width="${F(q * .88)}" height="${F(q * .88)}" rx="${F(q * .12)}" fill="${f}" opacity="${op}"/>`; })); return s; };
/** 그림 색: c 몸, e 강조. 테마의 버튼 색과 게이지 색에서 고른다 */
const ICOL = { A1: ['#4cc9ff', '#ffb27a'], A2: ['#4fa96c', '#ff9a52'], A3: ['#ffd21f', '#3ddc84'], A4: ['#2b2c2f', '#ff4b2b'], G1: ['#9a79ff', '#ff5fa2'], G3: ['#33445f', '#33445f'], N3: ['#ffb02e', '#ff3868'], L1: ['#b89cff', '#ffb36b'], L2: ['#6b5bff', '#ff7ab0'], D2: ['#a57bff', '#6fe3ff'] };
const svgBox = (w, h, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
/** 하단 메뉴 그림. name: records·measure·settings */
function themeIcon(id, name, on) {
  const [c, e] = ICOL[id], f = uid('b');
  if (id === 'D2') return svgBox(48, 48, (on ? `<g filter="url(#${f})" opacity=".55">${bitPen(BITS[name], c, e, on)}</g>` : '') + bitPen(BITS[name], c, e, on), on ? blur(f, 1.6) : '');
  return svgBox(48, 48, PEN[id]((name === 'settings' && COG[id] || SHAPE[name])(), c, e, on, 1, f), on ? blur(f, 1.7) : '');
}
/** 대기 화면의 엘리베이터: { frame, l, r } (200×212). 문은 두 장이 따로 움직인다. 문이 열리면 안쪽 빛이 보인다 */
function themeLift(id) {
  const [c, e] = ICOL[id], lt = !META[id].dark, cb = id === 'G3' ? '#7f95b8' : c, warm = id === 'A3' ? '#ffd9a0' : c, base = META[id].base, cs = id === 'A3' ? '#a4abb5' : c, f = uid('b'), g1 = uid('g'), g2 = uid('g'), g3 = uid('g'), sq = id === 'G3' || id === 'A3' ? 16 : 34, z = 2.1;
  const rr = (x, y, w, h, r, n = 24) => { const p = [], q = (cx, cy, a) => p.push(...IC.arc(cx, cy, r, a, a + 90, n)); q(x + w - r, y + r, -90); q(x + w - r, y + h - r, 0); q(x + r, y + h - r, 90); q(x + r, y + r, 180); p.push(p[0]); const o = []; for (let i = 0; i < p.length - 1; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), m = Math.max(1, Math.round(L / 3)); for (let j = 0; j < m; j++) o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * j / m, p[i][1] + (p[i + 1][1] - p[i][1]) * j / m]); } o.push(p[0]); return o; };
  const pen = S => id === 'D2' ? S.map(([p, w, k]) => { const tk = mkTrack(p), st = 5.6, n = Math.round(tk.T / st), C = k ? e : c, seen = new Set(); let s = ''; for (let i = 0; i <= n; i++) { const q = tk.at(i / n), x = Math.round(q.x / st) * st, y = Math.round(q.y / st) * st, key = F(x) + '|' + F(y); if (seen.has(key) || (i === n && n > 8)) continue; seen.add(key); const col = mix('#fff', C, .1 + .75 * y / 212); s += `<rect x="${F(x - 2.45)}" y="${F(y - 2.45)}" width="4.9" height="4.9" rx=".7" fill="${col}"/>`; } return s; }).join('') : PEN[id](S, c, e, 1, z, f);
  const tri = (x, y, up) => { const h = up ? -1 : 1; return `<path d="M${x - 6} ${y - 4.5 * h}L${x + 6} ${y - 4.5 * h}L${x} ${y + 5.5 * h}Z" stroke-width="2" stroke-linejoin="round"`; };
  const shell = lt ? ['rgba(255,255,255,.78)', 'rgba(255,255,255,.42)'] : [mix(cs, base, .82), mix(base, '#000', .3)];
  const defs = blur(f, 5) + `<linearGradient id="${g1}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${shell[0]}"/><stop offset="1" stop-color="${shell[1]}"/></linearGradient><radialGradient id="${g2}" cx="50%" cy="18%" r="85%"><stop offset="0" stop-color="${lt ? '#ffffff' : mix(warm, '#fff', .6)}"/><stop offset=".4" stop-color="${lt ? mix(cb, '#fff', .74) : mix(warm, base, .45)}"/><stop offset="1" stop-color="${lt ? mix(cb, '#fff', .42) : mix(warm, base, .84)}"/></radialGradient>`;
  const frame = svgBox(200, 212, `<path d="${mkTrack(rr(16, 14, 168, 184, sq)).d(0, 1)}Z" fill="url(#${g1})" fill-opacity="${lt ? 1 : .92}"/><rect x="56" y="66" width="88" height="110" rx="5" fill="url(#${g2})"/><path d="M56 160H144V171Q144 176 139 176H61Q56 176 56 171Z" fill="#000" fill-opacity="${lt ? .07 : .22}"/><rect x="87" y="163.5" width="26" height="6.5" rx="2.4" fill="${lt ? '#3a4356' : '#0b0d14'}"/><rect x="89.5" y="164.4" width="21" height="2.2" rx="1.1" fill="${id === 'G3' ? '#bfe0ff' : mix(e, '#fff', .35)}"/>` + pen([[rr(16, 14, 168, 184, sq), .8]]) +
    `<rect x="72" y="30" width="56" height="22" rx="${sq > 20 ? 11 : 5}" fill="${lt ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.5)'}" stroke="${lt ? mix(c, '#fff', .3) : mix(c, '#fff', .35)}" stroke-opacity=".7" stroke-width="1.2"/>${tri(89, 41, 0)} fill="${lt ? '#9aa3b8' : mix(c, '#fff', .5)}" stroke="${lt ? '#9aa3b8' : mix(c, '#fff', .5)}" opacity="${lt ? .7 : .45}"/>${tri(111, 41, 1)} fill="${e}" stroke="${e}"/>`, defs);
  const leaf = R => { const x = R ? 100 : 56, d = `M${x} 66H${x + 44}V176H${x}Z`; return svgBox(200, 212, `<path d="${d}" fill="url(#${g3})"/><path d="M${R ? x + .8 : x + 43.2} 66V176" stroke="${lt ? '#fff' : mix(c, '#fff', .55)}" stroke-opacity="${lt ? .95 : .75}" stroke-width="1.6"/><path d="M${x + (R ? 30 : 14)} 78V164" stroke="${lt ? '#fff' : mix(c, '#fff', .4)}" stroke-opacity="${lt ? .8 : .22}" stroke-width="1.4" stroke-linecap="round"/>`,
    `<linearGradient id="${g3}" x1="${R ? 1 : 0}" y1="0" x2="${R ? 0 : 1}" y2=".6"><stop offset="0" stop-color="${lt ? mix(cb, '#fff', .55) : mix(cs, base, .66)}"/><stop offset="1" stop-color="${lt ? mix(cb, '#fff', .8) : mix(cs, base, .82)}"/></linearGradient>`); };
  return { frame, l: leaf(0), r: leaf(1) };
}
/** 도움말 그림에 쓰는 색: 게이지 셋의 색 + 흰 글자를 얹을 수 있는 단추 색. 회색·남색 자리는 paint가 테마 색으로 바꾼다 (2026-12-26) */
function tone(id) { const m = META[id].col, c = ICOL[id][0]; return { acc: m.acc.c, lat: m.lat.c, spd: m.spd.c, btn: c === '#ffffff' ? '#3d464b' : META[id].dark ? mix(c, '#000', .38) : id === 'G1' ? '#8a68f0' : c }; }
function paint(id, svg) {
  const b = tone(id).btn, dark = META[id].dark, W = a => `rgba(255,255,255,${a})`;
  svg = svg.replace(/(<text[^>]*fill=")#1B2A63"/g, `$1${dark ? '#fff' : '#262a35'}"`);
  if (dark) svg = svg.replace('stop-color="#E3E9F2"', 'style="stop-color:var(--orb-a)"').replace('stop-color="#D8E0EC"', 'style="stop-color:var(--sheet)"').replace(/fill="var\(--ink\)"/g, 'fill="#4a5266"')
    .replace(/fill="#fff" stroke="#(E1E4EF|C9CDDB|C9C6F2)"/g, `fill="${W(.09)}" stroke="${W(.24)}"`).replace(/stroke="#1B2A63"/g, 'stroke="#fff"').replace(/#5B627C/g, W(.78)).replace(/#9AA0B8/g, W(.55)).replace(/#C9CDDB/g, W(.28)).replace(/#E3E9F2/g, W(.14));
  return svg.replace(/#1B2A63/g, b);
}
window.GT = { tone, paint, icon: themeIcon, lift: themeLift, layer: gaugeLayer, svg: gaugeSvg, body: gaugeBody, texts: gaugeTexts, VB, META, ORDER, DATA, TUNE, SNAP, retune: () => TT.clear() };
})();
