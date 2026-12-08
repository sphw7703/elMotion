/* L2 '자운' 게이지 단독 추출본 (themes.js에서 자동 추출, 2026-12-09 · 0.18.13). 브라우저 전용(canvas 사용).
   쓰기: L2.svg('c'|'t', 'spd'|'acc'|'lat', { v: 0~1, main: '87.4', unit: 'm/min' }) → <svg> 문자열
   원형은 값이 바뀔 때 .l2rot 요소의 transform="rotate(135+270*v+90 150 150)"만 바꾸면 돌아간다. */
(function () {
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

/* ---------- 숫자 글꼴: 글자 / 7세그먼트 / 픽셀 / 도트 ---------- */
const FONT5x7 = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['0', '0', '0', '0', '0', '0', '1'], '-': ['000', '000', '000', '111', '000', '000', '000'],
};
function textW(str, h, kind) {
  if (kind === 'pixel' || kind === 'dot') { const cell = h / 7; let w = 0; for (const ch of str) w += ((FONT5x7[ch] || FONT5x7['0'])[0].length + 1) * cell; return w - cell; }
  if (kind === 'seg') return [...str].reduce((w, ch) => w + (ch === '.' ? h * .18 : h * .62), 0);
  return 0;
}
// 가운데 정렬 기준 x (anchor: middle/start/end)
const digits = (...a) => cap(digits0(...a));
/* 긴 숫자 맞춤 (2026-12-07): 숫자 높이는 시안의 짧은 숫자(87.4 따위) 기준이라 분속 1000 m 이상(1000.0)이면 게이지 밖으로 나갔다.
   o.ref자(기본 5자, '888.8')를 넘는 숫자는 폭이 그 자리에 들어가도록 높이를 줄인다. 글자꼴 숫자 폭은 NanumSquareNeo 실측(em 단위) */
const NUMW = [.71, .46, .67, .69, .72, .67, .69, .63, .72, .69];
function numW(str, h, kind, ls) {
  if (kind === 'pixel' || kind === 'dot' || kind === 'seg') return textW(str, h, kind);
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
  const anchor = o.anchor || 'middle'; h = o.r ? fitR(kind, String(str), x, base, h, o) : o.tri ? fitTri(kind, String(str), x, base, h, o) : fitH(kind, String(str), h, o);
  if (kind === 'thin' || kind === 'light' || kind === 'bold' || kind === 'regular') {
    const wt = { thin: 200, light: 300, regular: 400, bold: 700 }[kind];
    return `<text x="${F(x)}" y="${F(base)}" font-size="${F(h / .727)}" font-weight="${wt}" fill="${color}" text-anchor="${anchor}" letter-spacing="${o.ls || (kind === 'bold' ? -1 : -.5)}" style="font-feature-settings:'tnum' 0,'ss01' 0">${str}</text>`;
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
        else s += `<circle cx="${F(x0 + c * cell + cell / 2)}" cy="${F(top + r * cell + cell / 2)}" r="${F(cell * (o.dr || .36))}" fill="${fill}"/>`;
      }));
      x0 += (g[0].length + 1) * cell;
    }
    return s;
  }
  if (kind === 'seg') {
    const cw = h * .5, th = h * .12, sk = .1;
    const segs = { a: [[.12, 0], [.88, 0], [.76, 1], [.24, 1]] };
    const SEG = '0:abcdef,1:bc,2:abged,3:abgcd,4:fgbc,5:afgcd,6:afgedc,7:abc,8:abcdefg,9:abcfgd,-:g'.split(',').reduce((m, p) => { const [k, v] = p.split(':'); m[k] = v; return m; }, {});
    const poly = (pts) => `<polygon points="${pts.map(p => `${F(p[0])},${F(p[1])}`).join(' ')}"`;
    const segPts = (n, ox) => {
      const W = cw, Hh = h, t = th, g = t * .18, sk2 = y => (Hh - y) * sk;
      const hz = (y) => [[ox + g + t / 2 + sk2(y), y], [ox + W - g - t / 2 + sk2(y), y], [ox + W - g - t + sk2(y + t / 2), y + t / 2], [ox + g + t + sk2(y + t / 2), y + t / 2]];
      const H = (y) => { const yy = y; return [[ox + g + t / 2 + sk2(yy), yy], [ox + g + t + sk2(yy - t / 2), yy - t / 2], [ox + W - g - t + sk2(yy - t / 2), yy - t / 2], [ox + W - g - t / 2 + sk2(yy), yy], [ox + W - g - t + sk2(yy + t / 2), yy + t / 2], [ox + g + t + sk2(yy + t / 2), yy + t / 2]]; };
      const V = (x, y0, y1, right) => { const xi = right ? x - t : x; return [[xi + t / 2 + sk2(y0 + g), y0 + g], [xi + t + sk2(y0 + g + t / 2), y0 + g + t / 2], [xi + t + sk2(y1 - g - t / 2), y1 - g - t / 2], [xi + t / 2 + sk2(y1 - g), y1 - g], [xi + sk2(y1 - g - t / 2), y1 - g - t / 2], [xi + sk2(y0 + g + t / 2), y0 + g + t / 2]]; };
      const m = Hh / 2;
      return { a: H(t / 2), g: H(m), d: H(Hh - t / 2), f: V(ox, t / 2, m, 0), b: V(ox + W, t / 2, m, 1), e: V(ox, m, Hh - t / 2, 0), c: V(ox + W, m, Hh - t / 2, 1) }[n];
    };
    let xx = x0;
    for (const ch of str) {
      if (ch === '.') { s += `<rect x="${F(xx + h * .02)}" y="${F(top + h - th)}" width="${F(th)}" height="${F(th)}" rx="${F(th * .2)}" fill="${color}"/>`; xx += h * .18; continue; }
      const on = SEG[ch] || '';
      for (const n of 'abcdefg') {
        const pts = segPts(n, 0).map(p => [p[0] + xx, p[1] + top]);
        if (on.includes(n)) s += poly(pts) + ` fill="${color}"/>`;
        else if (o.off) s += poly(pts) + ` fill="${o.off}"/>`;
      }
      xx += h * .62;
    }
    // 앞자리 빈칸(유령 8)
    if (o.ghost) { let gx = x0 - h * .62 * o.ghost; for (let k = 0; k < o.ghost; k++) { for (const n of 'abcdefg') s = poly(segPts(n, 0).map(p => [p[0] + gx, p[1] + top])) + ` fill="${o.off}"/>` + s; gx += h * .62; } }
    return s;
  }
  return '';
}
let MODE = 0, COL = [];
const cap = r => { if (MODE === 1) return ''; if (MODE === 2) { COL.push(r); return ''; } return r; };
const T = (...a) => cap(T0(...a));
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
const TX = { cap: [146, 166], main: [150, 202], unit: [150, 218], h: 24 };
// 삼각형 꼭짓점(직각) 근처 눈금: 두 트랙이 만나 겹치므로 꼭짓점에서 가까울수록 짧게, 너무 가까우면 생략 (2026-12-07)
function nearApex(R, p, L, k = .38) {
  const d0 = (140 - R) * KT, A = triV(d0)[0], cut = cutAt(d0), d = Math.hypot(p.x - A[0], p.y - A[1]);
  return d < cut * .62 ? 0 : Math.min(L, d * k);
}

/* ================= 스타일 9종 ================= */
const STYLES = {};
/* ---------- L2 실크 리본 (2026-12-07 레퍼런스 분석) ----------
   · 검은 원판 + 한쪽이 밝은 가는 라벤더 테두리  · 바깥에 겹겹의 반투명 비단 리본: 머리 쪽에서 두꺼워지고 접히며 분홍·흰빛으로 달아오름
   · 머리에서 뻗는 얇고 뾰족한 흰 바늘(약간 기울어짐) + 뿌리의 빛번짐  · 리본 바깥에 짧은 눈금  · 초경량 큰 숫자(흰→라벤더 그라데이션) + 자간 넓은 대문자 단위 */
function hsl(c) { const [r, g, b] = hx(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0, s = 0; const l = (mx + mn) / 2;
  if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function fromHsl(h, s, l) { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex([f(0) * 255, f(8) * 255, f(4) * 255]); }
const hotOf = c => { const [h, s, l] = hsl(c), cool = h > 160 && h < 300; return fromHsl(h + (cool ? 58 : -34), Math.max(.7, s), Math.max(.68, l + .16)); };
/* L2 원형 고리: 조각(사각형)으로 칠하면 바늘 둘레가 뚝뚝 끊겨 보여서, 화소마다 색을 계산해 바늘이 12시인 그림 한 장을 만들고 돌려 쓴다 (2026-12-09) */
const L2RING = new Map();
function l2Ring(c) {
  let url = L2RING.get(c); if (url) return url;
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
    const o = (py * N + qx) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255 * cov * clamp(d * px + .5, 0, 1);
  }
  cx.putImageData(im, 0, 0); url = cv.toDataURL('image/png'); L2RING.set(c, url); return url;
}
/* 아랫부분 'B 어둠에 잠김' (2026-12-09 사용자 선택): 두께는 두고 6시로 갈수록 빛만 줄인다. 직선 경계가 없다.
   화면에 고정한 가리개 그림(흰색 + 불투명도). phi = 6시에서 잰 각도(도). ring: 도는 고리용, base: 그 밑의 검은 바탕·가는 선용 */
const L2MASK = {};
function l2Mask(kind) {
  if (L2MASK[kind]) return L2MASK[kind];
  const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const fn = kind === 'ring' ? phi => .04 + .96 * Math.pow(sm(phi / 90), 1.5) : phi => 1 - sm((phi - 88) / 14);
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
      hot = hotOf(c), lav = mix(c, '#ffffff', .72), K = '#010104';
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
    const rot = o => full ? `<g class="l2rot" transform="rotate(${F(head + 90)} 150 150)">${o}</g>` : o;
    if (full) {
      // 아랫부분: 가리개는 화면에 고정, 고리 그림만 돈다
      const m1 = uid('m'), m2 = uid('m');
      const mask = (id, kind) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="340">${MODE === 2 ? '' : `<image href="${l2Mask(kind)}" x="-20" y="-20" width="340" height="340"/>`}</mask>`;
      s += `<defs>${mask(m1, 'ring')}${mask(m2, 'base')}</defs>`;
      s += `<g mask="url(#${m2})"><circle cx="150" cy="150" r="${RO}" fill="${K}"/><circle cx="150" cy="150" r="${RO - 1}" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity=".9"/></g>`;
      s += `<g mask="url(#${m1})">${MODE === 2 ? '' : rot(`<image href="${l2Ring(c)}" x="6" y="6" width="288" height="288"/>`)}</g>`;
      s += `<path d="${g.body(RD)}" fill="${K}"/>`;
    } else {
    // 검은 바탕 (윤곽 안쪽 전체)
    let base = ''; for (let i = 0; i < NU; i++) { const p = P(i, notch(U[i])); base += (i ? 'L' : 'M') + F(p[0]) + ' ' + F(p[1]); }
    for (let i = NU - 1; i >= 0; i--) { const p = P(i, DEP); base += 'L' + F(p[0]) + ' ' + F(p[1]); }
    s += `<path d="${base}Z" fill="${K}"/><path d="${g.body(RD)}" fill="${K}"/>`;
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
    if (full) s = s.slice(0, nd) + rot(s.slice(nd));
    // 눈금: 바깥 가장자리 바로 안쪽, 약 20°마다
    let ticks = '';
    for (let i = 0; i < (full ? 16 : 15); i++) { const A = (135 + i * 22.5) * PI / 180, at = d => [150 + (RO - d) * Math.cos(A), 150 + (RO - d) * Math.sin(A)];
      const a = full ? at(1.6) : Pu(i / 14, 1.6), b = full ? at(7.5) : Pu(i / 14, 9); ticks += `<path d="M${F(a[0])} ${F(a[1])}L${F(b[0])} ${F(b[1])}" stroke="#fff" stroke-opacity=".88" stroke-width="1.3" stroke-linecap="round"/>`; }
    s += ticks;
    // 숫자: 아주 가는 숫자, 위는 흰색 → 아래는 채도 낮은 라벤더 회색 / 단위는 자간 넓은 대문자
    const unit = D.unit.toUpperCase();
    if (g.c) {
      s += digits('thin', D.main, 150, 170, 40, `url(#${gn})`, { ls: -.5, r: 72 });
      s += T(150, 189, unit, 8.5, 400, '#cfcde0', { ls: 3 });
      if (D.sub) s += T(150, 206, D.sub, 8.5, 400, 'rgba(255,255,255,.4)', { ls: .3 });
    } else {
      s += T(TX.cap[0], TX.cap[1] - 6, D.cap, 9, 400, 'rgba(255,255,255,.7)', { ls: 1.6 }) + digits('thin', D.main, TX.main[0], TX.main[1] - 10, TX.h - 1, `url(#${gn})`, { tri: [28.5, 4] }) + T(TX.unit[0], TX.unit[1] - 14, unit, 7.5, 400, '#cfcde0', { ls: 2.2 });
      s += triOut(D, '#fff', mix(c, '#fff', .45), 'thin');
    }
    return s;
  } };


const L2COL = { spd: { c: '#5b42ff' }, acc: { c: '#38d0ff' }, lat: { c: '#ff6a9e' } };
window.L2 = { svg(shape, kind, D) {
  const d = Object.assign({}, DATA[shape][kind], { a: ['', ''], b: ['', ''], sub: '', cap: '', up: '', left: null, bot: null, lite: true }, D);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${shape === 'c' ? '6 6 288 288' : '62 8 248 248'}" style="overflow:visible">${STYLES.L2.draw(shape, d, Object.assign({ bg: '#0b0e14' }, L2COL[kind]))}</svg>`;
} };
})();
