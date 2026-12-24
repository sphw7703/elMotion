/* elMotion · 최소 모드의 라이트 디자인 (2026-12-24)
   최소 모드(성능 1) + 밝은 화면일 때만 켜진다 (ML.on, <html class="ml">). 어두운 화면은 예전 최소 모드 디자인 그대로.
   app.js는 화면을 그리는 자리에서 ML.on 이면 여기로 넘기고, 측정·저장·평가는 모두 app.js·core.js가 그대로 한다.
   오래된 폰(엑시노스 7420 기준) 규칙: 화면을 다시 만들지 않고 글자(nodeValue)와 transform 만 바꾼다. 값이 그대로면 아무것도 쓰지 않는다 */
"use strict";
const ML = (() => {
  const BLUE = "#4B7EF1", root = document.documentElement;
  /* ───── 아이콘 ───── */
  const fi = d => `<svg class="mi" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
  const st = (d, w = 2) => `<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const gear = (() => { let d = ""; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, p = (r, t) => `${(12 + r * Math.cos(a + t)).toFixed(2)} ${(12 + r * Math.sin(a + t)).toFixed(2)}`; d += `${i ? "L" : "M"}${p(7.1, -.28)}L${p(9.6, -.19)}L${p(9.6, .19)}L${p(7.1, .28)}`; } return `<path d="${d}Z"/><circle cx="12" cy="12" r="2.9"/>`; })();
  const I = {
    lift: fi('<path fill-rule="evenodd" d="M8 2h8a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4zm3.5 3.5L8.4 9.6c-.3.4 0 1 .5 1h6.2c.5 0 .8-.6.5-1l-3.1-4.1a.6.6 0 0 0-1 0zm1 13l3.1-4.1c.3-.4 0-1-.5-1H8.9c-.5 0-.8.6-.5 1l3.1 4.1c.2.3.8.3 1 0z"/>'),
    slope: fi('<path d="M3.4 18.3L18.3 5.2c1-.9 2.7-.2 2.7 1.2v11.2A2.4 2.4 0 0 1 18.6 20H4c-1.1 0-1.4-1-.6-1.7z"/>'),
    check: st('<circle cx="12" cy="12" r="9.2"/><path d="M8 12.4l2.7 2.7L16 9.6"/>', 2.1), tick: st('<path d="M5.5 12.6l4.3 4.3 8.7-9.4"/>', 2.8),
    help: st('<circle cx="12" cy="12" r="9.4"/><path d="M9.6 9.5a2.5 2.5 0 114.2 1.9c-.8.7-1.8 1.2-1.8 2.4"/><path d="M12 16.9v.1"/>', 2),
    phone: st('<rect x="6.2" y="2.6" width="11.6" height="18.8" rx="3"/><path d="M10.6 18.2h2.8"/>'), chart: st('<path d="M3.5 4v13.5a3 3 0 003 3h14"/><path d="M7.5 14.5l3.6-4.4 3.2 2.6 5.2-6.4"/>', 2.2),
    list: st('<path d="M9.5 6H20M9.5 12H20M9.5 18H20M4.5 6v.01M4.5 12v.01M4.5 18v.01"/>', 3), gear: st(gear, 1.9), gauge: st('<path d="M5.2 18.4a9 9 0 1113.6 0"/><path d="M12 13.2l3.9-4.7"/><path d="M12 13.3v.01"/>', 2.3),
    count: st('<rect x="4.2" y="3.4" width="15.6" height="17.2" rx="4"/><path d="M8.4 9h7.2M8.4 13h7.2M8.4 17h4"/>', 1.9), clock: st('<circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.2 2.2"/>', 1.9),
    out: st('<path d="M12 14.5V4m0 0L8 8m4-4l4 4"/><path d="M4.5 14.5v2.8a3 3 0 003 3h9a3 3 0 003-3v-2.8"/>', 2.1), edit: st('<path d="M5 19l1-4.2L15.6 5.2a2.2 2.2 0 013.1 3.1L9.2 18 5 19z"/>', 2.1), trash: st('<path d="M4.2 6.6h15.6M9 6.4V4.2h6v2.2M6.2 6.8l.9 12a1.8 1.8 0 001.8 1.6h6.2a1.8 1.8 0 001.8-1.6l.9-12M10.2 10.8v5.4M13.8 10.8v5.4"/>', 1.9),
    sim: st('<rect x="3" y="4.6" width="18" height="14.8" rx="4"/><path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor"/>', 1.9), film: st('<rect x="3" y="4.6" width="18" height="14.8" rx="3"/><path d="M7.6 4.8v14.4M16.4 4.8v14.4M3 12h18"/>', 1.9), back: st('<path d="M15 4.8L7.8 12l7.2 7.2"/>', 2.6),
    pause: fi('<rect x="6" y="5" width="4.4" height="14" rx="1.8"/><rect x="13.6" y="5" width="4.4" height="14" rx="1.8"/>'), stop: fi('<rect x="5.2" y="5.2" width="13.6" height="13.6" rx="3.4"/>'), play: fi('<path d="M7.6 5.3v13.4a1.3 1.3 0 002 1.1l10.5-6.7a1.3 1.3 0 000-2.2L9.6 4.2a1.3 1.3 0 00-2 1.1z"/>'), reset: st('<path d="M19.6 12a7.6 7.6 0 11-2.2-5.4"/><path d="M19.8 3.8v4.6h-4.6"/>', 2.3),
    star: fi('<path d="M12 2.2c.7 5.4 3.4 8.6 9 9.3v.1c-5.6.7-8.3 3.9-9 9.4h-.1c-.7-5.5-3.4-8.7-9-9.4v-.1c5.6-.7 8.3-3.9 9-9.3z"/>'),
    up: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M5.2 1.7L.9 8.9c-.4.7.1 1.6.9 1.6h8.4c.8 0 1.3-.9.9-1.6L6.8 1.7c-.4-.7-1.2-.7-1.6 0z"/></svg>', dot: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><circle cx="6" cy="6" r="4"/></svg>',
  };
  I.down = I.up.replace("<svg", '<svg style="transform:rotate(180deg)"');
  const el = (html, cls) => { const t = document.createElement("template"); t.innerHTML = html.trim(); const n = t.content.firstElementChild; if (cls) n.classList.add(cls); return n; };
  const lim = v => (v < 0 ? 0 : v > 1 ? 1 : v || 0);
  /** 글자 자리: 마지막 글자와 다를 때만 쓴다 */
  const txt = n => { if (!n) return () => {}; if (!n.firstChild) n.appendChild(document.createTextNode("")); const t = n.firstChild; let last = t.nodeValue; return s => { if (s !== last) t.nodeValue = last = s; }; };

  /* ───── 막대 게이지 ───── */
  const barLive = mid => `<div class="mb lv${mid ? " mid" : ""}"><div class="c"><div class="f"></div></div><div class="kw"><div class="k"></div></div></div>`;
  const barSet = (card, mid) => { const f = card.querySelector(".f").style, k = card.querySelector(".kw").style; let last = NaN;
    return v => { v = mid ? Math.max(-1, Math.min(1, v || 0)) : lim(v); if (Math.abs(v - last) < .004) return; last = v;
      f.transform = mid ? `scaleX(${v.toFixed(3)})` : `translateX(${((v - 1) * 100).toFixed(1)}%)`; k.transform = `translateX(${(mid ? 50 + v * 50 : v * 100).toFixed(1)}%)`; }; };
  const bar = v => { const p = (lim(v) * 100).toFixed(1); return `<div class="mb"><div class="f" style="width:${p}%"></div><div class="k" style="left:${p}%"></div></div>`; };

  /* ───── 떨림 막대그래프: 0.1초에 막대 하나, 1초에 10번만 그린다. 가만히 있으면 그리지 않는다 ───── */
  const wave = {
    N: 60, a: new Float32Array(60), at: 0, pk: 0, c: 0, live: 0, ch: true, cv: null, W: 0, H: 0, mean: 9.81,
    mount(cv) { this.cv = cv; this.g = cv ? cv.getContext("2d") : null; this.W = 0; this.ch = true; },
    clear() { this.a.fill(0); this.pk = this.c = this.live = 0; this.ch = true; },
    push(gal) {
      if (gal > this.pk) this.pk = gal; if (++this.c < 6) return false;
      const v = this.pk < 1.2 ? 0 : Math.min(1, Math.sqrt(this.pk / 40)), was = this.live, old = this.a[this.at]; this.pk = this.c = 0;
      this.a[this.at] = v; this.at = (this.at + 1) % this.N; this.live += (v > 0) - (old > 0);
      if (was || this.live) this.ch = true; return this.ch;
    },
    draw() {
      if (!this.ch || !this.g) return; const c = this.cv, g = this.g;
      if (!this.W) { this.W = c.clientWidth; this.H = c.clientHeight; if (!this.W || !this.H) return; const d = Math.min(1.5, window.devicePixelRatio || 1); c.width = Math.round(this.W * d); c.height = Math.round(this.H * d); g.setTransform(d, 0, 0, d, 0, 0);
        const k = g.createLinearGradient(0, 0, this.W, 0); k.addColorStop(0, "#C5D7FD"); k.addColorStop(.35, "#7DA5F8"); k.addColorStop(1, BLUE); g.strokeStyle = k; g.lineWidth = 4; g.lineCap = "round"; }
      this.ch = false; const { W, H, N } = this, n = Math.min(N, Math.floor((W - 20) / 8)), x0 = (W - (n - 1) * 8) / 2, h = H / 2 - 3;
      g.clearRect(0, 0, W, H); g.beginPath();
      for (let i = 0; i < n; i++) { const v = this.a[(this.at - n + i + N * 2) % N], x = x0 + i * 8, y = Math.max(.6, v * h); g.moveTo(x, H / 2 - y); g.lineTo(x, H / 2 + y); }
      g.stroke();
    },
  };
  addEventListener("resize", () => { wave.W = 0; wave.ch = true; if (ML.on) ctl.dirty = true; });

  let V = null, H = null;   // 지금 홈 화면의 글자·막대 자리 / 머리판
  const page = i => { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = i === 1 ? BLUE : "#FFFFFF"; };

  /* ───── 홈: 머리판 ───── */
  function head() {
    const m = ctl.state === "measure", ph = m ? ctl.phase : "", inc = m && ctl.incl, k = `${m}|${ph}|${!!ctl.replay}|${home.detail}|${ctl.mode}|${!!inc}`;
    if (H && H.k === k) return; const box = $("#mlHead"); box.classList.toggle("live", m);
    const on = m ? home.detail : ctl.mode === "auto";
    box.innerHTML = (m ? `<div class="mh-t">${ph === "run" ? "<i></i>" : ph === "pause" ? I.pause : ""}<b>0:00</b>${ctl.replay ? '<span class="mh-chip">시뮬레이션</span>' : ph === "run" ? "" : `<span class="mh-chip">${ph === "pause" ? "일시정지" : "보정 중"}</span>`}${inc ? '<span class="mh-chip" id="mhInc">경사</span>' : ""}</div>`
      : `<div class="mh-t"><b>측정 대기 중이에요</b>${I.check}</div><button id="mhHelp" aria-label="도움말">${I.help}</button>`)
      + `<button class="mh-r" role="switch" aria-checked="${on}">${m ? I.chart : I.phone}<span class="mh-l"><small>${m ? "측정 화면" : "측정 방식"}</small><b>${m ? "그래프로 보기" : "자동으로 시작하고 끝내기"}</b></span><span class="mh-sw"><i></i></span></button>`;
    H = { k, t: txt(box.querySelector(".mh-t b")), inc: inc ? txt($("#mhInc")) : null };
    if ($("#mhHelp")) $("#mhHelp").onclick = () => help.open();
    box.querySelector(".mh-r").onclick = () => { if (m) { home.detail = !home.detail; home.render(); unstick($("#pHome")); } else $(`#modeSeg [data-mode="${ctl.mode === "auto" ? "manual" : "auto"}"]`).click(); };
  }

  /* ───── 홈: 대기 ───── */
  const IDLE = {
    none: ["동작 센서를 쓸 수 없어요", "데모로 측정 화면을 볼 수 있어요", "play", "데모로 보기"], set: ["그대로 두세요", "센서를 맞추고 있어요", "lift", "보정 중"],
    wait: ["휴대폰을 내려놓아 주세요", "1초 동안 안정되면 측정을 시작해요", "lift", "안정 기다리는 중"], man: ["준비됐어요", "버튼을 누르면 측정을 시작해요", "lift", "측정 시작"],
    again: ["다시 내려놓아 주세요", "휴대폰을 다시 내려놓으면 새로 시작해요", "lift", "대기 중"], auto: ["휴대폰을 내려놓아 주세요", "가만히 두면 저절로 시작해요", "lift", "대기 중"],
  };
  function buildIdle(body) {
    body.innerHTML = `<div class="ml-idle"><canvas class="ml-wave" aria-hidden="true"></canvas><div class="mi-c"><b></b><p></p></div>
      <div class="ml-dial"><i class="r3"></i><i class="r2"></i><svg class="rp" viewBox="0 0 168 168" aria-hidden="true"><circle cx="84" cy="84" r="80" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="100" opacity="0"/></svg><button class="ml-big" id="mlGo"></button></div><button class="ml-pbtn" id="mlCancel">취소</button></div>`;
    wave.mount(body.querySelector(".ml-wave"));
    V = { kind: "idle", b: txt(body.querySelector(".mi-c b")), p: txt(body.querySelector(".mi-c p")), ring: body.querySelector("circle"), go: $("#mlGo"), no: $("#mlCancel"), s: "", pr: -1 };
    V.go.onclick = () => {
      if (V.s === "none") ctl.startDemo(); else if (V.s === "man") { ctl.state = "wait"; ctl.stab.reset(); home.render(); } else toast(IDLE[V.s][1] + ".", 2000);
    };
    V.no.onclick = () => { ctl.state = "idle"; ctl.progress = 0; ctl.stopDemo(); home.render(); };
    idle();
  }
  function idle() {
    if (!V || V.kind !== "idle") return;
    const p = lim(ctl.progress), set = p > .04, s = ctl.sensorOk === false && !ctl.demo ? "none" : set ? "set" : ctl.mode === "manual" ? (ctl.state === "wait" ? "wait" : "man") : ctl.needDisturb ? "again" : "auto";
    if (s !== V.s) { V.s = s; const t = IDLE[s]; V.b(t[0]); V.p(t[1]); V.go.innerHTML = I[t[2]]; V.go.setAttribute("aria-label", t[3]); H.t(set ? "이제 측정을 시작할게요" : "측정 대기 중이에요"); $("#mlHead .mh-t").classList.toggle("set", set); }
    const no = ctl.state === "wait" || !!ctl.demo; if (no !== V.nv) { V.nv = no; V.no.style.visibility = no ? "" : "hidden"; }
    const q = Math.round(p * 50) * 2; if (q !== V.pr) { V.pr = q; V.ring.setAttribute("stroke-dashoffset", 100 - q); V.ring.setAttribute("opacity", q ? 1 : 0); }
    wave.draw();
  }

  /* ───── 홈: 측정 중 ───── */
  const card = (k, t, u, more, cls = "") => `<div class="mc ${cls}" data-c="${k}"><div class="mc-h"><span>${t}</span><em></em></div><div class="mc-v"><span>0</span>${u ? `<small>${u}</small>` : ""}</div>${more}</div>`;
  const DIR = { 1: `${I.up}상승`, "-1": `${I.down}하강`, 0: `${I.dot}정지` };
  function buildLive(body, inc) {
    const s = new Date(ctl.startedAt || Date.now());
    const dial = inc ? '<svg class="dial" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="25" fill="#E8F0FE"/><path class="tri" d="M12 34h26z" fill="#6D98F6" stroke="#6D98F6" stroke-width="3" stroke-linejoin="round"/></svg>'
      : '<svg class="dial" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="25" fill="#E8F0FE"/><g><path d="M23.6 12.6l-8.8 15.2c-.7 1.3.5 2.6 1.8 2.1l7.3-2.7c.7-.3 1.5-.3 2.2 0l7.3 2.7c1.3.5 2.5-.8 1.8-2.1l-8.8-15.2c-.6-1.1-2.2-1.1-2.8 0z" fill="#6D98F6"/></g></svg>';
    body.innerHTML = `<div class="ml-live${inc ? " inc" : ""}"><canvas class="ml-wave" aria-hidden="true"></canvas><div class="ml-meta"><span>${p2(s.getHours())}:${p2(s.getMinutes())} 시작</span><span></span></div>
      <div class="ml-num"><b>0.0</b><span><i class="ml-pill"></i><small>m/min</small></span></div>
      <div class="ml-cards">${card("acc", "가감속도", "m/s²", barLive(true))}${card("lat", "종합 흔들림", "gal", barLive())}${inc ? card("ang", "경사", "", dial, "r2") : card("jerk", "저크", "m/s³", barLive(), "r2")}${card("dist", inc ? "수직 거리" : "이동 거리", "m", inc ? "" : dial, "r2")}</div></div>`;
    wave.mount(body.querySelector(".ml-wave"));
    const q = s => body.querySelector(s), C = k => { const c = q(`[data-c="${k}"]`); return c && { v: txt(c.querySelector(".mc-v span")), e: txt(c.querySelector("em")), b: c.querySelector(".kw") ? barSet(c, k === "acc") : null }; };
    V = { kind: "live", inc, at: {}, box: q(".ml-num"), num: q(".ml-num b"), n: txt(q(".ml-num b")), len: 0, max: txt(body.querySelectorAll(".ml-meta span")[1]), top: 0, pill: q(".ml-pill"), dir: null, acc: C("acc"), lat: C("lat"), jerk: C("jerk"), ang: C("ang"), dist: C("dist"), tri: q(".tri"), arrow: q(".dial g") };
    if (V.lat) V.lat.v("0.0"); V.acc.v("0.00"); if (V.jerk) V.jerk.v("0.00"); V.dist.v("0.0");
    for (const c of [V.acc, V.lat, V.jerk]) if (c) c.b(0);
    if (inc) { const m = ctl.incl && ctl.incl.msg; if (m && m.kind === "detect" && performance.now() - m.at < 1000) toast("경사형 엘리베이터네요.", 1600); }
    speed(0); live();
  }
  function speed(v) {
    const s = v.toFixed(1);
    if (s.length !== V.len) { V.len = s.length; V.num.style.width = `${((s.length - 1) * .7 + .31).toFixed(2)}em`; V.box.className = "ml-num l" + Math.min(6, s.length); }   // 숫자 자리 수가 바뀔 때만 폭을 다시 잡는다
    V.n(s);
  }
  const due = (k, ms, now) => { const a = V.at; if (a[k] != null && now - a[k] < ms) return false; a[k] = now; return true; };
  function live() {
    const o = ctl.o; if (!V || V.kind !== "live" || !o) return;
    const now = performance.now(), inc = V.inc && ctl.incl, rad = inc ? inc.theta * Math.PI / 180 : 0, sn = inc ? Math.sin(rad) || 1 : 1, cot = inc ? 1 / Math.tan(rad) : 0, f = ctl.of, sv = Math.abs(o.speed), main = sv / sn;
    speed(main);
    if (main > V.top) V.top = main;
    if (due("acc", 66, now)) {
      const d = sv > 3 ? Math.sign(o.speed) : 0, dir = V.dir && sv > 2 ? Math.sign(o.speed) : d; if (dir !== V.dir) { V.dir = dir; V.pill.innerHTML = DIR[dir]; if (V.arrow) { V.arrow.style.transform = dir < 0 ? "rotate(180deg)" : ""; V.arrow.style.opacity = dir ? 1 : .35; } }
      const a = inc ? Math.hypot(o.acc, f ? f.acc : o.acc * cot) : Math.abs(o.acc), up = Math.sign(o.acc) * (dir || Math.sign(o.acc) || 1), on = a >= (V.accOn ? .07 : .12); V.accOn = on;
      V.acc.v(a.toFixed(2)); V.acc.b(up * a / (inc ? LEGEND_INC : LEGEND).acc); V.acc.e(on ? (up > 0 ? "가속" : "감속") : dir ? "등속" : "");
    }
    if (due("lat", 125, now)) {
      const X = inc ? [o.ppV, f ? f.pp : NaN, ctl.ol ? ctl.ol.pp : NaN] : [o.ppV, o.ppF, o.ppL], v = vibAvg(X[0], X[1], X[2]);
      V.lat.v(vibStr(v)); V.lat.b(vibLv(v, (inc ? LEGEND_INC : LEGEND).vib)); if (due("axis", 500, now)) V.lat.e(v >= 3 ? ["상하", "앞뒤", "좌우"][X.indexOf(v)] || "" : "");
      if (V.jerk) { const j = Math.abs(o.jerk); V.jerk.v(j.toFixed(2)); V.jerk.b(j / 2); }
      const d = ctl.distOff + o.dist; V.dist.v(d.toFixed(d >= 100 && !inc ? 0 : 1)); V.dist.e(d >= 1 ? `약 ${Math.ceil(d / 2.55 - 1e-9)}층` : "");
      V.max(inc ? `수직 ${sv.toFixed(1)} · 앞뒤 ${(sv * cot).toFixed(1)} m/min` : `최고 ${V.top.toFixed(1)} m/min`);
      if (inc && inc.deg !== V.deg) { V.deg = inc.deg; V.ang.v(`${inc.deg}°`); V.tri.setAttribute("d", `M12 34h26v-${(26 * Math.tan(Math.min(rad, .75))).toFixed(1)}z`); }
    }
    wave.draw();
  }

  /* ───── 갱신: 속력은 1초에 60번. 폰이 못 따라가면 30번 → 15번으로 스스로 낮춘다 ───── */
  const gov = { step: 1, t: 0, avg: 16.7, n: 0,
    tick(now) { const d = now - this.t; this.t = now; if (d > 400 || d <= 0) { this.n = 0; return; } this.avg += (d - this.avg) * .04; if (++this.n < 90) return;
      if (this.step < 4 && this.avg > this.step * 16.7 * 1.45) { this.step *= 2; this.n = 0; this.avg = this.step * 16.7; } } };

  /* ───── 기록 목록 ───── */
  const HM = d => `${p2(d.getHours())}:${p2(d.getMinutes())}`, clock = s => `${Math.floor(s / 60)}:${p2(Math.floor(s % 60))}`;
  function recHead() {
    const all = records.all, box = $("#mlRec"), n = $("#recN"); if (n) n.textContent = records.items.length; $("#btnPick").hidden = !all.length;
    box.hidden = !all.length || records.searching; if (box.hidden) return;
    const day = new Date(); day.setHours(0, 0, 0, 0); const cnt = new Array(7).fill(0), D = []; for (let i = 0; i < 7; i++) { const d = new Date(day); d.setDate(d.getDate() - 6 + i); D.push(d); }
    let sec = 0, top = 0; for (const m of all) { sec += m.duration || 0; const v = m.speedMax || 0; if (v > top) top = v; for (let i = 6; i >= 0; i--) if (m.startedAt >= D[i].getTime()) { if (i < 6 || m.startedAt < day.getTime() + 864e5) cnt[i]++; break; } }
    const mx = Math.max(2, ...cnt), mid = Math.round(mx / 2), sum = cnt.reduce((a, b) => a + b, 0), h = v => 104 * v / mx, key = [all.length, Math.round(sec), top, cnt.join(), day.getTime()].join("|"); if (box.dataset.k === key) return; box.dataset.k = key;
    const tm = sec < 60 ? [Math.round(sec), "초"] : sec < 5940 ? [Math.round(sec / 60), "분"] : [(sec / 3600).toFixed(1), "시간"];
    box.innerHTML = `<div class="ml-sum"><div>${I.count}<b>${all.length}</b><small>회</small></div><div>${I.clock}<b>${tm[0]}</b><small>${tm[1]}</small></div><div>${I.gauge}<b>${top.toFixed(0)}</b><small class="s">m/min</small></div></div>
      <div class="ml-h">최근 7일<em>${sum ? `${sum}회` : ""}</em></div><div class="ml-week">${[mx, mid, 0].map(v => `<u style="top:${(6 + 104 - h(v)).toFixed(0)}px">${v ? v + "회" : 0}</u>`).join("")}${D.map((d, i) => `<div class="${i === 6 ? "t" : ""}"><i style="height:${Math.max(6, h(cnt[i])).toFixed(0)}px"></i><span>${i === 6 || d.getDate() !== 1 ? d.getDate() : `${d.getMonth() + 1}/1`}</span></div>`).join("")}</div>`;
  }
  const short = d => (d.getFullYear() === new Date().getFullYear() ? "" : `${d.getFullYear()}.`) + `${d.getMonth() + 1}.${d.getDate()}`;
  function row(m, k, q) {
    const d = new Date(m.startedAt), full = fmtDate(m.startedAt), sp = m.incl ? m.incl.speedMax : m.speedMax, hit = s => (q ? finder.mark(s, finder.find(q, s)) : esc(s));
    const name = m.name ? hit(m.name) : q ? hit(full) : `${d.getMonth() + 1}월 ${d.getDate()}일 ${HM(d)}`;
    return `<article class="rec-card ml-row ${records.sel.has(m.id) ? "sel" : ""}" data-id="${esc(m.id)}" data-k="${k}" tabindex="0"><span class="ri">${m.incl ? I.slope.replace('"mi"', '"mi el"') : I.lift.replace('"mi"', '"mi el"')}${I.tick.replace('"mi"', '"mi ck"')}</span>
      <div class="rt"><div class="rn"><b>${name}</b><i></i><span>${sp.toFixed(1)} m/min</span></div>${bar(sp / (m.incl ? LEGEND_INC : LEGEND).spd)}<div class="ml-sep"><span>${m.name ? (q ? hit(full) : `${short(d)} ${HM(d)}`) : short(d)}</span><span>${clock(m.duration)}</span><span class="ov">${esc(firstSentence(m.overall))}</span></div></div></article>`;
  }
  const act = (id, ic, t, cls = "", off = false) => `<button id="${id}" class="${cls}"${off ? " disabled" : ""}><i>${I[ic]}</i>${t}</button>`;
  function selBar(b) {
    const n = records.sel.size, all = n && n === records.items.length;
    $("#mlSel").innerHTML = `<b>${n ? `${n}개 선택` : "기록을 골라 주세요"}</b><button id="msAll">${all ? "모두 해제" : "모두 선택"}</button><button class="w" id="msOk">완료</button>`;
    b.innerHTML = `<div class="ml-acts">${act("msExp", "out", "내보내기", "", !n)}${act("msRen", "edit", "이름 변경", "", n !== 1)}${act("msDel", "trash", "삭제", "del", !n)}</div>`;
    $("#msOk").onclick = () => nav.back(); $("#msExp").onclick = () => records.exportSelected(); $("#msDel").onclick = () => records.deleteSelected();
    $("#msAll").onclick = () => { if (all) records.sel.clear(); else records.items.forEach(m => records.sel.add(m.id)); records.paint(); records.renderBar(); };
    $("#msRen").onclick = () => { const id = [...records.sel][0], m = records.items.find(x => x.id === id); nav.back(); if (m) records.renameDlg(id, m.name); };
  }
  /** 기록을 길게 눌렀을 때의 창 */
  const holdHtml = m => `<h3>${esc(m.name || fmtDate(m.startedAt))}</h3><p>${esc((m.name ? fmtDate(m.startedAt) + " · " : "") + fmtDur(m.duration))}</p><div class="ml-acts">${act("hExp", "out", "내보내기")}${act("hRen", "edit", "이름 변경")}${act("hDel", "trash", "삭제", "del")}</div><div class="acts"><button id="hC">취소</button></div>`;

  /* ───── 기록 보기: 한 화면에 이어서 (간단히·자세히 없이) ───── */
  function rideView(box, r, A) {
    const m = A.m, ev = m.eval, N = m.incl, S = A.series, TH = Core.TH, x2 = N ? 2 : 1, floors = Math.ceil(m.distance / 2.55 - 1e-9), d = new Date(r.startedAt), sn = N ? Math.sin(N.theta * Math.PI / 180) || 1 : 1, along = N ? (N.speedAlong != null ? N.speedAlong : m.speedMax / sn) : 0;
    const s3 = a => a.map(([v, l, u]) => `<span><b>${v}</b>${l} <i>${u}</i></span>`).join(""), num = (v, k) => (v == null || Number.isNaN(v) ? "—" : v.toFixed(k));
    const mc = (t, v, u, g, b, p) => `<div class="mc"><div class="mc-h"><span>${t}</span><em class="${g && g.lv >= 0 ? "g" + g.lv : ""}">${g ? esc(g.lv === -1 ? "기록 없음" : g.s) : ""}</em></div><div class="mc-v">${v}${v === "—" || !u ? "" : `<small>${u}</small>`}</div>${b != null ? bar(b) : p ? `<p>${esc(p)}</p>` : ""}</div>`;
    const vib = (t, x, g) => (x && x.n && g ? mc(t, num(x.pp95, 1), "gal", g, x.pp95 / (30 * x2)) : mc(t, "—", "", { lv: -1 }, 0)), rough = (t, v, g, k) => mc(t, num(v, 0), "gal", v == null ? { lv: -1 } : g, v == null ? 0 : v / (TH[k][3] * 1.3));
    const slope = t => (t < 25 ? "완만한 편" : t < 40 ? "보통 기울기" : "가파른 편"), ang = N ? [N.theta, ...N.changes.map(c => c.to)].map(v => v + "°").join(" → ") : "";
    const inc = N ? `<div class="ml-h">경사형<em>수직·앞뒤로 나눈 값</em></div><div class="ml-grid">${mc("경사도", `<span${N.changes.length ? ' style="font-size:20px"' : ""}>${ang}</span>`, "", { s: N.changes.length ? `${N.changes.length}번 바뀜` : slope(N.theta) }, null, `경사 방향 ${N.distAlong.toFixed(1)} m 이동`)}${mc("앞뒤 속력", N.speedMax.toFixed(1), "m/min", null, null, `수직 ${m.speedMax.toFixed(1)} m/min`)}
      ${mc("앞뒤 가속", N.accMax.toFixed(2), "m/s²", { s: `수직 ${m.accMax.toFixed(2)}` }, null, ev.fa.a)}${mc("앞뒤 감속", N.decMax.toFixed(2), "m/s²", { s: `수직 ${m.decMax.toFixed(2)}` }, null, ev.fa.d)}${mc("수직 이동 거리", N.distV.toFixed(1), "m", null, null, floors >= 1 ? `건물 약 ${floors}층 높이` : "거의 움직이지 않았어요")}${mc("앞뒤 이동 거리", N.distF.toFixed(1), "m", null, null, " ")}</div>` : "";
    const say = [["가감속", N ? ev.brief.acc : ev.acc.t], ["속력", N ? ev.brief.spd : ev.speed.t]].concat(N ? [] : [["높이", floors >= 1 ? `건물 약 ${floors}층 높이` : "거의 움직이지 않았어요"]]).filter(x => x[1]);
    const PK = { acc: num(Math.max(m.accMax, m.decMax), 2), jerk: num(m.jerk, 2), vibV: num(m.vibV && m.vibV.n ? m.vibV.pp95 : null, 1), vibL: num(m.vibL && m.vibL.n ? m.vibL.pp95 : null, 1), vibF: num(N ? N.vibF.n ? N.vibF.pp95 : null : m.vibF && m.vibF.n ? m.vibF.pp95 : null, 1), speed: num(m.speedMax, 1), fa: N ? num(Math.max(N.accMax, N.decMax), 2) : "", speedF: N ? num(N.speedMax, 1) : "" };
    const G = { acc: ev.acc.s, jerk: ev.jerk.s, vibV: ev.vibV.s, vibL: ev.vibL ? ev.vibL.s : "", speed: ev.speed.s, fa: N ? (ev.fa.a === ev.fa.d ? ev.fa.a : `${ev.fa.a}·${ev.fa.d}`) : "", vibF: ev.vibF ? ev.vibF.s : "", speedF: "" };
    const list = SERIES.filter(s => (s.key !== "vibL" || m.vibL) && (s.key !== "vibF" || (!N && m.vibF && m.vibF.n))).concat(N ? SERIES_INC : []); list.unshift(list.splice(list.findIndex(s => s.key === "speed"), 1)[0]);   // 속력 그래프를 맨 앞에
    box.innerHTML = `<div class="ml-title" id="dHead"><button class="bk" id="dBack" aria-label="뒤로">${I.back}</button>${(N ? I.slope : I.lift).replace('"mi"', '"mi el"').replace('fill="currentColor"', `fill="${BLUE}"`)}<h2></h2></div>
      <div class="ml-sep"><span>${fmtDate(r.startedAt)}</span><span>${clock(m.duration)}</span>${r.demo ? "<span>데모</span>" : r.imported ? "<span>가져옴</span>" : ""}</div>
      <div class="ml-stat"><div class="a">${s3([[num(N ? along : m.speedMax, 1), "최고 속력", "m/min"], [vibTxt(m), "종합 흔들림", "gal"], [num(N ? N.distAlong : m.distance, 1), "이동 거리", "m"]])}</div><div>${s3([[num(m.accMax / sn, 2), "가속", "m/s²"], [num(m.decMax / sn, 2), "감속", "m/s²"], [num(m.jerk, 2), "저크", "m/s³"]])}</div></div>
      <div class="ml-ai"><h4>${I.star}AI 평가</h4><p>${esc(ev.overall)}</p>${say.map(([a, b]) => `<div><span>${a}</span>${esc(b)}</div>`).join("")}</div>
      <div class="ml-acts">${act("dSim", "sim", "시뮬레이션")}${vidOk() ? act("dVid", "film", "영상") : ""}${act("dEdit", "edit", "이름 변경")}${act("dExp", "out", "내보내기")}${act("dDel", "trash", "삭제", "del")}</div>${inc}
      <div class="ml-h">세부 지표<em>${N ? "수직 기준" : ""}</em></div><div class="ml-grid">${[vib("상하 흔들림", m.vibV, ev.vibV), vib("앞뒤 흔들림", N ? N.vibF : m.vibF, ev.vibF), vib("좌우 흔들림", m.vibL, ev.vibL), mc("저크", num(m.jerk, 2), "m/s³", m.jerk == null ? { lv: -1 } : ev.jerk, m.jerk == null ? 0 : m.jerk / 2.4), rough("출발 거칠기", m.start, ev.start, "start"), rough("도착 거칠기", m.arrive, ev.arrive, "arrive"), rough("가감속 울렁임", m.wave, ev.wave, "wave")].join("")}</div>
      ${list.map(s => `<div class="ml-ch"><h3>${s.title}<i></i><span>${PK[s.key]} ${PK[s.key] === "—" ? "" : s.unit}</span><em>${esc(G[s.key] || "")}</em></h3><canvas class="chart" id="dc-${s.key}"></canvas></div>`).join("")}`;
    detail.renderHead();
    $("#dBack").onclick = () => nav.back(); $("#dEdit").onclick = () => records.renameDlg(r.id, r.name); $("#dDel").onclick = () => detail.remove(); $("#dExp").onclick = () => records.exportOne(r.id); $("#dSim").onclick = () => ctl.playRecord(r); if ($("#dVid")) $("#dVid").onclick = () => videoMaker.run(r);
    list.forEach(s => new Chart($(`#dc-${s.key}`), { values: S[s.key], rate: r.rate, color: BLUE, half: s.half, dec: s.dec, unit: s.unit, room: 1.36, lazy: true, tap: true, marks: s.key === "speed" || s.key === "speedF" ? "peak" : true, spans: (s.key === "vibV" || s.key === "vibL" || s.key === "vibF") && m.cruise.length ? m.cruise : null, pauses: m.pauses }));
  }

  /* ───── 처음 켤 때 한 번: 라이트 전용 자리 만들기 (다른 모드에서는 CSS가 숨긴다) ───── */
  let mounted = false;
  function mount() {
    if (mounted) return; mounted = true;
    $("#pHome").insertBefore(el('<div id="mlHead" class="ml-only"></div>'), $("#pHome").firstElementChild);
    $("#pRecords").insertBefore(el('<div id="mlSel" class="ml-only"></div>'), $("#recTop")); $("#pRecords").insertBefore(el('<div id="mlRec" class="ml-only" hidden></div>'), $("#recTop"));
    $("#recTop").appendChild(el('<button id="btnPick">선택</button>')); $("#btnPick").onclick = () => records.startSelect("pick");
    [["#navRecords", "list"], ["#navHome", "lift"], ["#navSettings", "gear"]].forEach(([b, i]) => $(b).appendChild(el(I[i])));
    const h = $("#pSettings > .top h2"); h.insertBefore(el(I.gear, "ml-only"), h.firstChild);
    $("#simBar").insertBefore(el(`<button id="simStop" class="ml-only" aria-label="시뮬레이션 정지">${I.stop}</button>`), $("#simBar").firstElementChild); $("#simStop").onclick = () => ctl.endReplay(true);
    const c = $("#pSettings .copy"), b = document.createElement("b"), s = el('<span class="cr"></span>'), br = c.querySelector("br"); while (c.firstChild !== br) b.appendChild(c.firstChild); while (br.nextSibling) s.appendChild(br.nextSibling);
    c.insertBefore(b, br); c.insertBefore(el('<img class="ci ml-only" src="assets/app-icon-192.png" alt="">'), b); c.appendChild(s);
  }

  return {
    on: false, blue: BLUE, I,
    /** theme.apply()가 부른다. 밝은 화면 ↔ 어두운 화면이 바뀌면 보이는 화면만 다시 그린다 (새로 고치지 않아 측정이 끊기지 않는다) */
    sync() {
      const on = lowSpec.flat() && theme.resolved() === "light"; if (on) page(nav.page != null && !nav.overlay ? nav.page : 0);
      if (on === this.on) return; this.on = on; root.classList.toggle("ml", on); if (on) mount();
      $("#recTop h2").innerHTML = on ? '최근 기록 <span class="rec-n" id="recN"></span>' : "기록 관리"; $("#pHome").classList.remove("home-live-detail"); V = H = null; wave.mount(null);
      if (!home.layout) return;                                        // 앱을 켜는 중: 아직 그린 화면이 없다
      home.leaving = false; home.layout = ""; $("#homeActions").dataset.k = ""; home.render(); records._key = ""; records.draw(false); if (records.selecting) records.renderBar();
      if (nav.overlay === "record" && detail.rec) detail.render(); settings.renderMode(); nav.place(); nav.moveOrb();
    },
    page, head, recHead, row, selBar, holdHtml, rideView,
    want: () => (ctl.state !== "measure" ? "ml-idle" : home.detail ? "live-detail" : ctl.incl ? "ml-incl" : "ml-live"),
    build(body, kind) { V = null; $("#pHome").classList.toggle("home-live-detail", kind === "live-detail"); if (kind === "live-detail") { wave.mount(null); return false; } head(); kind === "ml-idle" ? buildIdle(body) : buildLive(body, kind === "ml-incl"); return true; },
    /** 측정 중 아래 버튼. 이름(id)은 app.js가 쓰던 것과 같아서 동작도 그대로다 */
    actions(ph, rp) {
      if (!ph || rp) return "";
      const rings = '<i class="r3"></i><i class="r2"></i>', side = (id, ic, t, cls = "", lb = t) => `<div class="ml-side"><button id="${id}" class="${cls}" aria-label="${lb}">${cls === "hold" ? '<i class="fill"></i>' : ""}${I[ic]}</button>${t}</div>`, end = ctl.mode === "auto" ? "즉시 정지" : "측정 종료";
      if (ph === "run") return `<div class="ml-ctl">${rings}${side("bPause", "pause", "일시정지", "hold", "일시정지 (0.3초 이상 길게 누르기)")}<button class="ml-big red" id="bStop" aria-label="${end}">${I.stop}</button>${side("bReset", "reset", "다시 재기", "hold", "다시 재기 (0.3초 이상 누르고 떼기)")}</div>`;
      const cal = ph === "calib"; return `<div class="pause-note" id="pNote">${cal ? "센서를 보정하고 있어요. 그대로 두세요." : "가운데 버튼을 <b>0.3초 이상</b> 눌렀다 떼면 이어서 측정해요."}</div>
        <div class="ml-ctl">${rings}${side("bStop", "stop", end, "end")}<button class="ml-big hold${cal ? " calib" : ""}" id="bResume" aria-label="측정 재개 (0.3초 이상 길게 누르기)"${cal ? " disabled" : ""}><i class="fill"></i>${I.play}</button><div class="ml-side"></div></div>`;
    },
    /** home.tick()이 부른다. 여기서 다 그렸으면 true, '그래프로 보기'는 app.js가 이어서 그린다 */
    tick() {
      if (ctl.state !== "measure") { if (nav.page === 1 && !nav.overlay) idle(); return true; }
      if (H) { const s = ctl.vert.length / FS; H.t(clock(s)); if (H.inc && ctl.incl) H.inc(`경사 ${ctl.incl.deg}°`); }
      if (home.layout === "live-detail") return false;
      if (ctl.phase === "calib") { const b = $("#bResume"); if (b) b.style.setProperty("--p", lim(ctl.recalP || 0)); }
      if (ctl.phase === "run") gov.tick(performance.now());
      if (nav.page === 1 && !nav.overlay && !document.hidden) live();
      return true;
    },
    /** 몇 샘플(1/60초)마다 화면을 바꿀지 */
    get step() { return home.layout === "live-detail" ? 4 : gov.step; }, gov, wave,
    vib(gal) { wave.push(Math.abs(gal) || 0); },
    raw(x, y, z) { const m = Math.sqrt(x * x + y * y + z * z), w = wave; w.mean += (m - w.mean) * .05; if (w.push(Math.abs(m - w.mean) * 100) && nav.page === 1 && !nav.overlay) ctl.dirty = true; },
    begin() { wave.clear(); gov.step = 1; gov.avg = 16.7; gov.n = 0; },
    incline() { const g = ctl.incl && ctl.incl.msg; if (g && g.kind === "change") toast(`경사각이 변화했어요. ${g.from}° → ${g.to}°`, 1600); },
  };
})();
