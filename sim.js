/* elMotion · 시뮬레이션 영상 (mp4) — 주인만 (2026-12-02 사용자 확정)
   저장된 기록(가속도 CSV와 같은 데이터)을 측정 때와 똑같이 다시 흘려 보내, 실시간 측정 화면(가감속도·흔들림·속력 게이지, '측정 중' 알약은 뺌)을
   그때 그대로 재현한다. 1280×720, 30프레임, 배경 투명 → 색 영상 + 흑백 마스크 영상 두 개 (영상 만들기와 같은 방식).
   분석은 측정 때와 같은 코드(Core.RideAnalyzer · InclineDetector · AxisChannel)를 같은 순서로 돌리고,
   숫자 갱신 주기(가감속 15회 · 속력 30회 · 흔들림 8회/초)와 게이지 물이 차오르는 부드러움도 앱과 같게 맞춘다.
   그리기 도구는 render.js(videoMaker.kit)의 것을 그대로 쓴다. */
"use strict";
const simMaker = (() => {
  const { F, rr, panel, sphere, triGauge, loadImg, TG, VG, lookOn, lookFor } = videoMaker.kit, mux = videoMaker.mux;
  const OW = 1280, OH = 720, FPS = 30, TAIL = .6, MAX_SEC = 300;
  const LW = 1920, LH = 1080, SC = OW / LW;          // 화면 배치는 1920×1080 좌표로 짜 두고, 그릴 때 1280×720으로 줄인다
  // 게이지 물이 따라가는 빠르기(초): 앱 CSS 전환(구슬 1.2초 · 삼각형 0.5초, 값이 바뀔 때마다 다시 출발)을 같은 움직임의 1차 지연으로 옮긴 값
  const TAU = { sph: .37, tri: .21 };
  const HZ = { acc: 15, spd: 30, lat: 8 };                       // 앱 LIVE_MS
  const p2 = n => String(n).padStart(2, "0");
  const nn = (x, d) => (x == null || Number.isNaN(x) ? "—" : x.toFixed(d));

  /** 기록을 측정 때처럼 한 샘플씩 흘려 실시간 값을 모은다 (앱 ctl.onMeasure와 같은 순서) */
  function replay(rec) {
    const n = rec.vert.length, hasLat = !!rec.lat && rec.lat.length === n;
    let hasLon = false; if (hasLat && rec.lon && rec.lon.length === n) { let z = 0; for (let i = 0; i < n; i++) if (Math.abs(rec.lon[i]) <= 1e-6) z++; hasLon = z < 0.5 * n; }
    const mk = () => new Float32Array(n).fill(NaN);
    const R = { n, acc: mk(), spd: mk(), ppV: mk(), ppF: mk(), ppL: mk(), fAcc: mk(), fPP: mk(), lPP: mk(), th: mk(), deg: mk(), ev: [] };
    const cuts = new Set((rec.segs || []).filter(s => s > 0));
    const fresh = theta => ({ an: new Core.RideAnalyzer(FS), idet: new Core.InclineDetector(FS, theta), cF: new Core.AxisChannel(FS), cL: new Core.AxisChannel(FS, Core.P.LAT_HP) });
    let incl = null, S = fresh(null);
    for (let i = 0; i < n; i++) {
      if (cuts.has(i)) S = fresh(incl ? incl.theta : null);          // 일시정지 뒤 재개: 새 분석기 (경사각은 이어서)
      const { an, idet } = S, v = rec.vert[i], l = hasLat ? rec.lat[i] : NaN, h = hasLon ? rec.lon[i] : NaN;
      const o = an.push(v, l, h);
      if (hasLat && hasLon) {
        const ev = idet.push(v, l, h, an.v);
        if (ev) {
          const t = Math.round(ev.theta);
          if (!incl) { incl = { theta: ev.theta, deg: t }; R.ev.push({ i, kind: "detect", to: t }); }
          else if (ev.type === "change") { R.ev.push({ i, kind: "change", from: incl.deg, to: t }); incl.theta = ev.theta; incl.deg = t; }
        }
        if (incl && idet.est != null && (i + 1) % FS === 0) { const d = Math.round(idet.est); if (d !== incl.deg) { incl.theta = idet.est; incl.deg = d; } }
        if (incl && idet.u) {
          const b = idet.b, u = idet.u, of = S.cF.push((l - b[1]) * u[0] + (h - b[2]) * u[1]), ol = S.cL.push(-(l - b[1]) * u[1] + (h - b[2]) * u[0]);
          R.fAcc[i] = of.acc; R.fPP[i] = of.pp; R.lPP[i] = ol.pp;
        }
      }
      R.acc[i] = o.acc; R.spd[i] = o.speed; R.ppV[i] = o.ppV; R.ppF[i] = o.ppF; R.ppL[i] = o.ppL;
      if (incl) { R.th[i] = incl.theta; R.deg[i] = incl.deg; }
    }
    return R;
  }

  /** 프레임마다 보여 줄 글자·물 높이를 미리 계산 (물은 앞 프레임에서 이어지는 지연이라 처음부터 차례로) */
  function plan(R) {
    const N = Math.ceil(R.n / FS * FPS + TAIL * FPS), fr = new Array(N);
    const k = tau => 1 - Math.exp(-1 / (FPS * tau)), c01 = x => clamp(Number.isFinite(x) ? x : 0, 0, 1);
    let lv = [0, 0, 0], was = false, sw = -1;
    for (let f = 0; f < N; f++) {
      const t = f / FPS, i = Math.min(R.n - 1, Math.floor(t * FS)), at = hz => Math.min(R.n - 1, Math.floor(Math.floor(t * hz) / hz * FS));
      const ia = at(HZ.acc), is = at(HZ.spd), il = at(HZ.lat), incl = !Number.isNaN(R.th[i]);
      if (incl && !was) { lv = [0, 0, 0]; sw = f; }                   // 경사형으로 감지되면 게이지를 새로 만든다 (물은 0에서)
      was = incl;
      const o = { f, t, incl, sw, sec: Math.floor(Math.min(R.n, Math.floor(t * FS)) / FS), deg: R.deg[i] };
      let T;
      if (!incl) {
        const av = Math.abs(R.acc[ia]), sv = Math.abs(R.spd[is]), ppV = R.ppV[il], ppF = R.ppF[il], ppL = R.ppL[il];
        const vb = vibAvg(ppV, ppF, ppL);   // 종합 흔들림: 상하·앞뒤·좌우 평균 (2026-12-07)
        o.s = [av.toFixed(2), nn(vb, 1), sv.toFixed(1)];
        T = [av / LEGEND.acc, vibLv(vb, LEGEND.vib), sv / LEGEND.spd];
      } else {
        const rad = R.th[i] * Math.PI / 180, cot = 1 / Math.tan(rad), sn = Math.sin(rad);
        const av = Math.abs(R.acc[ia]), hasF = !Number.isNaN(R.fAcc[ia]), af = hasF ? Math.abs(R.fAcc[ia]) : av * cot;
        const sv = Math.abs(R.spd[is]);
        const vb = vibAvg(R.ppV[il], R.fPP[il], R.lPP[il]);   // 종합 흔들림 (2026-12-07)
        o.s = [av.toFixed(2), af.toFixed(2), nn(vb, 1), sv.toFixed(1), (sv * cot).toFixed(1), (sv / sn).toFixed(1)];
        T = [Math.hypot(av, af) / LEGEND_INC.acc, vibLv(vb, LEGEND_INC.vib), sv / sn / LEGEND_INC.spd];
      }
      const tt = incl ? [TAU.tri, TAU.tri, TAU.tri] : [TAU.sph, TAU.sph, TAU.sph];
      lv = lv.map((x, j) => x + (c01(T[j]) - x) * k(tt[j]));
      o.lv = lv.slice(); fr[f] = o;
    }
    return fr;
  }

  const POP_IN = .4, POP_HOLD = 1.0, POP_OUT = .4;                 // 경사형 알림: 앱은 1초 보였다가 사라진다
  /** 한 프레임 그리기 (g: 1280×720 캔버스, 배치 좌표는 1920×1080 — SC 배로 줄여 그림, 투명 배경) */
  function draw(g, P, Pg, R, o, tot) {
    const t = o.t, W = LW, H = LH;
    g.setTransform(SC, 0, 0, SC, 0, 0); g.globalAlpha = 1; g.filter = "none"; g.clearRect(0, 0, W, H);
    // 윗줄: '측정 중' 알약은 없앴다 (2026-12-02 사용자 요청). 경사형일 때만 경사 알약을 왼쪽 위에 둔다
    g.textBaseline = "middle"; g.textAlign = "left";
    const h = 84, y = 46;
    if (o.incl) { const lab = `경사 ${o.deg}°`; g.font = F(800, 40); const w2 = g.measureText(lab).width + 56; panel(g, Pg, 56, y, w2, h, h / 2); g.fillStyle = P.ink; g.fillText(lab, 56 + 28, y + h / 2 + 2); }
    // 게이지 세 개
    const I = o.incl, cy = I ? 640 : 570, gap = I ? 630 : 640, d = I ? 420 : 470, lbl = ["가감속도", "종합 흔들림", I ? "속력" : "현재 속력"];
    const a = I ? clamp((o.f - o.sw) / 18, 0, 1) : 1;                // 경사형 게이지는 새로 나타난다 (앱의 fade-in)
    g.globalAlpha = a;
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * gap;
      g.fillStyle = P.ink2; g.font = F(800, 64); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(lbl[i], x, I ? cy - d / 2 + 2 : cy - d / 2 - 28);
      const L = o.lv[i], s = o.s;
      if (!I) {
        sphere(g, P, x, cy, d, ["acc", "lat", "spd"][i], L, s[i], null, ["m/s²", "gal", "m/min"][i], t);
      } else {
        const tx = x - d / 2 + d * .05, ty = cy - d / 2 + 10;         // 삼각형: 왼쪽 숫자·오른쪽 단위까지 한 칸(약 580px)에 들어간다
        if (i === 1) triGauge(g, P, tx, ty, d, "lat", L, null, s[2], t, "gal", null, undefined, undefined, s[2]);   // 종합 흔들림 숫자 하나
        else if (i === 0) triGauge(g, P, tx, ty, d, "acc", L, s[0], s[1], t, "m/s²", null);
        else triGauge(g, P, tx, ty, d, "spd", L, s[3], s[4], t, "m/min", s[5]);
      }
    }
    g.globalAlpha = 1;
    // 경사형 알림 (가장 가까운 감지·변화 때 1초): '경사형 엘리베이터네요.' / '경사각이 변화했어요.'
    let e = null; for (const q of R.ev) if (q.i / FS <= t) e = q; else break;
    if (e) {
      const dt = t - e.i / FS, al = clamp(dt / POP_IN, 0, 1) * (1 - clamp((dt - POP_HOLD) / POP_OUT, 0, 1));
      if (al > 0) {
        const ch = e.kind === "change", bw = 720, bh = ch ? 190 : 240, bx = (W - bw) / 2, by = 40 + (1 - al) * -14;
        g.save(); g.globalAlpha = al; g.translate(W / 2, by + bh / 2); g.scale(.97 + .03 * al, .97 + .03 * al); g.translate(-W / 2, -(by + bh / 2));
        panel(g, Pg, bx, by, bw, bh, 56);
        g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = P.ink; g.font = F(800, 52); g.fillText(ch ? "경사각이 변화했어요." : "경사형 엘리베이터네요.", W / 2, by + 74);
        let py = by + 100;
        if (!ch) { g.fillStyle = P.ink2; g.font = F(700, 32); g.fillText("위아래와 함께 앞뒤로도 움직이고 있어요.", W / 2, by + 122); py = by + 150; }
        const pt = ch ? `${e.from}° → ${e.to}°` : `경사 ${e.to}°`; g.font = F(800, 34); const pw = g.measureText(pt).width + 64;
        rr(g, W / 2 - pw / 2, py, pw, 62, 31); g.fillStyle = "rgba(255,255,255,.6)"; g.fill(); g.strokeStyle = "rgba(120,130,170,.22)"; g.lineWidth = 2; g.stroke();
        g.fillStyle = P.ink; g.textBaseline = "middle"; g.fillText(pt, W / 2, py + 33);
        g.restore();
      }
    }
  }

  /** 기록 하나 → 시뮬레이션 영상 (stillAt: 초 — 주면 그 장면만 PNG로) */
  async function make(rec, onProgress, isCancelled, stillAt) {
    lookOn(lookFor()); try { return await make0(rec, onProgress, isCancelled, stillAt); } finally { lookOn(false); }   // 글자 흰 외곽선·카드 흰색 +30%p (하늬서리는 제외, render.js lookOn)
  }
  async function make0(rec, onProgress, isCancelled, stillAt) {
    const dev = VG.dev();
    if (stillAt == null) VG.arm(dev);
    try { return await makeOnce(rec, onProgress, isCancelled, stillAt, dev); }
    catch (e) {   // GPU(인코더·합성)에서 난 오류면 CPU 방식으로 처음부터 다시 (2026-12-08)
      if (!(e && e.vgFail) || dev === "cpu" || stillAt != null || (isCancelled && isCancelled())) throw e;
      console.warn("GPU로 시뮬레이션 만들기 실패 → CPU로 다시 만듦:", e);
      onProgress && onProgress(0, "GPU 오류, CPU로 다시 만들어요");
      VG.arm("cpu");
      return await makeOnce(rec, onProgress, isCancelled, stillAt, "cpu");
    } finally { if (stillAt == null) VG.disarm(); }
  }
  /** HDR로 만들다 오류가 나면 같은 방식의 SDR로 처음부터 다시 */
  async function makeOnce(rec, onProgress, isCancelled, stillAt, dev) {
    try { return await makeRun(rec, onProgress, isCancelled, stillAt, dev, true); }
    catch (e) {
      if (!(e && e.hdrRun) || (isCancelled && isCancelled())) throw e;
      console.warn("HDR로 시뮬레이션 만들기 실패 → SDR로 다시 만듦:", e);
      onProgress && onProgress(0, "HDR 오류, SDR로 다시 만들어요");
      return await makeRun(rec, onProgress, isCancelled, stillAt, dev, false);
    }
  }
  async function makeRun(rec, onProgress, isCancelled, stillAt, dev, hdr) {
    if (stillAt == null && (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined")) throw new Error("이 브라우저는 영상 만들기를 지원하지 않아요. 크롬 최신 버전에서 해 주세요.");
    if (rec.vert.length / FS > MAX_SEC) throw new Error("시뮬레이션은 5분까지의 기록만 만들 수 있어요.");
    const picked = stillAt == null ? await VG.enc(["avc1.64001F", "avc1.4D401F", "avc1.42001F", "avc1.640028", "avc1.640020"], { width: OW, height: OH, bitrate: 6e6, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" }, dev) : null;
    if (!picked && stillAt == null) throw new Error("이 기기에서는 1280×720 영상을 만들 수 없어요.");
    const wantH = hdr && stillAt == null && VG.HDR.use(gt.hdrOff), pickedH = wantH ? await VG.HDR.pick(OW, OH, FPS, 8e6, dev) : null, isHdr = !!pickedH, hdrKind = isHdr ? pickedH.kind : false;   // HDR(자운·빛줄기·하늬서리): 색 영상만 10비트 (HEVC 또는 VP9)
    const cfg = picked && picked.cfg, bad = e => { if (e) { if (isHdr) e.hdrRun = true; else if (dev !== "cpu") e.vgFail = true; } return e; };   // bad: GPU 방식에서 난 오류 표시
    try { await document.fonts.load(F(800, 40)); await document.fonts.load(F(200, 40)); await document.fonts.load(F(400, 20)); } catch (e) { /* 기본 글꼴 */ }
    const P = { key: true, dark: false, ink: "#131A2B", ink2: "#48526A", ink3: "#8691A7", colors: [], glass: await loadImg("assets/glass.webp"),
      triGlass: await loadImg("assets/glass-tri.webp"), triSil: await loadImg("assets/glass-tri-sil.webp") };
    if (gt.on) {   // 설정에서 고른 게이지 테마로 (2026-12-07)
      const M = GT.META[gt.id]; P.tg = gt.id; P.dark = M.dark; P.ink = M.dark ? "#FFFFFF" : M.ink; P.ink2 = M.dark ? "rgba(255,255,255,.72)" : "rgba(38,42,53,.72)"; P.ink3 = M.dark ? "rgba(255,255,255,.5)" : "rgba(38,42,53,.5)";
      if (gt.id === "L2") { P.ink = "#E6E6E6"; P.ink2 = "rgba(230,230,230,.72)"; P.ink3 = "rgba(230,230,230,.5)"; }   // 자운 HDR: 글자 흰색이 게이지보다 훨씬 밝게(HDR 올림 2.8배) 떠 보이지 않게, 게이지 밝은 부분과 비슷한 밝기(약 1.4배)로 (2026-12-16)
    }
    const Pg = Object.assign({}, P, { glassCard: true });
    const R = replay(rec), fr = plan(R), N = fr.length, tot = R.n / FS;
    if (gt.on) await TG.prep(gt.id, null, { px: 448 });   // 시안 SVG를 448px 비트맵으로 (게이지는 영상에서 약 313px)
    const gs = stillAt == null && dev === "auto" && !isHdr ? await VG.split(OW, OH) : null;   // GPU 합성 (안 되면 null → CPU 방식). HDR는 CPU에서 10비트로 바꾼다
    if (stillAt == null) VG.last = { hw: !!((isHdr ? pickedH : picked) && (isHdr ? pickedH : picked).hw), comp: gs ? gs.kind : null, hdr: hdrKind, hdrWant: wantH };
    const cv = document.createElement("canvas"); cv.width = OW; cv.height = OH; const g = cv.getContext("2d", { willReadFrequently: !gs });   // GPU 합성이면 캔버스를 GPU에 둔다
    if (stillAt != null) { const o = fr[clamp(Math.round(stillAt * FPS), 0, N - 1)]; if (P.tg) await TG.settle(() => draw(g, P, Pg, R, o, tot)); else draw(g, P, Pg, R, o, tot); return await new Promise(ok => cv.toBlob(ok, "image/png")); }
    // 한 프레임을 색 영상 · 마스크 영상으로 나눈다 (영상 만들기와 같은 방식: GPU는 VG.split 셰이더, CPU는 VG.cpuSplit)
    const PX = OW * OH, colBuf = gs ? null : new Uint8ClampedArray(PX * 4), matBuf = gs ? null : new Uint8ClampedArray(PX * 4), has = gs ? null : new Uint8Array(PX);
    const hbuf = isHdr ? new Uint16Array(OW * OH * 3 / 2) : null;
    const mkEnc = (cfg) => {
      const o = { samples: [], avcC: null, err: null };
      o.enc = new VideoEncoder({
        output: (chunk, meta) => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); o.samples.push({ data: d, key: chunk.type === "key" });
          if (!o.avcC && meta && meta.decoderConfig && meta.decoderConfig.description) o.avcC = new Uint8Array(meta.decoderConfig.description.buffer ? meta.decoderConfig.description.buffer.slice(0) : meta.decoderConfig.description); },
        error: e => { o.err = e; },
      });
      o.enc.configure(cfg); return o;
    };
    const E1 = mkEnc(isHdr ? pickedH.cfg : cfg), E2 = mkEnc(cfg), QMAX = gs ? 2 : 4;   // GPU 방식은 프레임이 GPU 메모리를 차지해 대기열을 짧게
    try {
      for (let i = 0; i < N; i++) {
        if (E1.err || E2.err) throw E1.err || E2.err;
        if (isCancelled && isCancelled()) throw new Error("취소");
        if (P.tg) await TG.settle(() => draw(g, P, Pg, R, fr[i], tot)); else draw(g, P, Pg, R, fr[i], tot);   // 테마 게이지 그림이 모자라면 만들고 다시 그린다
        const ts = { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }, key = { keyFrame: i % (FPS * 2) === 0 };
        let f1, f2;
        if (gs) [f1, f2] = gs.frames(cv, Object.assign({ alpha: "discard" }, ts));
        else {
          VG.cpuSplit(g.getImageData(0, 0, OW, OH).data, OW, OH, colBuf, matBuf, has);
          if (isHdr) { VG.HDR.toI420P10(colBuf, OW, OH, hbuf); f1 = new VideoFrame(hbuf, Object.assign({ format: "I420P10", codedWidth: OW, codedHeight: OH, colorSpace: VG.HDR.CS }, ts)); }
          else f1 = new VideoFrame(colBuf, Object.assign({ format: "RGBX", codedWidth: OW, codedHeight: OH }, ts));
          f2 = new VideoFrame(matBuf, Object.assign({ format: "RGBX", codedWidth: OW, codedHeight: OH }, ts));
        }
        E1.enc.encode(f1, key); f1.close(); E2.enc.encode(f2, key); f2.close();
        while (E1.enc.encodeQueueSize > QMAX || E2.enc.encodeQueueSize > QMAX) await new Promise(r => setTimeout(r, 4));
        if (i % 6 === 0) { onProgress && onProgress(i / N); await new Promise(r => setTimeout(r, 0)); }
      }
      await E1.enc.flush(); await E2.enc.flush();
    } catch (e) { if (!(e && e.message === "취소")) bad(e); throw e;
    } finally { for (const o of [E1, E2]) { try { o.enc.close(); } catch (e) { /* 무시 */ } } gs && gs.close(); }
    if (E1.err || E2.err) throw bad(E1.err || E2.err);
    if ((!E1.avcC && hdrKind !== "vp9") || !E2.avcC) throw bad(new Error("영상 정보를 만들지 못했어요."));   // VP9는 설정 상자를 인코더가 주지 않는다
    onProgress && onProgress(1, "영상 합치는 중");
    await new Promise(r => setTimeout(r, 40));   // 안내 글이 먼저 그려지게
    return { color: mux(E1.samples, E1.avcC, OW, OH, FPS, hdrKind), matte: mux(E2.samples, E2.avcC, OW, OH, FPS), hdr: hdrKind };
  }

  /** 상세 화면의 시뮬레이션 버튼 */
  async function run(rec) {
    if (isMobileDevice()) { toast("영상 저장은 PC에서만 할 수 있어요.", 4000); return; }   // 모바일은 막는다 (2026-12-08)
    window.__vidBusy = true;
    let cancelled = false, close = null;
    dialog(`<h3>시뮬레이션 만드는 중</h3><p id="vidP">0%</p><div class="vid-bar"><i id="vidB"></i></div>
      <div class="acts"><button id="dC">취소</button></div>`, (b, c) => { close = c; b.querySelector("#dC").onclick = () => { cancelled = true; }; });
    $("#dlgBack").onclick = null;
    const t0 = performance.now();
    try {
      const out = await make(rec, (p, lab) => { const t = Math.round(p * 100); const a = $("#vidP"), bb = $("#vidB"); if (a) a.textContent = lab ? `${t}% · ${lab}` : `${t}% · 1280×720 30프레임 · 색 + 마스크 · ${VG.tag()}`; if (bb) bb.style.width = t + "%"; }, () => cancelled);
      const base = ((rec.name || "").trim() || "elMotion").replace(/[\\/:*?"<>|]/g, "_") + "_시뮬레이션";
      const mb = bl => (bl.size / 1048576).toFixed(1), took = VG.took(t0);   // took: 만드는 데 걸린 시간 (GPU·CPU 비교용)
      let ok = false;
      try {
        ok = await saveBlobs([{ blob: out.color, name: base + "_색.mp4" }, { blob: out.matte, name: base + "_마스크.mp4" }], "시뮬레이션 영상 저장·공유", m => { const a = $("#vidP"); if (a) a.textContent = m; });
      } catch (e) { close && close(); close = null; saveFailDlg(e); return; }
      close && close(); close = null;
      if (ok === "dev") toast(`다운로드/elMotion 폴더에 시뮬레이션 영상 두 개를 저장했어요: 색 ${mb(out.color)} MB · 마스크 ${mb(out.matte)} MB · ${took}${VG.hdrNote()}`, 6500);
      else if (ok) toast(`시뮬레이션 영상 두 개를 저장했어요: 색 ${mb(out.color)} MB · 마스크 ${mb(out.matte)} MB · ${took}${VG.hdrNote()}`, 5200);
    } catch (e) {
      close && close();
      toast(cancelled ? "시뮬레이션 만들기를 취소했어요." : (e && e.message) || "시뮬레이션을 만들지 못했어요.", 4500);
    } finally {
      TG.free();
      setTimeout(() => { window.__vidBusy = false; }, 10000);
    }
  }
  return { make, run, replay, plan };
})();
