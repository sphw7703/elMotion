/* elMotion · 화면과 동작 */
"use strict";

/* ───────── 상수 ───────── */
const FS = Core.FS;
/* 앱 버전 (2026-11-25 사용자 확정): 0.큰 기능 묶음.고친 횟수 — 웹 앱 확정 때 1.0.0, 안드로이드 앱 때 2.0.0 */
const APP_VERSION = "0.19.29";
/* 베타판(로그인 없음, 2027-01-01 사용자 요청): tools/build-web.sh beta가 firebase-config.js 자리에 이 표시를 넣는다. 서버로는 아무것도 보내지 않는다 */
const BETA = !!window.ELM_BETA;
/* 베타 종료 (2027-01-02 사용자 요청): 1월 17일 0시(기기 시각)부터 새 측정·데모·가져오기를 막고 기록 보기와 내보내기만 남긴다. 저장된 앱이 오프라인으로 열려도 같다 */
const betaOver = () => BETA && Date.now() >= new Date(2027, 0, 17).getTime();
const MAIL = "sphw7703@gmail.com";
const LEGEND = { acc: 1.5, lat: 30, latA: 20, spd: 600, vib: 30 };   // vib: 종합 흔들림 물 높이 (가중 p-p 세 축 평균, 30 gal이면 가득)
const LEGEND_INC = { acc: 1.0, lat: 80, spd: 90, vib: 60 };   // 경사형 게이지 범례 (2026-11-26 사용자 확정): 가감속 1.0 m/s², 흔들림 80 gal, 속력 90 m/min   // 물 높이 범례 (화면에 표시하지 않음). lat: 실시간 p-p, latA: 기록의 |98% 피크|
const CUT = Math.round(Core.P.CUT_SEC * FS);
const GAP_MS = 1000, DRAFT = "draft";      // 센서가 이보다 오래 끊기면 일시정지 / 재던 것을 임시로 두는 칸 이름
const CUT_MANUAL = Math.round(0.3 * FS);   // 수동 모드 종료 시 버려지는 마지막 0.3초
const HOLD_MS = 300;                       // 측정 재개: 이만큼 길게 눌러야 한다
const RECAL_N = Math.round(1.0 * FS);      // 재개 전 센서 보정 1초 (2026-11-26)
const LIVE_WIN = FS * 10;

/* ───────── 공통 도구 ───────── */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = n => String(n).padStart(2, "0");
const fmtDate = ms => { const d = new Date(ms); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]}) ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
/** 올해면 연도를 뺀 날짜: 목록·머리글이 한 줄에 들어오게 */
const dateShort = ms => fmtDate(ms).replace(`${new Date().getFullYear()}년 `, "");
const fmtDur = s => s >= 60 ? `${Math.floor(s / 60)}분 ${p2(Math.floor(s % 60))}초` : `${s.toFixed(1)}초`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const prefs = {
  get(k, d) { try { const v = localStorage.getItem("elmotion." + k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("elmotion." + k, v); } catch (e) { /* 저장 불가 환경 */ } },
};

/** 성능 모드 (2026-12-01): 다섯 단계. 고르는 값 prefs perf = "1" 최소 · "2" 낮음 · "3" 보통 · "4" 높음 · "5" 극한
    최소 = 따로 만든 가벼운 화면(minlight.js, 유리·반투명·흐림 없음) · 낮음 = 모든 애니메이션 끔 · 보통 = 영향 작은 것만(버튼·화면 전환 등. 물 높이 변화는 바로 바뀜: 2026-12-01 실기기에서 높음과 차이가 작아 더 낮춤)
    높음 = + 영향 중간(카드 등장·숫자 올라가기·유리 흐림) · 극한 = 전부(그래프 그리기·AI 테두리·물결·큐브 찰랑임). 영상 만들기는 어느 단계에도 영향받지 않는다.
    보통·높음은 유리 게이지의 곱하기·화면 합성(mix-blend-mode)을 일반 합성으로 바꾼 '가벼운 유리'(glass-lite, 보통은 한 걸음 더: 물 마스크도 없앤 glass-bare): 합성이 움직일 때 GPU를 많이 써서 (2026-12-01 실기기 확인)
    옛 값 lowspec "1"(저사양) → 낮음, "2"(중사양) → 보통, 그 밖에는 높음 */
const lowSpec = {
  pick: 0,                             // 처음 켰을 때 묻는 화면(ask)에서 지금 고른 단계. 저장하기 전이거나 저장이 안 되는 환경에서만 쓴다 (2026-12-29)
  saved() { const v = prefs.get("perf", ""); if (/^[1-5]$/.test(v)) return +v; const o = prefs.get("lowspec", "0"); return o === "1" ? 2 : o === "2" ? 3 : 0; },
  n() { return this.saved() || this.pick || 4; },
  set(n) { this.pick = n; prefs.set("perf", String(n)); this.apply(); },
  flat() { return this.n() === 1; },
  none() { return this.n() === 2; },
  water() { return this.n() >= 3; },   // 물 높이가 부드럽게 오르내림: 보통·높음·극한 (최소·낮음은 찬 상태로 바로)
  mid() { return this.n() >= 4; },
  full() { return this.n() === 5; },
  apply() { const c = document.documentElement.classList, n = this.n(); for (let i = 1; i <= 5; i++) c.toggle("perf" + i, i === n); c.toggle("flat", n === 1); c.toggle("glass-lite", n === 3 || n === 4); c.toggle("glass-bare", n === 3); c.toggle("lowspec", n < 4); c.toggle("lowspec-none", n === 2); if (typeof bgFx !== "undefined") bgFx.apply(); },
};
if (!lowSpec.saved()) lowSpec.pick = 3;   // 고른 적이 없으면 유리 흐림이 없는 보통으로 띄우고 바로 묻는다
lowSpec.apply();
/* 가로 화면 (태블릿 등): 가로가 세로보다 길고 충분히 넓으면 가로 전용 배치 */
const WIDE_MQ = window.matchMedia ? matchMedia("(orientation: landscape) and (min-width: 820px) and (min-height: 400px), (orientation: landscape) and (min-width: 520px) and (max-height: 440px)") : null;
/** 4:3비율 폴더블 (2026-11-30): 가로 화면이면서 가로세로비가 4:3 언저리(1.5 이하)인 큰 화면 — 폴드 펼침 등.
 *  간단히는 가로형(wide), 자세히가 보이는 동안만 세로형(phone) 배치로 바꾼다. dvOn = 지금 자세히가 보이는가 */
let dvOn = false;
const isF43 = () => {
  if (!WIDE_MQ || !WIDE_MQ.matches || innerHeight <= 440) return false;
  const w = innerWidth, h = innerHeight; return Math.max(w, h) / Math.max(1, Math.min(w, h)) <= 1.5;
};
/** 화면 종류 (해상도·비율·가로세로 회전으로 판단): flip 플립 커버(거의 정사각) · fold 폴더블 커버(세로로 아주 긴 화면(가로세로비 2.25 이상, 폴드 7·8 커버 포함)) · wide 태블릿 가로 · phone 일반 */
let layW = 0;
/** 글자를 입력하는 중(키보드가 떠서 높이만 줄어든 상태)인가: 배치를 그대로 둔다 (2026-12-27) */
const typing = () => { const a = document.activeElement; return !!a && innerWidth === layW && (a.tagName === "TEXTAREA" || a.tagName === "INPUT" && /^(text|search|email|password|number|tel|url)$/.test(a.type)); };
/** 폴더블에서 따로 맞추는 화면 (2026-12-29 사용자 선택). 아이폰은 그대로 둔다
 *  sq  크게 펼친 거의 정사각 화면(폴드 울트라 펼침): 가로 배치를 화면 폭 가득
 *  cov 넓고 짧은 커버(폴드8 커버): 세로 배치, 게이지 왼쪽 + 제목 오른쪽
 *  mid 짧은 세로 화면(플립 펼침, 작은 휴대폰): 배치는 그대로, 제목을 줄이고 게이지를 키움 */
const isIPhone = /iPhone/.test(navigator.userAgent);
const foldKind = () => {
  if (typing()) return document.documentElement.dataset.fold || "";
  if (isIPhone || lowSpec.flat()) return "";
  const w = innerWidth, h = innerHeight, k = h / Math.max(1, w);
  if (w >= 600 && h > 560 && k < 1.2 && !(WIDE_MQ && WIDE_MQ.matches)) return "sq";
  if (w >= 440 && w < 600 && h > 540 && k < 1.6) return "cov";
  if (w <= 480 && h >= 600 && h < 850 && k >= 1.75 && k < 2.25) return "mid";
  return "";
};
const uiMode = () => {
  if (typing()) return document.documentElement.dataset.layout;
  if (lowSpec.flat()) return "phone";   // 최소 모드: 세로 화면 하나
  const w = innerWidth, h = innerHeight, lo = Math.min(w, h), hi = Math.max(w, h);
  const fk = foldKind(); if (fk) return fk === "sq" ? "wide" : "phone";
  if (lo > 0 && hi <= 640 && (hi / lo <= 1.3 || w > h && w < 520)) return "flip";   // 플립 커버: 브라우저 주소창 때문에 납작해져도(421×320) 플립 배치
  if (w < h && h / w >= 2.25 && w <= 480) return "fold";
  if (WIDE_MQ && WIDE_MQ.matches) return dvOn && isF43() ? "phone" : "wide";   // 4:3 폴더블은 자세히에서 세로형
  return "phone";
};
const isWide = () => uiMode() === "wide";
/** 눕힌 휴대폰: 태블릿 가로 배치를 낮은 화면에 맞게 줄이고(1안), 자세히는 한 쪽씩 넘겨 본다(2안) (2026-12-27 사용자 선택) */
const isLow = () => isWide() && innerHeight <= 440;
/** 자세히를 스크롤 대신 가로로 한 쪽씩 넘겨 보는 화면 */
const isPaged = () => isFlip() || isLow();
/** 가로 측정 화면의 게이지 지름. 일반과 경사형(게이지 테마)이 함께 쓴다 */
const wideDial = () => foldKind() === "sq" ? Math.round(clamp(Math.min((innerWidth - 144) / 3, innerHeight - 330), 130, 340)) : isLow() ? Math.round(clamp(innerHeight - 238, 84, 190)) : Math.round(clamp(Math.min((innerHeight - 260) * .95, (innerWidth - 160) / 3.6), 150, 340));
/** 게이지 테마의 가로 측정 화면에서 제목과 게이지 사이에 더하는 여백의 비율(0~1). 낮은 화면은 단추가 하단 메뉴에 가리지 않게 줄인다 */
const wideAir = d => clamp((innerHeight - 236 - 55 - d) / (d * .1222), 0, 1).toFixed(2);
const isFlip = () => uiMode() === "flip";
/** 짧은 세로 화면(mid)의 게이지 제목 크기: 높이 700에서 26px, 850에서 원래 크기 39px */
const midLbl = () => clamp(26 + (innerHeight - 700) * .0867, 26, 39);
/** 가로·플립 화면의 게이지 제목을 한 줄로: 칸 너비를 넘으면 글자 크기를 줄여 맞춘다 (2026-12-11) */
function fitLbls(root) {
  const all = (root || document).querySelectorAll(".incl .item .lbl, .triple .lbl");
  all.forEach(e => { e.style.fontSize = ""; });
  (root || document).querySelectorAll(".incl.side").forEach(b => {   // 왼쪽 제목 칸: 가장 긴 제목이 들어가는 크기로 셋을 같게 (2026-12-26)
    const L = [...b.querySelectorAll(".item .lbl")], cw = parseFloat(b.style.getPropertyValue("--cw")); if (!L.length || !cw) return;
    const w = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width / ask.view; };
    L.forEach(e => e.style.fontSize = "40px"); const cs = getComputedStyle(document.documentElement), v = k => parseFloat(cs.getPropertyValue(k)) || 0, u = parseFloat(b.style.getPropertyValue("--d")) / 166, lim = cw + 16 * u;   // 삼각형의 왼쪽 위는 비어 있어 제목이 게이지 칸에 조금 들어가도 된다
    const m = Math.max(...L.map(w)), fs = Math.min(32 * (v("--gt-tri") || 1), Math.floor(400 * lim / (m || lim)) / 10);   // --gt-tri·tx·ty: 테마가 정한 경사형 제목 크기 배수와 자리 (themes.css, 게이지 166px 기준)
    const x = clamp(v("--gt-tx") * u, 0, Math.max(0, lim - m * fs / 40)), y = v("--gt-ty") * u;
    L.forEach(e => { e.style.fontSize = fs + "px"; e.style.transform = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : ""; });
  });
  if (!(isWide() || isFlip())) return;
  const groups = new Map();
  all.forEach(e => {
    if (e.closest(".incl") && !e.closest(".incl.row")) return;
    const lim = e.closest(".triple, .incl.top") ? (e.parentElement.querySelector(".sphere,.tg") || e.parentElement).getBoundingClientRect().width / ask.view * (gt.on && isWide() ? 1.2 : 1.15) : e.clientWidth;
    if (!lim) return;
    let fs = parseFloat(getComputedStyle(e).fontSize), f0 = fs;
    for (let i = 0; i < 4 && e.scrollWidth > lim + 0.5; i++) { fs = Math.max(10, fs * lim / e.scrollWidth * 0.98); e.style.fontSize = fs + "px"; }
    const g = e.closest(".tris, .triple"); if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push([e, fs, f0]);
  });
  groups.forEach(a => {   // 세 제목은 같은 크기로 (가장 작은 쪽에 맞춘다)
    const m = Math.min(...a.map(x => x[1]));
    a.forEach(([e, , f0]) => { e.style.fontSize = m < f0 ? m + "px" : ""; });
  });
}
const isFold = () => uiMode() === "fold";
/** 화면 종류를 :root 클래스에 반영. 바뀌었으면 true */
function applyMode() {
  const m = uiMode(), r = document.documentElement, was = r.dataset.layout;
  const fk = foldKind(), fwas = r.dataset.fold; r.dataset.fold = fk;
  r.dataset.layout = m; layW = innerWidth;
  for (const c of ["sq", "cov", "mid"]) r.classList.toggle("ui-" + c, fk === c);
  r.classList.toggle("ui-vis", !!fk || m === "flip");   // 글자를 더 또렷하게 (단위·날짜·숫자 그늘)
  for (const c of ["wide", "fold", "flip"]) r.classList.toggle(c === "wide" ? "wide" : "ui-" + c, m === c);
  r.classList.toggle("ui-f43", isF43());
  const low = isLow(), turned = r.classList.contains("ui-low") !== low; r.classList.toggle("ui-low", low);
  return was !== m || turned || fwas !== fk;
}
applyMode();
/** 보이는 화면을 모두 다시 그린다 (성능 모드·테마를 바꿨을 때). 앱을 새로 불러오지 않으므로 측정·보던 자리가 그대로다 (2026-12-24) */
function repaint() {
  ML.forget(); home.leaving = false; home.layout = ""; $("#homeActions").dataset.k = ""; home.render();
  records._key = ""; records.draw(false); if (records.selecting) records.renderBar();
  if (nav.overlay === "record" && detail.rec) detail.render();
  settings.renderMode(); nav.place(); nav.moveOrb();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ICON = {
  sim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10.2 8.6l5 3.4-5 3.4z" fill="currentColor"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="13" height="14" rx="2.5"/><path d="M16 10l5-3v10l-5-3z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14V3m0 0L8 7m4-4l4 4"/><path d="M4 15v3a3 3 0 003 3h10a3 3 0 003-3v-3"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>',
  del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.6L12 16l-1.8-5.4L4.5 9l5.7-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" opacity=".6"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5v.1c-4.6.6-6.9 2.9-7.5 7.5h-.1c-.6-4.6-2.9-6.9-7.5-7.5V10c4.6-.6 6.9-2.9 7.5-7.5z"/></svg>',
  // AI 평가 칩의 별: 별 모양에 꼭 맞춘 틀 (틀의 가운데 = 별의 가운데 → 옆 글자 가운데와 맞춘다)
  aiStar: '<svg class="ai-star" viewBox="4.5 2.5 15 15.1" fill="currentColor"><path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5v.1c-4.6.6-6.9 2.9-7.5 7.5h-.1c-.6-4.6-2.9-6.9-7.5-7.5V10c4.6-.6 6.9-2.9 7.5-7.5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 001.5.9l10.4-6.5a1 1 0 000-1.8L9.5 4.6A1 1 0 008 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.4"/><rect x="13.5" y="5" width="4" height="14" rx="1.4"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 11-2.34-5.66"/><path d="M20 4v5h-5"/></svg>',
};


/** 숫자 연출 (2026-11-30 사용자 요청): 기록 열람의 숫자들이 한꺼번에 움직인다.
    높음·극한 = 0에서 쭈르륵 올라감(0.25초 뒤 시작, 1.2초) · 보통·낮음 = 없음
    list: [{ el: 글자가 든 요소, right: 오른쪽 맞춤, svg: SVG 글자 }]. 영상은 이 연출을 그대로 쓴다(render.js) */
const numFx = {
  DELAY: 250, DUR: 1200, id: 0,
  parse(t) { const m = /^(-?\d+(?:\.(\d+))?)(°?)$/.exec(String(t).trim()); return m ? { to: parseFloat(m[1]), dec: m[2] ? m[2].length : 0, suf: m[3] } : null; },
  play(list) {
    const id = ++this.id; if (!lowSpec.mid() || !list.length) return;
    // 가볍게 (2026-12-01): ①읽기를 먼저 모두 하고 쓰기는 나중에 (번갈아 하면 매번 배치를 다시 계산) ②글자 노드 값만 바꿈 ③초당 25번, 글자가 안 바뀌면 건너뜀
    const T = [];
    for (const o of list) {
      if (o.tg) { const q = this.parse(o.tg.main); if (q) T.push({ o, tg: o.tg, w: 0, txt: o.tg.main, last: "", ...q }); continue; }   // 테마 게이지: 그림 위 SVG 숫자
      const txt = o.el.textContent, q = this.parse(txt), node = o.el.firstChild; if (!q || !node || node.nodeType !== 3) continue;
      const r = o.el.getBoundingClientRect();
      T.push({ o, node, w: o.svg ? 0 : r.width / ask.view, txt, last: "", ...q });
    }
    for (const x of T) {
      if (x.w > 0) { x.o.el.style.minWidth = x.w + "px"; x.o.el.style.textAlign = x.o.right ? "right" : "left"; }   // 자릿수가 바뀌어도 자리가 흔들리지 않게 끝 값의 폭으로 고정
      x.last = (0).toFixed(x.dec) + x.suf; if (x.tg) x.tg.show(x.last); else x.node.nodeValue = x.last;
    }
    const t0 = performance.now() + this.DELAY; let prev = 0;
    const step = now => {
      if (id !== this.id) return;
      const k = clamp((now - t0) / this.DUR, 0, 1);
      if (k < 1 && now - prev < 40) { requestAnimationFrame(step); return; }
      prev = now; const e = 1 - Math.pow(1 - k, 3);
      for (const x of T) { const s = k >= 1 ? x.txt : (x.to * e).toFixed(x.dec) + x.suf; if (s !== x.last) { x.last = s; if (x.tg) x.tg.show(k >= 1 ? null : s); else x.node.nodeValue = s; } }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};

/* ───────── 오류 보고 (2026-12-29, 사용자 요청) ─────────
   빨간 비상벨(.sos)을 누르면 첨부와 문제 적는 칸을 띄우고, '보내기'를 누르면 서버의 users/{계정}/reports/{번호}에 둔다 (지금 Firestore 규칙으로 쓸 수 있는 자리).
   개발자는 Firebase 콘솔 → Firestore → 쿼리 빌더 → 컬렉션 그룹 'reports'에서 모든 보고를 본다.
   신호가 없거나 로그인 전이면 이 기기에 두었다가 연결·로그인되면 보낸다. 보낸 보고는 90일이 지나면 다음 동기화 때 지운다
   저장된 오류가 없어도 스크린샷을 첨부하면 보낼 수 있다 (2026-12-29, 사용자 요청). 콘솔에서는 shot 값을 복사해 브라우저 주소창에 붙이면 그림이 보인다 */
const report = {
  KEEP: 90 * 864e5, trail: [], busy: false,
  errs: (() => { try { return (JSON.parse(prefs.get("err.log", "[]")) || []).filter(e => Date.now() - e.t < 7 * 864e5); } catch (e) { return []; } })(),
  ICON: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.9c.8 0 1.45.65 1.45 1.45v.45a5.5 5.5 0 014.05 5.3v3.55l1.55 2.3a.85.85 0 01-.7 1.33H5.65a.85.85 0 01-.7-1.33l1.55-2.3V10.1a5.5 5.5 0 014.05-5.3v-.45c0-.8.65-1.45 1.45-1.45z"/><path d="M9.6 18.9h4.8a2.4 2.4 0 01-4.8 0z"/></svg>',

  /* ───── 모으기: 앱 안에서 난 오류와 지나온 화면 ───── */
  watch() {
    window.addEventListener("error", e => { if (e.message && !/ResizeObserver loop/.test(e.message)) this.add(e.message, e.error && e.error.stack || `${e.filename || ""}:${e.lineno || 0}`); });
    window.addEventListener("unhandledrejection", e => { const r = e.reason; this.add(String(r && r.message || r || "알 수 없는 오류"), r && r.stack); });
  },
  add(msg, stack) {
    const cut = s => String(s || "").split(location.origin + "/").join("").replace(/\?[^\s:)]*(?=:\d)/g, "");
    const at = (/([\w.-]+\.(?:js|html)?):(\d+)/.exec(cut(stack)) || [""])[0], m = cut(msg).replace(/^Uncaught (?:\(in promise\) )?/, "").slice(0, 200), l = this.errs[this.errs.length - 1];
    if (l && l.m === m && l.at === at) { l.n++; l.t = Date.now(); }     // 같은 오류가 이어지면 횟수만 센다
    else this.errs.push({ t: Date.now(), m, at, w: this.where(), s: cut(stack).split("\n").slice(0, 7).join("\n").slice(0, 900), n: 1 });
    this.errs = this.errs.slice(-8); prefs.set("err.log", JSON.stringify(this.errs));
  },
  /** 지금 보고 있는 화면의 이름 */
  where() {
    try {
      if (ask.on) return "성능 모드 고르기";
      const d = $("#dlgBack"), h = d && !d.hidden && $("#dlg h3"), dl = h ? ` · ${h.textContent.slice(0, 20)}` : "";
      if (nav.overlay === "help") return `도움말 ${help.i + 1}쪽${dl}`;
      if (nav.overlay === "record") return `기록 보기${detail.detail ? " · 자세히" : ""}${dl}`;
      if (nav.page === 0) return `기록 관리${records.selecting ? " · 선택" : records.searching ? " · 검색" : ""}${dl}`;
      if (nav.page === 2) return `설정${dl}`;
      if (ctl.sim) return `시뮬레이션${home.detail ? " · 자세히" : ""}${dl}`;
      if (ctl.state !== "measure") return `측정 대기${dl}`;
      return `${ctl.demo ? "데모 측정" : "측정"}${ctl.incl ? " · 경사형" : ""}${ctl.phase === "pause" ? " · 일시정지" : ""}${home.detail ? " · 자세히" : ""}${dl}`;
    } catch (e) { return "앱을 켜는 중"; }
  },
  see() { const w = this.where(), l = this.trail[this.trail.length - 1]; if (l && l.w === w) return; this.trail.push({ t: Date.now(), w }); this.trail = this.trail.slice(-10); },
  async device() {
    const ua = navigator.userAgent, d = navigator.userAgentData; let h = {};
    try { if (d && d.getHighEntropyValues) h = await d.getHighEntropyValues(["model", "platformVersion"]); } catch (e) { /* 알려 주지 않는 브라우저 */ }
    const an = /Android ([\d.]+)(?:; ([^;)]+?))?(?: Build\/|\))/.exec(ua), ios = /(iPhone|iPad|iPod).*? OS (\d+(?:_\d+)?)/.exec(ua), br = /(SamsungBrowser|Edg|CriOS|Chrome|Firefox|Version)\/(\d+)/.exec(ua);
    const os = an ? `Android ${h.platformVersion ? h.platformVersion.split(".")[0] : an[1]}` : ios ? `iOS ${ios[2].replace("_", ".")}` : /Windows/.test(ua) ? `Windows ${+(h.platformVersion || "").split(".")[0] >= 13 ? 11 : 10}` : /Mac OS X/.test(ua) ? "macOS" : (d && d.platform) || "알 수 없음";
    const model = h.model || (an && an[2] && an[2] !== "K" ? an[2] : "") || (ios ? ios[1] : "") || (/Mobile/.test(ua) ? "휴대폰" : "컴퓨터");
    return { model, os, browser: isNative() ? "앱" : br ? `${{ Edg: "Edge", CriOS: "Chrome", Version: "Safari", SamsungBrowser: "삼성 인터넷" }[br[1]] || br[1]} ${br[2]}` : "웹", ua, screen: `${innerWidth}×${innerHeight} @${+(devicePixelRatio || 1).toFixed(2)}` };
  },
  setup() { const g = gt.on && GT.META[gt.id]; return `${g ? g.n || g.name || gt.id : "기본 테마"} · ${document.documentElement.dataset.ui === "dark" ? "다크" : "라이트"} · 성능 ${["", "최소", "낮음", "보통", "높음", "극한"][lowSpec.n()]} · ${ctl.mode === "manual" ? "수동" : "자동"}`; },

  /* ───── 스크린샷 ─────
     문서 하나가 1MB를 넘지 못해 글자가 읽히는 크기로 줄인다. 다시 그려서 만들므로 사진에 든 위치 정보는 빠진다. 보내기 전에는 기록 저장소(rides)의 따로 둔 칸에 넣는다 */
  SHOT: 6e5, pics: new Map(),
  async shrink(file) {
    const url = URL.createObjectURL(file), im = new Image();
    try {
      await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error("image")); im.src = url; });
      const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement("canvas"), g = c.getContext("2d");
      for (let k = Math.min(1, Math.sqrt(16e5 / (W * H))); ; k *= .8) {
        c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        const s = c.toDataURL("image/jpeg", .82); if (s.length < this.SHOT) return s;
      }
    } finally { URL.revokeObjectURL(url); }
  },
  /** 보내기 전 스크린샷 넣기 · 꺼내기 · 지우기 */
  async pic(id, shot) {
    const key = "rep:" + id;
    if (shot === undefined) { if (this.pics.has(id)) return this.pics.get(id); const v = store.db && await store.req("rides", "readonly", s => s.get(key)); return v ? v.shot : ""; }
    if (shot) this.pics.set(id, shot); else this.pics.delete(id);
    if (store.db) await store.req("rides", "readwrite", s => shot ? s.put({ id: key, shot }) : s.delete(key)).catch(() => {});
  },

  /* ───── 화면 ─────
     첨부와 문제 적는 칸만 보인다 (2027-01-02 사용자 지시). 화면·오류·기기·앱·계정 정보는 보이지 않지만, 보낸 보고에는 그대로 담겨 개발자가 본다 (send) */
  async open() {
    const where = this.where(), dv = await this.device(), u = fbauth.user, e = this.errs[this.errs.length - 1];
    let shot = "";   // 저장된 오류도 스크린샷도 없으면 보내지 못한다 (2026-12-29, 사용자 요청)
    const PIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l4.6-4 3.4 2.8 3.2-3.3 5 4.4"/></svg>';
    dialog(`<h3 class="rep-h"><i class="sos">${this.ICON}</i>오류 보고</h3>
      <div class="rep-in"><div class="rep-p"><button id="repPic"><i>${PIC}</i><span></span></button><button id="repX" aria-label="스크린샷 빼기">✕</button></div><input type="file" id="repIn" accept="image/*" hidden>
      <textarea id="repTxt" maxlength="500" rows="3" placeholder="어떤 문제가 있었나요?" aria-label="문제 설명"></textarea></div>
      <div class="acts"><button id="dN">취소</button><button class="solid" id="repGo"></button></div>`, (b, close) => {
      const q = s => b.querySelector(s), go = q("#repGo"), inp = q("#repIn");
      const mark = () => {
        const on = !!(e || shot);
        go.disabled = q("#repTxt").disabled = !on; go.textContent = BETA || u || !on ? "보내기" : "로그인하고 보내기";
        q("#repPic i").innerHTML = shot ? `<img src="${shot}" alt="">` : PIC; q("#repPic span").innerHTML = shot ? phr("스크린샷을|첨부했습니다.") : "스크린샷 첨부"; q("#repX").hidden = !shot;
      };
      mark();
      q("#dN").onclick = close; q("#repPic").onclick = () => inp.click(); q("#repX").onclick = () => { shot = ""; mark(); q("#repPic").focus(); };
      inp.onchange = async () => {
        const f = inp.files[0]; inp.value = ""; if (!f) return;
        const s = await this.shrink(f).catch(() => ""); if (!inp.isConnected) return;   // 줄이는 사이 창을 닫았으면 그만둔다
        if (s) { shot = s; mark(); } else toast("이 그림은 첨부할 수 없습니다.");
      };
      go.onclick = () => { const text = q("#repTxt").value.trim(); close(); this.send(where, dv, text, shot); };
    });
  },
  async send(where, dv, text, shot) {
    const hm = t => new Date(t).toLocaleTimeString("ko-KR", { hour12: false });
    const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), where, text, ver: APP_VERSION, setup: this.setup(), model: dv.model, os: dv.os, browser: dv.browser, screen: dv.screen, ua: dv.ua,
      errs: this.errs.map(e => `[${new Date(e.t).toISOString()}] ${e.w}${e.n > 1 ? ` ×${e.n}` : ""}\n${e.m}\n${e.s}`).join("\n\n"), trail: this.trail.map(x => `${hm(x.t)} ${x.w}`).join("\n") };
    if (BETA) { this.hand(r, shot); return; }
    if (shot) { r.pic = 1; await this.pic(r.id, shot); }
    this.q = [...this.q, r];
    if (!fbauth.user) { toast("로그인하면 보고를 보냅니다."); nav.go(2); setTimeout(() => $("#syncCard").scrollIntoView({ block: "center" }), 350); return; }
    toast(await this.flush() ? "오류 보고를 보냈습니다." : navigator.onLine ? "보고를 보내지 못했습니다. 다음에 다시 보냅니다." : "신호가 돌아오면 보냅니다.");
  },

  /* ───── 베타판: 메일·공유로 직접 보내기 (서버 없음) ─────
     공유와 메일 창은 '보내기'를 누른 그 순간에 열어야 막히지 않으므로 여기까지 await를 두지 않는다 */
  hand(r, shot) {
    const head = `elMotion 베타 ${r.ver} 오류 보고`;
    const body = [`받는 곳: ${MAIL}`, `화면: ${r.where}`, `설명: ${r.text || "-"}`, `기기: ${r.model} · ${r.os} · ${r.browser} · ${r.screen}`, `설정: ${r.setup}`, "", r.errs || "저장된 오류 없음", "", "지나온 화면", r.trail].join("\n");
    const done = () => { this.errs = []; prefs.set("err.log", "[]"); };
    const mail = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(body).catch(() => {});
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent(head)}&body=${encodeURIComponent(body.slice(0, 700))}`;
      toast(`메일 앱이 열리지 않으면\n${MAIL}\n으로 보내 주세요.${shot ? "\n스크린샷은 직접 첨부해 주세요." : ""}`, 9000);
    };
    if (shot && navigator.canShare) {
      const b = atob(shot.split(",")[1]), u8 = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
      const data = { title: head, text: body, files: [new File([u8], "elmotion-screenshot.jpg", { type: "image/jpeg" })] };
      if (navigator.canShare(data)) { navigator.share(data).then(done).catch(e => { if (e.name !== "AbortError") mail(); }); return; }
    }
    mail();
  },

  /* ───── 보내기 ───── */
  get q() { try { return JSON.parse(prefs.get("rep.q", "[]")) || []; } catch (e) { return []; } },
  set q(a) { a.slice(0, -10).forEach(r => r.pic && this.pic(r.id, "")); prefs.set("rep.q", JSON.stringify(a.slice(-10))); },
  async flush() {
    if (this.busy || gsync.erasing || !fbauth.user || !navigator.onLine || !this.q.length) return !this.q.length;
    this.busy = true;
    try {
      for (let r; (r = this.q[0]);) {
        const u = fbauth.user, { pic, ...o } = r; if (pic) o.shot = await this.pic(r.id);
        const x = await gsync.api(`/reports/${r.id}`, { method: "PATCH", body: JSON.stringify({ fields: gsync.fields(Object.assign(o, { uid: u.uid, email: u.email, name: u.name, login: u.prov || "" })) }) });
        if (!x.ok) throw new Error("report " + x.status);
        this.q = this.q.filter(y => y.id !== r.id); if (pic) this.pic(r.id, "");
      }
      this.errs = []; prefs.set("err.log", "[]"); return true;
    } catch (e) { return false; } finally { this.busy = false; }
  },
  /** 90일 지난 보고 지우기 (하루 한 번, 동기화 뒤) */
  async sweep() {
    if (Date.now() - +prefs.get("rep.sweep", "0") < 864e5) return;
    try {
      const r = await (await gsync.api("/reports?pageSize=100&mask.fieldPaths=at")).json();
      for (const d of r.documents || []) if (Date.now() - Date.parse(gsync.plain(d.fields).at) > this.KEEP) await gsync.api(`/reports/${d.name.split("/").pop()}`, { method: "DELETE" });
      prefs.set("rep.sweep", String(Date.now()));
    } catch (e) { /* 다음에 다시 */ }
  },
};
report.watch();

function toast(msg, ms = 3200) {
  if (/못했|실패|오류/.test(msg) && !/보고/.test(msg)) report.add("알림: " + msg.replace(/\n/g, " "), "");
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), ms);
}

/** 줄이 바뀌어도 되는 자리(|)에서만 줄을 바꾼다: 말 덩어리마다 한 칸으로 묶는다 */
const phr = t => t.split("|").map(x => `<span class="ph">${x}</span>`).join(" ");
function dialog(html, bind) {
  const back = $("#dlgBack"), box = $("#dlg");
  back.classList.toggle("mid", html.includes('class="terms"'));   // 약관은 최소 모드에서도 가운데 창으로 (2026-12-29)
  box.innerHTML = html; back.hidden = false;
  const close = () => { back.hidden = true; box.innerHTML = ""; };
  back.onclick = e => { if (e.target === back) close(); };
  bind(box, close);
  const f = box.querySelector("input:not([hidden])") || box.querySelector(".acts .solid:enabled") || box.querySelector(".acts button");
  if (f) setTimeout(() => f.focus(), 30);
  return close;
}
function confirmDlg(title, text, yes = "예", no = "아니요", warn = false) {
  return new Promise(res => {
    dialog(`<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}<div class="acts"><button id="dN">${esc(no)}</button><button class="${warn ? "warn" : "solid"}" id="dY">${esc(yes)}</button></div>`,
      (b, close) => { b.querySelector("#dN").onclick = () => { close(); res(false); }; b.querySelector("#dY").onclick = () => { close(); res(true); }; });
  });
}

/** 아이콘 등장: 0.1초 간격 */
/** 쓸어 넘긴 직후 스크롤 영역에 남는 관성·늘어남(오버스크롤) 효과를 끊는다 (2026-12-02).
 *  바닥에서 위로 쓸면 '늘어나는' 효과가 도는 중에 내용이 바뀌는데, 이때 바뀐 화면이 위아래로 늘어진 채 굳는 버그가 있었다.
 *  스크롤 영역을 두 프레임 동안 잠갔다가 풀면 효과가 초기화된다 */
function unstick(el) {
  if (!el) return;
  el.style.overflowY = "hidden"; el.scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.overflowY = ""; el.scrollTop = 0; }));
}
function stagger(root, max = 14) {
  const els = [...root.querySelectorAll(".pop")]; if (!els.length) return;
  els.forEach(el => el.classList.remove("in")); void root.offsetWidth;   // 배치 계산은 한 번만 (예전: 아이콘마다 한 번, 2026-12-01)
  els.forEach((el, i) => { el.style.setProperty("--delay", `${Math.min(i, max) * 0.1}s`); el.classList.add("in"); });
}

/* ───────── 테마 ───────── */
const theme = {
  mq: window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null,
  get pref() { return prefs.get("theme", "system"); },
  resolved() { if (typeof gt !== "undefined" && gt.on) return GT.META[gt.id].dark ? "dark" : "light"; const p = this.pref; return p === "system" ? (this.mq && this.mq.matches ? "dark" : "light") : p; },
  apply() {
    const r = this.resolved();
    document.documentElement.dataset.ui = r; ML.sync(); cssVarC.clear();   // 바로 아래 다시 그리기가 새 색을 읽도록
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = gt.on ? GT.META[gt.id].base : r === "dark" ? "#0A0E1B" : "#E9EDF5";
    document.querySelectorAll("#themeOpts button").forEach(b => b.classList.toggle("on", b.dataset.theme === this.pref));
    if (ML.on) ML.page(nav.overlay ? 0 : nav.page);
    charts.redrawAll();
    if (typeof bgFx !== "undefined") bgFx.apply();
  },
  set(p) { prefs.set("theme", p); this.apply(); },
};
// 색 변수는 한 번 읽어 두고 :root의 클래스·테마가 바뀔 때만 다시 읽는다 (2026-12-01 최적화: 실시간 그래프가 그릴 때마다 스타일을 다시 계산하던 것)
const cssVarC = new Map();
if (typeof MutationObserver !== "undefined") new MutationObserver(() => cssVarC.clear()).observe(document.documentElement, { attributes: true });
const cssVar = n => {
  if (window.__cssOverride && window.__cssOverride[n]) return window.__cssOverride[n];   // 영상 만들기 때 다크 색을 빌려 씀
  let v = cssVarC.get(n); if (v == null) { v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); cssVarC.set(n, v); } return v;
};

/* ───────── 유리 구슬 + 물 ───────── */
let SPH = 0;
// 수면: 파장이 긴 완만한 곡선 (레퍼런스처럼 잔잔하게)
const WAVE = "M0 6 Q50 0 100 6 T200 6 T300 6 T400 6 V240 H0 Z";
const WAVE_LINE = "M0 6 Q50 0 100 6 T200 6 T300 6 T400 6";
class Sphere {
  constructor(kind, size) {
    const id = ++SPH;
    this.el = document.createElement("div");
    this.el.className = `sphere k-${kind}`;
    this.el.style.cssText = `--d:${size}px`;
    this.el.innerHTML = `<div class="glass-base"></div>
      <svg class="water-svg" viewBox="0 0 200 200" aria-hidden="true"><defs>
      <clipPath id="sc${id}"><ellipse cx="100" cy="99.6" rx="95.5" ry="92"/></clipPath>
      <radialGradient id="sg${id}" cx="30%" cy="34%" r="82%"><stop offset="0" style="stop-color:var(--wl)"/><stop offset=".55" style="stop-color:var(--wm)"/><stop offset="1" style="stop-color:var(--wd)"/></radialGradient>
      <clipPath id="sk${id}"><path class="water" style="transform:translateY(191px)" d="${WAVE}"/></clipPath>
      <radialGradient id="sv${id}" cx="42%" cy="38%" r="62%"><stop offset=".58" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>
      <g clip-path="url(#sc${id})">
        <rect x="0" y="0" width="200" height="200" fill="url(#sg${id})" mask="url(#sm${id})" style="--wc:url(#sk${id})"/>
        <mask id="sm${id}"><rect width="200" height="200" fill="#000"/><g class="water" style="transform:translateY(191px)"><path class="w1" d="${WAVE}" fill="#fff"/></g></mask>
        <g class="water wsurf" style="transform:translateY(191px)"><path class="wl" d="${WAVE_LINE}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.4"/></g>
        <ellipse class="sv-e" cx="100" cy="99.6" rx="95.5" ry="92" fill="url(#sv${id})"/>
      </g></svg>
      <div class="glass-top"></div><div class="nums"></div>`;
    this.waters = [...this.el.querySelectorAll(".water")];
    this.nums = this.el.querySelector(".nums");
    deco.watch(this.el);
    this.lv = -1;
  }
  /** 0~1, 아래에서 위로 */
  level(v) {
    v = clamp(v, 0, 1); if (Math.abs(v - this.lv) < 0.002) return this;
    this.lv = v;
    // 수면(물결 기준선 +6)이 타원 바닥(191.6)에서 꼭대기(7.6)까지 움직이게. 0보다 크면 바닥에 얇게라도 보이게 한다
    const shown = v <= 0 ? -0.03 : Math.max(v, 0.045);
    const t = `translateY(${191.6 - shown * 184 - 6}px)`;
    this.waters.forEach(w => { w.style.transform = t; }); return this;
  }
  text(main, sub, unit) {
    const key = `${main}|${sub}|${unit}`; if (key === this.key) return this; this.key = key;
    // 자릿수가 많으면(예: 1046.5) 원 밖으로 나가지 않게 글자 크기를 줄인다
    const len = Math.max(String(main).length, sub != null ? String(sub).length : 0);
    this.nums.style.setProperty("--k", len > 5 ? (5 / len).toFixed(3) : 1);
    this.nums.innerHTML = main === "" ? "" : `<div class="stack${sub != null ? " two" : ""}"><span class="n">${esc(main)}</span>${sub != null ? `<span class="n">${esc(sub)}</span>` : ""}<span class="u">${esc(unit)}</span></div>`;
    return this;
  }
  quick(on) { this.el.classList.toggle("quick", on); return this; }
}

/* ───────── 그래프 ───────── */
/* ───────── 경사형 게이지: 꼭짓점이 둥근 직각삼각형 유리 (직각 = 왼쪽 아래)
   2026-11-26 사용자 확정: 처음 시안의 디자인(반투명 유리 + 흰 테두리)으로, 꼭짓점은 더 둥글게.
   왼쪽 변 = 수직, 아래 변 = 앞뒤, (속력만) 빗변 = 경사 방향. 단위는 오른쪽 아래에 작게. 물은 원형 게이지와 같은 색 */
/* 성능 ③ (2026-11-26): 장식 애니메이션은 화면에 보일 때만, 스크롤 중에는 멈춘다 */
const deco = {
  io: typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(es => es.forEach(e => { if (!e.target.isConnected) { deco.io.unobserve(e.target); return; } e.target.classList.toggle("off", !e.isIntersecting); })) : null,
  watch(el) { if (this.io && el) this.io.observe(el); return el; },
  init() {
    let t = 0; const root = document.documentElement;
    document.addEventListener("scroll", () => { if (!lowSpec.full()) return; if (!t) root.classList.add("scrolling"); clearTimeout(t); t = setTimeout(() => { t = 0; root.classList.remove("scrolling"); }, 180); }, { capture: true, passive: true });
  },
};
deco.init();
let TRI = 0;
/** 유리 삼각형 사진(glass-tri-sil.webp)의 윤곽선. 보통 모드는 마스크 대신 이 모양으로 clip-path를 건다 */
const TRI_SIL = "M17.2 16.2L17.2 16.5L16.2 17.5L15.2 19.5L15.2 20.9L14.8 21.2L14.8 157.3L14.5 157.6L14.5 175.4L14.8 175.8L14.8 177.8L15.2 178.1L15.5 179.8L16.5 181.1L16.5 181.5L18.5 183.5L18.9 183.5L20.2 184.5L22.2 184.8L22.6 185.2L41.7 185.2L42.1 185.5L42.7 185.2L43.7 185.2L44.1 185.5L177.4 185.5L177.8 185.2L180.5 184.8L182.5 183.8L184.2 182.5L185.5 180.1L185.5 178.8L185.8 178.1L185.5 177.8L185.5 176.4L184.5 174.4L183.1 173.1L183.1 172.7L153.6 143.2L153.2 143.2L152.2 142.2L152.2 141.8L147.5 137.1L147.2 137.1L145.9 135.8L145.9 135.4L145.5 135.4L136.1 126.0L135.8 126.0L99.5 89.8L99.5 89.4L88.4 78.3L88.4 78.0L26.9 16.5L26.6 16.5L25.6 15.5L23.6 14.5L20.2 14.5L19.9 14.8L19.2 14.8L18.5 15.5Z";
class TriGauge {
  static path(r = 24) {
    const P = [[14, 14], [14, 186], [186, 186]];
    const pt = (a, b, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return [a[0] + dx / L * d, a[1] + dy / L * d]; };
    let d = "";
    for (let i = 0; i < 3; i++) {
      const p = P[i], R = r * (i === 1 ? 1 : 1.35), a = pt(p, P[(i + 2) % 3], R), b = pt(p, P[(i + 1) % 3], R);
      d += `${i ? "L" : "M"}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${p[0]} ${p[1]} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    return d + "Z";
  }
  /** 유리 삼각형 SVG (실시간 게이지·기록 목록 공용) */
  static svg(id, d) {
    const G = c => `<image class="${c}" href="assets/glass-tri${c.endsWith("d") ? "-dark" : ""}.webp" x="14" y="14" width="172" height="172"/>`;
    return `<svg viewBox="0 0 200 200" class="tri-svg" aria-hidden="true"><defs>
      <radialGradient id="gw${id}" cx="25%" cy="70%" r="95%"><stop offset="0" style="stop-color:var(--wl)"/><stop offset=".55" style="stop-color:var(--wm)"/><stop offset="1" style="stop-color:var(--wd)"/></radialGradient>
      <clipPath id="fc${id}"><path d="${d}"/></clipPath><clipPath id="fb${id}"><path d="${TRI_SIL}"/></clipPath>
      <clipPath id="wk${id}"><path class="water" style="transform:translateY(200px)" d="${WAVE}"/></clipPath>
      <mask id="s${id}"><image href="assets/glass-tri-sil.webp" x="14" y="14" width="172" height="172"/></mask>
      <mask id="m${id}"><rect width="200" height="200" fill="#000"/><g class="water" style="transform:translateY(200px)"><path class="w1" d="${WAVE}" fill="#fff"/></g></mask></defs>
      ${G("tg-l")}${G("tg-d")}
      <g class="tg-mk" mask="url(#s${id})" style="--fc:url(#fc${id});--fb:url(#fb${id})"><g class="tg-w"><rect width="200" height="200" fill="url(#gw${id})" mask="url(#m${id})" style="--wc:url(#wk${id})"/></g>
        <g class="water" style="transform:translateY(200px)"><path class="wl" d="${WAVE_LINE}" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.4"/></g></g>
      ${G("tg-l tg-top")}${G("tg-d tg-top")}</svg>`;
  }
  constructor(kind, size, unit) {
    const id = "tg" + ++TRI, d = TriGauge.path();
    this.el = document.createElement("div"); this.el.className = `tri k-${kind}`; this.el.style.cssText = `--d:${size}px`;
    this.el.innerHTML = TriGauge.svg(id, d) + `
      ${kind === "lat" ? "" : `<div class="tri-v"><b></b><i>수직</i></div>`}<div class="tri-h"><b></b>${kind === "lat" ? "" : "<i>앞뒤</i>"}</div>${kind === "spd" ? `<div class="tri-s"><b></b><i>경사 방향</i></div>` : ""}<div class="tri-u">${unit || ""}</div>`;
    this.waters = [...this.el.querySelectorAll(".water")];
    this.vb = this.el.querySelector(".tri-v b");   /* 흔들림(lat)은 종합 흔들림 숫자 하나만: hb */ this.hb = this.el.querySelector(".tri-h b"); this.sb = this.el.querySelector(".tri-s b");
    deco.watch(this.el);
    this.lv = -1;
  }
  /** 0~1: 바닥(186)에서 꼭대기(14)까지 */
  level(v) {
    v = clamp(v, 0, 1); if (Math.abs(v - this.lv) < 0.002) return this;
    this.lv = v;
    const shown = v <= 0 ? -0.05 : Math.max(v, 0.045);
    const t = `translateY(${186 - shown * 172 - 6}px)`;
    this.waters.forEach(w => { w.style.transform = t; }); return this;
  }
  /** 수직 · 앞뒤 · (속력) 경사 방향. 흔들림은 vals(null, 종합 흔들림) */
  vals(vert, fore, along) {
    if (vert != null && this.vb) this.vb.textContent = vert; if (fore != null) this.hb.textContent = fore;
    if (along != null && this.sb) this.sb.textContent = along; return this;
  }
}

/** 종합 흔들림 (2026-12-14 사용자 확정): 상하·앞뒤·좌우 중 최댓값. 축이 없는 기록·순간은 있는 축 중 최댓값 */
const vibAvg = (...a) => { const x = a.filter(v => v != null && Number.isFinite(v)); return x.length ? Math.max(...x) : NaN; };
const vibMean = m => vibAvg(...[m.vibV, m.incl ? m.incl.vibF : m.vibF, m.vibL].map(t => (t && t.n ? t.pp95 : NaN)));
const vibTxt = m => { const v = vibMean(m); return Number.isNaN(v) ? "—" : v.toFixed(1); };
/** 숫자 글자·물 높이용: 값이 없으면(NaN) "—"와 0 */
const vibStr = v => (Number.isNaN(v) ? "—" : v.toFixed(1)), vibLv = (v, L) => (Number.isNaN(v) ? 0 : v / L);
/** 세 축 중 가장 큰 흔들림 (경사형의 앞뒤는 경사 방향) */
const vibMax = m => Math.max(...[m.vibV, m.incl ? m.incl.vibF : m.vibF, m.vibL].map(t => (t && t.n ? t.pp95 : 0)));
/** 세 축 중 가장 나쁜 등급 */
const worstVib = ev => { const w = [ev.vibV, ev.vibF, ev.vibL].filter(x => x && x.lv >= 0).sort((a, b) => b.lv - a.lv)[0]; return w ? { lv: w.lv, t: w.s } : { lv: "n", t: "기록이 없어요." }; };
/** '가속은 부드럽고 감속도 부드러워요' → '~고' 뒤에서 줄바꿈 (2026-11-27 사용자 요청) */
const brk = t => String(t).replace(/고 /, "고\n");

/** 기록 목록용 작은 삼각형 게이지: 물 높이는 고정 (2026-11-26) */
function triMini(kind, v, inner) {
  const id = "tm" + ++TRI, lv = clamp(v, 0, 1), y = 186 - (lv <= 0 ? -0.05 : Math.max(lv, 0.045)) * 172 - 6;
  return `<div class="mini-tri tri k-${kind}" style="--d:56px">${TriGauge.svg(id, TriGauge.path()).replace(/translateY\(200px\)/g, `translateY(${y.toFixed(1)}px)`)}${inner}</div>`;
}

/* ───────── 게이지 테마 10종 (2026-12-07 시안 확정) ─────────
   기본 = 지금까지의 유리 구슬·삼각형. 테마를 고르면 시안 렌더러(themes.js)가 값(v, 숫자)에 따라 게이지를 SVG로 그린다.
   앱 화면 색·배경·버튼은 themes.css가 :root[data-gt]로 바꾼다. */
const gt = {
  _id: null,   // 읽기는 자주 불리므로 저장소를 매번 읽지 않고 기억해 둔다 (2026-12-07)
  get id() { if (this._id == null) { const v = prefs.get("gtheme", "base"); this._id = window.GT && GT.META[v] ? v : "base"; } return this._id; },
  get on() { return this.id !== "base" && !lowSpec.flat(); },
  /** 영상·시뮬레이션을 HDR로 만들 수 있는 게이지 테마: 기본 테마 + 새벽별(L1)·자운(L2). 테마 게이지 그림은 그대로 쓰고 10비트 HDR로만 저장한다 (2026-12-16). 그 밖의 게이지 테마는 SDR */
  get hdrOff() { return this.on && this.id !== "L1" && this.id !== "L2"; },
  apply() { const root = document.documentElement; if (this.on) root.dataset.gt = this.id; else delete root.dataset.gt; theme.apply(); this.icons(); if (this.on && typeof GTS !== "undefined") setTimeout(() => GTS.warm(this.id), 300); },
  set(id) { prefs.set("gtheme", id); this._id = null; this.apply(); },
  /** 하단 메뉴 그림: 테마는 게이지와 같은 그림체(themes.js GT.icon), 기본은 유리 그림. 대기 화면의 엘리베이터는 모든 테마가 원래 그림 (2026-12-26 사용자 요청) */
  _art: new Map(),
  art(key, make) { const k = this.id + "|" + key; if (!this._art.has(k)) this._art.set(k, "data:image/svg+xml," + encodeURIComponent(make())); return this._art.get(k); },
  icons() {
    for (const [sel, name] of [["#navRecords", "records"], ["#navHome", "measure"], ["#navSettings", "settings"]]) {
      const b = $(sel), im = b && b.querySelector("img"); if (!im) continue; const on = b.classList.contains("on");
      const u = this.on ? this.art(name + (on ? 1 : 0), () => GT.icon(this.id, name, on)) : `assets/ic-${name}.png`; if (im.getAttribute("src") !== u) im.src = u;
    }
  },
  /** 그래프 색: 게이지 색을 따른다 (흰색 게이지는 연한 파랑) */
  chart(key) {
    if (!this.on) return null;
    const C = GT.META[this.id].col, k = { acc: "acc", fa: "acc", jerk: "acc", vibV: "lat", vibF: "lat", vibL: "lat", speed: "spd", speedF: "spd" }[key] || "acc", c = C[k].c;
    return c === "#ffffff" ? "#9db7ff" : c;
  },
};
/* 테마 배경 이미지(높음·극한): 무작위 3×3 분할 크롭 + 스와이프 이동 + 첫 1프레임 8px 단순 가우시안 블러 후 동결 */
var bgFx = {
  FILES: { A4: "A4.jpg", G1: "G1.jpg", G3: "G3.jpg", N3: "N3.jpg", L1: "L1.jpg", L2: "L2.jpg", D2: "D2.jpg" },
  _raf: 0,
  file() {
    if (!gt.on) return theme.resolved() === "dark" ? "base-dark.jpg" : "base-light.jpg";
    return this.FILES[gt.id] || null;
  },
  on() { return lowSpec.mid() && !!this.file(); },
  coordPage(p) {
    if (p === 0) return [1, 1];                                   // 기록보기
    if (p === 2) return [1, 0];                                   // 설정
    return (typeof home !== "undefined" && home.detail && ctl.state === "measure") ? [2, 2] : [2, 1];   // 측정화면 (자세히 / 간단히)
  },
  coord() {
    if (typeof nav !== "undefined" && nav.overlay === "record") {
      return (typeof detail !== "undefined" && detail.detail) ? [0, 0] : [2, 0];   // 기록화면 (자세히 / 간단히)
    }
    return this.coordPage(typeof nav !== "undefined" ? nav.page : 1);
  },
  apply() {
    const root = document.documentElement, f = this.file(), active = lowSpec.mid() && !!f;
    root.classList.toggle("has-theme-bg", active);
    if (active) root.style.setProperty("--theme-bg-img", `url("assets/themes/bg/${f}")`);
    else { root.style.removeProperty("--theme-bg-img"); root.classList.remove("blur-f1"); }
    this.sync();
    if (active) this.pulseBlur();
  },
  sync() {
    const el = $("#bg"); if (!el) return;
    el.classList.remove("dragging");
    const [c, r] = this.coord();
    el.style.transform = `translate3d(${-c * 20}vw, ${-r * 20}vh, 0)`;
  },
  drag(dx, W) {
    const el = $("#bg"); if (!el || !this.on() || !W) return;
    const p = nav.page, edge = (p === 0 && dx > 0) || (p === 2 && dx < 0);
    const t = clamp(Math.abs(dx) / W, 0, 1) * (edge ? 0.3 : 1);
    const dir = dx < 0 ? 1 : -1, np = clamp(p + dir, 0, 2);
    const [c0, r0] = this.coordPage(p), [c1, r1] = this.coordPage(np);
    const c = c0 + (c1 - c0) * t, r = r0 + (r1 - r0) * t;
    el.classList.add("dragging");
    el.style.transform = `translate3d(${-c * 20}vw, ${-r * 20}vh, 0)`;
  },
  pulseBlur() {
    if (!this.on()) return;
    const root = document.documentElement;
    if (this._raf) cancelAnimationFrame(this._raf);
    root.classList.add("blur-f1");
    this._raf = requestAnimationFrame(() => {
      this._raf = requestAnimationFrame(() => { root.classList.remove("blur-f1"); this._raf = 0; });
    });
  },
};
const serCol = s => gt.chart(s.key) || s.color;
const GT_UNIT = { acc: "m/s²", lat: "gal", spd: "m/min" };
const gtText = t => String(t).replace(/[—–−]/g, "-");
const SVGNS = "http://www.w3.org/2000/svg";
/** 테마 게이지 그림 보관소 (2026-12-07 느려짐 수정).
    예전에는 값이 바뀔 때마다 시안 SVG를 통째로 다시 그려 L1·L2가 특히 느렸다. 이제 값을 몇 단계(LV)로 나눠 단계마다 한 번만 비트맵으로 그려 두고,
    화면에서는 그 비트맵을 골라 붙인다(단계 사이는 겹쳐 부드럽게). 글자·숫자는 가벼운 SVG를 위에 따로 얹는다. */
const GTS = {
  LVS: { L2: 48, L1: 48, A4: 96 },   // A4: 섞지 않고 가까운 단계를 쓰므로 촘촘히 (GT.SNAP). L1·L2: 구워 둔 테마(경사형)의 단계 수 (tools/bake-themes.py가 이 값을 읽어 굽는다. 2026-12-08: 24·32 → 48, 뚝뚝 끊겨 보이던 것을 부드럽게)
  GAP: { D2: 30 },                            // 한 장 그린 뒤 쉬는 시간(ms): 그 사이에 화면이 움직인다
  BAKED: { L1: 1, L2: 1 },                    // 한 장 그리는 데 오래 걸려 미리 구워 둔 테마 (assets/themes/s/<테마>-<모양>-<종류>.webp, 한 칸 384px)
  lv(id) { return this.LVS[id] || 40; },
  px(css) { return clamp(Math.ceil(css * Math.min(window.devicePixelRatio || 1, 3) / 32) * 32, 96, 384); },
  cache: new Map(), bytes: 0, MAX: 90 * 1048576, q: [], busy: false, bad: new Set(), txt: new Map(),
  PAD: 1 / 16,                                // 빛 번짐이 네모나게 잘리지 않게 칸 바깥으로 더 그리는 비율(한쪽). 미리 구워 둔 테마는 여백이 없다 (2026-12-26)
  pad(id) { return this.BAKED[id] ? 0 : this.PAD; },
  full(id, px) { return Math.round(px * (1 + 2 * this.pad(id))); },
  /** 여백까지 담는 캔버스 하나. 칸보다 여백만큼 크게 놓는다 */
  canvas(id, px) { const c = document.createElement("canvas"), p = this.pad(id); c.width = c.height = this.full(id, px); if (p) c.style.cssText = `inset:auto;left:${-p * 100}%;top:${-p * 100}%;width:${100 + 200 * p}%;height:${100 + 200 * p}%`; return c; },
  key: (id, sh, k, px, i, n) => `${id}|${sh}|${k}|${px}|${i}/${n}`,
  peek(key) { const c = this.cache.get(key); if (c) { this.cache.delete(key); this.cache.set(key, c); } return c; },
  /** SVG 글 → 정사각 비트맵(캔버스). 이미지 객체는 바로 놓아 메모리를 비운다 */
  raster(svg, px) {
    return new Promise(ok => {
      const im = new Image(), u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const done = c => { URL.revokeObjectURL(u); im.onload = im.onerror = null; im.src = ""; ok(c); };
      im.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = px; c.getContext("2d").drawImage(im, 0, 0, px, px); done(c); } catch (e) { done(null); } };
      im.onerror = () => done(null); im.src = u;
    });
  },
  atlas: new Map(), atl: new Map(), waits: new Map(),
  loadAtlas(id, sh, k) {
    const key = `${id}-${sh}-${k}`; if (!this.atlas.has(key)) this.atlas.set(key, new Promise(ok => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => 0) : Promise.resolve()).then(() => { this.atl.set(key, im); ok(im); (this.waits.get(key) || []).forEach(f => { try { f(); } catch (e) { /* 사라진 게이지 */ } }); this.waits.delete(key); });  /* 처음 그릴 때 풀리느라 멈칫하지 않게 미리 풀어 둔다 */ im.onerror = () => { this.atlas.delete(key); this.waits.delete(key); ok(null); }; im.src = `assets/themes/s/${key}.webp`; }));
    return this.atlas.get(key);
  },
  /** 구워 둔 모음 사진이 이미 와 있으면 바로 돌려준다(그리기가 끊기지 않게 동기로). 없으면 불러오기를 시작하고 오면 cb (2026-12-08 깜빡임 수정) */
  atlasNow(id, sh, k, cb) {
    const key = `${id}-${sh}-${k}`, im = this.atl.get(key); if (im) return im;
    if (cb) { const w = this.waits.get(key) || []; if (!w.includes(cb)) w.push(cb); this.waits.set(key, w); }
    this.loadAtlas(id, sh, k); return null;
  },
  /** 돌려 그리는 테마의 고리 그림을 미리 계산해 둔다 (처음 열 때 빈 게이지가 덜 보이게) */
  warm(id) { if (ROT.IDS[id]) ["spd", "acc", "lat"].forEach((k, i) => setTimeout(() => GT.layer(id, k, "spin", 8), 300 + i * 500)); },
  /** 모음 사진의 j번째 칸 → 캔버스 g에 그린다 */
  cell(g, im, j, N, px, alpha) {
    const cols = Math.ceil(Math.sqrt(N + 1)), S = im.naturalWidth / cols;
    if (alpha < 1) g.globalAlpha = alpha; g.drawImage(im, (j % cols) * S, Math.floor(j / cols) * S, S, S, 0, 0, px, px); if (alpha < 1) g.globalAlpha = 1;
  },
  /** 한 칸(i/n 단계)을 만든다: 구워 둔 그림이 있으면 거기서 잘라 쓰고(빠름), 없으면 기기에서 그린다 */
  async make(id, sh, k, i, n, px) {
    if (this.BAKED[id] && px <= 384) {
      const im = await this.loadAtlas(id, sh, k);
      if (im) {
        const N = this.lv(id), cols = Math.ceil(Math.sqrt(N + 1)), S = im.naturalWidth / cols, j = Math.round(i / n * N);
        const c = document.createElement("canvas"); c.width = c.height = px; c.getContext("2d").drawImage(im, (j % cols) * S, Math.floor(j / cols) * S, S, S, 0, 0, px, px); return c;
      }
    }
    const f = this.full(id, px); return this.raster(GT.body(id, sh, k, { v: i / n }, f, this.pad(id)), f);
  },
  /** i/n 단계 그림을 돌려준다. 아직 없으면 null을 주고 만들 것을 예약한다(만들어지면 cb) */
  want(id, sh, k, px, i, n, cb) {
    const key = this.key(id, sh, k, px, i, n), c = this.peek(key); if (c) return c;
    if (this.bad.has(key)) return null;
    const j = this.q.find(x => x.key === key);
    if (j) { if (cb) j.cbs.push(cb); this.q.splice(this.q.indexOf(j), 1); this.q.unshift(j); }   // 다시 필요해졌으니 맨 앞으로
    else { this.q.unshift({ key, id, sh, k, px, i, n, cbs: cb ? [cb] : [] }); if (this.q.length > 80) this.q.length = 80; }
    this.pump(); return null;
  },
  async pump() {
    if (this.busy) return; this.busy = true;
    try {
      while (this.q.length) {
        const j = this.q.shift(); let c = this.cache.get(j.key);
        if (!c) {
          c = await this.make(j.id, j.sh, j.k, j.i, j.n, j.px);
          if (c) { this.cache.set(j.key, c); this.bytes += c.width * c.height * 4; this.trim(); } else this.bad.add(j.key);
        }
        j.cbs.forEach(f => { try { f(); } catch (e) { /* 그리다 사라진 게이지 */ } });
        await new Promise(r => setTimeout(r, this.BAKED[j.id] ? 0 : this.GAP[j.id] || 16));
      }
    } finally { this.busy = false; }
  },
  trim() { for (const [k, c] of this.cache) { if (this.bytes <= this.MAX) break; this.cache.delete(k); this.bytes -= c.width * c.height * 4; } },
  /** 글자·숫자 조각 (게이지 칸 좌표). 그라데이션 글자는 단색으로 */
  text(id, sh, k, main, unit, main2) {
    const key = `${id}|${sh}|${k}|${main}|${main2}|${unit}`; let t = this.txt.get(key);
    if (t == null) { t = GT.texts(id, sh, k, { v: .5, main, main2, unit }).join("").replace(/url\(#[^)]*\)/g, "#f2f1fb"); if (this.txt.size > 800) this.txt.clear(); this.txt.set(key, t); }
    return t;
  },
  svg(sh) { const s = document.createElementNS(SVGNS, "svg"); s.setAttribute("viewBox", GT.VB[sh].join(" ") + " " + GT.VB[sh][2]); s.setAttribute("aria-hidden", "true"); return s; },
};
/** 원형 L1·L2: 겹 그림을 한 번만 만들어 두고 빛 고리를 실제로 돌려 그린다 (2026-12-09. 48단계 사진을 섞으면 바늘이 두 겹으로 보였다).
    L2는 바늘까지 함께 돌고 아랫부분 가리개는 고정. L1은 머리(반짝임)는 옮기기만 하고, 눈금 시작점 앞의 꼬리는 잘라 낸다 */
const ROT = {
  IDS: { L1: { r: 124, parts: ["base", "spin", "head", "top"] }, L2: { turn: 1, parts: ["base", "spin", "mask", "mid", "head", "top"] } },
  has(id, sh) { return sh === "c" && !!this.IDS[id]; },
  px(css) { return clamp(Math.ceil(css * Math.min(window.devicePixelRatio || 1, 3) / 32) * 32, 96, 640); },
  cache: new Map(), busy: new Map(), bytes: 0, MAX: 64 * 1048576, tmp: null,
  peek(id, k, px, vid) { const key = `${id}|${k}|${px}${vid ? 'v' : ''}`, L = this.cache.get(key); if (L) { this.cache.delete(key); this.cache.set(key, L); } return L; },
  load(id, k, px, vid) {   // vid: 영상 전용 그림(앱 그림과 따로 보관)
    const key = `${id}|${k}|${px}${vid ? 'v' : ''}`; if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));
    if (!this.busy.has(key)) this.busy.set(key, (async () => {
      const L = {}; for (const n of this.IDS[id].parts) { L[n] = await GTS.raster(GT.layer(id, k, n, px, vid), px); if (!L[n]) return null; }
      this.cache.set(key, L); this.bytes += this.IDS[id].parts.length * px * px * 4;
      for (const [k0, L0] of this.cache) { if (this.bytes <= this.MAX || k0 === key) break; this.cache.delete(k0); this.bytes -= Object.values(L0).reduce((a, c) => a + c.width * c.height * 4, 0); }
      return L;
    })().finally(() => this.busy.delete(key)));
    return this.busy.get(key);
  },
  /** 값 v(0~1)의 게이지를 캔버스 cv(겹과 같은 크기)에 그린다 */
  paint(cv, id, L, v) {
    v = clamp(v, 0, 1);
    const R = this.IDS[id], px = L.base.width, h = px / 2, g = cv.getContext("2d"), turn = (270 * v - 135) * Math.PI / 180;
    const t = this.tmp && this.tmp.width === px ? this.tmp : (this.tmp = Object.assign(document.createElement("canvas"), { width: px, height: px })), q = t.getContext("2d");
    const spun = (c, im) => { c.save(); c.imageSmoothingQuality = "high"; c.translate(h, h); c.rotate(turn); c.drawImage(im, -h, -h); c.restore(); };
    q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, px, px); spun(q, L.spin);
    q.globalCompositeOperation = "destination-in";
    if (L.mask) q.drawImage(L.mask, 0, 0);
    else if (q.createConicGradient) {   // L1: 눈금 시작(135°)에서 18°에 걸쳐 나타나 머리 30° 앞까지만 보인다
      const s = q.createConicGradient(135 * Math.PI / 180, h, h), end = (30 + 270 * v) / 360;
      s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(18 / 360, "#000"); s.addColorStop(end, "#000"); s.addColorStop(end + .03, "rgba(0,0,0,0)");
      q.fillStyle = s; q.fillRect(0, 0, px, px);
    }
    q.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, px, px); g.drawImage(L.base, 0, 0); g.drawImage(t, 0, 0); if (L.mid) g.drawImage(L.mid, 0, 0);
    if (R.turn) spun(g, L.head);
    else { const a = (135 + 270 * v) * Math.PI / 180, r = R.r * px / GT.VB.c[2]; g.drawImage(L.head, r * Math.cos(a), r * Math.sin(a)); }
    if (L.top) g.drawImage(L.top, 0, 0);
  },
};
/** 움직이지 않는 테마 게이지 하나를 칸(el)에 그린다: 기록 목록의 작은 게이지·설정 미리보기 */
function gtStill(el, id, sh, k, css, i, n, main, unit) {
  if (ROT.has(id, sh)) {
    const px = ROT.px(css), cv = document.createElement("canvas"), ov = GTS.svg(sh); cv.width = cv.height = px; el.append(cv, ov);
    ov.innerHTML = GTS.text(id, sh, k, gtText(main), unit);
    ROT.load(id, k, px).then(L => L && ROT.paint(cv, id, L, n ? i / n : 0)); return;
  }
  if (lowSpec.full()) { el.innerHTML = GT.svg(id, sh, k, { v: n ? i / n : 0, main: gtText(main), unit }); return; }   // 극한: 예전처럼 SVG를 그대로 그린다
  const px = GTS.px(css), cv = GTS.canvas(id, px), ov = GTS.svg(sh); el.append(cv, ov);
  ov.innerHTML = GTS.text(id, sh, k, gtText(main), unit);
  const paint = () => { const c = GTS.want(id, sh, k, px, i, n, paint); if (c) { cv.getContext("2d").drawImage(c, 0, 0); } };
  paint();
}
/** 테마 게이지: Sphere·TriGauge와 같은 메서드(level·text·vals·quick)를 가진 게이지.
    몸통은 캔버스(단계별 비트맵), 글자·숫자는 그 위 SVG. 물 높이는 보통 이상에서 부드럽게 오르내리고, 높음 이상에서는 숫자도 0에서 올라간다 */
class ThemeGauge {
  constructor(shape, kind, size, unit) {
    this.id = gt.id; this.shape = shape; this.kind = kind; this.unit = unit || GT_UNIT[kind]; this.N = GTS.lv(this.id); this.px = GTS.px(size);
    this.el = document.createElement("div"); this.el.className = `${shape === "c" ? "sphere" : "tri"} tg k-${kind}`; this.el.style.cssText = `--d:${size}px`;
    this.rot = ROT.has(this.id, shape); if (this.rot) this.px = ROT.px(size);
    this.live = !this.rot && lowSpec.full();   // 극한: 비트맵 단계 그림 대신 예전처럼 값마다 시안 SVG를 그대로 그린다 (2026-12-08)
    if (this.live) { this.cv = GTS.svg(shape); this.cx = null; this.lt = 0; this.dv = null; }
    else if (this.rot) { this.cv = document.createElement("canvas"); this.cv.width = this.cv.height = this.px; this.cx = this.cv.getContext("2d"); }
    else { this.cv = GTS.canvas(this.id, this.px); this.cx = this.cv.getContext("2d"); }
    this.ov = GTS.svg(shape); this.el.append(this.cv, this.ov);
    this.tgt = 0; this.cur = 0; this.raf = 0; this.last = 0; this.shown = null; this.cb = () => this.paint();
    this.main = kind === "acc" ? "0.00" : "0.0"; this.tgfx = true;
    this.nums = document.createElement("div");   // 숫자 연출 자리 (숫자 올라가기는 tgfx로 직접 한다)
    if (shape === "t") { if (kind !== "lat") this.vb = document.createElement("b"); this.hb = document.createElement("b"); if (kind === "spd") this.sb = document.createElement("b"); }
    this.drawText(); this.paint();
  }
  level(v) {
    this.tgt = clamp(v, 0, 1);
    if (!lowSpec.water()) { this.cur = this.tgt; this.paint(); } else if (this.cur !== this.tgt && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.step(t)); }
    return this;
  }
  step(t) {
    this.raf = 0; const dt = Math.min(80, t - this.last); this.last = t;
    this.cur += (this.tgt - this.cur) * (1 - Math.exp(-dt / 200));
    if (Math.abs(this.tgt - this.cur) < .002) this.cur = this.tgt;
    if (!this.live || t - this.lt >= 30 || this.cur === this.tgt) { this.lt = t; this.paint(); }   // 극한: SVG를 그리는 데 시간이 걸리니 30ms에 한 번까지
    if (this.cur !== this.tgt) this.raf = requestAnimationFrame(t2 => this.step(t2));
  }
  /** 단계 i의 비트맵. 아직 못 그렸으면 가장 가까운 그려진 단계로 대신한다 */
  pick(i) {
    const id = this.id, sh = this.shape, k = this.kind, px = this.px, N = this.N;
    const c = GTS.want(id, sh, k, px, i, N, this.cb); if (c) return c;
    const far = Math.max(2, Math.round(N / 10));   // 너무 먼 단계로 대신하면 엉뚱한 값이 번쩍 보이므로 가까운 것만
    for (let d = 1; d <= far; d++) for (const j of [i - d, i + d]) { if (j < 0 || j > N) continue; const c2 = GTS.peek(GTS.key(id, sh, k, px, j, N)); if (c2) return c2; }
    return null;
  }
  /** 극한: 지금 값의 시안 SVG 몸통을 그대로 그린다 (글자·숫자는 그 위 SVG가 따로) */
  paintLive() {
    const v = clamp(this.cur, 0, 1); if (v === this.dv) return; this.dv = v;
    this.cv.innerHTML = GT.body(this.id, this.shape, this.kind, { v }, 100).replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  }
  paint() {
    if (this.live) return this.paintLive();
    if (this.rot) {   // 원형 L1·L2: 실제 회전
      const L = ROT.peek(this.id, this.kind, this.px);
      if (L) ROT.paint(this.cv, this.id, L, this.cur);
      else if (!this.loading) { this.loading = true; ROT.load(this.id, this.kind, this.px).then(r => { this.loading = false; if (r) this.paint(); }); }
      return;
    }
    const pos = this.cur * this.N, snap = GT.SNAP[this.id], i0 = snap ? Math.round(pos) : Math.floor(pos), f = snap ? 0 : pos - i0, g = this.cx, N = this.N, px = this.px;
    if (GTS.BAKED[this.id]) {   // 구워 둔 테마: 모음 사진에서 바로 그린다(단계 그림을 따로 만들지 않아 빈 칸·엉뚱한 단계가 보이지 않는다)
      const im = GTS.atlasNow(this.id, this.shape, this.kind, this.cb); if (!im) return;   // 사진이 오기 전에는 비워 둔 채 두고, 오면 다시 그린다
      g.imageSmoothingQuality = "high"; g.clearRect(0, 0, px, px);
      if (f > .01 && i0 < N) {   // 두 단계 섞기: (1-f)·A + f·B 를 더해서 만든다. 예전처럼 A 위에 B를 f만큼 덮으면 반투명한 빛무리가 겹쳐 단계 사이에서 밝았다가 다음 단계에서 어두워졌다 (2026-12-08)
        GTS.cell(g, im, i0, N, px, 1 - f); g.globalCompositeOperation = "lighter"; GTS.cell(g, im, i0 + 1, N, px, f); g.globalCompositeOperation = "source-over";
      } else GTS.cell(g, im, i0, N, px, 1);
      return;
    }
    const a = this.pick(i0), b = f > .03 && i0 < N ? this.pick(i0 + 1) : null;
    if (!a && !b) return;   // 그릴 그림이 아직 없으면 지우지 않고 이전 그림을 둔다 (깜빡임 방지)
    g.clearRect(0, 0, this.cv.width, this.cv.width);
    if (a && b) { g.globalAlpha = 1 - f; g.drawImage(a, 0, 0); g.globalCompositeOperation = "lighter"; g.globalAlpha = f; g.drawImage(b, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
    else if (a) g.drawImage(a, 0, 0); else { g.globalAlpha = f; g.drawImage(b, 0, 0); g.globalAlpha = 1; }
  }
  drawText() { this.ov.innerHTML = GTS.text(this.id, this.shape, this.kind, this.shown != null ? this.shown : this.main, this.unit, this.shown != null && this.main2 != null ? this.shown2 : this.main2); }
  /** 숫자 올라가기 연출 중 보여 줄 글자 (null이면 원래 값). 두 줄이면 아래 줄도 같은 비율로 */
  show(s) {
    if (s !== this.shown) {
      this.shown = s; this.shown2 = null;
      if (s != null && this.main2 != null) { const a = parseFloat(this.main), b = parseFloat(this.main2), x = parseFloat(s), dec = (String(this.main2).split(".")[1] || "").length; this.shown2 = Number.isFinite(a) && a !== 0 && Number.isFinite(b) && Number.isFinite(x) ? (b * x / a).toFixed(dec) : this.main2; }
      this.drawText();
    }
  }
  text(main, sub, unit) {
    // 가속·감속 두 숫자: 원형·경사형 모두 두 줄(위 가속, 아래 감속)로 같이 (2026-12-11)
    let main2 = null;
    if (sub != null) main2 = gtText(sub);
    const u0 = this.unit; if (unit) this.unit = unit; main = gtText(main);
    if (main !== this.main || main2 !== this.main2 || this.unit !== u0) { this.main = main; this.main2 = main2; this.drawText(); } return this;
  }
  /** 경사형: 수직 · 앞뒤 · (속력) 경사 방향. 그림 안에는 속력은 경사 방향, 나머지는 앞뒤 숫자 하나만 */
  vals(vert, fore, along) {
    if (vert != null && this.vb) this.vb.textContent = vert; if (fore != null && this.hb) this.hb.textContent = fore; if (along != null && this.sb) this.sb.textContent = along;
    const m = along != null ? along : fore; if (m != null) this.text(m); return this;
  }
  quick() { this.cur = this.tgt; this.paint(); return this; }
}
const mkSphere = (k, size) => gt.on ? new ThemeGauge("c", k, size) : new Sphere(k, size);
const mkTri = (k, size, unit) => gt.on ? new ThemeGauge("t", k, size, unit) : new TriGauge(k, size, unit);
/** 기록 목록의 작은 게이지: 보일 때만 그린다 (기록이 많아도 가볍게). 12단계로 거칠게 나눠 그릴 장수를 줄인다 */
const TGM_N = 12;
const tgMini = (shape, kind, v, main, unit) => `<div class="tgm k-${kind}" data-g="${shape}|${kind}|${Math.round(clamp(v, 0, 1) * TGM_N)}|${esc(gtText(main))}|${unit}"></div>`;
const tgLazy = {
  io: typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; tgLazy.io.unobserve(e.target); const [sh, k, i, m, u] = e.target.dataset.g.split("|");
    gtStill(e.target, gt.id, sh, k, 56, +i, TGM_N, m, u);
  }), { rootMargin: "300px" }) : null,
  scan(root) { root.querySelectorAll(".tgm[data-g]").forEach(el => (this.io ? this.io.observe(el) : null)); },
};

const charts = {
  set: new Set(),
  redrawAll() { this.set.forEach(c => { if (c.c.isConnected) c.draw(); else c.destroy(); }); },
  clear(root) { this.set.forEach(c => { if (!root || root.contains(c.c) || !c.c.isConnected) { c.destroy(); } }); },
};
class Chart {
  /** o: {values, rate, color, half, dec, unit, animate, tap, window, offset} */
  constructor(canvas, o) {
    this.c = canvas; this.o = o; this.g = canvas.getContext("2d");
    this.prog = o.animate ? 0 : 1; this.cursor = -1;
    charts.set.add(this);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(canvas);
    // 오래 두거나 백그라운드에 다녀오면 브라우저가 캔버스를 비울 수 있다 → 되살아나면 다시 그린다
    canvas.addEventListener("contextrestored", () => this.draw());
    // 화면 근처에 올 때까지 그리지 않는다 (2026-11-27): 기록 상세를 열 때 그래프 10여 개를 한꺼번에 그리느라 멈칫하던 것을 줄임
    if (o.lazy && typeof IntersectionObserver !== "undefined") {
      this.lazy = true;
      const lz = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { lz.disconnect(); Chart.enqueue(this); } }, { rootMargin: "700px 0px" });
      lz.observe(canvas);
    }
    if (o.animate) {
      this.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { this.io.disconnect(); this.play(); } }, { threshold: 0.3 });
      this.io.observe(canvas);
    }
    if (o.tap) this.bindTap();
  }
  /** 늦게 그리는 그래프는 한 프레임에 하나씩 그린다 (한꺼번에 그리면 그 순간 화면이 멈칫한다) */
  static enqueue(ch) {
    (Chart.q = Chart.q || []).push(ch);
    if (Chart.pumping) return; Chart.pumping = true;
    const pump = () => {
      const c = Chart.q.shift();
      if (c) { c.lazy = false; if (c.c.isConnected) c.draw(); }
      if (Chart.q.length) requestAnimationFrame(pump); else Chart.pumping = false;
    };
    requestAnimationFrame(pump);
  }
  /** 그리는 범위 [처음, 끝] (표본 번호) */
  range() { const n = (this.o.values || []).length; return [0, Math.max(n - 1, 1)]; }
  /** 등장 애니메이션 (2026-11-26 최적화): 매 프레임 그래프 전체를 다시 그리지 않는다.
      바탕(축·격자)과 완성 그래프를 한 번씩 그려 두고, 완성본을 왼쪽부터 잘라 붙이기만 한다 */
  play() {
    const c = this.c, W = c.clientWidth; if (!W) { this.prog = 1; return; }
    const snap = () => { const k = document.createElement("canvas"); k.width = c.width; k.height = c.height; k.getContext("2d").drawImage(c, 0, 0); return k; };
    this.prog = 0; this.draw(); const bg = snap();
    this.prog = 1; this.noMarks = true; this.draw(); this.noMarks = false; const full = snap();
    const t0 = performance.now(), dur = 1100, sx = c.width / W, L = 44, pw = W - 12 - L;
    this.prog = 0;
    const step = now => {
      if (!c.isConnected) return;
      const p = clamp((now - t0) / dur, 0, 1);
      if (p >= 1 || c.width !== full.width || c.height !== full.height) { this.prog = 1; this.draw(); return; }
      const g = this.g, cut = Math.round((L + pw * p + 1) * sx);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      g.drawImage(bg, 0, 0); g.drawImage(full, 0, 0, cut, c.height, 0, 0, cut, c.height);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  setValues(v, offset) { this.o.values = v; this.o.offset = offset; this.draw(); }
  /** 그래프 위를 누르거나 밀면 그 위치의 시간·값을 계속 보여 준다 */
  bindTap() {
    let active = false;
    const pick = e => {
      const r = this.c.getBoundingClientRect(), x = e.clientX - r.left, L = 44, R = r.width - 12;
      const n = this.o.values.length; if (n < 2) return;
      const [a, b] = this.range();
      const i = clamp(Math.round(a + (x - L) / (R - L) * (b - a)), 0, n - 1);
      if (i !== this.cursor) { this.cursor = i; this.draw(); }
    };
    this.c.addEventListener("pointerdown", e => { active = true; pick(e); });
    this.c.addEventListener("pointermove", e => { if (active || e.pointerType === "mouse") pick(e); });
    const end = () => { active = false; };
    this.c.addEventListener("pointerup", end); this.c.addEventListener("pointercancel", end);
  }
  draw() {
    if (this.lazy) return;
    const c = this.c, W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
    // 화면 그래프는 2배 해상도까지만 (3배면 그리는 데 두 배 가까이 걸린다). 영상용(hiRes)은 기기 해상도 그대로
    const dpr = this.o.hiRes ? (window.devicePixelRatio || 1) : Math.min(lowSpec.flat() ? 1.5 : 2, window.devicePixelRatio || 1);   // 최소 모드: 1.5배 (Lite 방식, 2026-12-15)
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); this._grad = null; }
    const g = this.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const o = this.o, v = o.values || [], n = v.length, rate = o.rate || FS;
    const L = 44, R = W - 12, T = 12 + (this.o.marks ? 14 : 0), B = H - 22 - (this.o.marks ? 12 : 0), pw = R - L, ph = B - T;
    const [va, vb] = o.window ? [0, Math.max(o.window - 1, 1)] : this.range();
    const span = Math.max(vb - va, 1), ia = Math.max(0, Math.floor(va)), ib = Math.min(n - 1, Math.ceil(vb));
    let mx = 0; for (let i = ia; i <= ib; i++) { const a = Math.abs(v[i]); if (a > mx && !Number.isNaN(a)) mx = a; }
    const half = Math.max(o.half, mx * (o.room || 1.12));
    const y = val => T + (1 - (val + half) / (2 * half)) * ph, x = i => L + (i - va) / span * pw;
    const ink3 = cssVar("--ink-3"), line = cssVar("--line");
    g.font = `600 10px ${cssVar("--font-num") || "sans-serif"}`;
    // 축: 위·0·아래 (스케치처럼 세 값) + 옅은 격자
    g.textAlign = "right"; g.textBaseline = "middle";
    for (const t of [half, half / 2, 0, -half / 2, -half]) {
      const py = Math.round(y(t)) + .5;
      g.strokeStyle = line; g.lineWidth = 1; g.setLineDash(t === 0 ? [] : [3, 4]);
      g.globalAlpha = t === 0 ? 1 : (Math.abs(t) === half ? .9 : .6);
      g.beginPath(); g.moveTo(L, py); g.lineTo(R, py); g.stroke(); g.globalAlpha = 1;
      if (t === 0 || Math.abs(t) === half) { g.fillStyle = ink3; g.fillText(fmtAxis(t, half), L - 7, py); }
    }
    g.setLineDash([]);
    // 시간 눈금
    const off = o.offset || 0, t0 = off + (o.window ? 0 : va / rate), t1 = t0 + span / rate, st = niceStep(t1 - t0);
    g.textAlign = "center"; g.textBaseline = "top"; g.fillStyle = ink3;
    for (let t = Math.ceil(t0 / st) * st; t <= t1 + 1e-6; t += st) {
      const px = L + (t - t0) / (t1 - t0) * pw;
      g.fillText(`${+t.toFixed(st < 0.1 ? 2 : 1)}s`, clamp(px, L + 8, R - 8), H - 16);
    }
    if (n < 2) return;
    // 평가 구간(정속 주행) 옅게 표시
    const inSpan = i => !o.spans || o.spans.some(([a, b]) => i >= a * rate && i <= b * rate);
    if (o.spans) {
      g.fillStyle = hexA(o.color, .09);
      for (const [a, b] of o.spans) {
        const xa = Math.max(L, x(Math.round(a * rate))), xb = Math.min(R, x(Math.round(b * rate)));
        if (xb > xa) g.fillRect(xa, T, Math.max(1, xb - xa), ph);
      }
    }
    // 선 (점이 많으면 픽셀 열마다 최소/최대)
    const upto = o.window ? n - 1 : Math.min(ib, Math.floor(ia + (ib - ia) * this.prog));
    g.save(); g.beginPath(); g.rect(L, T - 2, pw * (o.window ? 1 : this.prog) + 1, ph + 4); g.clip();
    const path = new Path2D();
    const step = Math.max(1, Math.floor((ib - ia + 1) / (pw * 1.2)));
    let first = true, lastX = L;
    const from = o.window ? 0 : Math.max(0, ia - 1);
    if (step <= 1) {
      for (let i = from; i <= Math.min(n - 1, upto + 1); i++) { if (Number.isNaN(v[i])) continue; const px = x(i), py = y(v[i]); if (first) { path.moveTo(px, py); first = false; } else path.lineTo(px, py); lastX = px; }
    } else {
      for (let i = from; i <= upto; i += step) {
        let lo = Infinity, hi = -Infinity;
        for (let k = i; k < Math.min(n, i + step); k++) { if (v[k] < lo) lo = v[k]; if (v[k] > hi) hi = v[k]; }
        if (!isFinite(lo)) continue;
        const px = x(i); if (first) { path.moveTo(px, y(hi)); first = false; } else path.lineTo(px, y(hi)); path.lineTo(px, y(lo)); lastX = px;
      }
    }
    // 면 채우기
    const area = new Path2D(path); area.lineTo(lastX, y(0)); area.lineTo(Math.max(L, x(from)), y(0)); area.closePath();
    let grad = this._grad;   // 최소 모드: 그라데이션을 한 번만 만들어 다시 쓴다 (Lite 방식)
    if (!lowSpec.flat() || !grad || this._gradK !== `${o.color}|${T}|${B}`) { grad = g.createLinearGradient(0, T, 0, B); grad.addColorStop(0, hexA(o.color, .28)); grad.addColorStop(.5, hexA(o.color, .04)); grad.addColorStop(1, hexA(o.color, .28)); this._grad = grad; this._gradK = `${o.color}|${T}|${B}`; }
    g.fillStyle = grad; g.fill(area);
    g.strokeStyle = o.color; g.lineWidth = 1.8; g.lineJoin = "round"; g.stroke(path);
    g.restore();
    // 일시정지 지점: 점선 + 작은 일시정지 표시
    if (o.pauses && o.pauses.length) {
      const c3 = cssVar("--ink-3");
      for (const t of o.pauses) {
        const i = Math.round((t - off) * rate); if (i < va || i > vb) continue;
        const px = Math.round(x(i)) + .5;
        g.strokeStyle = c3; g.lineWidth = 1; g.globalAlpha = .9; g.setLineDash([2, 3]);
        g.beginPath(); g.moveTo(px, T + 12); g.lineTo(px, B); g.stroke(); g.setLineDash([]);
        g.fillStyle = c3; g.fillRect(px - 4, T, 3, 9); g.fillRect(px + 1, T, 3, 9); g.globalAlpha = 1;
      }
    }
    // 끝점 강조 (실시간)
    if (o.window && n) { const px = x(n - 1), py = y(v[n - 1]); g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill(); }
    // 최고·최저 표시 (기록 그래프): 점 + 세로 지시선 + 값
    if (o.marks && n > 1 && this.prog >= 1 && !this.noMarks) {
      let hi = 0, lo = 0;
      hi = lo = -1;
      for (let i = ia; i <= ib; i++) { if (!inSpan(i) || Number.isNaN(v[i])) continue; if (hi < 0 || v[i] > v[hi]) hi = i; if (lo < 0 || v[i] < v[lo]) lo = i; }
      if (hi < 0) hi = lo = -1;            // 확대한 범위에 평가 구간이 없으면 표시하지 않음
      g.font = `800 11px ${cssVar("--font-num")}`; g.textAlign = "center";
      const mark = (i, above, card) => {
        const val = v[i]; if (Number.isNaN(val) || Math.abs(val) < Math.pow(10, -o.dec)) return;
        const px = x(i), py = y(val), label = `${Math.abs(card || val).toFixed(o.dec)} ${o.unit}`;
        const tw = g.measureText(label).width;
        const ty = above ? py - 9 : py + 14;
        g.strokeStyle = cssVar("--ink-2"); g.globalAlpha = .6; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px, above ? ty - 2 : ty - 10); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill();
        g.fillStyle = cssVar("--ink"); g.textBaseline = above ? "bottom" : "top";
        g.fillText(label, clamp(px, L + tw / 2 + 2, R - tw / 2 - 2), above ? ty - 3 : ty - 9);
      };
      if (hi < 0) { /* 표시할 값 없음 */ }
      else if (o.marks === "peak") {     // 속력: 방향별 최고 속력만 (3 m/min 미만은 표시 안 함)
        // 카드의 속력(정속 평균)과 같은 값을 정속 구간 가운데에 적는다. 양쪽 방향이 다 있으면 빠른 쪽만 (2026-12-27)
        const spot = (k, sg) => {
          if (!o.top) return k;
          const at = o.top * .97; let a = k, b = k;
          while (a > ia && v[a - 1] * sg >= at) a--;
          while (b < ib && v[b + 1] * sg >= at) b++;
          const m = (a + b) >> 1, w = Math.round((b - a) * .15); let q = m;
          for (let i = m - w; i <= m + w; i++) if (Math.abs(v[i] * sg - o.top) < Math.abs(v[q] * sg - o.top)) q = i;
          return q;
        };
        const up = v[hi] >= -v[lo];
        if (v[hi] >= 3) mark(up ? spot(hi, 1) : hi, true, up ? o.top : 0);
        if (v[lo] <= -3) mark(up ? lo : spot(lo, -1), false, up ? 0 : o.top);
      } else { mark(hi, true); mark(lo, false); }
    }
    // 탭한 지점
    if (this.cursor >= ia && this.cursor <= ib && this.cursor < n && this.prog >= 1) {
      const i = this.cursor, px = x(i), val = v[i];
      g.strokeStyle = cssVar("--ink-2"); g.globalAlpha = .5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, T); g.lineTo(px, B); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      if (!Number.isNaN(val)) {
        const py = y(val);
        g.fillStyle = "#fff"; g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.fill();
        g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill();
        const label = `${(off + i / rate).toFixed(2)}초 · ${signed(val, o.dec)} ${o.unit}`;
        g.font = `700 11.5px ${cssVar("--font-num")}`;
        const tw = g.measureText(label).width + 16, th = 24;
        let bx = clamp(px - tw / 2, L, R - tw), by = py - th - 10; if (by < 0) by = py + 10;
        g.fillStyle = cssVar("--ink"); g.globalAlpha = .92; roundRect(g, bx, by, tw, th, 12); g.fill(); g.globalAlpha = 1;
        g.fillStyle = cssVar("--bg"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(label, bx + tw / 2, by + th / 2 + .5);
      }
    }
  }
  destroy() { this.ro.disconnect(); if (this.io) this.io.disconnect(); charts.set.delete(this); }
}
function niceStep(range) { const raw = range / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), r = raw / mag; return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag; }
function fmtAxis(t, half) { const d = half < 3 ? 1 : 0; return t === 0 ? "0" : (t > 0 ? "" : "−") + Math.abs(t).toFixed(d); }
function signed(v, d) { const s = Math.abs(v).toFixed(d); return parseFloat(s) === 0 ? s : (v > 0 ? "+" : "−") + s; }
function hexA(hex, a) { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

const LIVE_MS = { chart: 1000 / 30, acc: 1000 / 15, spd: 1000 / 60, lat: 1000 / 8, dacc: 1000 / 15, dspd: 1000 / 60, dlat: 1000 / 8 };
const SERIES = [
  { key: "acc", title: "가감속도", unit: "m/s²", dec: 2, half: 1.5, color: "#2C46BE" },
  { key: "jerk", title: "저크", unit: "m/s³", dec: 2, half: 1.0, color: "#D07A1F" },
  { key: "vibV", title: "상하 흔들림", unit: "gal", dec: 1, half: 30, color: "#1C8FA3" },
  { key: "vibF", title: "앞뒤 흔들림", unit: "gal", dec: 1, half: 30, color: "#B05C86" },   // 일반 기록의 앞뒤 흔들림 (경사형은 SERIES_INC) (2026-11-30)
  { key: "vibL", title: "좌우 흔들림", unit: "gal", dec: 1, half: 30, color: "#94416A" },
  { key: "speed", title: "속력", unit: "m/min", dec: 1, half: 150, color: "#5D4A92" },
];
/* 경사형 기록의 앞뒤 그래프 (2026-11-26) */
const SERIES_INC = [
  { key: "fa", title: "앞뒤 가감속도", unit: "m/s²", dec: 2, half: 1.5, color: "#3B5BDB" },
  { key: "vibF", title: "앞뒤 흔들림", unit: "gal", dec: 1, half: 30, color: "#B05C86" },
  { key: "speedF", title: "앞뒤 속력", unit: "m/min", dec: 1, half: 150, color: "#6A4FB0" },
];

/* ───────── 기록 저장소 (IndexedDB) ───────── */
const cache = new Map();
/** 경사형: 글 한 문장을 무조건 한 줄로 — 칸에 안 들어가면 글자를 줄인다 */
function fitLines(root) {
  root.querySelectorAll(".incl-rows .ev b, .incl-rows .ev p").forEach(el => {
    el.style.whiteSpace = "pre"; el.style.fontSize = "";   // b도 pre: "~고" 줄바꿈 유지 (2026-11-27)
    const box = el.parentElement, base = parseFloat(getComputedStyle(el).fontSize);
    let f = base; while (el.scrollWidth > box.clientWidth + 0.5 && f > base * 0.5) { f -= 0.5; el.style.fontSize = f + "px"; }
  });
}
function analysisOf(rec) {
  // 가속도 센서만으로 계산 (출발 직전 영점 + 전체 적분 + 정지 시점 되짚기)
  const k = rec.id + ":" + rec.vert.length + ":" + (rec.segs ? rec.segs.join(".") : "");
  if (!cache.has(k)) {
    if (rec.g == null) rec.g = rec.demo ? 0 : Core.findGravity(rec.vert, rec.lat, rec.lon, rec.segs);   // 중력 크기를 저장하기 전(0.18.50까지)의 기록: 한 번만 되찾아 기록에 남긴다 (못 찾으면 0)
    const A = Core.analyze(rec.vert, rec.lat, rec.rate, rec.segs, rec.lon, rec.g);
    cache.set(k, A);
  }
  return cache.get(k);
}
/** 유리 이미지 지킴이: 못 불러오면 CSS로 그린 유리로 바꿔 두고, 다시 불러와지면 원래 이미지로 되돌린다 */
const glassGuard = {
  n: 0, keep: [], timer: null,
  check() {
    clearTimeout(this.timer);
    const files = { "--glass-light": "assets/glass.webp", "--glass-dark": "assets/glass-dark.webp" };
    const q = this.n ? "?r=" + this.n : "";
    const jobs = Object.entries(files).map(([v, f]) => new Promise(ok => {
      const im = new Image(); im.onload = () => ok([v, f + q, true]); im.onerror = () => ok([v, f + q, false]); im.src = f + q;
    }));
    Promise.all(jobs).then(rs => {
      const root = document.documentElement;
      if (rs.every(r => r[2])) {
        if (this.n) for (const [v, u] of rs) root.style.setProperty(v, `url("${u}")`);   // 실패를 기억한 주소 대신 새 주소로
        root.classList.remove("no-glass");
        this.keep = rs;
      } else {
        root.classList.add("no-glass");
        this.n++;
        this.timer = setTimeout(() => this.check(), 8000);
      }
    });
  },
};
addEventListener("online", () => document.documentElement.classList.contains("no-glass") && glassGuard.check());

/** 목록 한줄평: 맨 앞 한 문장만 ("우당탕탕!"은 다음 문장과 함께) */
function firstSentence(t) {
  const m = String(t || "").match(/^(우당탕탕!\s*)?[^.!?]*[.!?]/);
  return m ? m[0].trim() : String(t || "");
}
function metaOf(rec) {
  const m = analysisOf(rec).m, vm = vibMean(m), vib = Number.isNaN(vm) ? null : vm;
  return {
    id: rec.id, name: rec.name || "", startedAt: rec.startedAt, duration: m.duration, demo: !!rec.demo, imported: !!rec.imported, hasLat: !!rec.lat,
    accPeak: m.accPeak, accMax: m.accMax, decMax: m.decMax, latP98: vib, speedMax: m.speedMax, overall: m.eval.overall, updatedAt: rec.updatedAt || Date.now(), evalVer: Core.EVAL_VER, srcKey: rec.srcKey || null,
    // 경사형: 목록의 삼각형 게이지용 값 (흔들림은 3축 중 최댓값) (2026-12-14)
    incl: m.incl ? { accMax: m.incl.accMax, decMax: m.incl.decMax, lat: vib, speedMax: m.incl.speedMax } : null,
  };
}
const store = {
  db: null, mem: new Map(), persistent: false,
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("elmotion", 1);
        r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("rides", { keyPath: "id" }); d.createObjectStore("meta", { keyPath: "id" }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
      this.persistent = true;
    } catch (e) { this.db = null; }
  },
  req(name, mode, fn) {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(name, mode); const r = fn(tx.objectStore(name));
      tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error);
    });
  },
  async put(rec, opt) {
    rec.updatedAt = rec.updatedAt || Date.now();
    const meta = metaOf(rec);
    if (!this.db) this.mem.set(rec.id, { rec, meta });
    else {
      await this.req("rides", "readwrite", s => s.put(rec));
      await this.req("meta", "readwrite", s => s.put(meta));
    }
    if (!(opt && opt.quiet) && typeof gsync !== "undefined") gsync.touched(rec.id, false);   // 기기 연동 (2026-11-25)
  },
  async list() {
    let a = this.db ? await this.req("meta", "readonly", s => s.getAll()) : [...this.mem.values()].map(v => v.meta);
    a = a || [];
    // 평가 기준이 바뀌었으면 저장된 요약을 새 기준으로 다시 만든다
    for (let i = 0; i < a.length; i++) {
      if (a[i].evalVer === Core.EVAL_VER) continue;
      const rec = await this.get(a[i].id);
      if (rec) { await this.put(rec, { quiet: true }); a[i] = metaOf(rec); }
    }
    return a.sort((x, y) => y.startedAt - x.startedAt);
  },
  async get(id) {
    if (!this.db) { const m = this.mem.get(id); return m ? m.rec : null; }
    return (await this.req("rides", "readonly", s => s.get(id))) || null;
  },
  async del(id, opt) {
    if (!this.db) this.mem.delete(id);
    else {
      await this.req("rides", "readwrite", s => s.delete(id));
      await this.req("meta", "readwrite", s => s.delete(id));
    }
    if (!(opt && opt.quiet) && typeof gsync !== "undefined") gsync.touched(id, true);        // 다른 기기에서도 지움
  },
  async rename(id, name) {
    const rec = await this.get(id); if (!rec) return null;
    rec.name = name; rec.updatedAt = Date.now(); await this.put(rec); return rec;
  },
};

const isNative = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());   // 안드로이드 앱(Capacitor) 안인가
const inPreview = () => !!(window.claude && window.claude.use);
/** 휴대폰·태블릿인가 (2026-12-08): 영상 만들기는 PC에서만. 안드로이드 앱·모바일 브라우저·아이패드(맥으로 보이는 터치 기기) */
const isMobileDevice = () => { try {
  const ua = navigator.userAgent || "";
  return isNative() || /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Tablet/i.test(ua) || !!(navigator.userAgentData && navigator.userAgentData.mobile) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
} catch (e) { return false; } };

/* ════════════════════════════════════════════════════════════════
   측정 컨트롤러: 센서/데모 → 60 Hz → 안정 감지 → 측정 → 비정상 흔들림 자동 종료
   ════════════════════════════════════════════════════════════════ */
const ctl = {
  state: "idle",          // idle | wait(수동: 안정 기다림) | measure
  phase: "run",           // measure 안에서: run | pause(일시정지) | calib(재개 전 0.5초 보정)
  sensorOk: null, needPermission: false, gotEvent: false, demo: null,
  progress: 0, needDisturb: false, wake: null,
  // 화면 갱신은 바뀐 게 있을 때만 (2026-12-01 최적화): 예전에는 어느 화면에서든 매 프레임 루프가 돌아 폰이 쉬지 못했다
  _dirty: true, _raf: 0,
  get dirty() { return this._dirty; },
  set dirty(v) { this._dirty = v; if (v && !this._raf) this._raf = requestAnimationFrame(() => { this._raf = 0; home.tick(); }); },
  get mode() { return prefs.get("mode", "auto"); },
  init() {
    this.stab = new Core.StabilityDetector(FS);
    this.res = new Core.Resampler(FS, (x, y, z) => this.on60(x, y, z));
    if (typeof DeviceMotionEvent === "undefined" || !window.isSecureContext) { this.sensorOk = false; return; }
    this.attach();
    // iOS 등 권한이 필요한 브라우저: 신호가 없으면 '동작 센서 켜기'를 보여 준다
    if (typeof DeviceMotionEvent.requestPermission === "function") {
      this.needPermission = true;
      const ask = () => { document.removeEventListener("click", ask, true); if (!this.gotEvent) this.requestPermission(); };
      document.addEventListener("click", ask, true);
    }
  },
  async requestPermission() {
    this.needPermission = false;
    try {
      const r = await DeviceMotionEvent.requestPermission();
      if (r !== "granted") this.sensorOk = false;
      else setTimeout(() => { if (!this.gotEvent) { this.sensorOk = false; home.render(); } }, 2500);
    } catch (e) { this.sensorOk = false; }
    home.render();
  },
  attach() {
    window.addEventListener("devicemotion", e => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      if (!this.gotEvent) { this.gotEvent = true; this.sensorOk = true; home.render(); }
      const t = e.timeStamp || performance.now(), gap = t - this.lastT; this.lastT = t;
      if (this.demo || this.replay) return;      // 데모·시뮬레이션 재생 중에는 실제 센서를 쓰지 않는다
      if (gap > GAP_MS && this.state === "measure" && this.phase === "run") { this.res.reset(); this.onGap(gap); return; }
      this.res.onEvent(t, a.x, a.y, a.z);
    });
    // 다른 앱으로 가거나 화면이 꺼지면: 그때까지 잰 것을 임시로 저장해 둔다 (앱이 꺼져도 다음에 열 때 기록으로 남게)
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.keepDraft();
      else if (this.state === "measure" && this.phase !== "pause") this.lockScreen();
    });
    setTimeout(() => { if (!this.gotEvent && (!this.needPermission || inPreview())) { this.sensorOk = false; home.render(); } }, 2500);
  },
  /** incline: 경사형 엘리베이터 데모 (설정 → 데모 측정, 2026-11-26) */
  async startDemo(incline) {
    if (betaOver()) { toast("베타가 끝나서 새로 측정할 수 없어요."); return; }
    if (this.state === "measure") { toast("측정 중에는 데모를 시작할 수 없어요."); return; }
    // 경사형 데모는 실측 기록(경사형 상행 Up2, 2026-11-26)을 재생. 못 읽으면 합성 신호로
    let rec = null;
    if (incline) {
      try { rec = await (this.inclRec || (this.inclRec = fetch("assets/demo-incline.txt").then(r => (r.ok ? r.text() : Promise.reject())).then(t => { const s = atob(t.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); }))); }
      catch (e) { this.inclRec = null; }
      if (this.state === "measure") return;
    }
    this.stopDemo();
    this.res.reset(); this.stab.reset(); this.needDisturb = false;
    const sig = new Core.DemoSignal({ incline, rec }), t0 = performance.now();
    let i = 0;
    this.demo = setInterval(() => {
      const target = Math.floor((performance.now() - t0) / 10);
      while (i < target) { const [x, y, z] = sig.next(); this.res.onEvent(t0 + i * 10, x, y, z); i++; }
      if (i > (sig.pickAt + 400) && this.state !== "measure") this.stopDemo();
    }, 20);
    if (this.mode === "manual") this.state = "wait";
    home.render();
  },
  stopDemo() { if (this.demo) { clearInterval(this.demo); this.demo = null; this.progress = 0; home.render(); } },
  /** 시뮬레이션 (2026-12-08 사용자 요청): 저장된 기록을 측정 때처럼 한 샘플씩 측정 화면에 흘려 그때의 화면을 다시 보여 준다.
      간단히·자세히 모두 실제 측정 화면 그대로, '측정 중' 알약은 숨기고, 저장하지 않으며 센서는 쓰지 않는다 (영상 파일이 아님) */
  playRecord(rec) {
    if (this.state === "measure") { toast("측정 중에는 시뮬레이션을 볼 수 없어요."); return; }
    this.stopDemo(); this.state = "idle"; this.progress = 0;
    nav.closeRecord();
    // 기록 상세를 닫는 뒤로가기(history.go)가 끝난 뒤에 홈으로 간다 (느린 PC·iframe에서 겹치면 기록 관리 화면에 남던 오류)
    const t0 = performance.now(), go = () => {
      if ((nav.top === "record" || nav.top === "recordfull") && performance.now() - t0 < 1500) return setTimeout(go, 50);
      nav.go(1); setTimeout(() => this.startReplay(rec), 380);
    };
    setTimeout(go, 280);
  },
  startReplay(rec) {
    if (this.state === "measure" || this.replay) return;
    const n = rec.vert.length, hasLat = !!rec.lat && rec.lat.length === n;
    let hasLon = false; if (hasLat && rec.lon && rec.lon.length === n) { let z = 0; for (let i = 0; i < n; i++) if (Math.abs(rec.lon[i]) <= 1e-6) z++; hasLon = z < 0.5 * n; }
    if (nav.page !== 1) { nav.go(1); nav.showPage(1); }                    // 늦게 도착한 뒤로가기가 화면을 되돌렸을 때를 대비해 홈 화면을 확실히 보인다
    this.res.reset(); this.stab.reset(); this.needDisturb = false;
    this.replay = { rec, n, hasLat, hasLon, tri: hasLat && hasLon, cuts: new Set((rec.segs || []).filter(s => s > 0)), i: 0, t0: 0, paused: false, pa: 0, ended: false, tm: 0 };
    home.detail = false;
    this.begin({ project: (x, y, z) => [x, y, z] });                       // 기록에는 이미 수직·좌우·앞뒤로 나뉜 값이 들어 있다
    this.replay.t0 = performance.now() + (home.layout === "single" || home.leaving ? 800 : 300);   // 엘리베이터 문이 닫히고 게이지가 나타난 뒤부터
    this.replay.tm = setInterval(() => this.replayTick(), 16);
    const bar = $("#simSeek"); bar.max = n; $("#simEnd").textContent = simClock(n);
    bar.oninput = () => { const R = this.replay; if (!R) return; R.paused = true; $("#simCur").textContent = simClock(+bar.value); };   // 끄는 동안은 멈춤
    bar.onchange = () => this.seekReplay(+bar.value);
    this.simMark();
  },
  /** 시뮬레이션 화면을 보는 중 (성능 모드 고르기의 미리보기는 측정 화면과 똑같이 보여야 해서 뺀다) */
  get sim() { return this.replay && !this.replay.pv ? this.replay : null; },
  /** 성능 모드 고르기: 데모 신호를 진짜 측정 화면에 흘린다. 센서·저장·화면 켜 두기는 쓰지 않는다 */
  preview(rec) {
    this.res.reset(); this.stab.reset(); this.needDisturb = false; home.leaving = false; home.layout = "";
    this.replay = { rec, n: rec.vert.length, hasLat: true, hasLon: true, tri: false, cuts: new Set(), i: 0, t0: 0, paused: true, pa: 0, ended: false, tm: setInterval(() => this.replayTick(), 16), pv: true };
    this.begin({ project: (x, y, z) => [x, y, z] });
  },
  simMark() { const R = this.sim; if (!R) return; $("#simSeek").value = R.i; $("#simCur").textContent = simClock(R.i); },
  /** 타임라인에서 고른 자리로: 뒤로 가면 처음부터 다시 흘려 보낸다 (분석 결과가 측정 때와 같게) */
  seekReplay(to) {
    const R = this.replay; if (!R) return;
    if (to < R.i) { const d = home.detail; R.i = 0; this.begin({ project: (x, y, z) => [x, y, z] }); home.detail = d; }
    this.feedReplay(to);
    R.t0 = performance.now() - R.i * 1000 / FS; R.paused = false; R.ended = false;
    this.dirty = true; home.render(); this.simMark();
  },
  replayTick() {
    const R = this.replay; if (!R || R.paused) return;
    const now = performance.now(); if (now < R.t0) return;
    this.feedReplay(Math.min(R.n, Math.floor((now - R.t0) * FS / 1000)));
    this.simMark();
    if (R.i >= R.n && !R.ended && !R.pv) { R.ended = true; setTimeout(() => { if (this.replay === R && R.ended) this.endReplay(true); }, 900); }   // 끝나고 잠깐 둔 뒤 기록으로 돌아간다
  },
  feedReplay(target) {
    const R = this.replay, rec = R.rec;
    while (R.i < target) {
      const i = R.i++;
      if (R.cuts.has(i)) {                                                  // 일시정지 뒤 재개 자리: 새 분석기 (재개 때와 같은 처리)
        this.distOff += this.o ? this.o.dist : 0; this.an = new Core.RideAnalyzer(FS); this.o = null; this.inclReset(false);
        if (this.vert.length > this.segs[this.segs.length - 1]) this.segs.push(this.vert.length);
      }
      this.onMeasure(rec.vert[i], R.hasLat ? rec.lat[i] : NaN, R.hasLon ? rec.lon[i] : NaN);
    }
  },
  /** back: 끝나면(또는 종료 버튼) 기록 화면으로 / false: 다른 화면으로 나가서 멈출 때 */
  endReplay(back) {
    const R = this.replay; if (!R) return;
    clearInterval(R.tm); this.replay = null;
    this.state = "idle"; this.phase = "run"; this.progress = 0; this.needDisturb = false; this.incl = null;
    this.unlockScreen(); this.res.reset(); this.stab.reset();
    home.render();
    if (back) { nav.go(0); detail.open(R.rec, "records"); }
  },
  get armed() {
    if (betaOver()) return false;
    if (this.state === "wait") return true;
    return this.mode === "auto" && this.state === "idle" && !this.needDisturb && nav.page === 1 && !nav.overlay;
  },
  on60(x, y, z) {
    if (this.state === "measure") {
      if (this.phase === "run") return this.onMeasure(x, y, z);
      if (this.phase === "calib") return this.onRecal(x, y, z);
      return;                                    // 일시정지 중에는 기록하지 않음
    }
    const jumps = this.stab.jumps;
    const r = this.stab.push(x, y, z);
    if (this.stab.jumps !== jumps) this.needDisturb = false;     // 한 번 움직였으면 다시 자동 시작 가능
    const p = this.armed ? r.progress : 0;
    if (Math.abs(p - this.progress) > 0.01) { this.progress = p; this.dirty = true; }
    if (this.armed && r.cal) this.begin(r.cal);
  },
  begin(cal) {
    this.state = "measure"; this.phase = "run"; this.cal = cal; this.progress = 0; report.see();
    this.segs = [0]; this.distOff = 0; this.g0 = cal.g || 0;
    this.abn = this.mode === "auto" && !this.replay ? new Core.AbnormalDetector(cal, FS) : null;
    this.an = new Core.RideAnalyzer(FS);
    this.vert = []; this.lat = []; this.lon = [];
    this.live = { acc: [], jerk: [], vibV: [], vibF: [], vibL: [], speed: [] };   // vibF: 앞뒤 흔들림 (둘째 수평축이 없으면 NaN)
    this.o = null; this.startedAt = Date.now(); this.newId();
    this.inclReset(true);
    if (!this.replay || !this.replay.pv) this.lockScreen();
    home.render();
  },
  onMeasure(x, y, z) {
    if (this.abn) { const why = this.abn.push(x, y, z); if (why) return this.stop("abnormal"); }
    const [v, l, h] = this.cal.project(x, y, z);
    this.vert.push(v); this.lat.push(l); this.lon.push(h);
    const o = this.an.push(v, l, h);   // h: 앞뒤 (흔들림 큐브, 2026-11-27)
    // 경사형 엘리베이터: 가감속마다 3축 방향을 보고 감지·경사각 변화 판단, 감지 뒤에는 앞뒤 축을 따로 잰다
    const ev = !this.replay || this.replay.tri ? this.idet.push(v, l, h, this.an.v) : null;   // 시뮬레이션: 앞뒤·좌우 축이 없는 기록은 경사형 감지를 하지 않는다
    if (ev) this.onIncl(ev);
    // 추정 경사각은 1초에 한 번 알약·게이지에 (2026-11-26 사용자 확정)
    if (this.incl && this.idet.est != null && this.vert.length % FS === 0) {
      const d = Math.round(this.idet.est);
      if (d !== this.incl.deg) { this.incl.theta = this.idet.est; this.incl.deg = d; const ip = $("#inclPill"); if (ip) ip.textContent = `경사 ${d}°`; }
    }
    if (this.incl && this.idet.u) { const b = this.idet.b, u = this.idet.u; this.of = this.cF.push((l - b[1]) * u[0] + (h - b[2]) * u[1]); this.ol = this.cL.push(-(l - b[1]) * u[1] + (h - b[2]) * u[0]); }
    const L = this.live;
    L.acc.push(o.acc); L.jerk.push(o.jerk); L.vibV.push(o.vibV); L.vibF.push(o.vibF); L.vibL.push(o.vibL); L.speed.push(o.speed);
    if (L.acc.length > LIVE_WIN * 2) for (const k in L) L[k].splice(0, LIVE_WIN);
    this.o = o;
    if (this.vert.length % 4 === 0) this.dirty = true;
    if (this.vert.length % (5 * FS) === 0) this.keepDraft();      // 앱이 갑자기 꺼져도 5초 안쪽만 잃게
  },
  /** 일시정지: 0.3초 이상 눌렀다 떼면 멈추고, 버튼을 누르기 시작한 때(at)의 0.2초 전까지만 남긴다 */
  pause(at) {
    if (this.state !== "measure" || this.phase !== "run") return;
    const s0 = this.segs[this.segs.length - 1];
    const from = at == null ? this.vert.length : Math.min(at, this.vert.length);
    const n = Math.max(s0, from - CUT), drop = this.vert.length - n;
    this.vert.length = n; this.lat.length = n; this.lon.length = n;
    for (const k in this.live) this.live[k].splice(Math.max(0, this.live[k].length - drop), drop);
    if (n === s0 && this.segs.length > 1) this.segs.pop();     // 재개하자마자 멈췄으면 빈 구간은 없앤다
    this.phase = "pause";
    this.unlockScreen();
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* 무시 */ }
    home.render();
  },
  /** 센서가 1초 넘게 끊겼다 이어짐(다른 앱에 다녀옴 등): 빠진 시간을 이어 붙이지 않고 일시정지한 뒤 알린다 (2026-12-27) */
  onGap(ms) {
    this.pause();
    const s = Math.round(ms / 1000);
    toast(`센서가 ${s < 60 ? `${s}초` : `${Math.round(s / 60)}분`} 동안 끊겨서 일시정지했어요.`, 5000);
  },
  /** 재던 것을 임시 저장 / 지우기 / 되살리기. 목록(meta)에는 넣지 않고 rides에 한 칸만 쓴다 (2026-12-27) */
  keepDraft() {
    if (this.state !== "measure" || this.replay || this.demo || !store.db || this.vert.length < FS) return;
    store.req("rides", "readwrite", s => s.put({ id: DRAFT, rec: this.recOf(this.vert.length) })).catch(() => {});
  },
  dropDraft() { if (store.db) store.req("rides", "readwrite", s => s.delete(DRAFT)).catch(() => {}); },
  async restoreDraft() {
    if (!store.db) return;
    try {
      const d = await store.get(DRAFT); if (!d) return;
      if (this.hasRide(d.rec) && !(await store.get(d.rec.id))) { await store.put(d.rec); records.render(); toast("지난번에 끝내지 못한 측정을 기록에 저장했어요.", 5000); }
      this.dropDraft();
    } catch (e) { /* 다음에 다시 */ }
  },
  /** 엘리베이터가 움직인 구간이 있는가 (가만히 둔 것은 되살리거나 묻지 않는다) */
  hasRide(rec) { try { return rec.vert.length >= FS && analysisOf(rec).m.speedMax >= 3; } catch (e) { return false; } },
  newId() { this.rid = `ride_${this.startedAt}_${Math.random().toString(36).slice(2, 6)}`; },
  /** 지금까지 잰 앞 n개로 저장할 기록을 만든다 */
  recOf(n) {
    const demo = !!this.demo, cut = a => Float32Array.from(a.slice(0, n)), segs = this.segs.filter(s => s < n);
    const rec = { id: this.rid, name: demo ? "데모 측정" : "", startedAt: this.startedAt, rate: FS, demo, vert: cut(this.vert), lat: cut(this.lat), lon: cut(this.lon), updatedAt: Date.now() };
    rec.g = demo ? 0 : this.g0;                    // 출발 전 멈춰 있을 때 잰 중력 크기 (속력 눈금 맞춤용)
    if (segs.length > 1) rec.segs = segs;
    return rec;
  },
  /** 리셋 (2026-11-25, 2026-11-26 언제나): 0.3초 이상 눌렀다 떼면, 지금까지 잰 것을 버리고 1초 보정 뒤 처음부터 다시 잰다 (경사형 판정도 처음부터) */
  reset() {
    if (this.state !== "measure" || this.phase !== "run") return;
    this.vert = []; this.lat = []; this.lon = []; this.segs = [0]; this.distOff = 0; this.inclReset(true);
    this.live = { acc: [], jerk: [], vibV: [], vibF: [], vibL: [], speed: [] };   // vibF: 앞뒤 흔들림 (둘째 수평축이 없으면 NaN)
    this.o = null; this.startedAt = Date.now(); this.newId(); this.dropDraft();
    this.phase = "calib"; this.rb = []; this.recalP = 0;     // 재개와 같은 0.5초 보정 → 새 분석기로 시작
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* 무시 */ }
    home.render();
    toast("처음부터 다시 측정해요.");
  },
  /** 측정 재개 버튼을 0.3초 이상 눌렀다 떼면: 0.5초 센서 보정 → 바로 재개 */
  recalibrate() {
    if (this.state !== "measure" || this.phase !== "pause") return;
    this.phase = "calib"; this.rb = []; this.recalP = 0;
    this.lockScreen();
    home.render();
  },
  onRecal(x, y, z) {
    const b = this.rb; b.push([x, y, z]);
    if (b.length >= 3) {     // 크게 움직이면(손에 든 상태) 보정을 처음부터
      const m0 = b[0], d = Math.hypot(x - m0[0], y - m0[1], z - m0[2]);
      if (d > Core.P.STABLE_JUMP * 3) { this.rb = [[x, y, z]]; }
    }
    this.recalP = this.rb.length / RECAL_N; this.dirty = true;
    if (this.rb.length < RECAL_N) return;
    const m = [0, 0, 0]; for (const p of this.rb) for (let i = 0; i < 3; i++) m[i] += p[i] / this.rb.length;
    this.cal = new Core.Calibration(m[0], m[1], m[2]);
    if (!this.vert.length) this.g0 = this.cal.g;     // 리셋 뒤 처음부터 다시 잴 때만 (재개는 첫 보정 값을 그대로)
    this.abn = this.mode === "auto" ? new Core.AbnormalDetector(this.cal, FS) : null;
    this.distOff += this.o ? this.o.dist : 0;
    this.an = new Core.RideAnalyzer(FS); this.o = null;
    this.inclReset(false);                       // 새 보정 = 새 수평 축: 앞뒤 방향은 다시 찾고, 경사각은 이어서 비교
    if (this.vert.length > this.segs[this.segs.length - 1]) this.segs.push(this.vert.length);
    this.phase = "run"; this.rb = null;
    home.render();
  },
  async stop(reason) {
    if (this.state !== "measure") { this.state = "idle"; this.progress = 0; home.render(); return; }
    const wasRun = this.phase === "run";
    this.state = "idle"; this.phase = "run"; this.needDisturb = true; this.progress = 0;
    this.unlockScreen();
    // 비정상 흔들림: 감지 0.2초 전까지 / 수동 모드에서 버튼으로 끝낼 때: 버튼을 누르며 생긴 흔들림을 빼려고 0.3초 전까지
    // 일시정지 중에 끝내면 이미 잘라 두었으니 더 자르지 않는다
    const cut = !wasRun ? 0 : reason === "abnormal" ? CUT : this.mode === "manual" ? CUT_MANUAL : 0;
    const n = Math.max(0, this.vert.length - cut);
    const rec = this.recOf(n); this.stopDemo();
    home.render();
    if (n < FS) { this.dropDraft(); toast("측정 시간이 너무 짧아 저장하지 않았어요."); return; }
    if (reason === "abnormal") { toast("비정상적인 흔들림이 감지되어 측정을 종료했어요.", 4200); try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* 무시 */ } }
    try { await store.put(rec); this.dropDraft(); } catch (e) { toast("기록을 저장하지 못했어요."); }
    records.render();
    detail.open(rec, "home");
  },
  async lockScreen() { try { if ("wakeLock" in navigator) this.wake = await navigator.wakeLock.request("screen"); } catch (e) { this.wake = null; } },
  unlockScreen() { try { this.wake && this.wake.release(); } catch (e) { /* 무시 */ } this.wake = null; },
  /** all: 새 측정(경사형 여부부터 다시) / 아니면 재개(경사각은 유지, 앞뒤 방향만 다시 찾기) */
  inclReset(all) {
    if (all) this.incl = null;
    this.idet = new Core.InclineDetector(FS, this.incl ? this.incl.theta : null);
    this.cF = new Core.AxisChannel(FS); this.cL = new Core.AxisChannel(FS, Core.P.LAT_HP); this.of = null; this.ol = null;
  },
  /** 경사형 감지 / 경사각 변화 (2026-11-26 사용자 확정): 반올림한 각도로 2도 이상 달라지면 변화 */
  onIncl(ev) {
    const t = Math.round(ev.theta);
    if (!this.incl) { this.incl = { theta: ev.theta, deg: t, msg: { kind: "detect", at: performance.now() } }; home.render(); }
    else if (ev.type === "change") {
      this.incl.msg = { kind: "change", from: Math.round(ev.from), to: t, at: performance.now() };
      this.incl.theta = ev.theta; this.incl.deg = t; home.inclMsg();
    }
    try { navigator.vibrate && navigator.vibrate(20); } catch (e) { /* 무시 */ }
  },
};

/* ════════════════════════════════════════════════════════════════
   홈
   ════════════════════════════════════════════════════════════════ */
const simClock = i => { const s = Math.floor(i / FS); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const home = {
  detail: false, layout: "",
  render() {
    document.querySelector(".app").classList.toggle("replaying", !!ctl.sim);
    if (relay()) return;                                              // 4:3 폴더블: 자세히 ↔ 간단히 배치 전환
    const st = ctl.state, measuring = st === "measure";
    const want = ML.on ? ML.want() : measuring ? (this.detail ? "live-detail" : ctl.incl ? "live-incl" : "live-simple") : "single";
    $("#livePill").hidden = !measuring || !!ctl.sim;                // 시뮬레이션에는 '측정 중' 표시를 뺀다
    const ip = $("#inclPill"); ip.hidden = !(measuring && ctl.incl); if (!ip.hidden) ip.textContent = `경사 ${ctl.incl.deg}°`;
    const held = measuring && ctl.phase !== "run";
    $("#livePill").classList.toggle("paused", held);
    if (want !== this.layout) {
      // 보정이 끝나 측정이 시작되면: 엘리베이터 문이 닫히고 사라진 뒤 게이지로 바꾼다
      if (this.layout === "single" && want !== "single" && this.lift && !this.leaving) {
        this.leaving = true;
        const sg = $("#homeBody .single"), lf = this.lift;
        if (sg) sg.classList.add("leaving");
        lf.style.setProperty("--o", 0);                                  // 보정 끝: 문이 다 닫힘
        setTimeout(() => lf.classList.add("gone"), 260);
        setTimeout(() => { this.leaving = false; this.lift = null; this.render(); }, 660);
        return;
      }
      if (this.leaving) return;
      this.layout = want; this.build(want);
    }
    $("#homeBody").classList.toggle("paused", held);
    this.updateSingle();
    this.renderActions();
    if (ML.on) ML.head();
    ctl.dirty = true;
  },
  build(kind) {
    const body = $("#homeBody"); charts.clear(body); body.innerHTML = "";
    bgFx.sync(); bgFx.pulseBlur();
    this.big = this.trip = this.lift = this.tris = null; this.liftOpen = false; clearTimeout(this.msgT); this.liveCharts = []; this.liveAt = {};
    if (ML.on && ML.build(body, kind)) return;                         // 최소 모드 라이트 (minlight.js)
    if (kind === "single") {
      // 측정 대기·안정화: 원형 게이지 없이 글자만 화면 한가운데에 (2026-11-25 사용자 요청)
      body.innerHTML = `<div class="single fade-in"><div class="cap-wrap" id="capWrap"><div class="lift" id="lift"><img src="assets/lift-frame.webp" alt=""><div class="clip"><img class="dl" src="assets/lift-leafL.webp" alt=""><img class="dr" src="assets/lift-leafR.webp" alt=""></div></div><div class="caption" id="cap"></div><div class="sub" id="capSub"></div><div id="capBtns" class="home-actions"></div></div></div>`;
      this.big = true; this.capDy = 0; this.lift = $("#lift");
      // 들어오면 문이 천천히 열리고, 그 뒤로는 보정 진행률만큼 닫힌다 (2026-11-26)
      this.lift.classList.add("slow");
      setTimeout(() => { if (this.lift) { this.liftOpen = true; this.updateSingle(); } }, 260);
      setTimeout(() => this.lift && this.lift.classList.remove("slow"), 900);
      requestAnimationFrame(() => this.centerCaption());
    } else if (kind === "live-incl") {
      // 경사형 (2026-11-26 사용자 확정): 게이지를 모두 지우고 직각삼각형 게이지 3개. 세로 화면은 위아래로, 가로 화면은 옆으로 나란히
      const wide = isWide(), flip = isFlip();
      // 2026-11-26: 경사형 게이지는 예전보다 1.3배 (화면에 다 들어가는 만큼까지)
      //  세로: 제목을 게이지 오른쪽 위 빈자리에 얹어 세로 공간을 아낀다 / 가로: 왼쪽 숫자를 앞 게이지의 빗변 옆 빈자리에 겹쳐 놓는다
      const old = wide ? clamp(Math.min(innerHeight - 300, (innerWidth - 220) / 3.9), 130, 300) : clamp((innerHeight - 60 - 70 - 110 - 3 * 76) / 3, 96, 170);
      const fit = wide ? Math.min((innerWidth - 60) / 3.97, innerHeight - 380) : Math.min((innerHeight - 250 - 3 * 34) / 3, innerWidth - 24 - 112 - 46);
      let size = flip ? Math.round(Math.max(60, Math.min((innerWidth - 56 - 8 - 28 - 28) / 3.97, innerHeight - 200))) : isLow() ? Math.round(clamp(Math.min((innerWidth - 110) / 3.97, innerHeight - 262), 76, 170)) : Math.round(Math.max(90, Math.min(old * 1.3, fit)));
      // 게이지 테마 (2026-12-26 사용자 요청): 세로 화면은 왼쪽 제목 칸 + 오른쪽 게이지 칸(side), 가로 화면은 일반 엘리베이터와 같은 크기·자리로 제목을 게이지 위에(top). 플립 커버는 원래대로
      const side = gt.on && !wide && !flip, top = gt.on && wide, cg = 10; let cw = 0;
      if (top) size = wideDial();
      else if (side) {
        const aw = Math.min(innerWidth - 44, 420);   // 제목 + 게이지가 쓸 너비
        size = Math.round(Math.max(90, Math.min(size, aw * .54))); cw = Math.round(Math.min(aw - cg - size, 180));
      }
      body.innerHTML = `<div class="incl ${wide || flip ? "row" : ""} ${side ? "side" : top ? "top" : ""}" style="--d:${size}px;--g:${size}px;--air:${wideAir(size)};--cw:${cw}px;--cg:${cg}px"><div class="incl-msg" id="inclMsg"><div class="glass"><h3></h3><p></p><span class="pill"></span></div></div>
        <div class="tris">${[["acc", "가감속도", "m/s²"], ["lat", "종합 흔들림", "gal"], ["spd", "속력", "m/min"]].map(([k, t, u], i) =>
          `<div class="item fade-in" style="animation-delay:${0.1 + i * 0.1}s"><div class="lbl">${t}</div><div class="g" id="tg-${k}"></div></div>`).join("")}</div></div>`;
      this.tris = {}; this.liveAt = {};
      const U = { acc: "m/s²", lat: "gal", spd: "m/min" };
      for (const k of ["acc", "lat", "spd"]) { const g = mkTri(k, size, U[k]); $(`#tg-${k}`).appendChild(g.el); k === "lat" ? g.vals(null, "0.0").level(0) : g.vals("0.00", "0.00").level(0); this.tris[k] = g; }
      this.tris.spd.vals("0.0", "0.0", "0.0");
      this.inclMsg();
      fitLbls(body); document.fonts && document.fonts.ready.then(() => fitLbls(body));
    } else if (kind === "live-simple") {
      const avail = innerHeight - 60 - 70 - 110 - 3 * 44;
      // 가로 화면: 세 게이지를 옆으로 나란히, 화면 높이에 맞춰 크게 / 플립 커버: 작은 정사각 화면에 나란히 / 폴더블 커버: 세로로 길어 더 크게
      // 낮은 화면(690 이하)은 게이지 이름을 줄여(CSS) 아래 버튼이 하단 바에 가리지 않게 (2026-12-24)
      const size = isFlip() ? Math.round(clamp(Math.min((innerWidth - 56 - 8 - 28 - 12) / 3, innerHeight - 160), 60, 130))
        : isWide() ? wideDial()
        : foldKind() === "cov" ? Math.round(clamp(Math.min((innerHeight - 244) / 3, innerWidth - 224), 90, 190))
        : foldKind() === "mid" ? Math.round(clamp((innerHeight - 254 - midLbl() * 3.36) / 3, 76, 176))
        : Math.round(clamp((avail - (innerHeight <= 690 ? -12 : 34)) / 3, 76, isFold() ? Math.min(innerWidth - 70, 250) : 176));
      body.innerHTML = `<div class="triple" style="--lt:${midLbl().toFixed(1)}px;--g:${size}px;--air:${wideAir(size)}">${[["acc", "가감속도"], ["lat", "종합 흔들림"], ["spd", "현재 속력"]].map(([k, t], i) =>
        `<div class="item fade-in" style="animation-delay:${i * 0.1}s"><div class="lbl">${t}</div><div id="tr-${k}"></div></div>`).join("")}</div>`;
      this.trip = {}; this.liveAt = {};
      for (const k of ["acc", "lat", "spd"]) { const s = mkSphere(k, size); $(`#tr-${k}`).appendChild(s.el); s.level(0); if (k === "lat") s.text("0.0", null, "gal"); this.trip[k] = s; }
      fitLbls(body);
    } else {
      const stats = `<div class="stat-row fade-in">
          <div class="stat glass"><div class="l">저크</div><div class="v" id="lvJ">0.00<small>m/s³</small></div></div>
          <div class="stat glass"><div class="l">상하 흔들림</div><div class="v" id="lvV">0.0<small>gal</small></div></div>
          <div class="stat glass"><div class="l">주행 거리</div><div class="v" id="lvD">0.0<small>m</small></div></div></div>`;
      const cc = (s, i) => `<div class="chart-card glass fade-in"${lowSpec.mid() ? ` style="animation-delay:${0.1 + i * 0.08}s"` : ""}><div class="h"><b>${s.title}</b><span>${s.unit}</span><em id="lv-${s.key}"></em></div><canvas class="chart" id="lc-${s.key}"></canvas></div>`;
      if (isPaged()) {
        // 플립 커버·눕힌 휴대폰: 지표 한 쪽 + 그래프 한 쪽에 하나씩, 가로로 넘겨 본다
        const pg = SERIES.map((s, i) => `<section class="fl-pg">${cc(s, i)}</section>`);
        body.innerHTML = `<div class="fl-strip" id="flStripH"><section class="fl-pg">${stats}</section>${pg.join("")}</div><div class="fl-dots" id="flDotsH">${"<i></i>".repeat(pg.length + 1)}</div>`;
        flipDots($("#flStripH"), $("#flDotsH"));
      } else body.innerHTML = `${stats}<div class="charts">${SERIES.map(cc).join("")}</div>`;
      this.liveCharts = SERIES.map(s => new Chart($(`#lc-${s.key}`), { values: [], rate: FS, color: ML.on ? ML.line() : serCol(s), half: s.half, dec: s.dec, unit: s.unit, window: LIVE_WIN }));
      // 화면 밖 그래프는 그리지 않는다
      if (this.liveIO) this.liveIO.disconnect();
      this.liveIO = new IntersectionObserver(es => es.forEach(e => { const ch = this.liveCharts.find(c => c.c === e.target); if (ch) ch.visible = e.isIntersecting; }));
      this.liveCharts.forEach(ch => this.liveIO.observe(ch.c));
    }
  },
  /** 경사형 알림: '경사형 엘리베이터네요.' 또는 '경사각이 변화했어요.' + 알약. 1초 뒤 사라진다 (2026-11-26 사용자 확정) */
  inclMsg() {
    if (ML.on) return ML.incline();
    const box = $("#inclMsg"), I = ctl.incl; if (!box || !I || !I.msg) return;
    $("#inclPill").textContent = `경사 ${I.deg}°`;                              // '측정 중' 옆 경사 알약은 계속 보인다 (2026-11-26)
    const left = 1000 - (performance.now() - I.msg.at);                          // 알림은 1초 (2026-11-26 사용자 확정)
    clearTimeout(this.msgT);
    if (left <= 0) { box.classList.add("hide"); return; }
    const ch = I.msg.kind === "change";
    box.querySelector("h3").textContent = ch ? "경사각이 변화했어요." : "경사형 엘리베이터네요.";
    box.querySelector("p").textContent = ch ? "" : "위아래와 함께 앞뒤로도 움직이고 있어요.";
    box.querySelector("p").hidden = ch;
    box.querySelector(".pill").textContent = ch ? `${I.msg.from}° → ${I.msg.to}°` : `경사 ${I.msg.to != null ? I.msg.to : I.deg}°`;
    box.classList.remove("hide");
    this.msgT = setTimeout(() => box.classList.add("hide"), left);
  },
  /** 대기 문구의 가운데를 화면 정가운데에 맞춘다 (위쪽 머리 높이만큼 내려가 있는 것을 끌어올림) */
  centerCaption() {
    const w = $("#capWrap"), c = $("#cap"); if (!w || !c || !w.offsetParent) return;
    const prev = this.capDy || 0, r = c.getBoundingClientRect(), pt = ($("#pHome") || w).getBoundingClientRect().top;   // 페이지 윗단 기준: 플립은 페이지가 세로로 넘어가는 중에도 위치가 어긋나지 않게 (0.13.22)
    const dy = Math.round((isLow() ? Math.min(innerHeight / 2, innerHeight - 181) : innerHeight / 2) - ((r.top - pt + r.height / 2) / ask.view - prev));
    if (dy !== prev) { this.capDy = dy; w.style.transform = `translateY(${dy}px)`; }
  },
  updateSingle(tick) {   // tick: 센서 갱신에서 부름 → 글자가 그대로면 위치 다시 재지 않음 (2026-12-01)
    if (!this.big) return;
    const cap = $("#cap"), sub = $("#capSub"), btns = $("#capBtns");
    const settling = ctl.progress > 0.04;
    if (this.lift && this.liftOpen) this.lift.style.setProperty("--o", (1 - clamp(ctl.progress, 0, 1)).toFixed(3));
    const over = betaOver(), capT = over ? "베타가 끝났어요" : settling ? "이제 측정을 시작할게요" : "측정 대기 중이에요", same = cap.textContent === capT;
    if (!same) cap.textContent = capT;
    let subT = "", bt = "";
    if (over) { subT = "새 측정은 할 수 없지만, 기록은 보고 내보낼 수 있어요."; bt = `<button class="pill-btn primary" id="bBack">기록 백업하기</button>`; }
    else if (ctl.sensorOk === false && !ctl.demo) { subT = "이 화면에서는 휴대폰 동작 센서를 쓸 수 없어요."; bt = `<button class="pill-btn" id="bDemo">${ICON.play}데모로 보기</button>`; }
    else if (ctl.mode === "manual" && ctl.state === "idle") { bt = `<button class="pill-btn primary" id="bStart">${ICON.play}측정 시작</button>`; }
    else if (ctl.mode === "manual" && ctl.state === "wait" && !settling) subT = "휴대폰이 0.5초 동안 안정되면 측정을 시작해요.";
    else if (ctl.needDisturb && ctl.mode === "auto") subT = "휴대폰을 다시 내려놓으면 새 측정을 시작해요.";
    let ch = !same;
    if (sub.textContent !== subT) { sub.textContent = subT; ch = true; }
    if (btns.dataset.k !== bt) { ch = true;
      btns.dataset.k = bt; btns.innerHTML = bt;
      const bk = $("#bBack"); if (bk) bk.onclick = () => betaNote.go();
      const bd = $("#bDemo"); if (bd) bd.onclick = () => ctl.startDemo();
      const bs = $("#bStart"); if (bs) bs.onclick = () => { if (ctl.sensorOk === false && !ctl.demo) return; ctl.state = "wait"; ctl.stab.reset(); home.render(); };
    }
    if (ch || !tick) this.centerCaption();
  },
  renderActions() {
    const BI = n => (!ML.on && gt.on && GT.btn(gt.id, n)) || ICON[n];
    const measuring = ctl.state === "measure", ph = measuring ? ctl.phase : "";
    const rp = ctl.sim, k = `${ctl.state}|${this.detail}|${ctl.mode}|${ph}|${rp ? "r" : ""}|${isWide()}|${gt.on ? gt.id : ""}`;
    const box = $("#homeActions"); if (box.dataset.k === k) return; box.dataset.k = k;
    const tog = !measuring ? "" : `<button class="tog-text ${this.detail ? "up" : ""}" id="bTog">${ICON.chev}${this.detail ? "접을래요" : "자세히 볼래요"}</button>`;   // 화살표 + 글자만 (2026-11-25)
    const end = ctl.mode === "auto" ? "즉시 정지" : "측정 종료", sq = rp || (ph === "run" && !isWide());   // 버튼이 네 개인 좁은 화면에서는 정지를 둥근 아이콘으로 (2026-12-24)
    const stop = !measuring ? "" : `<button class="pill-btn danger${sq ? " sq" : ""}" id="bStop" aria-label="${rp ? "시뮬레이션 정지" : end}">${BI("stop")}${sq ? "" : end}</button>`;
    const cancel = !measuring && ctl.state === "wait" ? `<button class="pill-btn" id="bCancel">취소</button>` : "";
    if (ML.on) {
      box.innerHTML = ML.actions(ph, rp);
      if ($("#bResume") && ph === "pause") this.bindHold($("#bResume"), () => ctl.recalibrate(), () => toast("0.3초 이상 길게 눌렀다 떼 주세요."));
    } else if (measuring && ph !== "run") {
      // 일시정지 → 측정 재개 (0.3초 이상 길게 눌렀다 떼기)
      const calib = ph === "calib";
      box.innerHTML = `<div class="pause-note glass" id="pNote">${calib ? "센서를 보정하고 있어요.<br>휴대폰을 그대로 두세요."
          : "측정 재개 버튼을 <b>0.3초 이상</b> 길게 눌렀다 떼면<br>1초간 센서를 보정하고 바로 이어서 측정해요."}</div>
        <div class="toggle-wrap act-row"><span class="act-grp"><button class="pill-btn primary hold ${calib ? "calib" : ""}" id="bResume" ${calib ? "disabled" : ""}><i class="fill"></i>${ICON.play}<span>${calib ? "보정 중" : "측정 재개"}</span></button>${stop}</span></div>`;
      if (!calib) this.bindHold($("#bResume"), () => ctl.recalibrate(), () => {
        const n = $("#pNote"); n.classList.remove("nudge"); void n.offsetWidth; n.classList.add("nudge"); });
    } else {
      const pause = !measuring || rp ? "" : `<button class="pill-btn round hold" id="bPause" aria-label="일시정지 (0.3초 이상 길게 누르기)" title="0.3초 이상 길게 눌렀다 떼면 일시정지"><i class="fill"></i>${BI("pause")}</button>`;
      const reset = !measuring || rp ? "" : `<button class="pill-btn round hold" id="bReset" aria-label="리셋 (0.3초 이상 누르고 떼기)" title="0.3초 이상 누르고 떼면 리셋"><i class="fill"></i>${BI("reset")}</button>`;
      box.innerHTML = `<div class="toggle-wrap act-row">${tog}${measuring ? `<span class="act-grp">${reset}${pause}${stop}</span>` : cancel}</div>`;
    }
    if ($("#bTog")) $("#bTog").onclick = () => { this.detail = !this.detail; this.render(); unstick($("#pHome")); };
    if (rp) {                                                    // 시뮬레이션: 정지만 (일시정지·리셋은 타임라인으로 대신)
      if ($("#bStop")) $("#bStop").onclick = () => ctl.endReplay(true);
    } else if ($("#bPause")) {
      // 누르기 시작한 순간의 위치를 기억해 두었다가, 그 0.2초 전까지만 남긴다
      let at = null;
      this.bindHold($("#bPause"), () => ctl.pause(at), () => toast("0.3초 이상 길게 눌렀다 떼 주세요."),
        () => { at = ctl.vert ? ctl.vert.length : null; });
    }
    if (!rp && $("#bReset")) this.bindHold($("#bReset"),
      () => ctl.reset(),   // 2026-11-26: 리셋은 언제나 (예전: 엘리베이터가 서 있을 때만). 경사형 게이지도 일반 게이지로 돌아간다
      () => toast("0.3초 이상 누르고 떼면 리셋돼요."));
    if (!rp && $("#bStop")) $("#bStop").onclick = () => ctl.stop("manual");
    if ($("#bCancel")) $("#bCancel").onclick = () => { ctl.state = "idle"; ctl.progress = 0; ctl.stopDemo(); home.render(); };
  },
  /** 길게 누르기: 0.3초가 차오르는 동안 버튼이 채워지고, 다 차면 손을 뗄 때 보정 시작 */
  bindHold(b, onDone, onShort, onDown) {
    let t0 = 0, tm = null;
    const reset = () => { t0 = 0; clearTimeout(tm); b.classList.remove("holding", "ready"); };
    b.addEventListener("pointerdown", e => {
      e.preventDefault(); t0 = performance.now(); b.classList.add("holding"); if (onDown) onDown();
      tm = setTimeout(() => { b.classList.add("ready"); try { navigator.vibrate && navigator.vibrate(15); } catch (er) { /* 무시 */ } }, HOLD_MS);
      try { b.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
    });
    b.addEventListener("pointerup", () => {
      if (!t0) return; const dt = performance.now() - t0; reset();
      if (dt >= HOLD_MS) onDone(); else if (onShort) onShort();
    });
    b.addEventListener("pointercancel", reset);
    b.addEventListener("contextmenu", e => e.preventDefault());
  },
  tick() {
    if (!ctl.dirty) return; ctl.dirty = false;
    if (ML.on && ML.tick()) return;
    if (ctl.state !== "measure") { if (this.big) this.updateSingle(true); return; }
    const o = ctl.o, sec = ctl.vert.length / FS;
    const lbl = ctl.phase === "pause" ? "일시정지" : ctl.phase === "calib" ? "보정 중" : "측정 중";
    const lt = $("#liveTime"), ltT = `${lbl} ${Math.floor(sec / 60)}:${p2(Math.floor(sec % 60))}`; if (lt.textContent !== ltT) lt.textContent = ltT;
    if (ctl.phase === "calib") { const b = $("#bResume"); if (b) b.style.setProperty("--p", clamp(ctl.recalP || 0, 0, 1)); }
    if (!o) return;
    // 실시간 숫자 표시 주기 (2026-11-25 사용자 확정): 가감속 1초에 15번, 속력 1초에 30번, 흔들림(큐브) 1초에 8번 (2026-11-30)
    const now = performance.now(), due = k => { const lt = this.liveAt || (this.liveAt = {}); if (lt[k] != null && now - lt[k] < (k === "chart" && lowSpec.flat() ? 50 : LIVE_MS[k])) return false; lt[k] = now; return true; };
    if (this.tris) {
      // 경사형: 왼쪽 변 = 수직, 아래 변 = 앞뒤 (흔들림만: 왼쪽 = 앞뒤, 아래 = 좌우). 물 높이 = 경사 방향(합친) 값 / 범례 (가감속 0.6 m/s², 흔들림 20 gal, 속력 90 m/min)
      const I = ctl.incl, rad = I.theta * Math.PI / 180, cot = 1 / Math.tan(rad), sn = Math.sin(rad), f = ctl.of, T = this.tris;
      if (due("acc")) { const av = Math.abs(o.acc), af = f ? Math.abs(f.acc) : av * cot; T.acc.vals(av.toFixed(2), af.toFixed(2)).level(Math.hypot(av, af) / LEGEND_INC.acc); }
      if (due("lat")) { const v = vibAvg(o.ppV, f ? f.pp : NaN, ctl.ol ? ctl.ol.pp : NaN); T.lat.vals(null, vibStr(v)).level(vibLv(v, LEGEND_INC.vib)); }   // 종합 흔들림 (상하·앞뒤·좌우 평균, 2026-12-07)
      if (due("spd")) { const sv = Math.abs(o.speed); T.spd.vals(sv.toFixed(1), (sv * cot).toFixed(1), (sv / sn).toFixed(1)).level(sv / sn / LEGEND_INC.spd); }
    } else if (this.trip) {
      if (due("acc")) this.trip.acc.level(Math.abs(o.acc) / LEGEND.acc).text(Math.abs(o.acc).toFixed(2), null, "m/s²");
      if (due("lat")) { const v = vibAvg(o.ppV, o.ppF, o.ppL); this.trip.lat.level(vibLv(v, LEGEND.vib)).text(vibStr(v), null, "gal"); }   // 종합 흔들림 (상하·앞뒤·좌우 평균, 2026-12-07)
      if (due("spd")) this.trip.spd.level(Math.abs(o.speed) / LEGEND.spd).text(Math.abs(o.speed).toFixed(1), null, "m/min");
    } else if (this.liveCharts.length) {
      $("#lvJ").innerHTML = `${Math.abs(o.jerk).toFixed(2)}<small>m/s³</small>`;
      $("#lvV").innerHTML = `${o.ppV.toFixed(1)}<small>gal</small>`;
      $("#lvD").innerHTML = `${(ctl.distOff + o.dist).toFixed(1)}<small>m</small>`;
      const n = ctl.live.acc.length, take = Math.min(n, LIVE_WIN), off = Math.max(0, ctl.vert.length - take) / FS;
      // 실시간 그래프 (2026-11-26 최적화): 1초에 30번까지만, 화면에 보이는 그래프만 다시 그린다 (예전: 5개 모두 매 프레임 → 느린 폰에서 21프레임)
      const redraw = due("chart");
      SERIES.forEach((s, i) => {
        const arr = ctl.live[s.key], ch = this.liveCharts[i];
        if (redraw && ch.visible !== false) ch.setValues(arr.slice(arr.length - take), off);
        const k = s.key === "acc" ? "acc" : s.key === "speed" ? "spd" : s.key === "vibL" ? "lat" : null;
        if (k && !due("d" + k)) return;
        const cur = arr[arr.length - 1]; $(`#lv-${s.key}`).textContent = cur == null ? "" : signed(s.key === "speed" ? cur : cur, s.dec);
      });
    }
  },
};

/* ════════════════════════════════════════════════════════════════
   기록 관리
   ════════════════════════════════════════════════════════════════ */
/* ───────── 기록 검색 (2026-11-25) ─────────
   한 글자(숫자)만 넣어도 바로 찾는다. 대소문자 무시, 한글 초성(ㅂㄱ → 본관), 입력 중인 글자(보 → 본, 간 → 가나)도 맞춘다.
   찾는 곳: 기록 이름, 측정 날짜, 내보낼 파일 이름, 가져온 원래 파일 이름 */
const finder = {
  CHO: "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ",
  JONG2CHO: ["", "ㄱ", "ㄲ", "", "ㄴ", "", "", "ㄷ", "ㄹ", "", "", "", "", "", "", "", "ㅁ", "ㅂ", "", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"],
  syl(c) { const k = c.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? { cho: (k / 588) | 0, jung: ((k % 588) / 28) | 0, jong: k % 28 } : null; },
  /** 글자 하나 비교. last: 검색어의 마지막 글자(아직 입력 중일 수 있음), next: 대상의 다음 글자 */
  same(q, t, last, next) {
    if (q === t) return true;
    const qi = this.CHO.indexOf(q), ts = this.syl(t);
    if (qi >= 0) return !!ts && ts.cho === qi;                     // 초성만: ㅂ → 본
    if (!last) return false;
    const qs = this.syl(q);
    if (!qs || !ts || qs.cho !== ts.cho || qs.jung !== ts.jung) return false;
    if (!qs.jong) return true;                                     // 보 → 본
    const nx = next && this.syl(next);                             // 간 → 가나 (받침이 다음 글자 초성으로 넘어가는 중)
    return !ts.jong && !!nx && this.CHO[nx.cho] === this.JONG2CHO[qs.jong];
  },
  /** 맞는 곳의 [시작, 끝] 또는 null */
  find(q, text) {
    const t = String(text || "").toLowerCase(), n = q.length;
    for (let i = 0; i + n <= t.length; i++) {
      let ok = true;
      for (let j = 0; j < n && ok; j++) ok = this.same(q[j], t[i + j], j === n - 1, t[i + j + 1]);
      if (ok) return [i, i + n];
    }
    return null;
  },
  mark(text, hit) { return hit ? esc(text.slice(0, hit[0])) + "<mark>" + esc(text.slice(hit[0], hit[1])) + "</mark>" + esc(text.slice(hit[1])) : esc(text); },
};

const records = {
  selecting: false, sel: new Set(), items: [], all: [], anchor: null,   
  searching: false, q: "",
  /** 저장소에서 다시 읽고 그린다 */
  async render() {
    if (ask.on) this.all = ask.recs; else try { this.all = await store.list(); } catch (e) { this.all = []; }
    this.draw(true);
  },
  hayOf(m) { return [m.name || fmtDate(m.startedAt), m.name ? fmtDate(m.startedAt) : "", fileNameOf(m), m.src && m.src.name].filter(Boolean); },
  /** 검색어로 거른 목록을 그린다 (anim: 카드가 차례로 나타나는 효과) */
  draw(anim) {
    const list = $("#recList"), q = this.searching ? this.q.trim().toLowerCase() : "";
    this.items = q ? this.all.filter(m => this.hayOf(m).some(h => finder.find(q, h))) : this.all;
    $("#btnPick").hidden = !this.all.length;
    if (ML.on) ML.recHead();
    if (!this.all.length) {
      this._key = ""; list.innerHTML = `<div class="empty">아직 측정 기록이 없어요.<br>홈에서 휴대폰을 내려놓으면 측정이 시작돼요.</div>`;
      return;
    }
    if (!this.items.length) {
      this._key = ""; list.innerHTML = `<div class="empty">‘${esc(this.q.trim())}’ 검색 결과가 없어요.</div>`;
      return;
    }
    list.classList.toggle("selecting", !!this.selecting);
    const html = ML.on ? this.items.map((m, k) => ML.row(m, k, q)).join("") : this.items.map((m, k) => {
      const lv = (v, key) => (v > 0 ? clamp(v / LEGEND[key], 0.06, 1) : 0) * 100;
      const lat = m.latP98 == null ? "—" : m.latP98.toFixed(1);
      const fitMini = t => (t.length >= 6 ? ' style="font-size:10.5px"' : t.length === 5 ? ' style="font-size:12px"' : "");   // 239.6처럼 긴 숫자는 원 안에 들어가게 줄임
      return `<article class="rec-card glass ${this.sel.has(m.id) ? "sel" : ""} ${this.anchor === k ? "anchor" : ""}" data-id="${esc(m.id)}" data-k="${k}" tabindex="0">
        <div class="rc-head"><span class="check"></span>
          <div class="t"><div class="rc-name"><span class="nm">${q ? finder.mark(m.name || fmtDate(m.startedAt), finder.find(q, m.name || fmtDate(m.startedAt))) : esc(m.name || dateShort(m.startedAt))}</span></div>
          <div class="rc-date">${m.name ? (q ? finder.mark(fmtDate(m.startedAt), finder.find(q, fmtDate(m.startedAt))) : dateShort(m.startedAt)) + " · " : ""}${fmtDur(m.duration)}${m.demo ? " · 데모" : m.imported ? " · 가져옴" : ""}</div></div></div>
        <div class="rc-body"><div class="minis">${gt.on ? (m.incl ? (() => {
          const I = m.incl, fl = I.lat;
          return tgMini("t", "acc", Math.max(I.accMax, I.decMax) / LEGEND_INC.acc, Math.max(I.accMax, I.decMax).toFixed(2), "m/s²") + tgMini("t", "lat", fl == null ? 0 : fl / LEGEND_INC.vib, fl == null ? "—" : fl.toFixed(1), "gal") + tgMini("t", "spd", I.speedMax / LEGEND_INC.spd, I.speedMax.toFixed(1), "m/min");
        })() : tgMini("c", "acc", lv(m.accPeak, "acc") / 100, Math.max(m.accMax ?? m.accPeak, m.decMax ?? m.accPeak).toFixed(2), "m/s²") + tgMini("c", "lat", m.latP98 == null ? 0 : lv(m.latP98, "vib") / 100, lat, "gal") + tgMini("c", "spd", lv(m.speedMax, "spd") / 100, m.speedMax.toFixed(1), "m/min")) : m.incl ? (() => {
          const I = m.incl, fl = I.lat, ft = fl == null ? "—" : fl.toFixed(1), st = I.speedMax.toFixed(1);
          return triMini("acc", Math.max(I.accMax, I.decMax) / LEGEND_INC.acc, `<span class="ms two"><b>${I.accMax.toFixed(2)}</b><b>${I.decMax.toFixed(2)}</b><i>m/s²</i></span>`)
            + triMini("lat", fl == null ? 0 : fl / LEGEND_INC.vib, `<span class="ms"><b${fitMini(ft)}>${ft}</b><i>${fl == null ? "" : "gal"}</i></span>`)
            + triMini("spd", I.speedMax / LEGEND_INC.spd, `<span class="ms"><b${fitMini(st)}>${st}</b><i>m/min</i></span>`);
        })() : `
          <div class="mini k-acc" style="--lv:${lv(m.accPeak, "acc")}%"><span class="ms two"><b>${(m.accMax ?? m.accPeak).toFixed(2)}</b><b>${(m.decMax ?? m.accPeak).toFixed(2)}</b><i>m/s²</i></span></div>
          <div class="mini k-lat" style="--lv:${m.latP98 == null ? 0 : lv(m.latP98, "vib")}%"><span class="ms"><b${fitMini(lat)}>${lat}</b><i>${m.latP98 == null ? "" : "gal"}</i></span></div>
          <div class="mini k-spd" style="--lv:${lv(m.speedMax, "spd")}%"><span class="ms"><b${fitMini(m.speedMax.toFixed(1))}>${m.speedMax.toFixed(1)}</b><i>m/min</i></span></div>`}</div>
          <div class="rc-line">${esc(firstSentence(m.overall))}</div></div></article>`;
    }).join("");
    const key = html.replace(/(gw|s|m)?(tm|tg)\d+/g, "#");   // 게이지마다 매번 새로 붙는 번호는 비교에서 뺀다
    if (key === this._key && list.firstElementChild) return;   // 같은 내용이면 다시 그리지 않는다: 탭을 오갈 때 삼각형 게이지 이미지가 다시 불러와져 깜빡이던 문제 (0.13.22)
    this._key = key; list.innerHTML = html; if (gt.on) tgLazy.scan(list);
    if (anim) stagger(list, 12);
    list.querySelectorAll(".rec-card").forEach(card => {
      const id = card.dataset.id, k = +card.dataset.k;
      // 길게 누르기(마우스는 오른쪽 클릭): 그 기록의 메뉴
      let timer = 0, held = false, sx = 0, sy = 0, pid = 0;
      const cancel = () => { clearTimeout(timer); timer = 0; };
      const hold = () => {
        cancel(); if (this.selecting || held) return;
        held = true;
        $("#pager").dispatchEvent(new PointerEvent("pointercancel", { pointerId: pid }));   // 누른 채 옆으로 밀어도 화면이 따라 넘어가지 않게
        if (navigator.vibrate) navigator.vibrate(15);
        this.holdMenu(id);
      };
      card.onpointerdown = e => {
        held = false; cancel(); pid = e.pointerId; sx = e.clientX; sy = e.clientY;
        if (this.selecting || e.button > 0) return;
        timer = setTimeout(hold, 500);
      };
      card.onpointermove = e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); };
      card.onpointerup = card.onpointercancel = card.onpointerleave = cancel;
      card.oncontextmenu = e => { e.preventDefault(); if ($("#dlgBack").hidden) { held = false; hold(); } };
      card.onclick = async e => {
        if (held) { held = false; return; }
        if (this.selecting) { this.pick(k); return; }
        const rec = await store.get(id); if (rec) detail.open(rec, "records");
      };
      card.onkeydown = e => { if (e.key === "Enter") { held = false; card.click(); } };
    });
  },
  holdMenu(id) { const m = this.items.find(x => x.id === id); if (m) this.menu(m); },
  /** 기록 하나의 메뉴: 목록에서 길게 누를 때와 기록 화면의 ⋯ 이 같은 창을 쓴다 (2026-12-24) */
  menu(m, del = () => this.deleteOne(m.id)) {
    const row = (id, ic, t, cls = "") => `<button id="${id}" class="${cls}">${ICON[ic]}${t}</button>`;
    dialog(ML.on ? ML.holdHtml(m) : `<h3>${esc(m.name || dateShort(m.startedAt))}</h3><div class="dlg-menu">${row("hExp", "out", "내보내기")}${row("hRen", "edit", "이름 변경")}${row("hDel", "del", "삭제", "del")}</div><div class="acts"><button id="hC">닫기</button></div>`, (b, close) => {
      const on = (q, f) => { b.querySelector(q).onclick = () => { close(); f(); }; };
      on("#hC", () => {}); on("#hRen", () => this.renameDlg(m.id, m.name)); on("#hExp", () => this.exportOne(m.id)); on("#hDel", del);
      // 손을 떼면서 생기는 클릭에 바로 닫히지 않게: 바깥에서 새로 누른 때만 닫는다
      const back = $("#dlgBack"); let down = false;
      back.onpointerdown = e => { down = e.target === back; };
      back.onclick = e => { if (down && e.target === back) close(); };
    });
  },
  async exportOne(id) {
    if (isNative()) return saveNative([id]);
    const rec = await store.get(id); if (!rec) return;
    if (await saveFile(fileNameOf(rec), Core.exportCsv(rec, analysisOf(rec)))) toast("파일을 내보냈어요.");
  },
  async deleteOne(id) {
    if (!(await confirmDlg("이 기록을 삭제할까요?", "삭제한 기록은 되돌릴 수 없어요.", "삭제", "취소", true))) return;
    await store.del(id);
    await this.render();
    toast("기록을 삭제했어요.");
  },
  /** 검색 열기: 제목줄이 검색창으로 바뀐다 (뒤로 가기로 닫힘) */
  openSearch() {
    if (this.searching) { $("#recQ").focus(); return; }
    this.searching = true; this.q = "";
    $("#recQ").value = ""; $("#recTop").classList.add("searching"); $("#recQClear").hidden = true;
    $("#recQ").focus();
    nav.push("search");
    this.draw(false);
  },
  closeSearch() {
    if (!this.searching) return;
    this.searching = false; this.q = "";
    $("#recTop").classList.remove("searching"); $("#recQ").blur();
    this.draw(false);
  },
  onQuery(v) {
    this.q = v; $("#recQClear").hidden = !v;
    this.sel.clear(); this.anchor = null;
    this.draw(false);
    if (this.selecting) this.renderBar();
  },
  /** 범위 선택: 시작 기록과 끝 기록을 차례로 누르면 그 사이가 모두 선택(이미 모두 선택돼 있으면 해제) */
  pick(k) {
    if (ML.on) { const id = this.items[k].id; if (!this.sel.delete(id)) this.sel.add(id); this.paint(); this.renderBar(); return; }   // 라이트: 하나씩 고른다
    if (this.anchor === null) { this.anchor = k; this.paint(); this.renderBar(); return; }
    const a = Math.min(this.anchor, k), b = Math.max(this.anchor, k);
    const ids = this.items.slice(a, b + 1).map(m => m.id);
    const allOn = ids.every(id => this.sel.has(id));
    ids.forEach(id => (allOn ? this.sel.delete(id) : this.sel.add(id)));
    this.anchor = null; this.paint(); this.renderBar();
  },
  paint() {
    $("#recList").querySelectorAll(".rec-card").forEach(c => {
      c.classList.toggle("sel", this.sel.has(c.dataset.id));
      c.classList.toggle("anchor", this.anchor === +c.dataset.k);
    });
  },
  renderBar() {
    let bar = $("#selBar");
    document.body.classList.toggle("selecting", !!this.selecting);
    if (!this.selecting) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement("div"); bar.id = "selBar"; bar.className = "select-bar"; document.body.appendChild(bar); }
    if (ML.on) return ML.selBar(bar);
    const n = this.sel.size, all = n && n === this.items.length;
    bar.innerHTML = `<div class="sb-hint">${this.anchor !== null ? "끝 기록을 눌러 주세요" : n ? `${n}개를 골랐어요` : "시작할 기록과 끝 기록을 차례로 눌러 고르세요"}</div><div class="sb-row">
      <button class="pill-btn" id="sbAll">${all ? "선택 해제" : "모두 선택"}</button>
      <button class="pill-btn danger" id="sbDel" ${n ? "" : "disabled"}>삭제</button>
      <button class="pill-btn primary" id="sbExp" ${n ? "" : "disabled"}>내보내기</button></div>`;
    $("#sbAll").onclick = () => { if (all) this.sel.clear(); else this.items.forEach(m => this.sel.add(m.id)); this.anchor = null; this.paint(); this.renderBar(); };
    $("#sbDel").onclick = () => this.deleteSelected(); $("#sbExp").onclick = () => this.exportSelected();
  },
  /** '선택' ↔ '완료' */
  toggleSelect() { if (this.selecting) return nav.back(); this.setSelecting(true); nav.push("select"); },
  /** 화면만 바꾼다 (뒤로 가기 기록은 nav가 관리) */
  setSelecting(on) {
    this.selecting = on; this.sel.clear(); this.anchor = null;
    $("#recList").classList.toggle("selecting", on); document.body.classList.toggle("rec-selecting", on);
    $("#btnPick").textContent = on ? "완료" : "선택";
    this.paint(); this.renderBar();
  },
  async exportSelected() {
    const ids = this.items.filter(m => this.sel.has(m.id)).map(m => m.id); let ok = 0;
    if (isNative()) { if (await saveNative(ids)) nav.back(); return; }   // 앱: 저장 위치를 한 번만 묻는다. 취소하면 고른 기록이 그대로 남는다
    for (const id of ids) {
      const rec = await store.get(id); if (!rec) continue;
      const csv = Core.exportCsv(rec, analysisOf(rec));
      if (await saveFile(fileNameOf(rec), csv)) ok++;
      await sleep(350);
    }
    nav.back();
    if (ok) toast(`${ok}개 파일을 내보냈어요.`);
  },
  async deleteSelected() {
    const ids = [...this.sel];
    if (!(await confirmDlg(`${ids.length}개 기록을 삭제할까요?`, "삭제한 기록은 되돌릴 수 없어요.", "삭제", "취소", true))) return;
    for (const id of ids) await store.del(id);
    nav.back();
    await this.render();
    toast(`${ids.length}개 기록을 삭제했어요.`);
  },
  renameDlg(id, current) {
    dialog(`<h3>기록 이름</h3><p>내보내는 파일 이름으로도 쓰여요.</p><input id="nmI" maxlength="40" placeholder="예: 본관 3호기 상행" value="${esc(current || "")}">
      <div class="acts"><button id="dC">취소</button><button class="solid" id="dS">저장</button></div>`, (b, close) => {
      const save = async () => {
        const name = b.querySelector("#nmI").value.trim(); close();
        await store.rename(id, name);
        if (detail.rec && detail.rec.id === id) { detail.rec.name = name; detail.renderHead(); }
        this.render();
      };
      b.querySelector("#dC").onclick = close; b.querySelector("#dS").onclick = save;
      b.querySelector("#nmI").onkeydown = e => { if (e.key === "Enter") save(); };
    });
  },
  async importFiles(files) {
    if (!files.length) return;
    if (betaOver()) { toast("베타가 끝나서 파일을 가져올 수 없어요."); return; }
    if (!(await confirmDlg(`${files.length}개 파일을 가져올까요?`, ""))) return;
    let ok = 0, same = 0; const bad = [], notRide = [];
    const have = new Set((await store.list()).map(m => m.srcKey).filter(Boolean));
    for (const f of files) {
      try {
        const srcKey = await fileKey(f.name, f.size);               // 이름과 용량이 모두 같으면 같은 파일 (2026-11-25)
        if (have.has(srcKey)) { same++; continue; }
        const buf = await f.arrayBuffer();
        let text; try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { text = new TextDecoder("euc-kr").decode(buf); }
        const isTxt = /\.txt$/i.test(f.name);
        const imp = isTxt ? Core.importTxt(text) : Core.importCsv(text);
        const name = f.name.replace(/\.(csv|txt)$/i, "");
        const startedAt = imp.startedAt || f.lastModified || Date.now();
        const rec = { id: `ride_${startedAt}_${Math.random().toString(36).slice(2, 7)}`, name, startedAt, rate: imp.rate, imported: true,
          vert: imp.vert, lat: imp.lat, ...(imp.lon ? { lon: imp.lon } : {}), ...(imp.g ? { g: imp.g } : {}), updatedAt: Date.now(), src: { name: f.name, size: f.size }, srcKey };
        if (imp.segs) rec.segs = imp.segs;
        if (imp.zOnly) rec.zOnly = true;
        await store.put(rec); have.add(srcKey); ok++;
      } catch (e) { (e && e.code === Core.TXT_BAD ? notRide : bad).push(f.name); }
    }
    await this.render();
    if (notRide.length) {
      // 형식이 다른 .txt: 팝업으로 알린다
      dialog(`<h3>승차감 기록이 아닌 것 같아요.</h3><p>${esc(notRide.slice(0, 3).join(", "))}${notRide.length > 3 ? ` 외 ${notRide.length - 3}개` : ""}</p>
        <div class="acts"><button class="solid" id="dOk">확인</button></div>`, (b, close) => { b.querySelector("#dOk").onclick = close; });
    }
    if (same && !ok && !bad.length) toast(`이미 있는 파일이에요 (${same}개).`, 3600);
    else if (same) toast(`${ok}개를 가져왔어요. ${same}개는 이미 있는 파일이라 건너뛰었어요.`, 4200);
    else if (ok || bad.length) toast(bad.length ? `${ok}개를 가져왔어요. ${bad.length}개는 형식이 맞지 않았어요: ${bad.slice(0, 2).join(", ")}${bad.length > 2 ? " 외" : ""}` : `${ok}개 파일을 가져왔어요.`, 4500);
  },
};

function fileNameOf(rec) {
  const d = new Date(rec.startedAt);
  const base = (rec.name || "").trim() || `elMotion_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  return base.replace(/[\\/:*?"<>|]/g, "_") + ".csv";
}
let downloads = null;
if (inPreview()) window.claude.use("downloads").then(d => { downloads = d; }).catch(() => {});
/* 파일 저장 (2026-12-07): 안드로이드 앱 웹뷰는 a[download]로 blob을 못 받아서(영상만 저장이 안 되던 원인),
   앱 캐시에 1.5 MB씩 이어 쓴 뒤(조각내어 base64로: 브리지 한 번에 너무 크면 멈춤) ① '기기에 저장'(네이티브 SaveFile 플러그인이 '다운로드/elMotion' 폴더로 복사, 권한 필요 없음)
   ② '공유 창'(드라이브·메신저 등) 중에 고르게 한다. 웹은 예전처럼 a[download].
   stage(글)로 지금 어디인지 알리고, 브리지 호출이 40초 넘게 답이 없으면 어디서 멈췄는지 적어 오류로 낸다.
   돌려주는 값: "dev"(기기에 저장) · "share"(공유 창) · false(취소) / 실패하면 Error를 던진다 */
const blobB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error || new Error("읽기 실패")); r.readAsDataURL(b); });
const withTimeout = (p, ms, what) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error(what + " 응답이 없어요")), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
const mimeOf = n => /\.mp4$/i.test(n) ? "video/mp4" : /\.csv$/i.test(n) ? "text/csv" : "application/octet-stream";
const shareCancelled = e => !!(e && /cancel/i.test(String(e.message || e)));
/** 앱: 저장 위치 고르기. "dev" · "share" · "x"(취소) */
function askSaveWhere(title, n) {
  return new Promise(res => {
    dialog(`<h3>${esc(title)}</h3><p>파일 ${n}개를 어디에 저장할까요?<br>'기기에 저장'은 내 파일 → 다운로드 → elMotion 폴더에 들어가요.</p>
      <div class="acts"><button id="dX">취소</button><button id="dSh">공유 창</button><button class="solid" id="dDev">기기에 저장</button></div>`,
      (b, c) => { for (const [id, v] of [["#dX", "x"], ["#dSh", "share"], ["#dDev", "dev"]]) b.querySelector(id).onclick = () => { c(); res(v); }; });
    $("#dlgBack").onclick = null;   // 바깥을 눌러 닫히면 답이 영영 안 오므로
  });
}
/** 앱 캐시에 써 둔 파일들을 기기 '다운로드/elMotion' 폴더로 복사 (네이티브 플러그인 SaveFile) */
async function nativeSaveDevice(uris, items, stage) {
  const SF = (Capacitor.Plugins && Capacitor.Plugins.SaveFile) || (typeof Capacitor.registerPlugin === "function" ? Capacitor.registerPlugin("SaveFile") : null);   // 앱 안에서는 registerPlugin이 없고 Capacitor.Plugins에 이미 들어 있다
  if (!SF) throw new Error("기기 저장 기능을 찾지 못했어요. 공유 창으로 저장해 주세요.");
  for (let k = 0; k < uris.length; k++) {
    stage && stage(`기기에 저장하는 중 (${k + 1}/${uris.length})`);
    await withTimeout(SF.saveToDownloads({ path: uris[k], name: items[k].name, mime: mimeOf(items[k].name), folder: "elMotion" }), 120000, "기기 저장");
  }
}
/** 기다리는 동안 뜨는 안내 창. say(글)로 바꾸고 close()로 닫는다 */
function busyDlg(title) {
  let cl = () => {};
  dialog(`<h3>${esc(title)}</h3><p id="vidP">…</p>`, (b, c) => { cl = c; });
  $("#dlgBack").onclick = null;
  return { say: m => { const a = $("#vidP"); if (a) a.textContent = m; }, close: () => cl() };
}
/** 앱: 캐시에 쓴 파일을 고른 방법으로 내보낸다. "dev" · "share" · false */
async function nativeDeliver(uris, items, title, dialogTitle, stage) {
  const P = Capacitor.Plugins, where = await askSaveWhere(title, uris.length);
  if (where === "x") return false;
  const busy = busyDlg(where === "dev" ? "기기에 저장하는 중" : "공유 창을 여는 중");
  try {
    if (where === "dev") { await nativeSaveDevice(uris, items, busy.say); return "dev"; }
    const share = files => P.Share.share({ title: items[0].name, files, dialogTitle: dialogTitle || "저장·공유" });
    try { await share(uris); return "share"; }
    catch (e) {
      if (shareCancelled(e)) return false;
      if (uris.length < 2) throw e;
      for (const u of uris) { try { await share([u]); } catch (e2) { if (shareCancelled(e2)) return false; throw e2; } }   // 두 파일 한꺼번에가 안 되면 하나씩
      return "share";
    }
  } finally { busy.close(); }
}
async function saveBlobs(items, dialogTitle, stage) {
  const say = stage || (() => {});
  if (isNative()) {
    const P = Capacitor.Plugins, CH = 1.5 * 1024 * 1024, uris = [], mb = n => (n / 1048576).toFixed(1);   // 3의 배수 바이트: 조각마다 base64가 끊김 없이 이어진다
    if (!P || !P.Filesystem || !P.Share) throw new Error("앱의 파일·공유 기능을 찾지 못했어요");
    for (let k = 0; k < items.length; k++) {
      const { blob, name } = items[k]; let off = 0, uri = "";
      do {
        say(`저장 준비 중 (${k + 1}/${items.length}) ${mb(Math.min(off, blob.size))}/${mb(blob.size)} MB`);
        const data = await blobB64(blob.slice(off, off + CH));
        if (off === 0) uri = (await withTimeout(P.Filesystem.writeFile({ path: name, data, directory: "CACHE" }), 40000, "파일 쓰기")).uri;
        else await withTimeout(P.Filesystem.appendFile({ path: name, data, directory: "CACHE" }), 40000, "파일 이어 쓰기");
        off += CH;
      } while (off < blob.size);
      uris.push(uri);
    }
    return nativeDeliver(uris, items, "영상 저장", dialogTitle, say);
  }
  for (let i = 0; i < items.length; i++) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(items[i].blob); a.download = items[i].name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    if (i < items.length - 1) await new Promise(r => setTimeout(r, 900));   // 다음 저장이 막히지 않게 잠깐 쉬었다가
  }
  return true;
}
/** 저장이 실패했을 때: 잠깐 뜨는 토스트 대신 읽을 수 있게 남는 안내 창 */
function saveFailDlg(e, what = "영상") {
  dialog(`<h3>${esc(what)}을 저장하지 못했어요</h3><p>${esc(String((e && e.message) || e).slice(0, 160))}</p><div class="acts"><button class="solid" id="dOk">확인</button></div>`, (b, c) => { b.querySelector("#dOk").onclick = c; });
}
/** 앱: 기록 CSV를 하나 또는 여러 개 저장한다. 캐시에 모두 쓴 뒤 저장 위치를 한 번만 묻는다 (2026-12-27, 예전: 기록마다 물음).
 *  돌려주는 값: 저장했으면 true, 취소·실패면 false */
async function saveNative(ids) {
  const uris = [], items = [], used = new Set(), busy = ids.length > 1 ? busyDlg("기록을 준비하는 중") : null;
  try {
    for (const id of ids) {
      const rec = await store.get(id); if (!rec) continue;
      if (busy) busy.say(`${items.length + 1}/${ids.length}`);
      let name = fileNameOf(rec); for (let n = 2; used.has(name.toLowerCase()); n++) name = fileNameOf(rec).replace(/\.csv$/, ` (${n}).csv`);   // 이름이 같은 기록끼리 덮어쓰지 않게
      used.add(name.toLowerCase());
      const f = await withTimeout(Capacitor.Plugins.Filesystem.writeFile({ path: name, data: "\ufeff" + Core.exportCsv(rec, analysisOf(rec)), directory: "CACHE", encoding: "utf8" }), 40000, "파일 쓰기");
      uris.push(f.uri); items.push({ name });
    }
    if (busy) busy.close();
    if (!uris.length) return false;
    const how = await nativeDeliver(uris, items, "기록 CSV 저장", "기록 CSV 저장·공유");
    if (how === "dev") toast(uris.length > 1 ? `${uris.length}개 파일을 다운로드/elMotion 폴더에 저장했어요.` : "다운로드/elMotion 폴더에 저장했어요.", 3200);
    return !!how;
  } catch (e) { if (busy) busy.close(); if (!shareCancelled(e)) saveFailDlg(e, "파일"); return false; }
}
async function saveFile(filename, text) {
  const data = "\ufeff" + text;
  if (inPreview()) {
    if (!downloads) { toast("이 미리보기에서는 파일을 저장할 수 없어요."); return false; }
    try { await downloads.save({ filename, data }); return true; }
    catch (e) { if (e && e.code === "declined") return false; toast("파일을 저장하지 못했어요."); return false; }
  }
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "text/csv" })); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  } catch (e) { toast("파일을 저장하지 못했어요."); return false; }
}

/* ════════════════════════════════════════════════════════════════
   기록 상세
   ════════════════════════════════════════════════════════════════ */
/** AI 평가 무지개: 모드별 레퍼런스 6색을 무작위 순서로 (처음 색을 끝에 한 번 더 → 흐르고 돌 때 이음매가 없다)
    라이트: 서리 유리 구슬의 파스텔 테두리 / 다크: 어둠 속에 빛나는 장밋빛·보랏빛·얼음빛 */
const RAINBOW = {
  light: ["#F4C6D7", "#F7D2B0", "#EEE9A6", "#A9E8C4", "#86D6E2", "#C9C6F2"],
  dark: ["#F2A7BE", "#F0A6E6", "#B39AF0", "#7684E6", "#A9DDF3", "#FFD6E5"],
};
function rainbowColors(el) {
  const order = [0, 1, 2, 3, 4, 5];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  order.forEach((k, i) => { el.style.setProperty(`--l${i + 1}`, RAINBOW.light[k]); el.style.setProperty(`--d${i + 1}`, RAINBOW.dark[k]); });
}
/** 영상 만들기(mp4 저장)는 숨김 기능: 주인 코드를 켠 PC에서만 (2026-12-08, 모바일은 막음) */
const vidOk = () => { try { return owner.on && !isMobileDevice(); } catch (e) { return false; } };   // owner는 render.js에 있어 앱을 처음 그릴 때는 아직 없다
/** 자세히의 카드 단위: 속력·거리·가감속·저크 카드를 짧게 누를 때마다 다음 단위로, 빠르게 두 번 누르면 원래 단위로 (2027-01-02 사용자 지시).
 *  종류마다 고른 단위를 기억한다. 그래프·게이지·영상·간단히는 원래 단위 그대로 */
const units = {
  // u 단위 · k 원래 값에 곱하는 수 · d 소수 자리 · t·w 설명 글의 '1분에 몇 미터를'
  L: {
    spd: [{ u: "m/min", k: 1, d: 1, t: "1분", w: "몇 미터를" }, { u: "km/h", k: .06, d: 1, t: "1시간", w: "몇 킬로미터를" }, { u: "m/s", k: 1 / 60, d: 2, t: "1초", w: "몇 미터를" }, { u: "ft/min", k: 1 / .3048, d: 0, t: "1분", w: "몇 피트를" }],
    dist: [{ u: "m", k: 1, d: 1 }, { u: "ft", k: 1 / .3048, d: 1 }],
    acc: [{ u: "m/s²", k: 1, d: 2 }, { u: "m/min/s", k: 60, d: 1 }, { u: "km/h/s", k: 3.6, d: 2 }, { u: "ft/s²", k: 1 / .3048, d: 2 }, { u: "ft/min/s", k: 60 / .3048, d: 0 }],   // 2027-01-02 사용자 지정
    jerk: [{ u: "m/s³", k: 1, d: 2 }, { u: "m/min/s²", k: 60, d: 1 }, { u: "km/h/s²", k: 3.6, d: 2 }, { u: "ft/s³", k: 1 / .3048, d: 2 }, { u: "ft/min/s²", k: 60 / .3048, d: 0 }],   // 가감속을 한 번 더 미분한 단위
  },
  i(k) { return Math.max(0, this.L[k].findIndex(x => x.u === prefs.get("unit." + k, ""))); },
  cur(k) { return this.L[k][this.i(k)]; },
  txt(k, v) { const c = this.cur(k); return (v * c.k).toFixed(c.d); },
  full(k, v) { return `${this.txt(k, v)} ${this.cur(k).u}`; },
  next(k) { const L = this.L[k]; prefs.set("unit." + k, L[(this.i(k) + 1) % L.length].u); },
  /** 카드에 넣을 값: un 종류, raw 원래 값들, along 경사 방향 값 */
  card(un, raw, along) { const t = raw.map(v => this.txt(un, v)).join(" · "); return { un, raw, along, v: t, u: this.cur(un).u, ...(along != null ? { e: `경사 방향 ${this.full(un, along)}` } : {}) }; },
  attr: c => (c.un ? ` data-un="${c.un}" data-raw="${c.raw.join()}"${c.along != null ? ` data-along="${c.along}"` : ""}` : ""),
  /** 짧게 누르기: 다음 단위. 0.26초 안에 같은 카드를 또 누르면 원래 단위 */
  last: null, lastT: 0,
  tap(card, t) {
    const k = card.dataset.un; if (!k) return;
    if (this.last === card && t - this.lastT < 260) { prefs.set("unit." + k, ""); this.last = null; }
    else { this.next(k); this.last = card; this.lastT = t; }
    return k;
  },
  paint(body, k) {
    body.querySelectorAll(`[data-un="${k}"]`).forEach(el => {
      const c = this.card(k, el.dataset.raw.split(",").map(Number), el.dataset.along != null ? +el.dataset.along : null);
      el.querySelector(".v").innerHTML = `<span class="cn">${c.v}</span><small>${c.u}</small>`;
      if (c.e) el.querySelector(".e").textContent = c.e;
    });
    this.fit(body);
  },
  /** 단위가 길어 카드를 넘는 숫자는 넘는 만큼 줄인다 (오른쪽 안쪽 여백 10px까지는 쓴다) */
  fit(body) {
    const L = [...body.querySelectorAll("[data-un] .v")]; L.forEach(v => { v.style.fontSize = ""; const u = v.querySelector("small"); if (u) u.style.fontSize = ""; });
    L.map(v => { const u = v.querySelector("small"), k = u ? (v.clientWidth + 10) / (u.offsetLeft + u.offsetWidth - v.offsetLeft) : 1; return [v, u, k, k < 1 && parseFloat(getComputedStyle(v).fontSize), k < 1 && parseFloat(getComputedStyle(u).fontSize)]; })
      .forEach(([v, u, k, a, b]) => { if (k < 1) { k *= .98; v.style.fontSize = a * k + "px"; u.style.fontSize = b * k + "px"; } });
  },
};

/** 자세히의 지표 카드를 0.5초 길게 누르면 그 수치의 뜻을 알려 주는 팝업 카드. 다시 길게 누르거나, 팝업이나 카드 밖을 누르면 닫힌다.
 *  글과 눈금은 core.js가 실제로 재는 방법·평가 기준(Core.TH)과 맞춘다. 그쪽을 바꾸면 여기도 고친다 */
const explain = {
  el: null, card: null,
  /** 지표별 [뜻, 눈금]. 재는 방법은 적지 않는다 (2027-01-02 사용자 지시). 눈금 = { t: 경계, n: 칸 이름, v: 지금 값, lv: 등급 색을 쓸지 } */
  info(k, m) {
    const U = units.cur("spd"), F = k => v => +units.txt(k, v), I = m.incl, TH = Core.TH, x2 = t => (I ? t.map(v => v * 2) : t), L = m.eval.levels;
    // 카드의 등급과 눈금의 칸이 다르면(상하 흔들림은 툭툭 튀는 횟수로도 등급이 내려간다) 눈금을 빼서 서로 어긋나 보이지 않게
    const grade = (key, v, d, t = TH[key]) => { if (v == null) return null; const g = { t, n: Core.GRADE, v: [+v.toFixed(d)], lv: true }; return this.at(g) === L[key] ? g : null; };
    const vib = (key, x) => grade(key, x && x.n ? x.pp95 : null, 1, x2(TH[key]));
    const force = (a, d) => ({ t: [0.3, 0.4, 0.7, 1.3], n: ["아주 약함", "조금 약함", "부드러움", "조금 강함", "아주 강함"], v: [+a.toFixed(2), +d.toFixed(2)], ge: true, f: F("acc") });
    const jerk = grade("jerk", m.jerk, 2); if (jerk) jerk.f = F("jerk");
    return {
      speed: I ? [`위아래로 움직인 빠르기예요. ${U.t}에 ${U.w} 오르내리는지 나타내요.`]
        : [`${U.t}에 ${U.w} 가는지 나타내요.`, { t: [70, 130, 250, 500], f: F("spd"), n: ["저속", "중속", "고속", "초고속", "그 이상"], v: [m.speedMax] }],
      dist: ["측정하는 동안 오르내린 거리를 모두 더한 값이에요."],
      acc: ["엘리베이터의 가속 및 감속도예요.", I ? null : force(m.accMax, m.decMax)],
      jerk: ["힘이 얼마나 갑자기 바뀌는지 나타내요. 크면 몸이 울컥 쏠려요.", jerk],
      vibV: ["오르내리는 동안 위아래로 흔들린 폭이에요.", vib("vibV", m.vibV)],
      vibF: ["오르내리는 동안 앞뒤로 흔들린 폭이에요.", vib("vibF", I ? I.vibF : m.vibF)],
      vibL: ["오르내리는 동안 좌우로 흔들린 폭이에요.", vib("vibL", m.vibL)],
      start: ["출발하는 순간 위아래로 흔들린 정도예요.", grade("start", m.start, 0)],
      arrive: ["멈추는 순간 위아래로 흔들린 정도예요.", grade("arrive", m.arrive, 0)],
      wave: ["가속 및 감속하는 동안 위아래로 출렁인 폭이에요.", grade("wave", m.wave, 0)],
      slope: ["승강기가 오르내리는 길의 기울기예요."],
      fa: ["엘리베이터의 앞뒤 가속 및 감속도예요.", I && force(I.accMax, I.decMax)],
      speedF: [`앞뒤로 움직인 빠르기예요. ${U.t}에 ${U.w} 가는지 나타내요.`],
      distV: ["측정하는 동안 위아래로 움직인 거리를 모두 더한 값이에요."],
      distF: ["측정하는 동안 앞뒤로 움직인 거리를 모두 더한 값이에요."],
    }[k];
  },
  /** 값이 들어가는 칸. ge: 경계값이 위 칸에 든다 (가감속 세기) */
  at: (g, v = g && g.v[0]) => (g ? g.t.filter(x => (g.ge ? v >= x : v > x)).length : 9),
  scale(g) {
    if (!g) return "";
    const pos = v => { const i = this.at(g, v), a = i ? g.t[i - 1] : 0, b = i < g.t.length ? g.t[i] : a * 1.6; return (i + clamp((v - a) / (b - a), .06, .94)) * 100 / g.n.length; };
    const on = new Set(g.v.map(v => this.at(g, v)));
    return `<div class="xp-s${g.lv ? " lv" : ""}"><div class="xp-b">${g.n.map((n, i) => `<i class="${on.has(i) ? "on" : ""}"></i>`).join("")}${g.v.map(v => `<b style="left:${pos(v).toFixed(1)}%"></b>`).join("")}</div>
      <div class="xp-t">${g.t.map((t, i) => `<span style="left:${(i + 1) * 100 / g.n.length}%">${g.f ? g.f(t) : t}</span>`).join("")}</div>
      <div class="xp-n">${g.n.map((n, i) => `<span class="${on.has(i) ? "on" : ""}">${n}</span>`).join("")}</div></div>`;
  },
  close() { if (this.el) this.el.remove(); if (this.card) { this.card.classList.remove("xp-on"); this.card.setAttribute("aria-expanded", "false"); } this.el = this.card = null; },
  toggle(card, m) {
    const same = card === this.card; this.close(); if (same) return;
    const [a, g] = this.info(card.dataset.k, m), box = card.parentElement, e = this.el = document.createElement("div");
    e.className = "xp"; e.setAttribute("role", "status"); e.innerHTML = `<h4>${card.querySelector(".l").textContent}</h4><p>${a}</p>${this.scale(g)}`;
    e.onclick = () => this.close();
    box.append(e); this.card = card; card.classList.add("xp-on"); card.setAttribute("aria-expanded", "true");
    // 누른 카드의 아래에, 화면 아래가 모자라면 위에 띄운다
    const W = box.clientWidth, w = e.offsetWidth, h = e.offsetHeight, cx = card.offsetLeft + card.offsetWidth / 2, x = clamp(cx - w / 2, 0, W - w);
    const sc = $("#detailIn").getBoundingClientRect(), c = card.getBoundingClientRect(), up = c.bottom + h + 14 > sc.bottom && c.top - h - 14 > sc.top;
    e.style.left = x + "px"; e.style.top = (up ? card.offsetTop - h - 10 : isPaged() ? Math.max(0, Math.min(card.offsetTop + card.offsetHeight + 10, box.clientHeight - h)) : card.offsetTop + card.offsetHeight + 10) + "px";   // 한 쪽씩 넘기는 화면은 잘리지 않게 쪽 안으로
    e.style.setProperty("--ax", clamp(cx - x, 24, w - 24) + "px"); e.classList.toggle("up", up);
  },
  /** 길게 누르기: 움직이거나 일찍 떼면 그만둔다. fired: 길게 누른 뒤의 click은 짧게 누른 것으로 세지 않게 */
  fired: false,
  bind(body, m) {
    this.el = this.card = null; units.last = null; this.fired = false; units.fit(body);
    let h = 0, x = 0, y = 0; const stop = () => { clearTimeout(h); h = 0; }, end = () => { stop(); if (this.fired) setTimeout(() => { this.fired = false; }, 80); };
    body.querySelectorAll(".m6-card").forEach(c => { c.setAttribute("role", "button"); c.tabIndex = 0; c.setAttribute("aria-expanded", "false"); });
    body.onpointerdown = e => {
      stop(); this.fired = false; const c = e.target.closest(".m6-card"); if (!e.isPrimary || e.button || !c) return; x = e.clientX; y = e.clientY;
      h = setTimeout(() => { h = 0; this.fired = true; this.toggle(c, m); try { navigator.vibrate && navigator.vibrate(15); } catch (er) { /* 무시 */ } }, 500);
    };
    body.onpointermove = e => { if (h && Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); };
    body.onpointerup = body.onpointercancel = body.onpointerleave = end;
    body.oncontextmenu = e => { if (e.target.closest(".m6-card")) e.preventDefault(); };
    const tap = (c, t) => {
      const k = units.tap(c, t), o = this.card, s = body.querySelector(".incl-sec .s"); if (k) units.paint(body, k);
      if (k && o === c) { this.close(); this.toggle(c, m); } else this.close();   // 열린 설명은 새 단위로. 다른 카드를 누르면 닫힌다
      if (k && m.incl && s) s.textContent = detail.inclLine(m.incl);
    };
    $("#sDetail").onclick = e => {   // 넓은 창에서는 내용(#detailIn) 옆 빈 곳도 눌리므로 화면 전체에서 받는다
      if (this.fired) { this.fired = false; return; }
      const c = e.target.closest(".m6-card"); if (c) tap(c, e.timeStamp); else if (!e.target.closest(".xp")) this.close();
    };
    // 키보드: Enter 단위, 스페이스 설명
    body.onkeydown = e => { const c = e.target.closest(".m6-card"); if (e.key === "Escape") this.close(); else if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (e.key === "Enter") tap(c, e.timeStamp); else this.toggle(c, m); } };
  },
};

const detail = {
  rec: null, from: "records", detail: false,
  open(rec, from) {
    this.rec = rec; this.from = from; this.detail = false;
    this.render();
    if (from === "home") nav.go(0);   // 측정 직후 열린 기록: 뒤로 가면 홈이 아니라 기록 목록으로
    nav.openSheet("record");
  },
  renderHead() {
    const h = $("#dHead"); if (!h || !this.rec) return;
    const r = this.rec, A = analysisOf(r);
    h.querySelector("h2").textContent = r.name || "측정 기록";
    const dt = h.querySelector(".tt div"); if (dt) dt.textContent = dateShort(r.startedAt);
  },
  /** 간단히 ↔ 자세히: 자세히는 뒤로 가기 한 단계로 쌓아서, 뒤로 가면 간단히로 돌아온다 */
  setDetail(on) {
    if (on === this.detail) return;
    this.detail = on; relay(); this.render(); unstick($("#detailIn"));
    bgFx.sync(); bgFx.pulseBlur();
  },
  render() {
    explain.close();
    const r = this.rec, A = analysisOf(r), ev = A.m.eval, box = $("#detailIn");
    charts.clear(box); box.classList.remove("fl-full");
    if (ML.on) return ML.rideView(box, r, A);
    box.innerHTML = `<div class="top${owner.on ? " own" : ""}" id="dHead"><button class="round-btn pop" id="dBack" aria-label="뒤로">${ICON.back}</button>
        <div class="tt"><h2></h2><div></div></div>
        ${vidOk() ? `<button class="round-btn pop" id="dVid" aria-label="영상 만들기" title="영상 만들기 (2560×1190 · 60프레임 · PC)">${ICON.film}</button>` : ""}
        <button class="round-btn pop" id="dSim" aria-label="시뮬레이션" title="시뮬레이션: 측정 때의 화면을 다시 보여 줘요">${ICON.sim}</button>
        <button class="round-btn pop sos" aria-label="오류 보고" title="오류 보고">${report.ICON}</button>
        <button class="round-btn pop" id="dMore" aria-label="내보내기 · 이름 변경 · 삭제" title="내보내기 · 이름 변경 · 삭제">${ICON.more}</button></div>
      <div class="ai-box glass fade-in"><span class="ai-glow" aria-hidden="true"><i></i></span><span class="ai-chip">${ICON.aiStar}<span class="ai-t">AI 평가</span></span><p>${esc(ev.overall)}</p></div>
      <div id="dBody"></div>
      <div class="toggle-wrap"><button class="tog-text ${this.detail ? "up" : ""}" id="dTog">${ICON.chev}${this.detail ? "접을래요" : "자세히 볼래요"}</button></div>`;
    this.renderHead();
    const ai = box.querySelector(".ai-box"); if (ai) { rainbowColors(ai); deco.watch(ai); }
    $("#dBack").onclick = () => nav.back();
    $("#dMore").onclick = () => records.menu(r, () => this.remove());
    if ($("#dVid")) $("#dVid").onclick = () => videoMaker.run(r);
    $("#dSim").onclick = () => {
      if (!vidOk()) { ctl.playRecord(r); return; }                 // 주인 + PC: 화면으로 보기 / 영상으로 저장 중에서 고른다 (영상 저장은 숨김 기능)
      dialog(`<h3>시뮬레이션</h3><p>측정 때의 화면을 기록으로 다시 보여 줘요.</p>
        <div class="acts"><button id="sX">닫기</button><button id="sV">영상으로 저장</button><button class="solid" id="sP">화면으로 보기</button></div>`, (b, close) => {
        b.querySelector("#sX").onclick = close; b.querySelector("#sP").onclick = () => { close(); ctl.playRecord(r); }; b.querySelector("#sV").onclick = () => { close(); simMaker.run(r); };
      });
    };
    $("#dTog").onclick = () => { if (this.detail) nav.back(); else { this.setDetail(true); nav.push("recordfull"); } };
    stagger(box);
    if (!this.detail) this.simple(A); else this.full(A);
  },
  async remove() {
    const r = this.rec; if (!r) return;
    if (!(await confirmDlg("이 기록을 삭제할까요?", "삭제한 기록은 되돌릴 수 없어요.", "삭제", "취소", true))) return;
    await store.del(r.id);
    for (const k of [...cache.keys()]) if (k.startsWith(r.id + ":")) cache.delete(k);
    nav.closeRecord();
    await records.render();
    toast("기록을 삭제했어요.");
  },
  /** 간단히: 게이지 세 줄이 한 화면에 들어오게 크기를 줄인다 (2026-12-01). 세로(폰·폴더블 커버)와 눕힌 휴대폰만 — 가로·플립은 원래 한 줄 */
  fitOne(gs, min = 76) {
    const fk = foldKind(), flip = isFlip(), low = isLow() || flip || fk === "sq"; if (isWide() && !gt.on && !low) return;   // low: 셋을 한 줄로 나란히 놓고 화면에 맞추는 화면
    const box = $("#detailIn"); if (!box || box.clientHeight < 200) return;
    const over = () => box.scrollHeight - box.clientHeight, set = g => gs.forEach(x => x.el.style.setProperty("--d", g + "px"));
    if (gt.on && !flip) this.fitAir(gs, box, over, set);
    if (low && over() > 0) set(Math.max(64, Math.floor((parseFloat(gs[0].el.style.getPropertyValue("--d")) || gs[0].size) - over()) - 1));   // 한 줄로 나란히: 넘친 만큼 그대로 줄인다
    for (let i = 0, d = gs[0].size; i < (fk ? 2 : 1) && !isWide() && !flip && over() > 0; i++) { d = Math.max(min, Math.floor(d - over() / gs.length) - 2); if (d < gs[0].size) set(d); }
    if (gt.on && !flip) this.fitTitles(box);
  },
  /** 기록 화면 게이지 지름: 게이지 테마는 사용자가 맞춘 배수 (세로 97%, 가로 112%. 2026-12-26) */
  dial(incl) {
    if (isFlip()) return Math.round(clamp(incl ? (innerWidth - 66) / 3.9 : (innerWidth - 36) / 3.4, 66, incl ? 100 : 104));
    const fk = foldKind();
    if (fk === "sq" && !(incl && !gt.on)) return Math.round(clamp(Math.min((innerWidth - 168) / 3, innerHeight - 375), 120, 300));
    if (fk === "cov") return Math.round(clamp(innerHeight * .2, 110, 150));
    const s = incl && !gt.on, w = isWide();   // 게이지 테마의 경사형은 일반 엘리베이터와 같은 크기
    const d = isLow() ? Math.round(clamp(innerHeight - 270, 76, 170) / (gt.on ? 1.12 : 1)) : w ? Math.round(clamp(Math.min(innerHeight * (s ? .36 : .4), innerWidth / (s ? 5.6 : 5.2)), s ? 140 : 160, s ? 250 : 280)) : Math.round(clamp(innerWidth * (s ? .33 : .36), s ? 110 : 120, s ? 140 : 160));
    return gt.on ? Math.round(d * (w ? 1.12 : .97)) : d;
  },
  /** 게이지 테마의 기록 화면이 한 화면을 넘으면 게이지보다 여백(--air)을 먼저 줄인다. 가로는 키운 지름도 함께 되돌린다 */
  fitAir(gs, box, over, set) {
    const R = box.querySelector(".d-rows"), d = gs[0].size, d0 = isWide() ? Math.round(d / 1.12) : d; if (!R) return;
    const at = a => { const g = Math.floor(d0 + (d - d0) * a); R.style.setProperty("--air", a); R.style.setProperty("--g", g + "px"); set(g); return over() <= 0; };
    if (at(1)) return;
    let lo = 0, hi = 1; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (at(m)) lo = m; else hi = m; }
    at(lo);
  },
  /** 게이지 테마의 기록 화면 제목: 칸보다 넓으면 셋을 같은 크기로 줄인다 */
  fitTitles(box) {
    const L = [...box.querySelectorAll(".d-row .lbl")]; if (!L.length) return;
    const k = Math.min(1, ...L.map(e => { const r = document.createRange(); r.selectNodeContents(e); const ls = parseFloat(getComputedStyle(e).letterSpacing) || 0; return ((isWide() ? e.closest(".d-row") : e).clientWidth + (isWide() ? 0 : 8)) / (r.getBoundingClientRect().width - ls); }));   // 마지막 글자 뒤의 자간은 빼고, 세로는 오른쪽 여백(20px)에 8px까지
    if (k < 1) L.forEach(e => { e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * k * 10) / 10 + "px"; });
  },
  /** 경사형 머리글: 경사각(바뀌었으면 처음 → 끝) · 수직/앞뒤 이동거리 */
  inclHead(I, brief) {
    if (brief) return `<div class="incl-sec fade-in"><span class="tag">경사형 엘리베이터</span></div>`;   // 간단히: 경사·거리 글은 자세히 카드에 있어 뺌 (2026-12-01)
    return `<div class="incl-sec fade-in"><span class="tag">경사형 엘리베이터</span><span class="s">${this.inclLine(I)}</span></div>`;
  },
  inclLine(I) {
    const ang = I.changes.length ? `경사 ${[I.theta, ...I.changes.map(c => c.to)].map(v => v + "°").join(" → ")}` : `경사 ${I.theta}°`;
    return `${ang} · 수직 ${units.full("dist", I.distV)} · 앞뒤 ${units.full("dist", I.distF)}`;
  },
  /** 경사형 간단히: 직각삼각형 게이지 3개 (왼쪽 변 수직, 아래 변 앞뒤) */
  simpleIncl(A) {
    const m = A.m, ev = m.eval, I = m.incl, body = $("#dBody"), sn = Math.sin(I.theta * Math.PI / 180);
    const along = I.speedAlong != null ? I.speedAlong : m.speedMax / sn;
    const br = ev.brief;
    // 가감속도: 한 줄로, 2초마다 가속도 ↔ 감속도 (글자·수치·게이지 높이가 같이 바뀐다, 2026-12-11)
    const altS = [
      { lbl: "가속도", v: m.accMax.toFixed(2), f: I.accMax.toFixed(2), lv: m.accMax / sn / LEGEND_INC.acc },
      { lbl: "감속도", v: m.decMax.toFixed(2), f: I.decMax.toFixed(2), lv: m.decMax / sn / LEGEND_INC.acc },
    ];
    if (this.altT) { clearInterval(this.altT); this.altT = 0; }
    const rows = [
      { k: "acc", lbl: altS[0].lbl, u: "m/s²", v: altS[0].v, f: altS[0].f, lv: altS[0].lv,
        b: { lv: "n", t: br.acc }, p: "" },   // 경사형 UI (2026-11-27 사용자 피드백): 앞뒤 가감속 기준 한 줄, '가속 최대 ~' 줄 뺌
      { k: "lat", lbl: "종합 흔들림", u: "gal", v: "", f: vibTxt(m), lv: (vibMean(m) || 0) / LEGEND_INC.vib, b: worstVib(ev), p: "" },   // 종합 흔들림: 상하·앞뒤·좌우 평균 (2026-12-07)
      { k: "spd", lbl: "속력", u: "m/min", v: m.speedMax.toFixed(1), f: I.speedMax.toFixed(1), lv: along / LEGEND_INC.spd,
        b: { lv: "n", t: br.spd }, p: "" },   // '예요 (참고값)'·경사 변화 안내 뺌
    ];
    const size = this.dial(true);
    body.innerHTML = this.inclHead(I, true) + `<div class="d-rows incl-rows">${rows.map((r, i) => `<div class="d-row fade-in" style="animation-delay:${0.1 + i * 0.1}s">
        <div><div class="lbl" id="dl-${r.k}">${r.lbl}</div><div class="g" id="ds-${r.k}"></div></div>
        <div class="ev"><b class="lv${r.b.lv}">${esc(brk(r.b.t))}</b></div></div>`).join("")}</div>`;
    const nf = [], gs = [];   // 숫자 연출 대상 (2026-11-30) · 게이지 목록(한 화면 맞춤)
    rows.forEach((r, i) => {
      const g = mkTri(r.k, size, r.u); $(`#ds-${r.k}`).appendChild(g.el); gs.push({ el: g.el, size });
      g.vals(r.k === "lat" ? null : r.v, r.f, r.k === "spd" ? along.toFixed(1) : null).level(0);
      if (r.k === "acc") {   // 2초마다 가속도 ↔ 감속도
        let n = 0; const lb = $("#dl-acc");
        this.altT = setInterval(() => {
          if (!g.el.isConnected) { clearInterval(this.altT); this.altT = 0; return; }
          const c = altS[++n % 2]; if (lb) lb.textContent = c.lbl;
          if (g.tgfx) g.show(null); g.vals(c.v, c.f).level(Math.max(c.lv, 0.03));
        }, 2000);
      }
      if (g.tgfx) nf.push({ tg: g }); else { if (g.vb) nf.push({ el: g.vb, right: true }); nf.push({ el: g.hb }); if (g.sb) nf.push({ el: g.sb }); }
      setTimeout(() => g.level(Math.max(r.lv, (r.k === "lat" ? r.f : r.v) === "—" ? 0 : 0.03)), 250 + i * 150);
    });
    this.fitOne(gs, /cov|mid/.test(foldKind()) ? 84 : 96); numFx.play(nf);   // 경사형 게이지 최소 96px (76px의 약 125%, 2026-12-01)
    fitLines(body);   // 게이지가 들어간 뒤의 칸 폭 기준으로 한 줄에 맞춤
  },
  simple(A) {
    if (A.m.incl) return this.simpleIncl(A);
    const m = A.m, ev = m.eval, body = $("#dBody");
    const rows = [
      { k: "acc", lbl: "가감속도", lv: m.accPeak / LEGEND.acc, n1: m.accMax.toFixed(2), n2: m.decMax.toFixed(2), u: "m/s²", b: { lv: "n", t: ev.acc.t } },
      { k: "lat", lbl: "종합 흔들림", lv: (vibMean(m) || 0) / LEGEND.vib, n1: vibTxt(m), u: "gal", b: worstVib(ev) },   // 종합 흔들림: 상하·앞뒤·좌우 평균 (2026-12-07)
      { k: "spd", lbl: "속력", lv: m.speedMax / LEGEND.spd, n1: m.speedMax.toFixed(1), u: "m/min", b: ev.speed },
    ];
    const size = this.dial(false);
    body.innerHTML = `<div class="d-rows">${rows.map((r, i) => `<div class="d-row fade-in" style="animation-delay:${0.1 + i * 0.1}s">
        <div><div class="lbl">${r.lbl}</div><div id="ds-${r.k}"></div></div>
        <div class="ev"><b class="lv${r.b.lv}">${esc(brk(r.b.t).replace(/,\s*(?=감속)/g, ",\n"))}</b></div></div>`).join("")}</div>`;
    const nf = [], gs = [];   // 숫자 연출 대상 (2026-11-30) · 게이지 목록(한 화면 맞춤)
    rows.forEach((r, i) => {
      const s = mkSphere(r.k, size); $(`#ds-${r.k}`).appendChild(s.el); gs.push({ el: s.el, size });
      s.text(r.n1, r.n2 != null ? r.n2 : null, r.u).level(0);
      if (s.tgfx) nf.push({ tg: s }); else s.nums.querySelectorAll(".n").forEach(el => nf.push({ el, right: true }));
      setTimeout(() => s.level(Math.max(r.lv, r.n1 === "—" ? 0 : 0.03)), 250 + i * 150);
    });
    this.fitOne(gs); numFx.play(nf);
  },
  /** 자세히: AI 평가 + 9가지 지표 + 그래프 */
  full(A) {
    const m = A.m, ev = m.eval, body = $("#dBody"), box = $("#detailIn"), S = A.series, r = this.rec;
    const floors = Math.ceil(m.distance / 2.55 - 1e-9);
    const NO = "기록이 없어요.";
    const I0 = !!m.incl;
    const gal = (v, g, d = 0) => (v == null ? { v: "—", u: "", e: NO, lv: -1 } : { v: v.toFixed(d), u: "gal", e: g.s, lv: g.lv });
    const pair = (a, d) => (a === d ? a : `${a} · ${d}`), vib = (k, l, x, g) => (x && x.n && g ? { k, l, v: x.pp95.toFixed(1), u: "gal", e: g.s, lv: g.lv } : { k, l, v: "—", u: "", e: NO, lv: -1 });
    // 같은 성격끼리 한 줄에 (2026-12-24): 속력·거리 / 가감속·저크 / 흔들림 / 거칠기. w: 여섯 칸 중 차지하는 칸
    const vibs = [vib("vibV", "상하 흔들림", m.vibV, ev.vibV), ...(I0 ? [] : [vib("vibF", "앞뒤 흔들림", m.vibF, ev.vibF)]), vib("vibL", "좌우 흔들림", m.vibL, ev.vibL)];
    const cards = [
      { k: "speed", l: "속력", ...units.card("spd", [m.speedMax]), e: ev.speed.card || (m.speedMax <= 500 ? `${ev.speed.s} 승강기` : ev.speed.s), lv: -1, w: 3 },
      { k: "dist", l: "운행 거리", ...units.card("dist", [m.distance]), e: floors >= 1 ? `건물 약 ${floors}층 높이` : "거의 움직이지 않았어요", lv: -1, w: 3 },
      { k: "acc", l: "가속 · 감속", ...units.card("acc", [m.accMax, m.decMax]), e: pair(ev.acc.a, ev.acc.d), lv: -1, w: 3 },
      { k: "jerk", l: "저크", w: 3, ...(m.jerk == null ? { v: "—", u: "", e: NO, lv: -1 } : { ...units.card("jerk", [m.jerk]), e: ev.jerk.s, lv: ev.jerk.lv }) },
      ...vibs.map(c => ({ ...c, w: 6 / vibs.length })),
      { k: "start", l: "출발 거칠기", w: 2, ...gal(m.start, ev.start) },
      { k: "arrive", l: "도착 거칠기", w: 2, ...gal(m.arrive, ev.arrive) },
      { k: "wave", l: "가감속 울렁임", w: 2, ...gal(m.wave, ev.wave) },
    ];
    const I = m.incl;
    const series = SERIES.filter(s => (s.key !== "vibL" || m.vibL) && (s.key !== "vibF" || (!I && m.vibF && m.vibF.n))).concat(I ? SERIES_INC : []);
    const comment = { acc: ev.acc.s, jerk: ev.jerk.s, vibV: ev.vibV.s, vibL: ev.vibL ? ev.vibL.s : "", speed: ev.speed.s,
      fa: I ? (ev.fa.a === ev.fa.d ? ev.fa.a : `${ev.fa.a}·${ev.fa.d}`) : "", vibF: ev.vibF ? ev.vibF.s : "", speedF: I && I.changes.length ? "경사 변화 있음" : "" };
    const FULL = lowSpec.full(), MID = lowSpec.mid();
    const card = (c, i) => `<div class="m6-card glass fade-in" data-k="${c.k}"${units.attr(c)} style="--w:${c.w || 3}${MID ? `;animation-delay:${0.05 + i * 0.04}s` : ""}">
        <div class="l">${c.l}</div><div class="v"><span class="cn">${c.v}</span>${c.u ? `<small>${c.u}</small>` : ""}</div><div class="e ${c.lv >= 0 ? "lv" + c.lv : ""}">${esc(c.e)}</div></div>`;
    let inclHtml = "", inclCards = [];
    if (I) {
      // 경사형 지표 (2026-11-26 사용자 확정): 경사도, 앞뒤 가감속도·속력·흔들림, 수직·앞뒤 이동거리
      const sn = Math.sin(I.theta * Math.PI / 180), along = I.speedAlong != null ? I.speedAlong : m.speedMax / sn;
      const slope = t => (t < 25 ? "완만한 편이에요" : t < 40 ? "보통 기울기예요" : "가파른 편이에요");
      const ic = [
        { k: "slope", l: "경사도", v: I.changes.length ? `<span class="shrink">${[I.theta, ...I.changes.map(c => c.to)].map(v => v + "°").join("→")}</span>` : `${I.theta}°`, u: "", e: I.changes.length ? `운행 중 ${I.changes.length}번 바뀌었어요` : slope(I.theta), lv: -1 },
        { k: "fa", l: "앞뒤 가속 · 감속", ...units.card("acc", [I.accMax, I.decMax]), e: pair(ev.fa.a, ev.fa.d), lv: -1 },
        { k: "speedF", l: "앞뒤 속력", ...units.card("spd", [I.speedMax], along), lv: -1 },
        vib("vibF", "앞뒤 흔들림", I.vibF, ev.vibF),
        { k: "distV", l: "수직 이동거리", ...units.card("dist", [I.distV]), e: floors >= 1 ? `건물 약 ${floors}층 높이` : "거의 움직이지 않았어요", lv: -1 },
        { k: "distF", l: "앞뒤 이동거리", ...units.card("dist", [I.distF], I.distAlong), lv: -1 },
      ];
      inclCards = ic;
      inclHtml = this.inclHead(I) + `<div class="m6 ic">${ic.map(card).join("")}</div><div class="incl-sec fade-in"><span class="tag">기본 지표</span><span class="s">수직 방향</span></div>`;
    }
    if (isPaged()) {
      // 플립 커버: 지표 카드는 한 쪽에 네 장(2×2), 눕힌 휴대폰은 열 장(5×2, 경사형 6장은 3×2). 그래프는 한 쪽에 하나씩. 가로로 넘겨 보고 맨 끝에서 한 번 더 왼쪽으로 쓸면 간단히
      const pg = [], put = (a, per, cls) => { for (let i = 0; i < a.length; i += per) pg.push(`<section class="fl-pg"><div class="m4${cls}">${a.slice(i, i + per).map((c, k) => card(c, i + k)).join("")}</div></section>`); };
      if (isLow()) { put(inclCards, 6, " c3"); put(cards, 10, ""); } else put(inclCards.concat(cards), 4, "");
      series.forEach(s => pg.push(`<section class="fl-pg"><div class="chart-card glass"><div class="h"><b>${s.title}</b><span>${s.unit}</span><em>${esc(comment[s.key] || "")}</em></div><canvas class="chart" id="dc-${s.key}"></canvas></div></section>`));
      body.innerHTML = `<div class="fl-strip" id="flStrip">${pg.join("")}</div><div class="fl-dots" id="flDots">${"<i></i>".repeat(pg.length)}</div>`;
      box.classList.add("fl-full"); flipDots($("#flStrip"), $("#flDots"));
    } else
    body.innerHTML = `${inclHtml}<div class="m6">${cards.map((c, i) => card(c, i + (I ? 6 : 0))).join("")}</div>
      <div class="charts">${series.map((s, i) => `<div class="chart-card glass fade-in" style="animation-delay:${0.1 + i * 0.08}s">
        <div class="h"><b>${s.title}</b><span>${s.unit}</span><em>${esc(comment[s.key] || "")}</em></div>
        <canvas class="chart" id="dc-${s.key}" style="height:180px"></canvas></div>`).join("")}</div>`;
    explain.bind(body, m);
    numFx.play([...box.querySelectorAll(".m6-card .cn")].map(el => ({ el })));   // 지표 카드 숫자 (2026-11-30)
    series.forEach(s => new Chart($(`#dc-${s.key}`), { values: S[s.key], rate: r.rate, color: serCol(s), half: s.half, dec: s.dec, unit: s.unit, animate: FULL, lazy: !FULL, tap: true, marks: s.key === "speed" || s.key === "speedF" ? "peak" : true, top: s.key === "speed" ? A.m.speedMax : s.key === "speedF" && A.m.incl ? A.m.incl.speedMax : 0, spans: (s.key === "vibV" || s.key === "vibL" || s.key === "vibF") && A.m.cruise.length ? A.m.cruise : null, pauses: A.m.pauses }));
  },
};

/* ════════════════════════════════════════════════════════════════
   설정
   ════════════════════════════════════════════════════════════════ */

/** 설정의 '게이지 테마' 고르기: 접힌 줄에는 지금 게이지만 보이고, 누르면 모두 펼쳐진다. 카드를 누르면 바로 적용된다 (2026-12-24).
    미리보기는 처음 펼칠 때 그린다 (설정을 열 때마다 11개를 그리면 느려져서) */
const gtPick = {
  filled: false, cur: "",
  init() {
    const grid = $("#gtGrid"), open = $("#gtOpen"); if (!grid || !window.GT) return;
    grid.innerHTML = ["base", ...GT.ORDER].map(id => `<button class="gt-card" data-gt="${id}" aria-label="${id === "base" ? "기본" : GT.META[id].name} 테마" style="${this.bg(id)}"><div class="gt-prev"></div></button>`).join("");
    open.onclick = () => { grid.hidden = !grid.hidden; open.setAttribute("aria-expanded", String(!grid.hidden)); this.fill(); };
    grid.onclick = e => {
      const b = e.target.closest(".gt-card"); if (!b) return; const id = b.dataset.gt;
      if (id === gt.id) return;
      if (ctl.state === "measure") { toast("측정 중에는 테마를 바꿀 수 없어요."); return; }
      gt.set(id); repaint(); this.mark(); this.show();
    };
    this.mark();
  },
  bg: id => (id === "base" ? "" : `background:${GT.META[id].page};color:${GT.META[id].ink}`),
  draw(box, id) {
    if (id === "base") { const sp = new Sphere("spd", 88); sp.level(0.6).text("87.4", null, "m/min"); box.appendChild(sp.el); return; }
    const d = document.createElement("div"); d.className = "tg"; d.style.cssText = "--d:104px"; box.appendChild(d); gtStill(d, id, "c", "spd", 104, 15, 20, "87.4", "m/min");
  },
  /** 접힌 줄의 지금 게이지: 설정 화면을 열 때 */
  show() {
    const c = $("#gtCur"); if (!c || !window.GT || lowSpec.flat() || this.cur === gt.id) return; this.cur = gt.id;
    c.style.cssText = this.bg(gt.id); c.innerHTML = '<span class="gt-prev"></span>'; this.draw(c.firstChild, gt.id);
  },
  /** 카드마다 따로 그려 한꺼번에 멈추지 않게 */
  fill() {
    if (this.filled || !window.GT) return; this.filled = true;
    [...document.querySelectorAll("#gtGrid .gt-card")].forEach((b, n) => setTimeout(() => this.draw(b.querySelector(".gt-prev"), b.dataset.gt), 40 + n * 60));
  },
  mark() {
    document.querySelectorAll("#gtGrid .gt-card").forEach(b => { const cur = b.dataset.gt === gt.id; b.classList.toggle("on", cur); b.classList.toggle("cur", cur); });
    $("#themeNote").textContent = gt.on ? "게이지 테마를 따라요" : ""; $("#themeOpts").classList.toggle("dim", gt.on);
  },
};

const settings = {
  init() {
    gtPick.init();
    document.querySelectorAll("#themeOpts button").forEach(b => b.onclick = () => theme.set(b.dataset.theme));
    document.querySelectorAll("#modeSeg button").forEach(b => b.onclick = () => {
      if (ctl.state === "measure") { toast("측정 중에는 측정 방식을 바꿀 수 없어요."); return; }
      prefs.set("mode", b.dataset.mode); ctl.state = "idle"; ctl.progress = 0; this.renderMode(); home.layout = ""; home.render(); });
    const SINCE = "2027년 1월 2일";   // 시행일: 약관·방침 내용을 바꿔 배포하면 그날로 고친다
    // 베타 약관 (2026-12-29 사용자 선택 1안): 저장 위치와 30일 보관은 sync.js와 맞춘다
    const TERMS = [
      ["베타 버전", "시험 중인 베타 버전입니다.|기능과 화면은 예고 없이 바뀔 수 있습니다.", "오류로 기록이 사라질 수 있습니다.|중요한 기록은 파일로 내보내 보관해야 합니다."],
      ["측정값", "휴대폰 센서로 계산한 참고값입니다.|공식 승차감 검사나 안전 점검을|대신하지 않습니다."],
      ["기록 보관", "기록은 이 기기에 저장합니다.|앱이나 브라우저 데이터를 지우면|함께 지워집니다."],
      ["로그인", "로그인은 선택입니다.|로그인하지 않아도 측정할 수 있습니다.", "로그인하면 계정 정보와 기록을|Google Firebase 서버에 저장합니다.", "지운 기록은 30일 동안 서버에 남습니다.", "설정의 '계정 삭제'를 누르면|계정과 서버의 기록을 모두 지웁니다."],
      ["Apple로 로그인", "Apple이 전달하는|이름, 이메일, 계정 번호만 받습니다.", "'나의 이메일 가리기'를 고르면|Apple이 만든 전달용 주소만 받습니다.|실제 주소는 알 수 없습니다.", "연결은 Apple 계정 설정에서|언제든지 끊을 수 있습니다.|끊어도 서버의 기록은 남습니다.", "Google 계정과는|다른 계정으로 저장될 수 있습니다."],
      ["오류 보고", "비상벨을 누르고 '보내기'를 고른 때만|개발자에게 보냅니다."],
    ];
    // 개인정보 처리방침 (2026-12-29, 사용자가 준 양식: 번호 항목 넷 + 굵은 머리말 목록). sync.js·report가 실제로 보내는 것과 맞춘다. 저장하는 항목이나 기간을 바꾸면 여기도 고친다
    // [제목, 앞글, [굵은 머리말, 첫 줄, 다음 줄…]…]
    const PRIVACY = [
      ["1. 개인정보 수집 항목 및 이용 목적", "",
        ["로그인 정보", "이메일 주소, 이름, 계정 번호, Google 프로필 이미지", "로그인은 선택입니다.", "사용자 식별과|기록 동기화에 사용합니다.", "Apple의 '나의 이메일 가리기'를 고르면|전달용 주소만 저장합니다."],
        ["측정 기록", "측정값, 측정 시각, 기록 이름, 가져온 파일의 구분값", "로그인하지 않으면|이용자의 기기에만 저장합니다.", "로그인하면 동기화를 위해|서버에도 저장합니다."],
        ["오류 보고", "오류가 난 화면과 내용, 지나온 화면, 기기 모델, 운영체제, 브라우저, 화면 크기, 앱 설정, 계정 정보, 직접 쓴 설명, 첨부한 스크린샷", "'보내기'를 누른 때만 보냅니다.|오류를 고치는 데 사용합니다."],
        ["접속 정보", "IP 주소, 브라우저 정보", "로그인 보호와 부정 이용 방지에 사용합니다."]],
      ["2. 개인정보 보관 · 처리 위탁 및 제3자 제공", "이용자의 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 광고와 이용 분석 도구도 사용하지 않습니다. 기능 제공을 위해 아래 외부 서비스를 연동합니다.",
        ["Google Firebase", "회원 인증, 기록 동기화, 오류 보고 저장"],
        ["Google reCAPTCHA", "웹의 부정 이용 방지"],
        ["Apple", "Apple로 로그인"],
        ["Cloudflare", "웹 화면 제공"],
        ["저장 위치", "기록과 오류 보고는 대한민국 서울에 있는 Google 서버에 저장합니다."],   // Firestore asia-northeast3 (2026-12-29 사용자 확인)
        ["국외 이전", "로그인 정보는 미국에 있는 Google LLC 서버에 저장합니다.", "로그인할 때 암호화해 보내고|계정을 삭제할 때까지 보관합니다.", "로그인하지 않으면 이전하지 않으며|측정 기능은 그대로 사용할 수 있습니다.", "Google LLC 문의처: firebase.google.com/support"]],
      ["3. 개인정보 보유 기간 및 파기", "이용자의 개인정보는 계정을 삭제할 때까지 보유하며, 계정을 삭제하면 지체 없이 복구할 수 없게 파기합니다.",
        ["계정 삭제", "설정에서 바로 할 수 있습니다.", "계정 정보, 서버의 기록,|오류 보고를 모두 지웁니다.", "로그인할 수 없으면|아래 이메일로 요청할 수 있습니다.", "Google의 백업에서는|180일 안에 지워집니다."],
        ["지운 기록", "30일이 지나면 다음 동기화 때 서버에서 지웁니다."],
        ["오류 보고", "90일이 지나면 다음 동기화 때 서버에서 지웁니다."],
        ["기기의 정보", "계정을 삭제해도 남습니다.", "앱이나 브라우저 데이터를 지우면|없어집니다."],
        ["Apple 연결 해제", "연결만 끊으면 서버의 기록은 남습니다.", "계정을 삭제하면|연결도 함께 끊습니다."]],
      ["4. 개인정보 보호 문의처", "개인정보의 열람, 정정, 삭제, 처리 정지 요청과 문의는 아래 연락처로 받습니다. 법정대리인도 요청할 수 있습니다. 만 14세 미만은 로그인하지 않고 사용합니다.",
        ["보호책임자", "로엔"], ["이메일", MAIL], ["침해 신고와 상담", "국번 없이 118, 개인정보침해 신고센터"],
        ["시행일", SINCE, "내용이 바뀌면|시행 7일 전에 앱에서 알립니다."]],
    ];
    if (BETA) {   // 로그인·서버가 없는 베타판의 글. 초대한 사람만 여는 것은 Cloudflare Access가 한다 (2027-01-01 사용자 선택)
      TERMS[0].push("초대받은 사람만 사용할 수 있습니다.", "베타 버전은|2027년 1월 16일에 끝납니다.", "1월 17일부터는 새로 측정하거나|파일을 가져올 수 없습니다.|기록 보기와 내보내기는 할 수 있습니다.");
      TERMS.splice(2, TERMS.length,
        ["기록 보관", "기록은 이 기기에만 저장합니다.|다른 기기와 맞춰지지 않습니다.", "앱이나 브라우저 데이터를 지우면|함께 지워집니다.", "아이폰 사파리는 오래 열지 않은|사이트의 기록을 지울 수 있습니다."],
        ["오류 보고", "비상벨에서 메일이나 공유로|직접 보낸 때만|개발자에게 전달됩니다."]);
      const contact = PRIVACY[3];
      contact[1] = "개인정보의 열람, 정정, 삭제, 처리 정지 요청과 문의는 아래 연락처로 받습니다. 법정대리인도 요청할 수 있습니다.";
      PRIVACY.splice(0, PRIVACY.length,
        ["1. 개인정보 수집 항목 및 이용 목적", "베타 버전은 앱 로그인이 없습니다. 초대받은 사람인지 확인한 뒤 열립니다.",
          ["초대 확인", "메일 주소, 접속 시각, IP 주소", "초대받은 사람만|사용하게 하는 데 씁니다."],
          ["측정 기록", "측정값, 측정 시각, 기록 이름, 가져온 파일의 구분값", "이용자의 기기에만 저장합니다.|개발자에게 보내지 않습니다."],
          ["오류 보고", "오류가 난 화면과 내용, 지나온 화면, 기기 모델, 운영체제, 브라우저, 화면 크기, 앱 설정, 직접 쓴 설명, 첨부한 스크린샷, 보낸 사람의 메일 주소", "이용자가 직접 보낸 때만 받습니다.|오류를 고치는 데 사용합니다."],
          ["접속 정보", "IP 주소, 브라우저 정보", "웹 화면 제공과|부정 접속 방지에 사용합니다."]],
        ["2. 개인정보 보관 · 처리 위탁 및 제3자 제공", "이용자의 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 광고와 이용 분석 도구도 사용하지 않습니다. 기능 제공을 위해 아래 외부 서비스를 연동합니다.",
          ["Cloudflare", "웹 화면 제공, 초대 확인"],
          ["Google Gmail", "오류 보고 메일 수신과 보관"],
          ["국외 이전", "초대 확인 정보, 오류 보고 메일, 접속 정보는 국외에 있는 Google과 Cloudflare 서버에서 처리될 수 있습니다."]],
        ["3. 개인정보 보유 기간 및 파기", "개발자가 받은 개인정보는 보유 기간이 지나면 복구할 수 없게 파기합니다.",
          ["초대 메일 주소", "베타가 끝나면 지웁니다."],
          ["오류 보고 메일", "받은 날부터 90일 안에 지웁니다."],
          ["삭제 요청", "아래 이메일로 요청할 수 있습니다."],
          ["기기의 정보", "앱이나 브라우저 데이터를 지우면 없어집니다."]],
        contact);
    }
    const paper = (t, body) => dialog(`<h3>${t}</h3><div class="terms" tabindex="0">${body}</div>
      <div class="acts"><button class="solid" id="dOk">확인</button></div>`, (b, close) => { b.querySelector("#dOk").onclick = close; });
    $("#btnPriv").onclick = () => paper("개인정보 처리방침", PRIVACY.map(([h, lead, ...L]) => `<h4>${h}</h4>${lead ? `<p>${lead}</p>` : ""}<ul>${L.map(([k, first, ...more]) => `<li><b>${k}:</b> ${/\./.test(first) ? first : first.split(", ").map(x => `<span class="ph">${x}</span>`).join(", ")}${more.map(x => `<span class="ln">${phr(x)}</span>`).join("")}</li>`).join("")}</ul>`).join(""));
    $("#btnTerms").onclick = () => paper("베타 버전 약관", TERMS.map(([h, ...p]) => `<h4>${h}</h4>${p.map(x => `<p>${phr(x)}</p>`).join("")}`).join(""));
    const ps = $("#perfSeg");
    if (ps) {
      const show = () => ps.querySelectorAll("button").forEach(b => { const on = b.dataset.perf === String(lowSpec.n()); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      show(); this.perfShow = show;
      ps.querySelectorAll("button").forEach(b => b.onclick = () => {
        const was = lowSpec.flat(), page = $("#pSettings"), y = ps.getBoundingClientRect().top;
        lowSpec.set(+b.dataset.perf); show(); if (was === lowSpec.flat()) return;
        // 최소 모드 ↔ 그 밖: 앱을 새로 불러오지 않고 화면만 다시 그린다. 누른 버튼은 손가락 밑에 그대로 둔다 (2026-12-24)
        applyMode(); gt.apply(); gtPick.mark(); if (isNative()) installer.orient(); stagger(page);
        page.scrollTop += ps.getBoundingClientRect().top - y;
      });
    }
    // 영상 만들기 장치 (2026-12-08): GPU 인코더 · GPU 합성을 먼저 쓰고 안 되면 CPU. 문제가 있을 때만 CPU만으로
    const vs = $("#vdevSeg");
    if (vs) {
      this.vdevShow(); this.vdevCard();
      vs.querySelectorAll("button").forEach(b => b.onclick = () => { prefs.set("vdev", b.dataset.vdev); this.vdevShow(); this.vdevNote(); });
      // 지난 영상 만들기 도중 앱이 꺼졌으면 한 단계 가벼운 방식으로 바꿨다고 알려 준다
      setTimeout(() => { try { const m = typeof videoMaker !== "undefined" && videoMaker.kit.VG.recover(); if (m) { toast(m, 8000); this.vdevShow(); this.vdevNote(); } } catch (e) { /* 무시 */ } }, 1500);
    }
    this.renderMode();
    // 데모 측정: 홈으로 가서 데모 신호로 측정 (일반 / 경사형)
    document.querySelectorAll("#demoBtns button").forEach(b => b.onclick = () => {
      if (ctl.state === "measure") { toast("측정 중에는 데모를 시작할 수 없어요."); return; }
      nav.go(1); setTimeout(() => ctl.startDemo(b.dataset.demo === "incl"), 350);
    });
  },
  vdevCard() { const c = $("#vdevCard"); if (c) c.hidden = !vidOk(); },   // 영상 만들기 설정은 주인 + PC에서만 보인다
  vdevShow() { const v = prefs.get("vdev", "auto"); document.querySelectorAll("#vdevSeg button").forEach(b => { const on = b.dataset.vdev === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); },
  /** '영상 만들기' 안내 글: 이 기기에서 쓸 수 있는 GPU (한 번만 확인). 만들다 앱이 꺼지면 '인코더만' → 'CPU만' 순으로 바꿔 보세요 */
  async vdevNote() {
    const n = $("#vdevNote"); if (!n) return;
    const v = () => prefs.get("vdev", "auto");
    if (v() === "cpu") { n.textContent = "인코더·합성 모두 CPU로 만들어요. 가장 느리지만 안정적이에요."; return; }
    if (typeof videoMaker === "undefined") return;
    if (!this._vp) { n.textContent = "이 기기 확인 중…"; try { this._vp = await videoMaker.kit.VG.probe(); } catch (e) { this._vp = { enc: false, gl: null }; } }
    if (v() === "cpu") return;
    const p = this._vp; n.textContent = v() === "enc" ? `인코더 ${p.enc ? "GPU" : "CPU"} · 합성 CPU` : `인코더 ${p.enc ? "GPU" : "CPU"} · 합성 ${p.gl ? "GPU(" + p.gl + ")" : "CPU"}`;
  },
  renderMode() {
    const mode = ctl.mode, seg = $("#modeSeg"), btns = [...seg.querySelectorAll("button")];
    btns.forEach(b => b.classList.toggle("on", b.dataset.mode === mode));
    const on = btns.find(b => b.dataset.mode === mode), th = seg.querySelector(".thumb");
    requestAnimationFrame(() => { th.style.width = on.offsetWidth + "px"; th.style.transform = `translateX(${on.offsetLeft - 4}px)`; });
    $("#modeDesc").textContent = mode === "auto" ? "내려놓으면 시작, 들면 끝나요" : "버튼으로 시작하고 끝내요";
  },
};

/* ════════════════════════════════════════════════════════════════
   도움말
   ════════════════════════════════════════════════════════════════ */
const help = {
  i: 0, first: false, P: [], N: 0, sec: [],
  build() {
    const phone = (x, y, w, h, extra = "") => `<g ${extra}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * .18}" fill="var(--ink)"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="${w * .14}" fill="url(#hscr)"/><circle cx="${x + w / 2}" cy="${y + h * .42}" r="${w * .22}" fill="rgba(255,255,255,.5)" stroke="#fff" stroke-width="1.2"/><path d="M${x + w * .28} ${y + h * .46} q${w * .11} -4 ${w * .22} 0 t${w * .22} 0 v${w * .12} h-${w * .44} z" fill="#2C46BE" opacity=".85"/></g>`;
    const defs = `<defs><linearGradient id="hscr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E3E9F2"/><stop offset="1" stop-color="#D8E0EC"/></linearGradient>
      <linearGradient id="hwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--surface)"/><stop offset="1" style="stop-color:var(--surface-2)"/></linearGradient>
      <linearGradient id="hrail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8EBF5"/><stop offset=".5" stop-color="#9AA3BD"/><stop offset="1" stop-color="#C9CFE0"/></linearGradient>
      <linearGradient id="hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E80D4"/><stop offset="1" stop-color="#17289A"/></linearGradient>
      <clipPath id="hcl"><circle cx="150" cy="128" r="46"/></clipPath>
      <clipPath id="hcar"><rect x="40" y="24" width="220" height="252" rx="22"/></clipPath></defs>`;
    const car = `<rect x="40" y="24" width="220" height="252" rx="22" fill="url(#hwall)"/>
      <path d="M40 228 L260 228" stroke="var(--line)" stroke-width="2"/>
      <rect x="66" y="182" width="10" height="20" rx="3" fill="#A9B0C6"/><rect x="224" y="182" width="10" height="20" rx="3" fill="#A9B0C6"/>
      <rect x="58" y="172" width="184" height="14" rx="7" fill="url(#hrail)"/>`;
    const s1 = `<svg viewBox="0 0 300 300" class="ill">${defs}${car}
      <g class="h1-phone">${phone(132, 96, 36, 76)}</g>
      <circle class="h1-ring" cx="150" cy="172" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`;
    const s2 = `<svg viewBox="0 0 300 300" class="ill">${defs}
      <rect x="86" y="20" width="128" height="260" rx="28" fill="var(--ink)"/><rect x="92" y="26" width="116" height="248" rx="23" fill="url(#hscr)"/>
      <rect x="132" y="34" width="36" height="8" rx="4" fill="var(--ink)"/>
      <circle cx="150" cy="128" r="46" fill="rgba(255,255,255,.55)"/>
      <g clip-path="url(#hcl)"><g class="h2-water"><path d="M60 0 q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 v120 h-270 z" fill="url(#hw)" class="h2-wave"/></g></g>
      <circle cx="150" cy="128" r="46" fill="none" stroke="#fff" stroke-width="2"/><ellipse cx="136" cy="108" rx="16" ry="9" fill="rgba(255,255,255,.7)"/>
      <rect class="h2-txt" x="112" y="190" width="76" height="10" rx="5" fill="#9AA0B8"/><rect x="122" y="208" width="56" height="8" rx="4" fill="#C9CDDB"/>
      <rect x="112" y="240" width="76" height="20" rx="10" fill="#fff" stroke="#E1E4EF"/></svg>`;
    const s3 = `<svg viewBox="0 0 300 300" class="ill">${defs}${car}
      <g clip-path="url(#hcar)"><g class="h3-lift">${phone(132, 96, 36, 76)}</g></g>
      <g class="h3-badge"><rect x="98" y="34" width="104" height="30" rx="9" fill="#D23F47"/><rect x="113" y="44" width="10" height="10" rx="2" fill="#fff"/><text x="160" y="54" font-size="12" font-weight="800" fill="#fff" text-anchor="middle" font-family="NanumSquareNeo, sans-serif">측정 종료</text></g></svg>`;
        // ── 새 장들의 그림: 휴대폰 화면 틀 + 안에 들어갈 장면 (2026-12-02)
    const th = gt.on ? gt.id : null, C = th ? GT.tone(th) : { acc: "#2C46BE", lat: "#94657F", spd: "#65518E", btn: "#2C46BE" };
    const scr = inner => `<svg viewBox="0 0 300 300" class="ill" aria-hidden="true">${defs}
      <rect x="86" y="14" width="128" height="272" rx="26" fill="var(--ink)"/><rect x="91" y="19" width="118" height="262" rx="22" fill="url(#hscr)"/>
      <rect x="132" y="26" width="36" height="7" rx="3.5" fill="var(--ink)"/>${inner}</svg>`;
    const T = (x, y, s, t, fill = "#fff", w = 800, a = "middle") => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${fill}" text-anchor="${a}" font-family="NanumSquareNeo, sans-serif">${t}</text>`;
    const ball = (x, y, r, c, t) => th ? `<image href="${gt.art("ball-" + c, () => GT.body(th, "c", c === C.acc ? "acc" : c === C.lat ? "lat" : "spd", { v: .55 }, 160))}" x="${x - r * 1.12}" y="${y - r * 1.12}" width="${r * 2.24}" height="${r * 2.24}"/>${t ? T(x, y + r * .18, r * .46, t, th === "G1" ? "#262a35" : "#fff") : ""}` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><ellipse cx="${x - r * .3}" cy="${y - r * .45}" rx="${r * .4}" ry="${r * .22}" fill="rgba(255,255,255,.45)"/>${t ? T(x, y + r * .15, r * .5, t) : ""}`;
    const bar = (x, y, w, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="#9AA0B8" opacity="${o}"/>`;
    const card = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="#E1E4EF"/>`;
    const ring = (x, y, r = 11) => `<circle class="hr" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="2.4" style="transform-origin:${x}px ${y}px"/>`;
    const up = (x, y) => `<g class="hup"><path d="M${x - 9} ${y + 5} l9 -9 l9 9" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const pill = (x, y, w, h, f, t, tc = "#fff", s = 9) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${f}"/>${T(x + w / 2, y + h / 2 + s * .36, s, t, tc)}`;
    const ill = {
      live: scr(`${ball(150, 78, 25, C.acc, "0.12")}${ball(150, 138, 25, C.lat, "3.4")}${ball(150, 198, 25, C.spd, "59")}${up(150, 244)}${T(150, 266, 9, "자세히 볼래요", "#5B627C", 800)}`),
      btns: scr(`${ball(150, 100, 34, C.spd, "59.2")}${T(150, 144, 9, "m/min", "#5B627C")}
        <circle cx="116" cy="206" r="14" fill="#fff" stroke="#C9CDDB"/><path d="M110 206 a6 6 0 1 1 2 4.5 M110 201 v5 h5" fill="none" stroke="#5B627C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="146" cy="206" r="14" fill="#fff" stroke="#C9CDDB"/><rect x="141" y="200" width="3.6" height="12" rx="1.4" fill="#5B627C"/><rect x="148.4" y="200" width="3.6" height="12" rx="1.4" fill="#5B627C"/>
        ${pill(166, 194, 38, 24, "#D23F47", "정지", "#fff", 10)}
        <circle class="hhold" cx="116" cy="206" r="19" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="120" transform="rotate(-90 116 206)"/>
        ${T(116, 240, 8, "길게", "var(--accent)", 800)}`),
      manual: scr(`<rect x="104" y="58" width="92" height="26" rx="13" fill="#fff" stroke="#E1E4EF"/><rect x="150" y="61" width="43" height="20" rx="10" fill="#1B2A63"/>${T(127, 75, 9, "자동", "#5B627C")}${T(171, 75, 9, "수동")}
        ${ball(150, 150, 30, C.acc, "")}${pill(112, 214, 76, 28, "#1B2A63", "측정 시작", "#fff", 11)}${ring(150, 228, 20)}`),
      list: scr(`${[52, 116, 180].map((y, k) => `${card(99, y, 102, 54)}${bar(108, y + 10, 46)}${bar(108, y + 22, 30, .6)}<circle cx="116" cy="${y + 40}" r="7" fill="${C.acc}"/><circle cx="140" cy="${y + 40}" r="7" fill="${C.lat}"/><circle cx="164" cy="${y + 40}" r="7" fill="${C.spd}"/>`).join("")}${ring(150, 80, 26)}`),
      detail: scr(`<rect x="99" y="48" width="102" height="34" rx="10" fill="#fff" stroke="#C9C6F2" stroke-width="2"/>${bar(108, 60, 70)}${bar(108, 70, 48, .6)}
        ${[112, 160, 208].map((y, k) => `${ball(124, y, 19, [C.acc, C.lat, C.spd][k], "")}${bar(152, y - 8, 40)}${bar(152, y + 4, 28, .6)}`).join("")}${up(150, 262)}`),
      search: scr(`<rect x="99" y="46" width="102" height="24" rx="12" fill="#fff" stroke="#C9CDDB"/><circle cx="114" cy="57" r="5" fill="none" stroke="#5B627C" stroke-width="2"/><path d="M118 61 l5 5" stroke="#5B627C" stroke-width="2" stroke-linecap="round"/>${T(160, 61, 10, "ㅂㄱ", "#1B2A63", 800)}
        ${card(99, 90, 102, 58)}${bar(108, 102, 44)}${bar(108, 114, 28, .6)}<circle cx="116" cy="134" r="6" fill="${C.acc}"/><circle cx="136" cy="134" r="6" fill="${C.lat}"/><circle cx="156" cy="134" r="6" fill="${C.spd}"/>
        ${ring(150, 119, 22)}
        ${card(99, 160, 102, 58)}${bar(108, 172, 36, .5)}${bar(108, 184, 24, .35)}`),
      imp: scr(`<circle cx="150" cy="96" r="34" fill="${C.btn}"/><path d="M150 78 v28 m-12 -10 l12 12 l12 -12 M136 116 h28" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        ${pill(108, 148, 38, 20, "#fff", "CSV", "#1B2A63", 10).replace('fill="#fff"', 'fill="#fff" stroke="#C9CDDB"')}${pill(154, 148, 38, 20, "#fff", "TXT", "#1B2A63", 10).replace('fill="#fff"', 'fill="#fff" stroke="#C9CDDB"')}
        ${card(99, 186, 102, 40)}${bar(108, 198, 46)}${bar(108, 210, 28, .6)}${card(99, 234, 102, 40)}${bar(108, 246, 40, .5)}`),
      sel: scr(`${[48, 98, 148].map((y, k) => `${card(99, y, 102, 42)}<circle cx="114" cy="${y + 21}" r="8" fill="${k < 2 ? "var(--accent)" : "#fff"}" stroke="${k < 2 ? "var(--accent)" : "#C9CDDB"}" stroke-width="1.6"/>${k < 2 ? `<path d="M110 ${y + 21} l3 3 l6 -6" fill="none" stroke="${th && GT.META[th].dark ? "#10131c" : "#fff"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}${bar(130, y + 12, 52)}${bar(130, y + 24, 34, .6)}`).join("")}
        ${T(150, 212, 9, "처음과 끝 기록 고르기", "#5B627C")}${pill(99, 226, 46, 22, "#D23F47", "삭제", "#fff", 9)}${pill(151, 226, 50, 22, "#1B2A63", "내보내기", "#fff", 9)}`),
      theme: scr(`${card(99, 92, 102, 70)}${T(150, 114, 9, "테마 선택", "#1B2A63")}<rect x="105" y="124" width="90" height="26" rx="13" fill="#E3E9F2"/><rect x="107" y="126" width="30" height="22" rx="11" fill="#1B2A63"/>${T(122, 141, 8, "라이트")}${T(152, 141, 8, "다크", "#5B627C")}${T(178, 141, 8, "시스템", "#5B627C")}${ring(122, 137, 16)}`),
      mode: scr(`${card(99, 46, 102, 64)}${T(150, 66, 9, "측정 방식", "#1B2A63")}<rect x="108" y="74" width="84" height="26" rx="13" fill="#E3E9F2"/><rect x="110" y="76" width="40" height="22" rx="11" fill="#1B2A63"/>${T(130, 91, 9, "자동")}${T(171, 91, 9, "수동", "#5B627C")}
        ${card(99, 122, 102, 64)}${T(150, 142, 9, "데모 측정", "#1B2A63")}${pill(108, 152, 40, 24, "#fff", "일반", "#1B2A63", 9).replace('fill="#fff"', 'fill="#fff" stroke="#C9CDDB"')}${pill(152, 152, 40, 24, "#fff", "경사형", "#1B2A63", 9).replace('fill="#fff"', 'fill="#fff" stroke="#C9CDDB"')}${ring(172, 164, 16)}`),
      perf: scr(`${card(99, 70, 102, 96)}${T(150, 92, 9, "성능 모드", "#1B2A63")}<rect x="112" y="116" width="76" height="4" rx="2" fill="#C9CDDB"/><rect x="112" y="116" width="38" height="4" rx="2" fill="#1B2A63"/>
        ${[0, 1, 2, 3, 4].map(k => `<circle cx="${112 + k * 19}" cy="118" r="${k === 2 ? 8 : 4.5}" fill="${k <= 2 ? "#1B2A63" : "#C9CDDB"}"/>`).join("")}${T(112, 146, 8, "최소", "#5B627C")}${T(188, 146, 8, "극한", "#5B627C")}
        ${T(150, 200, 9, "느리면 낮추기", "#5B627C")}${T(150, 214, 9, "멋을 원하면 높이기", "#5B627C")}`),
      sync: scr(`${card(99, 44, 102, 118)}${T(150, 64, 9, "기기 연동", "#1B2A63")}
        <rect x="108" y="74" width="84" height="24" rx="12" fill="#fff" stroke="#C9CDDB"/>${T(150, 90, 9, "Google로 로그인", "#1B2A63")}<rect x="108" y="104" width="84" height="24" rx="12" fill="#fff" stroke="#C9CDDB"/>${T(150, 120, 9, "Apple로 로그인", "#1B2A63")}
        <circle cx="130" cy="146" r="9" fill="#E3E9F2"/><path d="M126 146 a4 4 0 1 1 1.4 3 M126 142 v4 h4" fill="none" stroke="#1B2A63" stroke-width="1.6" stroke-linecap="round"/><circle cx="170" cy="146" r="9" fill="#E3E9F2"/><path d="M165.5 143 h9 M167 143 v-2 h6 v2 M166 143 l.7 9 h6.6 l.7 -9" fill="none" stroke="#1B2A63" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        ${T(150, 190, 9, "지운 기록은 30일 보관", "#5B627C")}`),
      qm: scr(`<circle cx="186" cy="52" r="14" fill="#fff" stroke="#C9CDDB"/>${T(186, 58, 16, "?", "#1B2A63", 900)}${ring(186, 52, 18)}
        ${ball(150, 120, 30, C.acc, "")}${bar(118, 170, 64)}${bar(128, 184, 44, .6)}${pill(116, 226, 68, 26, "#1B2A63", "측정", "#fff", 10)}`),
    };
    const sec = ["측정", "기록 관리", "설정"];
    const s2t = th && scr(`${["frame", "leafL", "leafR"].map(u => `<image href="assets/lift-${u}.webp" x="105" y="84" width="90" height="95"/>`).join("")}${bar(112, 200, 76)}${bar(122, 214, 56, .6)}`);
    // 문구: 2026-12-29 사용자 선택(2안, 짧은 '~합니다' 말투). | 는 줄이 바뀌어도 되는 자리다 (phr)
    const P = [
      { s: 0, t: "두세요.", h: s1, p: ["휴대폰을 바닥에 놓거나|벽에 거치합니다."] },
      { s: 0, t: "보세요.", h: s2t || s2, p: ["0.5초 동안 가만히 두면|측정을 시작합니다."] },
      { s: 0, t: "가져가세요.", h: s3, p: ["휴대폰을 가져가면|측정을 종료합니다.", `<span class="inline-stop"><i></i>즉시 정지</span>를 눌러도 종료합니다.`] },
      { s: 0, t: "측정 화면", h: ill.live, p: ["가감속도, 흔들림, 속력을|표시합니다.", "위로 쓸면|그래프가 나옵니다."] },
      { s: 0, t: "측정 중 버튼", h: ill.btns, p: ["리셋과 일시정지는|길게 누릅니다.", "정지는 한 번만 누릅니다."] },
      { s: 0, t: "수동 측정", h: ill.manual, p: ["'수동'은 버튼으로|시작하고 종료합니다."] },
      { s: 1, t: "기록 목록", h: ill.list, p: ["기록은 자동으로 저장합니다.", "카드를 누르면|결과가 열립니다."] },
      !ML.on && { s: 1, t: "간단히 · 자세히", h: ill.detail, p: ["위로 쓸면|자세히 화면이 열립니다.", "맨 아래에서 한 번 더 쓸면|돌아갑니다."] },
      { s: 1, t: "이름과 검색", h: ill.search, p: ["길게 누르면|이름을 바꿀 수 있습니다.", "돋보기로|이름이나 초성을 검색합니다."] },
      { s: 1, t: "파일 가져오기", h: ill.imp, p: ["CSV, TXT 파일을|가져옵니다.", "같은 파일은|한 번만 가져옵니다."] },
      { s: 1, t: "내보내기 · 삭제", h: ill.sel, p: [ML.on ? "'선택'을 누르고|기록을 고릅니다." : "'선택'을 누르고|처음과 끝 기록을 고릅니다.", BETA ? "삭제한 기록은|되돌릴 수 없습니다." : "로그인하지 않았다면|삭제한 기록은 되돌릴 수 없습니다."] },
      { s: 2, t: "테마", h: ill.theme, p: ["라이트, 다크, 시스템 중에서|고릅니다."] },
      { s: 2, t: "측정 방식 · 데모", h: ill.mode, p: ["측정 방식은|자동과 수동입니다.", "데모는 센서 없이|화면을 미리 봅니다."] },
      { s: 2, t: "성능 모드", h: ill.perf, p: ["다섯 단계 중에서 고릅니다.", "화면이 버벅이면|단계를 낮춥니다."] },
      !BETA && { s: 2, t: "로그인과 동기화", h: ill.sync, p: ["로그인하면|기기끼리 기록을 맞춥니다.", "지운 기록은|30일 동안 보관합니다."] },
      { s: -1, t: "도움이 필요하면", h: ill.qm, p: ["? 버튼을 누르면|이 설명이 나옵니다."] },
    ].filter(Boolean);
    this.P = P; this.N = P.length; this.sec = sec;
    const N = P.length, w = `calc(${N * 100}% + ${N * 40}px)`;
    const eyebrow = (k) => { const s = P[k].s; if (s < 0) return ""; const same = P.filter(x => x.s === s), n = same.indexOf(P[k]) + 1; return `<div class="help-eye">${sec[s]} · ${n}/${same.length}</div>`; };
    $("#helpIn").innerHTML = `<style>
      .h1-phone { animation: h1 3.4s cubic-bezier(.3,.7,.3,1) infinite; }
      @keyframes h1 { 0% { transform: translateY(-80px) rotate(-8deg); opacity: 0; transform-origin: 150px 170px; } 15% { opacity: 1; } 50%, 85% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(0); opacity: 0; } }
      .h1-ring { transform-origin: 150px 172px; animation: h1r 3.4s ease-out infinite; opacity: 0; }
      @keyframes h1r { 0%, 50% { transform: scale(.4); opacity: 0; } 55% { opacity: .9; } 85% { transform: scale(4); opacity: 0; } 100% { opacity: 0; } }
      .h2-water { animation: h2 3.6s cubic-bezier(.3,.8,.3,1) infinite; }
      @keyframes h2 { 0% { transform: translateY(178px); } 55%, 85% { transform: translateY(98px); } 100% { transform: translateY(178px); } }
      .h2-wave { animation: h2w 1.8s linear infinite; }
      @keyframes h2w { to { transform: translateX(-60px); } }
      .h2-txt { animation: h2t 3.6s ease infinite; }
      @keyframes h2t { 0%, 20% { opacity: .3; } 40%, 60% { opacity: 1; } 75%, 100% { opacity: 0; } }
      .h3-lift { animation: h3 4s cubic-bezier(.5,0,.3,1) infinite; }
      @keyframes h3 { 0%, 30% { transform: none; opacity: 1; } 75% { transform: translateY(-190px); opacity: 1; } 84%, 100% { transform: translateY(-190px); opacity: 0; } }
      .h3-badge { animation: h3b 4s ease infinite; transform-origin: 150px 49px; }
      @keyframes h3b { 0%, 55% { opacity: 0; transform: scale(.6); } 63%, 94% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
      @media (prefers-reduced-motion: reduce) { .h1-phone, .h1-ring, .h2-water, .h2-wave, .h2-txt, .h3-lift, .h3-badge { animation: none; opacity: 1; } }
    
      .hr { animation: hr 1.8s ease-out infinite; }
      @keyframes hr { 0% { transform: scale(.5); opacity: 0; } 30% { opacity: .95; } 100% { transform: scale(1.5); opacity: 0; } }
      .hup { animation: hup 1.6s ease-in-out infinite; }
      @keyframes hup { 0%, 20% { transform: translateY(8px); opacity: 0; } 60% { opacity: 1; } 100% { transform: translateY(-14px); opacity: 0; } }
      .hhold { animation: hhold 2.4s ease-in-out infinite; }
      @keyframes hhold { 0% { stroke-dashoffset: 120; } 55%, 100% { stroke-dashoffset: 0; } }
      @media (prefers-reduced-motion: reduce) { .hr, .hup, .hhold { animation: none; opacity: 1; } }
    </style>
    <div class="top"><div class="help-tabs" id="hTabs">${sec.map((n, i) => `<button data-s="${i}">${n}</button>`).join("")}</div><span style="flex:1"></span>
      ${this.first ? `<button class="help-skip" id="hSkip">건너뛰기</button>` : `<button class="round-btn" id="hClose" aria-label="닫기">${ICON.close}</button>`}</div>
    <div class="help-track" id="hTrack" style="width:${w}">
      ${P.map((x, k) => `<div class="help-slide" style="width:${100 / N}%">${gt.on ? GT.paint(gt.id, x.h) : x.h}${eyebrow(k)}<h1>${x.t}</h1>${x.p.map(t => `<p>${phr(t)}</p>`).join("")}</div>`).join("")}
    </div>
    <div class="dots" id="hDots"></div>
    <button class="pill-btn primary help-next" id="hNext">다음</button>`;
    if ($("#hClose")) $("#hClose").onclick = () => nav.back();
    if ($("#hSkip")) $("#hSkip").onclick = () => nav.back();
    $("#hTabs").querySelectorAll("button").forEach(b => b.onclick = () => this.go(P.findIndex(x => x.s === +b.dataset.s)));
    $("#hNext").onclick = () => (this.i < N - 1 ? this.go(this.i + 1) : nav.back());
    swipe($("#hTrack"), dir => this.go(clamp(this.i + dir, 0, N - 1)), dx => { $("#hTrack").style.transform = `translateX(calc(${-this.i * 100 / N}% + ${dx}px))`; }, () => this.go(this.i));
  },
  /** 처음 켰을 때(first)는 건너뛸 수 있고, 한 번 닫으면 다시 자동으로 뜨지 않는다. 그 뒤에는 ? 버튼을 눌렀을 때만 */
  open(first) { this.first = !!first; this.build(); this.go(0); nav.openSheet("help"); },
  seen() { prefs.set("tut.seen", "1"); this.first = false; },
  /** 장 이동: 구역이 바뀌면 위쪽 구역 버튼과 점이 함께 바뀐다 (처음 켰을 때는 '다음'만 눌러도 구역이 차례로 넘어간다) */
  go(i) {
    this.i = i; const t = $("#hTrack"); if (!t) return;
    $("#helpIn").scrollLeft = 0;   // 초점 이동 등으로 옆으로 밀려 있으면 제자리로 (2026-12-24)
    const P = this.P, N = this.N, s = P[i].s;
    t.style.transition = ""; t.style.transform = `translateX(${-i * 100 / N}%)`;
    $("#hTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.s === s));
    const idx = P.map((x, k) => k).filter(k => P[k].s === s);
    const d = $("#hDots"); d.innerHTML = idx.map(k => `<i class="${k === i ? "on" : ""}"></i>`).join("");
    d.querySelectorAll("i").forEach((el, n) => el.onclick = () => this.go(idx[n]));
    const last = i === N - 1;
    $("#hNext").textContent = last ? (this.first ? "시작하기" : "닫기") : "다음";
  },
};

/* ───────── 가로 스와이프 공통 ───────── */
/** 세로로 쓸어 넘기기 (2026-11-25 사용자 확정): 간단히·자세히 모두 아래에서 위로 쓸면 서로 바뀐다
 *  (아래로 쓸기는 브라우저 '당겨서 새로 고침'과 겹쳐서 쓰지 않는다)
 *  간단히 → 자세히: 어디서든 한 번 위로 쓸면 바로 (2026-11-25 사용자 요청)
 *  자세히 → 간단히: 내용이 길어 읽으며 스크롤하므로 맨 아래에 있을 때만 받는다 (스크롤하다 갑자기 접히지 않게).
 *  터치 이벤트로 받는다: 화면이 스크롤되기 시작해도 끝까지 따라가려고 */
function vswipe(el, onToggle, canStart = () => true, isDetail = () => false) {
  let sx = 0, sy = 0, t0 = 0, on = false, atTop = false, atBottom = false, left = 0;
  el.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !canStart(e)) { on = false; return; }
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; t0 = e.timeStamp; on = true;
    atTop = el.scrollTop <= 2; atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    left = Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop);   // 아래로 더 내릴 수 있는 거리
  }, { passive: true });
  el.addEventListener("touchend", e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy, dt = e.timeStamp - t0;
    // 살짝 쓸면 화면 바닥까지만 내려가고, 바닥에 닿고도 더 쓸 만큼(남은 거리 + 70px, 최대 230px) 강하게 쓸어야 자세히로 넘어간다 (2026-12-01)
    const need = isDetail() ? 70 : Math.min(left + 70, 230);
    if (dt > (isDetail() ? 700 : 1500) || Math.abs(dy) < need || Math.abs(dy) < Math.abs(dx) * 1.5) return;
    if (dy < 0 && (atBottom || !isDetail())) onToggle();
  }, { passive: true });
  el.addEventListener("touchcancel", () => { on = false; }, { passive: true });
}
/** 플립 커버: 위아래로 쓸어 쪽 이동. 쪽 안에서 스크롤하다 끝에 닿은 방향으로만 넘어간다 */
function vpager(el, onGo, canStart, getPage) {
  let sx = 0, sy = 0, t0 = 0, on = false, top = false, bot = false;
  el.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !canStart(e)) { on = false; return; }
    const t = e.touches[0], p = getPage(); sx = t.clientX; sy = t.clientY; t0 = e.timeStamp; on = true;
    top = !p || p.scrollTop <= 2; bot = !p || p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
  }, { passive: true });
  el.addEventListener("touchend", e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (e.timeStamp - t0 > 800 || Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    if (dy < 0 && bot) onGo(1); else if (dy > 0 && top) onGo(-1);
  }, { passive: true });
  el.addEventListener("touchcancel", () => { on = false; }, { passive: true });
}
/** 플립 커버: 왼쪽으로 쓸기. strip이 없으면(간단히) onEnter, 있으면(자세히) 맨 끝에서 왼쪽·맨 처음에서 오른쪽일 때 onExit */
function hswipe(el, getStrip, onEnter, onExit, canStart) {
  let sx = 0, sy = 0, t0 = 0, on = false, strip = null, atStart = false, atEnd = false;
  el.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !canStart(e)) { on = false; return; }
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; t0 = e.timeStamp; on = true;
    strip = getStrip();
    if (strip) { atStart = strip.scrollLeft <= 2; atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2; }
  }, { passive: true });
  el.addEventListener("touchend", e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (e.timeStamp - t0 > 800 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (!strip) { if (dx < 0) onEnter(); return; }
    if ((dx < 0 && atEnd) || (dx > 0 && atStart)) onExit();
  }, { passive: true });
  el.addEventListener("touchcancel", () => { on = false; }, { passive: true });
}
/** 자세히 가로 쪽: 지금 쪽에 맞춰 점 표시 */
function flipDots(strip, dots) {
  const set = () => { const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); dots.querySelectorAll("i").forEach((d, k) => d.classList.toggle("on", k === i)); };
  strip.addEventListener("scroll", set, { passive: true }); set();
}
/** 손가락은 처음에 살짝 위아래로 움직였다가 옆으로 가는 일이 많은데, 그러면 브라우저가 세로 스크롤로 보고 포인터를 끊는다(pointercancel).
 *  기기마다 이 판정이 달라 일부 기기에서 쓸기를 자주 놓쳤다. 터치 이벤트는 끝까지 오므로, 끊긴 쓸기는 손을 뗄 때 전체 움직임이 뚜렷하게 가로인지 보고 넘긴다 (2027-01-02) */
function swipe(el, onCommit, onMove, onCancel, canStart = () => true) {
  let sx = 0, sy = 0, dx = 0, active = false, dragging = false, id = null, t0 = 0, tr = [];   // tr: 최근 움직임 [시각, dx]
  let lost = false, tx = 0, ty = 0, ts = 0, one = false;   // lost: 포인터가 끊겨 터치로 마저 판단할 쓸기
  el.addEventListener("pointerdown", e => {
    if (active && !e.isPrimary || !canStart(e)) return;   // 쓸는 중에 다른 손가락·손바닥이 닿아도 처음 손가락을 계속 따라간다 (2027-01-02)
    active = true; dragging = false; lost = false; sx = e.clientX; sy = e.clientY; dx = 0; id = e.pointerId; t0 = e.timeStamp; tr = [[t0, 0]];
  });
  el.addEventListener("pointermove", e => {
    if (!active || e.pointerId !== id) return;
    dx = e.clientX - sx; const dy = e.clientY - sy;
    tr.push([e.timeStamp, dx]); while (tr.length > 2 && e.timeStamp - tr[0][0] > 100) tr.shift();
    if (!dragging) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { active = false; lost = true; return; }
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) { dragging = true; el.style.transition = "none"; el.classList.add("dragging"); try { el.setPointerCapture(id); } catch (er) { /* 무시 */ } }
    }
    if (dragging) onMove(dx);
  });
  const end = e => {
    if (!active || (e && e.pointerId !== id)) return;
    active = false;
    const cut = e.type === "pointercancel"; if (cut) lost = e.isTrusted;   // 길게 누르기가 일부러 끊은 것(isTrusted가 아님)은 되살리지 않는다
    if (!dragging) return;
    dragging = false; el.style.transition = ""; el.classList.remove("dragging");
    if (cut) { onCancel(); return; }
    const T = e.timeStamp, v = Math.abs(dx) / Math.max(1, T - t0), [ta, xa] = tr[0];
    const flick = Math.abs(dx) > 24 && (dx - xa) * Math.sign(dx) / Math.max(16, T - ta) > 0.25;   // 대고 있다가 짧게 튕긴 것: 손을 떼기 직전의 빠르기로 본다 (2027-01-02)
    if (Math.abs(dx) > el.parentElement.clientWidth * 0.2 || v > 0.5 || flick) onCommit(dx < 0 ? 1 : -1); else onCancel();
    // 끌기 후 클릭 막기
    const stop = ev => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener("click", stop, true); };
    window.addEventListener("click", stop, true); setTimeout(() => window.removeEventListener("click", stop, true), 50);
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  el.addEventListener("touchstart", e => {
    one = e.touches.length === 1 && canStart(e); if (!one) return;
    const t = e.touches[0]; tx = t.clientX; ty = t.clientY; ts = e.timeStamp;
  }, { passive: true });
  el.addEventListener("touchend", e => {
    if (!one || !lost) return; one = lost = false;
    const t = e.changedTouches[0], x = t.clientX - tx, y = t.clientY - ty;
    if (e.timeStamp - ts > 800 || Math.abs(x) < 60 || Math.abs(x) < Math.abs(y) * 2) return;
    onCommit(x < 0 ? 1 : -1);
  }, { passive: true });
  el.addEventListener("touchcancel", () => { one = false; }, { passive: true });
}

/* ════════════════════════════════════════════════════════════════
   화면 이동: [기록 관리] ← [홈] → [설정]
   뒤로 가기는 한 단계 위로: 기록 상세 → 기록 관리, 선택 모드 → 기록 관리, 기록 관리·설정·도움말 → 홈
   브라우저 기록(#해시)과 같은 순서의 스택을 따로 들고 있어서 휴대폰의 뒤로 가기와 화면의 뒤로 버튼이 똑같이 움직인다.
   ════════════════════════════════════════════════════════════════ */
const nav = {
  page: 1, overlay: null, stack: [""],
  init() {
    const pager = $("#pager");
    swipe(pager, dir => this.go(clamp(this.page + dir, 0, 2)),
      dx => { const W = pager.parentElement.clientWidth; const edge = (this.page === 0 && dx > 0) || (this.page === 2 && dx < 0); pager.style.transform = `translateX(${-this.page * W + (edge ? dx * 0.3 : dx)}px)`; bgFx.drag(dx, W); },
      () => this.go(this.page),
      e => !isFlip() && !this.overlay && !records.selecting && !records.searching && !e.target.closest("input, .seg, .switch, .fl-strip"));
    // 플립 커버: 위아래로 쓸어 기록 관리 · 측정 · 설정 사이를 이동 (쪽 안의 스크롤이 끝에 닿았을 때)
    vpager($(".pager-wrap"), dir => this.go(clamp(this.page + dir, 0, 2)),
      e => isFlip() && !this.overlay && !records.selecting && !records.searching && !e.target.closest("input, .seg, .switch, .hold"),
      () => $(["#pRecords", "#pHome", "#pSettings"][this.page]));
    $("#navRecords").onclick = () => this.go(0);
    $("#navHome").onclick = () => this.go(1);
    $("#navSettings").onclick = () => this.go(2);
    $("#btnHelp").onclick = () => help.open();
    document.addEventListener("click", e => { if (e.target.closest("button.sos")) report.open(); });   // 비상벨: 어느 화면에서든 같은 창
    // 홈(측정): 아래에서 위로 쓸면 간단히 ↔ 자세히
    const okHome = e => ctl.state === "measure" && !isFlip() && this.page === 1 && !this.overlay && !e.target.closest("input, .seg, .switch, .hold");
    vswipe($("#pHome"), () => { home.detail = !home.detail; home.render(); unstick($("#pHome")); }, okHome, () => home.detail);
    // 기록 보기: 같은 방식 (자세히는 뒤로 가기 기록과 함께)
    vswipe($("#detailIn"), () => { if (!detail.rec) return; if (detail.detail) nav.back(); else { detail.setDetail(true); nav.push("recordfull"); } },
      e => !ML.on && !isFlip() && !e.target.closest("input, button"), () => detail.detail);
    // 플립 커버: 왼쪽으로 쓸면 자세히, 자세히의 맨 끝에서 다시 왼쪽(또는 처음에서 오른쪽)으로 쓸면 간단히
    hswipe($("#pHome"), () => $("#flStripH"), () => { if (ctl.state === "measure" && !home.detail) { home.detail = true; home.render(); } },
      () => { home.detail = false; home.render(); },
      e => (isFlip() || isLow() && home.detail) && this.page === 1 && !this.overlay && !e.target.closest("input, .hold"));
    hswipe($("#detailIn"), () => $("#flStrip"), () => { if (detail.rec && !detail.detail) { detail.setDetail(true); nav.push("recordfull"); } },
      () => nav.back(), e => (isFlip() || isLow() && detail.detail) && !e.target.closest("input"));
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);   // 항상 홈에서 시작
    window.addEventListener("hashchange", () => this.onHash());
    // 안드로이드 앱: 하드웨어 뒤로가기를 앱이 직접 처리 — 기록을 보다가 뒤로 가면 앱이 닫히던 것 (0.16.12). 대화상자가 열려 있으면 그것부터 닫고, 홈에서만 앱을 나간다
    if (isNative()) {
      const A = Capacitor.Plugins && Capacitor.Plugins.App;
      if (A) try { A.addListener("backButton", () => {
        if (ask.on) { A.exitApp(); return; }
        const d = $("#dlgBack"); if (d && !d.hidden) { const c = d.querySelector("#dN, #dC, #dX, #hC, #sX, #dOk"); if (c) c.click(); return; }   // 취소·닫기·확인 버튼을 대신 누른다. 버튼이 없는 진행 창은 그대로 둔다
        if (explain.el) { explain.close(); return; }   // 기록 자세히의 설명 카드만 닫는다
        if (ctl.replay) { ctl.endReplay(true); return; }
        if (this.stack.length > 1) { this.back(); return; }
        if (ctl.state === "measure" && ctl.hasRide(ctl.recOf(ctl.vert.length))) {   // 엘리베이터를 재는 중: 앱을 바로 끄지 않고 묻는다 (2026-12-27)
          confirmDlg("측정을 끝낼까요?", "지금까지 측정한 내용은 기록으로 저장돼요.", "측정 종료", "계속 측정").then(y => { if (y && ctl.state === "measure") ctl.stop("manual"); });
          return;
        }
        A.exitApp();
      }).catch(() => {}); } catch (e) { /* 플러그인 없음 */ }
    }
    window.addEventListener("resize", () => this.place());
    this.showPage(1);
    bgFx.apply();
  },
  get top() { return this.stack[this.stack.length - 1]; },
  push(h) { this.stack.push(h); location.hash = h; },
  replace(h) { this.stack[this.stack.length - 1] = h; if (h) location.replace("#" + h); else history.replaceState(null, "", location.pathname + location.search); this.apply(h); },
  back() { if (this.stack.length > 1) history.back(); else this.apply(""); },
  onHash() {
    const h = location.hash.slice(1), st = this.stack;
    const k = st.lastIndexOf(h, st.length - 2);        // 뒤로 (여러 단계 한꺼번에 돌아온 경우 포함)
    if (k >= 0 && h !== this.top) st.length = k + 1;
    else if (h !== this.top) st.push(h);
    this.apply(h);
  },
  /** 기록 상세를 통째로 닫기 (자세히 단계까지 함께) */
  closeRecord() {
    let n = 0; for (let i = this.stack.length - 1; i > 0 && (this.stack[i] === "record" || this.stack[i] === "recordfull"); i--) n++;
    if (n) history.go(-n); else this.apply(this.top);
  },
  /** 해시 상태를 화면에 반영 (기록 스택은 건드리지 않는다) */
  apply(h) {
    if (h !== "select" && records.selecting) records.setSelecting(false);
    if (records.searching && (h === "" || h === "records" || h === "settings")) records.closeSearch();
    if (h !== "record" && h !== "recordfull" && h !== "help" && this.overlay) this.hideSheet();
    if (h === "" ) return this.showPage(1);
    if (h === "records") return this.showPage(0);
    if (h === "settings") return this.showPage(2);
    if (h === "select") { if (!records.selecting) this.replace(records.searching ? "search" : "records"); return; }
    if (h === "search") { if (!records.searching) this.replace("records"); else this.showPage(0); return; }
    if (h === "record" || h === "recordfull") {
      if (!detail.rec) { this.replace(this.page === 0 ? "records" : ""); return; }
      if (this.overlay !== "record") this.showSheet("record");
      detail.setDetail(h === "recordfull");      // 자세히에서 뒤로 가면 간단히로
      return;
    }
    if (h === "help") { if (this.overlay !== "help") { help.build(); help.go(0); this.showSheet("help"); } }
  },
  /** 탭·스와이프로 쪽 이동: 홈 ↔ 한 단계(기록 관리/설정) */
  go(i) {
    const target = i === 0 ? "records" : i === 2 ? "settings" : "";
    if (target === this.top) return this.showPage(i);
    if (!target) { const n = this.stack.length - 1; return n > 0 ? history.go(-n) : this.replace(""); }   // 검색·선택 중이어도 한 번에 홈으로
    if (this.top === "") this.push(target); else this.replace(target);
    this.showPage(i);
  },
  /** 하단 탭의 원: 선택한 탭 아래로 미끄러져 이동 */
  moveOrb() {
    const orb = $("#navOrb"), b = $(["#navRecords", "#navHome", "#navSettings"][this.page]);
    if (!orb || !b) return;
    orb.style.transform = isFlip() ? `translateY(${b.offsetTop + b.offsetHeight / 2 - orb.offsetHeight / 2}px)` : `translateX(${b.offsetLeft + b.offsetWidth / 2 - orb.offsetWidth / 2}px)`;
  },
  place() { $("#pager").style.transform = isFlip() ? `translateY(${-this.page * 33.3334}%)` : `translateX(${-this.page * 33.3334}%)`; },
  showPage(i) {
    const changed = i !== this.page;
    if (ctl.sim && i !== 1) ctl.endReplay(false);       // 시뮬레이션 중 다른 화면으로 나가면 멈춘다
    this.page = i; this.place(); if (ML.on) ML.page(i); if (i === 2) gtPick.show();
    ["#navRecords", "#navHome", "#navSettings"].forEach((s, k) => $(s).classList.toggle("on", k === i)); gt.icons();
    ["#pRecords", "#pHome", "#pSettings"].forEach((s, k) => { const el = $(s); if (el) el.classList.toggle("cur", k === i); });
    this.moveOrb();
    bgFx.sync();
    if (changed) {
      stagger($(["#pRecords", "#pHome", "#pSettings"][i]));
      bgFx.pulseBlur();
      if (i === 0) records.render();
      if (i === 2) { settings.renderMode(); settings.vdevCard(); settings.vdevNote(); }
      if (i === 1) ctl.needDisturb = false;
    }
    ctl.dirty = true; home.updateSingle(); report.see();
  },
  openSheet(kind) { this.showSheet(kind); this.push(kind); },
  closeSheet() { this.back(); },
  showSheet(kind) {
    this.overlay = kind;
    const el = kind === "help" ? $("#sHelp") : $("#sDetail");
    el.classList.add("open"); el.setAttribute("aria-hidden", "false");
    document.body.classList.add("sheet-open"); report.see();
    relay();
    bgFx.sync(); bgFx.pulseBlur();
  },
  hideSheet() {
    explain.close();
    const kind = this.overlay; if (!kind) return;
    this.overlay = null;
    const el = kind === "help" ? $("#sHelp") : $("#sDetail");
    el.classList.remove("open"); el.setAttribute("aria-hidden", "true");
    document.body.classList.remove("sheet-open"); report.see();
    if (kind === "record" && detail.from === "home") ctl.needDisturb = false;
    if (kind === "help") help.seen();                            // 튜토리얼을 한 번 닫으면 처음 켤 때 다시 뜨지 않는다 (2026-12-02)
    relay();
    bgFx.sync(); bgFx.pulseBlur();
  },
};

/** 4:3 폴더블: '자세히'가 보이는 동안만 세로형 배치 (기록 화면이 떠 있으면 그 화면의 자세히, 아니면 측정 중 자세히).
 *  바뀌면 배치 클래스를 고치고 보이는 화면을 다시 그린다. 다시 그렸으면 true */
function relay() {
  const on = isF43() && (nav.overlay === "record" ? !!detail.detail : ctl.state === "measure" && !!home.detail);
  if (on === dvOn) return false;
  dvOn = on;
  if (!applyMode()) return false;
  home.layout = ""; home.render();
  if (nav.overlay === "record" && detail.rec) detail.render();
  nav.place(); nav.moveOrb(); home.centerCaption(); charts.redrawAll();
  return true;
}

/* ───────── 오래 켜 둔 화면 되살리기 (2026-11-25) ─────────
   휴대폰에서 같은 화면을 오래 두면(화면 꺼짐·백그라운드·주소창 높이 변화) 브라우저가 캔버스를 비우거나 크기가 바뀐 채로 남아
   구슬 크기·쪽 위치·그래프가 어긋날 수 있다. 화면이 다시 보일 때, 크기가 바뀔 때, 그리고 1분마다 배치를 다시 맞춘다. */
const heal = {
  w: 0, h: 0, hiddenAt: 0, t: null,
  init() {
    this.w = innerWidth; this.h = innerHeight;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { this.hiddenAt = performance.now(); return; }
      this.run(performance.now() - this.hiddenAt > 30000);
    });
    addEventListener("pageshow", e => { if (e.persisted) this.run(true); });
    addEventListener("resize", () => { clearTimeout(this.t); this.t = setTimeout(() => this.run(false), 250); });
    if (WIDE_MQ && WIDE_MQ.addEventListener) WIDE_MQ.addEventListener("change", () => this.run(true));
    setInterval(() => { if (!document.hidden) this.run(false); }, 60000);
  },
  /** 화면 종류가 바뀔 때만 전환 효과 (낮음을 뺀 모드에서만, 낮음은 즉시) */
  run(force) {
    if (uiMode() !== document.documentElement.dataset.layout && !lowSpec.none() && !document.hidden
        && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      if (document.startViewTransition) { try { const t = document.startViewTransition(() => this.apply(force)); [t.ready, t.finished, t.updateCallbackDone].forEach(q => q && q.catch && q.catch(() => {})); return; } catch (e) {} }
      const app = document.querySelector(".app");
      if (app) { app.classList.remove("ui-swap"); void app.offsetWidth; app.classList.add("ui-swap"); setTimeout(() => app.classList.remove("ui-swap"), 520); }
    }
    this.apply(force);
  },
  apply(force) {
    const turned = Math.abs(innerWidth - this.w) > 120;                  // 접거나 펼침: 배치 종류가 같아도(아이폰 듀오) 측정 중에 게이지 크기를 다시 맞춘다 (2026-12-29)
    const flip = applyMode() || turned;
    if (flip) {
      home.layout = ""; home.render();                                   // 측정 중이어도 배치를 다시 (실시간 값은 다음 틱에 다시 채워짐)
      if (nav.overlay === "record" && detail.rec) detail.render();
    }
    const resized = Math.abs(innerWidth - this.w) > 40 || Math.abs(innerHeight - this.h) > 80;
    this.w = innerWidth; this.h = innerHeight;
    nav.place(); nav.moveOrb(); home.centerCaption();
    if ((force || resized) && ctl.state !== "measure") { home.layout = ""; home.render(); }
    charts.redrawAll();
    ctl.dirty = true;
  },
};

/* ───────── 앱 설치 (홈 화면에 추가) ───────── */
const installer = {
  evt: null,
  get installed() { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; },
  get ios() { return /iPhone|iPad|iPod/.test(navigator.userAgent); },
  init() {
    this.orient();
    if (!inPreview() && !isNative() && "serviceWorker" in navigator && window.isSecureContext) this.sw();
    window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); this.evt = e; this.render(); });
    window.addEventListener("appinstalled", () => { this.evt = null; this.render(); toast("elMotion을 설치했어요. 홈 화면에서 열 수 있어요."); });
    $("#btnInstall").onclick = () => this.run();
    this.render();
  },
  render() { $("#btnInstall").hidden = this.installed || inPreview(); },
  /** 설치한 앱의 화면 방향 (2026-11-25): 앱 설정은 '자유'로 두고, 폰처럼 짧은 변이 600px 미만인 기기만 세로로 묶는다.
   *  태블릿은 기기를 돌리면 가로 화면 배치로 바뀐다. 묶기를 못 하는 브라우저면 그냥 자유.
   *  2026-11-30: 플립 커버 디스플레이(작고 거의 정사각)에서는 묶지 않는다 — 방향을 묶으면 커버에서 앱이 실행되지 않았다. */
  orient() {
    // 최소 모드는 세로 9:16 화면 하나: 안드로이드 앱의 폰은 눕혀도 세로로 둔다 (2026-12-24). 다른 모드 · 태블릿은 예전처럼 자유
    if (isNative()) { try { const S = Capacitor.Plugins && Capacitor.Plugins.SaveFile; if (S && S.portrait) S.portrait({ on: lowSpec.flat() && Math.min(screen.width, screen.height) < 600 }).catch(() => {}); } catch (e) { /* 예전 APK */ } return; }
    if (!this.installed || !screen.orientation || !screen.orientation.lock) return;
    const cover = () => { const a = Math.max(screen.width, screen.height), b = Math.min(screen.width, screen.height); return b > 0 && a / b <= 1.3 && a <= 640; };
    const lock = () => {
      if (cover()) { try { screen.orientation.unlock(); } catch (e) {} return; }
      if (Math.min(screen.width, screen.height) < 600) screen.orientation.lock("portrait").catch(() => {});
    };
    lock(); document.addEventListener("visibilitychange", () => { if (!document.hidden) lock(); });
    addEventListener("resize", () => { clearTimeout(this.ot); this.ot = setTimeout(lock, 400); });   // 펼치고 접을 때 다시 판단
  },
  /** 새 버전 자동 적용 (2026-11-25): 앱이 켜진 채 백그라운드에 있다 돌아와도 새 파일로 바뀌게.
   *  측정·영상 만들기·대화상자 중에는 기다렸다가, 한가해지면 한 번 새로 고친다. */
  sw() {
    const S = navigator.serviceWorker, had = !!S.controller;
    S.register("sw.js", { updateViaCache: "none" }).then(reg => {
      const check = () => reg.update().catch(() => {});
      document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
    let pending = false, timer = 0;
    const idle = () => ctl.state === "idle" && !window.__vidBusy && $("#dlgBack").hidden;
    const apply = () => {
      if (idle()) { location.reload(); return; }
      pending = true; clearTimeout(timer); timer = setTimeout(apply, 3000);
    };
    S.addEventListener("controllerchange", () => { if (had && !pending) apply(); });
  },
  async run() {
    if (this.evt) { this.evt.prompt(); const r = await this.evt.userChoice; if (r.outcome === "accepted") this.evt = null; this.render(); return; }
    const how = this.ios
      ? "사파리나 크롬에서 공유 버튼(네모에 위쪽 화살표)을 누른 뒤 '홈 화면에 추가'를 고르세요."
      : "크롬 오른쪽 위 ⋮ 메뉴에서 '앱 설치' 또는 '홈 화면에 추가'를 고르세요. 컴퓨터에서는 주소창 오른쪽의 설치 아이콘을 눌러도 돼요.";
    dialog(`<h3>앱으로 설치하기</h3><p>${esc(how)}</p><div class="acts"><button class="solid" id="dOk">확인</button></div>`, (b, close) => { b.querySelector("#dOk").onclick = close; });
  },
};

/* ════════════════════════════════════════════════════════════════
   처음 켰을 때: 성능 모드 고르기 (2026-12-29)
   그림이나 영상이 아니라 앱 화면(body)을 그대로 줄여 휴대폰 틀 안에서 돌린다. 고른 단계로 바로 바꿔 그리므로 이 휴대폰에서 끊기는지 눈으로 볼 수 있다.
   데모 측정 · 설정 · 기록 관리 · 연 기록을 1초마다 한 번씩 조작하며 드나든다(op). 측정값과 기록은 저장하지 않는다
   ════════════════════════════════════════════════════════════════ */
const ask = {
  on: false, el: null, tm: 0, sel: 3, ready: null, ride: null,
  STEP: 1000, OPS: 11, FROM: 288,                                   // 조작 간격 / 한 바퀴의 조작 수 / 되풀이할 때 신호를 시작할 자리 (두 번째 출발 직전)
  NAMES: ["최소", "낮음", "보통", "높음", "극한"],
  /** 데모 신호 sec초. acc: [가속도, 시작, 끝, 오르내리는 시간], runs: 움직이는 동안(떨림이 있는 구간), k: 떨림 크기 */
  sig(sec, acc, runs, k = 1) {
    const n = sec * FS, vert = new Float32Array(n), lat = new Float32Array(n), lon = new Float32Array(n), w = f => 2 * Math.PI * f;
    const hump = (t, a, b, r) => t <= a || t >= b ? 0 : Math.min(1, (1 - Math.cos(Math.PI * Math.min(1, Math.min(t - a, b - t) / r))) / 2);
    for (let i = 0; i < n; i++) {
      const t = i / FS, run = k * runs.reduce((q, [a, b]) => q + hump(t, a, b, .5), 0);
      vert[i] = acc.reduce((q, [v, a, b, r]) => q + v * hump(t, a, b, r), 0) + run * (.05 * Math.sin(w(5.3) * t) + .03 * Math.sin(w(7.1) * t + 1));
      lat[i] = run * (.06 * Math.sin(w(2.3) * t) + .035 * Math.sin(w(4.7) * t + 2)); lon[i] = run * (.04 * Math.sin(w(1.9) * t + 1) + .04 * Math.sin(w(5.9) * t));
    }
    return { vert, lat, lon };
  },
  recs: [[.72, .69, 7.4, 105.2, 34, "아주 편안해요."], [.94, .98, 12.6, 151.8, 41, "편안한 편이에요."], [.51, .48, 9.1, 60.3, 27, "아주 좋아요."], [1.12, 1.05, 16.8, 239.6, 58, "무난해요."],
    [.66, .71, 6.2, 90.4, 22, "훌륭해요."], [.83, .8, 10.9, 119.7, 36, "만족스러워요."], [.58, .62, 8.3, 60.1, 19, "아주 쾌적해요."], [.97, .91, 13.5, 180.2, 47, "좋은 편이에요."]]
    .map(([a, d, v, s, t, o], i) => ({ id: "ask" + i, name: "", startedAt: Date.now() - (i * 19 + 2) * 36e5, duration: t, demo: true, accPeak: Math.max(a, d), accMax: a, decMax: d, latP98: v, speedMax: s, overall: o, incl: null, evalVer: Core.EVAL_VER })),
  /** 지금 앱 화면이 줄어든 배율 (평소 1): getBoundingClientRect로 잰 값을 원래 크기로 되돌릴 때 */
  get view() { const a = this.el && document.querySelector(".app"); return a && a.offsetWidth ? a.getBoundingClientRect().width / a.offsetWidth : 1; },
  /** 앱을 준비하기 전에 틀부터 띄운다 */
  open() {
    this.on = true; this.sel = lowSpec.pick; const R = document.documentElement, e = this.el = document.createElement("div");
    e.id = "ask"; e.setAttribute("role", "dialog"); e.setAttribute("aria-modal", "true"); e.setAttribute("aria-labelledby", "askT");
    e.innerHTML = `<h2 id="askT">성능 모드를 골라 주세요</h2><p>설정에서 언제든 바꿀 수 있어요.</p><div class="st"><i class="pic"></i></div>
      <div class="sg" role="group" aria-labelledby="askT">${this.NAMES.map((n, i) => `<button data-n="${i + 1}">${n}</button>`).join("")}</div><button class="go">시작하기</button>`;
    R.append(e); R.classList.add("ask"); document.body.inert = true;
    const s = $("#splash"); if (s) R.append(s);                      // 시작 그림은 줄이지 않고 화면 전체를 덮는다
    e.querySelectorAll(".sg button").forEach(b => b.onclick = () => this.choose(+b.dataset.n));
    e.querySelector(".go").onclick = () => this.done();
    this.fit = this.fit.bind(this); addEventListener("resize", this.fit); this.mark(); this.fit();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(this.fit); this.ro.observe(e.querySelector(".st")); }   // 돌리거나 접으면 크기가 몇 번에 나눠 바뀐다
  },
  mark() { this.el.querySelectorAll(".sg button").forEach(b => { const on = +b.dataset.n === this.sel; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); },
  /** 휴대폰 틀: 이 화면과 같은 비율로, 남는 자리에 꽉 차게 */
  fit() {
    const st = this.el.querySelector(".st"), pic = st.firstElementChild, B = pic.offsetWidth - pic.clientWidth, W = innerWidth, H = innerHeight;
    const k = Math.max(.1, Math.min((st.clientWidth - B) / W, (st.clientHeight - B) / H));
    pic.style.width = W * k + "px"; pic.style.height = H * k + "px";
    const a = Math.min(22, Math.min(W, H) * k * .085); pic.style.borderRadius = a + B / 2 + "px";
    const r = pic.getBoundingClientRect(), S = document.documentElement.style;
    S.setProperty("--ax", r.left + B / 2 + "px"); S.setProperty("--ay", r.top + B / 2 + "px"); S.setProperty("--ak", k); S.setProperty("--ar", a / k + "px");
  },
  play(then) {
    this.ready = then;
    this.ride = { ...this.recs[0], rate: FS, ...this.sig(34, [[.72, 2, 5.24, .8], [-.69, 27.5, 30.88, .8]], [[2, 30.88]], .6) };   // 열어 볼 기록: 목록의 첫 기록
    this.recs[0] = metaOf(this.ride);
    ctl.preview(this.sig(10, [[.8, .3, 2, .7], [-.8, 2.4, 4.1, .7], [1.1, 4.8, 7.4, .8]], [[.3, 4.3], [4.8, 10.5]]));   // 짧게 한 번 움직이고 섰다가 다시 출발한다
    this.first();
    const wait = () => { if (!this.on) return; if ($("#splash")) { this.tm = setTimeout(wait, 50); return; } this.first(); this.tm = setTimeout(() => this.loop(1), this.STEP); };   // 시작 그림이 걷힌 뒤부터 센다
    wait();
  },
  /** 1초마다 한 번씩 조작한다. 보이지 않는 동안은 그 자리에서 기다린다 */
  loop(i) {
    clearTimeout(this.tm); if (!this.on || !ctl.replay) return;
    const next = (i + 1) % this.OPS;
    if (document.hidden) { this.tm = setTimeout(() => this.loop(i), this.STEP); return; }
    this.tm = setTimeout(() => this.loop(next), this.STEP);            // 그리는 데 걸린 시간과 상관없이 간격을 지킨다
    if (this.op(i) === false) this.loop(next);                         // 더 내릴 곳이 없는 화면은 바로 다음으로
  },
  /** i번째 조작 (2026-12-29 사용자 녹화의 순서). 앱의 진짜 이동을 그대로 부르므로 앱의 애니메이션이 단계에 맞게 나온다 */
  op(i) {
    const R = ctl.replay, H = $("#pHome"), D = $("#detailIn");
    if (i === 0) { ctl.seekReplay(this.FROM); nav.showPage(1); }                                          // 측정
    if (i === 1) { home.detail = true; home.render(); unstick(H); }                                       // 자세히 볼래요
    if (i === 2) return this.glide(H, H.clientHeight);
    if (i === 3) { home.detail = false; home.render(); unstick(H); }                                      // 접을래요
    if (i === 4) { R.paused = true; settings.perfShow(); nav.showPage(2); }                               // 설정
    if (i === 5) nav.showPage(0);                                                                         // 기록 관리
    if (i === 6) { detail.rec = this.ride; detail.from = "records"; detail.detail = false; detail.render(); D.scrollTop = 0; nav.showSheet("record"); }   // 첫 기록 열기
    if (i === 7) { if (!ML.on) detail.setDetail(true); else { const h = D.querySelector(".ml-h"); return this.glide(D, h ? (h.getBoundingClientRect().top - D.getBoundingClientRect().top) / this.view - 12 : 0); } }   // 최소 모드의 기록은 한 쪽이라 세부 지표로 내린다
    if (i === 8) return this.glide(D, D.clientHeight);
    if (i === 9) { if (!ML.on) detail.setDetail(false); else return this.glide(D, -D.scrollTop); }
    if (i === 10) this.shut();                                                                            // 뒤로
  },
  /** 손가락으로 민 것처럼 부드럽게 내리기 (쪽으로 넘기는 화면은 옆으로 한 쪽). 갈 곳이 없으면 false */
  glide(box, by) {
    const st = box.querySelector(".fl-strip"), k = st ? "scrollLeft" : "scrollTop", el = st || box, was = el[k];
    const to = clamp(st ? was + st.clientWidth : was + by, 0, st ? st.scrollWidth - st.clientWidth : box.scrollHeight - box.clientHeight);
    if (Math.abs(to - was) < 24) return false;
    el.scrollTo({ [st ? "left" : "top"]: to, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  },
  /** 처음 화면(측정)으로: 단계를 바꿨을 때는 넘어가는 움직임 없이 바로 */
  first() {
    const C = document.documentElement.classList; C.add("cut");
    this.shut(); home.detail = false; this.use(); unstick($("#pHome")); this.op(0);
    void document.body.offsetWidth; C.remove("cut");
  },
  /** 열어 둔 기록 닫기 */
  shut() { if (nav.overlay !== "record") return; detail.detail = false; nav.hideSheet(); },
  /** 고른 단계를 앱에 적용 */
  use() {
    if (this.sel === lowSpec.pick) return;
    const was = lowSpec.flat(); lowSpec.pick = this.sel; lowSpec.apply();
    if (!ctl.replay) return;
    if (was !== lowSpec.flat()) { applyMode(); gt.apply(); repaint(); } else { records._key = ""; home.layout = ""; home.render(); }   // 게이지를 새 단계로 다시 띄운다
  },
  choose(n) {
    if (n === this.sel) return;
    this.sel = n; this.mark();
    if (!ctl.replay) return this.use();                               // 아직 앱을 준비하는 중이면 적용만
    clearTimeout(this.tm); this.first(); this.tm = setTimeout(() => this.loop(1), this.STEP);
  },
  done() {
    if (!this.ready) return;                                          // 준비가 끝나기 전에 누른 것은 넘긴다
    clearTimeout(this.tm); removeEventListener("resize", this.fit); if (this.ro) this.ro.disconnect();
    const R = document.documentElement, then = this.ready; this.ready = null; R.classList.add("cut");
    this.shut(); this.use(); lowSpec.set(this.sel);
    this.on = false; home.detail = false; home.leaving = false; home.layout = ""; ctl.endReplay(false); nav.showPage(1); repaint(); unstick($("#pHome"));
    charts.clear($("#detailIn")); $("#detailIn").innerHTML = ""; detail.rec = this.ride = null;
    records.render(); settings.perfShow(); if (isNative()) installer.orient();
    void document.body.offsetWidth; R.classList.remove("cut");        // 전환 효과를 끈 채로 처음 화면을 먼저 앉힌다
    const end = () => { R.classList.remove("ask", "go"); document.body.inert = false; this.el.remove(); this.el = null; nav.moveOrb(); then(); };
    if (lowSpec.n() < 3 || matchMedia("(prefers-reduced-motion: reduce)").matches) return end();
    R.classList.add("go"); setTimeout(end, 460);                      // 틀 속 화면이 커지며 그대로 앱이 된다
  },
};

/** 공지 창을 지금 띄우면 안 되는 때: 다른 창·도움말·측정 중·기록을 고르는 중 */
const betaBusy = () => document.hidden || ask.on || nav.overlay || !$("#dlgBack").hidden || ctl.state === "measure" || records.selecting;

/* ───────── 베타 공지 (2027-01-02 사용자 선택: 1안 열 때 팝업 + 3안 설정의 '공지'와 빨간 점) ─────────
   글은 저장소의 notice.txt (베타 빌드에만 담긴다). 고쳐 푸시하면 테스터가 앱을 열 때 받아 온다.
   가장 새 공지 하나만 팝업으로 한 번 띄우고, 못 본 지난 글은 빨간 점 → 설정의 '공지' 목록에서 본다 */
const board = {
  list: [],
  get read() { try { return JSON.parse(prefs.get("beta.read", "[]")) || []; } catch (e) { return []; } },
  mark(ids) { prefs.set("beta.read", JSON.stringify([...new Set([...this.read, ...ids])].slice(-200))); this.dot(); },
  /** 날짜가 된 공지, 새것부터 (같은 날은 파일에 적은 순서) */
  shown() { return this.list.filter(n => n.at <= Date.now()).sort((a, b) => b.at - a.at); },
  parse(text) {
    const out = []; let cur = null;
    for (const line of text.replace(/^\ufeff/, "").split(/\r?\n/)) {
      if (line.startsWith("#")) continue;
      const h = /^==\s*(\d{4})-(\d{1,2})-(\d{1,2})\s+(.+?)\s*$/.exec(line);
      if (h) out.push(cur = { at: new Date(+h[1], h[2] - 1, +h[3]), title: h[4], lines: [], id: `${h[1]}-${h[2]}-${h[3]} ${h[4]}` });
      else if (line.startsWith("==")) cur = null;                  // 날짜를 잘못 적은 공지는 건너뛴다
      else if (cur) cur.lines.push(line);
    }
    return out;
  },
  async load() {
    try {
      const r = await fetch("notice.txt", { cache: "no-cache" }); if (!r.ok) return;
      const t = await r.text(); if (t.trimStart().startsWith("<")) return;   // 로그인 화면 같은 것이 대신 온 경우
      this.list = this.parse(t); this.dot();
    } catch (e) { /* 신호가 없으면 다음에 */ }
  },
  dot() {
    const read = new Set(this.read), on = this.shown().some(n => !read.has(n.id));
    $("#btnNotice .ndot").hidden = !on; $("#navSettings .ndot").hidden = !on;
  },
  start() {
    $("#navSettings").insertAdjacentHTML("beforeend", '<i class="ndot" hidden></i>');
    const b = $("#btnNotice"); b.hidden = false; b.onclick = () => this.open();
    this.load();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.load(); });
    setInterval(() => this.load(), 18e5);
  },
  day(n) { return `${n.at.getMonth() + 1}월 ${n.at.getDate()}일`; },
  /** '* ' 소제목 · '- ' 점 목록 · 빈 줄 · '|' 먼저 줄 바꿀 자리 */
  body(n) {
    return n.lines.join("\n").trim().split("\n").map(l => {
      const t = l.trim(), tag = t.startsWith("* ") ? "n-h" : t.startsWith("- ") ? "n-li" : /^\s{2}/.test(l) ? "n-more" : "n-t";
      return t ? `<span class="${tag}">${phr(esc(tag === "n-h" || tag === "n-li" ? t.slice(2) : t))}</span>` : '<span class="n-gap"></span>';
    }).join("");
  },
  check() {
    const n = this.shown()[0];
    if (!n || this.read.includes(n.id) || betaBusy()) return;
    dialog(`<h3>${esc(n.title)}</h3><p class="n-day">공지 · ${this.day(n)}</p><p class="n-body">${this.body(n)}</p><div class="acts"><button class="solid" id="dOk">확인</button></div>`,
      (b, close) => { b.querySelector("#dOk").onclick = () => { this.mark([n.id]); close(); }; });
    $("#dlgBack").onclick = null;
  },
  /** 설정의 '공지': 지난 글까지 제목 목록. 누르면 펼쳐지고, 가장 새 글은 펼쳐 둔다. 날짜가 지난 백업 안내도 함께 남긴다 */
  open() {
    const L = [...this.shown(), ...betaNote.past()].sort((a, b) => b.at - a.at), read = new Set(this.read);
    dialog(`<h3>공지</h3><div class="terms nlist" tabindex="0">${L.map((n, i) => `<details${i ? "" : " open"}><summary><b>${esc(n.title)}${n.id && !read.has(n.id) ? '<i class="ndot"></i>' : ""}</b><span>${this.day(n)}</span></summary><p>${n.html || this.body(n)}</p></details>`).join("")}</div>
      <div class="acts"><button class="solid" id="dOk">확인</button></div>`, (b, close) => { b.querySelector("#dOk").onclick = close; });
    this.mark(this.shown().map(n => n.id));
  },
};

/* ───────── 베타 백업 공지 (2027-01-01 사용자 요청) ─────────
   종료 1주일 전(1월 9일)부터 · 종료일(1월 16일)부터 한 번씩. 그날 안 열었으면 다음에 열 때 보여 준다.
   처음 켰을 때의 안내는 첫 공지(notice.txt)와 겹쳐 뺐다 (2027-01-02 사용자 선택).
   도움말·다른 창·측정 중에는 기다렸다가 띄우고, 버튼을 눌러야 본 것으로 친다 */
const betaNote = {
  WEEK: new Date(2027, 0, 9), END: new Date(2027, 0, 16),
  start() { setTimeout(() => { this.check(); setInterval(() => this.check(), 1500); }, 1500); },
  stage() { const d = new Date(); return d >= this.END ? 3 : d >= this.WEEK ? 2 : 1; },
  async check() {
    const s = this.stage();
    if (this.over !== betaOver()) { this.over = betaOver(); if (this.over && ctl.state === "wait") { ctl.state = "idle"; ctl.progress = 0; } if (ctl.state !== "measure") home.render(); }   // 켜 둔 채 종료 시각을 넘기면 대기 화면을 바꾼다
    const busy = betaBusy;
    if (s === 1 || s <= +prefs.get("beta.seen", "0")) return board.check();   // 백업 공지가 먼저, 그다음 올린 공지
    if (this.wait || busy()) return;
    this.wait = true;
    const n = (await store.list().catch(() => [])).length;
    this.wait = false;
    if (!busy()) this.show(s, n);
  },
  show(s, n) {
    const d = new Date(), left = Math.round((this.END - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    const title = s === 2 ? `베타 종료까지 ${left}일 남았어요` : left < 0 ? "베타가 끝났어요" : "오늘 베타가 끝나요";
    const lead = s === 3 ? "기록은 이 기기에만 있어요.|지금 파일로 백업해 주세요." : "1월 16일에 베타가 끝나요.|기록은 이 기기에만 저장되니,|남길 기록은 파일로 백업해 주세요.";
    const how = n ? "'백업하러 가기'를 누르면|모든 기록이 골라져요.|'내보내기'를 눌러 저장하고,|여러 파일을 물으면 허용해 주세요."
      : "백업은 기록 관리의 '선택'에서|'내보내기'로 해요.";
    dialog(`<h3>${title}</h3><p>${phr(lead)}</p><p>${phr(how)}</p>
      <div class="acts">${n ? `<button id="dN">나중에</button><button class="solid" id="dY">백업하러 가기</button>` : `<button class="solid" id="dY">확인</button>`}</div>`, (b, close) => {
      const done = () => { prefs.set("beta.seen", String(s)); close(); };
      if (n) b.querySelector("#dN").onclick = done;
      b.querySelector("#dY").onclick = () => { done(); if (n) this.go(); };
    });
    $("#dlgBack").onclick = null;                              // 바깥을 눌러 지나치지 않게
  },
  /** 공지 목록에 남기는 지난 백업 안내 */
  past() {
    const ends = "1월 16일에 베타가 끝나요.|기록은 이 기기에만 저장되니,|남길 기록은 파일로 백업해 주세요.", how = "백업은 기록 관리의 '선택'에서|'내보내기'로 해요.";
    return [[this.WEEK, "베타 종료까지 1주일 남았어요", ends], [this.END, "베타 종료일이에요", "기록은 이 기기에만 있어요.|지금 파일로 백업해 주세요."]]
      .slice(0, this.stage() - 1).map(([at, title, lead]) => ({ at, title, html: `${phr(lead)}<br>${phr(how)}` }));
  },
  /** 기록 관리로 가서 모두 골라 둔다 */
  go() {
    nav.go(0);
    setTimeout(() => {
      if (!records.items.length) { toast("백업할 기록이 없어요."); return; }
      if (!records.selecting) records.toggleSelect();
      records.items.forEach(m => records.sel.add(m.id)); records.paint(); records.renderBar();
    }, 350);
  },
};

/* ════════════════════════════════════════════════════════════════
   시작
   ════════════════════════════════════════════════════════════════ */
(async () => {
  gt.apply();
  if (!lowSpec.saved()) ask.open();
  if (document.fonts) document.fonts.ready.then(() => { charts.redrawAll(); home.centerCaption(); });
  if (theme.mq) theme.mq.addEventListener("change", () => { if (theme.pref === "system") theme.apply(); });
  await store.open();
  settings.init();
  { const v = $("#appVer"); if (v) { v.textContent = (BETA ? "베타 " : "") + APP_VERSION; v.onclick = () => owner.dialog(); } }   // 버전 글자: 주인 코드 입력
  ctl.init();
  glassGuard.check();
  nav.init();
  home.render();
  records.render();
  stagger($(".nav")); stagger($("#pHome"));
  installer.init();
  heal.init();
  gsync.init();                                                   // 로그인 + 기기 연동 (Firebase, 2026-12-02)
  $("#syncGoogle").onclick = () => gsync.connect("google");
  $("#syncApple").onclick = () => gsync.connect("apple");
  $("#syncNow").onclick = () => gsync.now();
  $("#syncTrash").onclick = () => gsync.trash();
  $("#syncOff").onclick = () => gsync.disconnect();
  $("#syncDel").onclick = () => gsync.askErase();
  $("#navSettings").addEventListener("click", () => gsync.preload());
  $("#navRecords").addEventListener("click", () => { if (gsync.on && gsync.tokenOk() && Date.now() - gsync.last > 60e3) gsync.soon(200); });
  $("#btnImport").onclick = () => betaOver() ? toast("베타가 끝나서 파일을 가져올 수 없어요.") : $("#fileIn").click();
  $("#btnSearch").onclick = () => records.openSearch();
  $("#recQ").addEventListener("input", e => records.onQuery(e.target.value));
  $("#recQ").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") nav.back(); });
  $("#recQClear").onclick = () => { $("#recQ").value = ""; records.onQuery(""); $("#recQ").focus(); };
  $("#recQClose").onclick = () => nav.back();
  addEventListener("resize", () => nav.moveOrb());
  addEventListener("resize", () => { clearTimeout(window._fl); window._fl = setTimeout(() => fitLbls(), 120); });
  requestAnimationFrame(() => { $("#navOrb").classList.add("ready"); nav.moveOrb(); });
  $("#fileIn").onchange = e => { const f = [...e.target.files]; e.target.value = ""; records.importFiles(f); };
  $("#btnPick").onclick = () => records.toggleSelect();
  const begin = () => {
    ctl.restoreDraft();
    if (BETA) { board.start(); betaNote.start(); }
    if (prefs.get("tut.seen", "0") !== "1") setTimeout(() => { if (!nav.overlay && nav.page === 1) help.open(true); }, 900);   // 처음 켰을 때만 튜토리얼 (건너뛰기 가능)
  };
  if (ask.on) ask.play(begin); else begin();
  ctl.dirty = true;   // 첫 그리기 (그 뒤로는 dirty가 켜질 때만 한 프레임 예약)
})();
