/* elMotion · 가로 화면 소개 영상 (mp4) — 주인만 (2026-11-25 사용자 확정)
   2560×1190, 60프레임. 간단히의 게이지 3개 → 약 2.5초 뒤 자세히로 넘어가며 AI 평가 클로즈업 →
   줌아웃되며 수치 카드 9개와 그래프 4개(가감속도·저크·상하·좌우, 2×2)가 한 화면에 차례로 등장.
   화면을 캡처하지 않고 프레임마다 캔버스에 직접 그린 뒤 WebCodecs(H.264)로 압축하고 MP4로 묶는다. */
"use strict";
const OWNER_HASH = "9b4a0577bbb556fc2ac9bc0d0514d4b410d9ffcc010d69b6e63785c7973b23a2";
const owner = {
  get on() { return prefs.get("owner", "") === OWNER_HASH; },
  async check(code) {
    if (!(window.crypto && crypto.subtle)) return false;
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(code).trim()));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("") === OWNER_HASH;
  },
  /** 설정의 버전 글자를 누르면: 비밀 코드 입력 (켜져 있으면 끄기) */
  dialog() {
    if (this.on) {
      confirmDlg("영상 만들기를 끌까요?", "이 기기에서 영상 만들기·시뮬레이션 영상 저장 버튼을 숨겨요.", "끄기", "취소").then(y => { if (y) { prefs.set("owner", ""); toast("영상 만들기를 껐어요."); if (detail.rec && nav.overlay === "record") detail.render(); } });
      return;
    }
    dialog(`<h3>코드</h3><input id="ownI" type="password" autocomplete="off" maxlength="40">
      <div class="acts"><button id="dC">취소</button><button class="solid" id="dS">확인</button></div>`, (b, close) => {
      const go = async () => {
        const ok = await this.check(b.querySelector("#ownI").value); close();
        if (ok) { prefs.set("owner", OWNER_HASH); toast(isMobileDevice() ? "이 기기는 모바일이라 영상 만들기를 쓸 수 없어요. PC에서 켜 주세요." : "이 기기에서 영상 만들기를 켰어요. 기록 화면 위쪽의 영상 버튼과 시뮬레이션 버튼(영상으로 저장)으로 만들 수 있어요.", 4200); }
        else toast("코드가 맞지 않아요.");
      };
      b.querySelector("#dC").onclick = close; b.querySelector("#dS").onclick = go;
      b.querySelector("#ownI").onkeydown = e => { if (e.key === "Enter") go(); };
    });
  },
};

const videoMaker = (() => {
  // 출력 2560×1190 (2026-11-25 사용자 확정). 그리기는 높이 1080 기준의 가상 좌표(폭 ≈ 2323)에서 하고 U배로 키워 담는다
  const OW = 2560, OH = 1190, U = OH / 1080, W = OW / U, H = 1080, FPS = 60, DUR = 9.6;   // 그래프가 다 그려진 뒤 약 2.1초 머물고 끝
  const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const out = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
  // 쫀득한 움직임 (2026-11-25 사용자 요청): 살짝 넘쳤다가 착 붙는 용수철
  const spring = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(9.5 * t) * (1 - t));   // 넘침 약 9%
  const glide = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-7 * t) * Math.cos(6.4 * t) * (1 - t * t));                         // 큰 이동: 넘침 약 3%
  // 배경: 크로마키 대신 투명으로 그리고, 색 영상 + 흑백 마스크 영상 두 개로 내보낸다 (2026-11-25, 초록 글자가 회색으로 빠지던 문제)
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  /** 숫자 연출 (2026-11-30): 영상은 고사양 연출 — 모든 숫자가 0에서 같이 올라가 같이 멎는다. k: 0~1, 숫자가 아니면 그대로 */
  const cnt = (s, k) => { if (k == null || k >= 1 || s == null) return s; const m = /^(-?\d+(?:\.(\d+))?)(°?)$/.exec(String(s)); return m ? (parseFloat(m[1]) * k).toFixed(m[2] ? m[2].length : 0) + m[3] : s; };

  /* ───── MP4 묶기 (H.264 한 트랙) ───── */
  const enc = new TextEncoder();
  function cat(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; }
  const u8 = v => Uint8Array.of(v & 255);
  const u16 = v => Uint8Array.of((v >> 8) & 255, v & 255);
  const u32 = v => Uint8Array.of((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  const box = (type, ...parts) => { const body = cat(parts); return cat([u32(body.length + 8), enc.encode(type), body]); };
  const full = (type, ver, flags, ...parts) => box(type, u8(ver), Uint8Array.of((flags >> 16) & 255, (flags >> 8) & 255, flags & 255), ...parts);
  const zeros = n => new Uint8Array(n);
  const MATRIX = cat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);
  function mux(samples, avcC, w, h, fps, kind) {   // kind: "hevc"(10비트 HEVC, avcC 자리에 hvcC) · "vp9"(10비트 VP9 프로파일 2, 설정 상자는 만들어 넣는다) · 없으면 H.264
    const n = samples.length, durMs = Math.round(n / fps * 1000);
    const ftyp = box("ftyp", enc.encode("isom"), u32(512), enc.encode(kind === "hevc" ? "isomiso2hvc1mp41" : kind === "vp9" ? "isomiso2mp41" : "isomiso2avc1mp41"));
    const mdatHead = cat([u32(8 + samples.reduce((a, s) => a + s.data.length, 0)), enc.encode("mdat")]);
    const keys = []; samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    const hdrCol = box("colr", enc.encode("nclx"), u16(9), u16(16), u16(9), u8(0));   // colr: BT.2020 · PQ · 제한 범위
    const vpcC = full("vpcC", 1, 0, u8(2), u8(51), u8((10 << 4) | (1 << 1)), u8(9), u8(16), u8(9), u16(0));   // VP9 프로파일 2 · 레벨 5.1 · 10비트 4:2:0 · BT.2020 · PQ
    const avc1 = box(kind === "hevc" ? "hvc1" : kind === "vp9" ? "vp09" : "avc1", zeros(6), u16(1), u16(0), u16(0), zeros(12), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(0x18), u16(0xffff),
      kind === "vp9" ? vpcC : kind === "hevc" ? box("hvcC", avcC) : box("avcC", avcC), ...(kind ? [hdrCol] : []));
    const stbl = box("stbl",
      full("stsd", 0, 0, u32(1), avc1),
      full("stts", 0, 0, u32(1), u32(n), u32(1)),
      full("stss", 0, 0, u32(keys.length), ...keys.map(u32)),
      full("stsc", 0, 0, u32(1), u32(1), u32(n), u32(1)),
      full("stsz", 0, 0, u32(0), u32(n), ...samples.map(s => u32(s.data.length))),
      full("stco", 0, 0, u32(1), u32(ftyp.length + 8)));
    const minf = box("minf", full("vmhd", 0, 1, zeros(8)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))), stbl);
    const mdia = box("mdia", full("mdhd", 0, 0, u32(0), u32(0), u32(fps), u32(n), u16(0x55c4), u16(0)),
      full("hdlr", 0, 0, u32(0), enc.encode("vide"), zeros(12), enc.encode("elMotion\0")), minf);
    const trak = box("trak", full("tkhd", 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16), u32(h << 16)), mdia);
    const moov = box("moov", full("mvhd", 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)), trak);
    return new Blob([ftyp, mdatHead, ...samples.map(s => s.data), moov], { type: "video/mp4" });
  }

  /* ───── 그리기 도구 ───── */
  const KIND = { acc: ["#6E80D4", "#2C46BE", "#17289A"], lat: ["#BBA3B8", "#94657F", "#8A3A5A"], spd: ["#A6A3C8", "#65518E", "#452F74"] };
  const LV = { light: ["#1E8C5C", "#2E8B3E", "#A87800", "#C9580E", "#C53030"], dark: ["#5FD3A2", "#8CD99A", "#F2C94C", "#F5A15A", "#F08484"] };
  const F = (w, px) => `${w} ${px}px NanumSquareNeo, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  /** 글자 흰 외곽선 (2026-12-11): 영상·시뮬레이션을 만드는 동안(OUTL.on)만, 게이지 안 글자(OUTL.n > 0)는 빼고 모든 글자 바깥에 흰 테두리.
   *  두께 = 글자 획 두께(NanumSquareNeo 세로획: 200→.06em, 400→.085em, 800→.145em)의 30%. 테두리는 글자 위치에서 안팎 반씩 번지므로 선 굵기는 2배로 긋고 글자를 그 위에 덮는다 */
  const OUTL = { k: .3, on: false, n: 0 };
  /** 영상·시뮬레이션의 글자 외곽선·카드 흰색 +30%p를 켜고 끈다. 하늬서리(G1) 테마는 이 둘을 적용하지 않는다 (2026-12-11 사용자 요청) */
  const lookOn = on => { OUTL.on = on; GLASS.up = on ? .3 : 0; OUTL.k = on && gt.on && GT.META[gt.id].dark ? .1 : .3; };   // 흰 글자 테마는 외곽선이 글자를 뭉개서 .1로 얇게 (2026-12-16 새벽별·자운 → 2026-12-26 어두운 테마 전부)
  const lookFor = () => !(gt.on && gt.id === "G1");
  (() => {
    const ft = CanvasRenderingContext2D.prototype.fillText; if (ft.__outl) return;
    const stem = w => (w <= 200 ? .06 : w <= 400 ? .06 + (w - 200) / 200 * .025 : w <= 800 ? .085 + (w - 400) / 400 * .06 : .145);
    /** 투명도 < 1(등장·퇴장)일 때: 외곽선과 글자 속을 따로 겹쳐 그리면 겹친 테두리만 진해져 마스크에서 글자가 '외곽선만' 있는 것처럼 보인다.
     *  그래서 불투명한 임시 판에 외곽선+글자를 먼저 그리고, 그 판을 투명도 한 번만 적용해 붙인다 (2026-12-16). */
    let LAY = null;
    const layered = function (t, x, y, mw, lw, ga) {
      const fs = this.fillStyle; if (typeof fs !== "string") return false;
      const tr = this.getTransform(), sc = Math.hypot(tr.a, tr.b) || 1, m = /(?:^|\s)(\d{3})\s+([\d.]+)px/.exec(this.font), sz = m ? +m[2] : 20;
      const w = mw != null ? Math.min(mw, this.measureText(t).width) : this.measureText(t).width, pad = Math.ceil(lw + sz * .4), asc = sz * 1.2;
      const W = Math.ceil((w + 2 * pad) * sc), H = Math.ceil((asc + sz * 1.3 + 2 * pad) * sc);
      if (!LAY) LAY = document.createElement("canvas"); if (LAY.width < W) LAY.width = W; if (LAY.height < H) LAY.height = H;
      const lg = LAY.getContext("2d"); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, LAY.width, LAY.height); lg.setTransform(sc, 0, 0, sc, 0, 0);
      lg.font = this.font; lg.textAlign = "left"; lg.textBaseline = this.textBaseline; try { lg.letterSpacing = this.letterSpacing; lg.fontKerning = this.fontKerning; } catch (e) { /* 무시 */ }
      lg.lineJoin = "round"; lg.miterLimit = 2; lg.lineWidth = lw; lg.strokeStyle = "#fff"; lg.fillStyle = fs;
      const bx = pad, by = pad + asc;
      mw == null ? lg.strokeText(t, bx, by) : lg.strokeText(t, bx, by, mw); mw == null ? lg.fillText(t, bx, by) : lg.fillText(t, bx, by, mw);
      const al = this.textAlign, x0 = al === "center" ? x - w / 2 : (al === "right" || al === "end") ? x - w : x;
      this.save(); this.globalAlpha = ga; this.drawImage(LAY, 0, 0, W, H, x0 - pad, y - by, W / sc, H / sc); this.restore();
      return true;
    };
    const nf = function (t, x, y, mw) {
      if (OUTL.on && !OUTL.n && OUTL.k > 0 && t !== "" && this.globalAlpha < .999 && this.globalAlpha > 0) {
        const m0 = /(?:^|\s)(\d{3})\s+([\d.]+)px/.exec(this.font), wt0 = m0 ? +m0[1] : 400, sz0 = m0 ? +m0[2] : 20;
        let fsv = this.fillStyle; const mm = typeof fsv === "string" && /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\s*\)$/.exec(fsv);
        if (mm) { const keep = fsv; this.fillStyle = `rgb(${mm[1]},${mm[2]},${mm[3]})`; try { if (layered.call(this, t, x, y, mw, 2 * OUTL.k * stem(wt0) * sz0, this.globalAlpha)) return; } finally { this.fillStyle = keep; } }
        else if (layered.call(this, t, x, y, mw, 2 * OUTL.k * stem(wt0) * sz0, this.globalAlpha)) return;
      }
      if (OUTL.on && !OUTL.n && OUTL.k > 0 && t !== "") {
        const m = /(?:^|\s)(\d{3})\s+([\d.]+)px/.exec(this.font), wt = m ? +m[1] : 400, sz = m ? +m[2] : 20;
        this.save(); this.shadowColor = "transparent"; this.strokeStyle = "#fff"; this.lineJoin = "round"; this.miterLimit = 2; this.lineWidth = 2 * OUTL.k * stem(wt) * sz;
        mw == null ? this.strokeText(t, x, y) : this.strokeText(t, x, y, mw); this.restore();
      }
      if (OUTL.on && !OUTL.n && OUTL.k > 0 && t !== "" && typeof this.fillStyle === "string") {   // 마스크에서 글자 속이 회색으로 남지 않게: 반투명 글자색은 투명도를 빼고 꽉 채운다 (2026-12-16)
        const m = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\s*\)$/.exec(this.fillStyle);
        if (m) { const keep = this.fillStyle; this.fillStyle = `rgb(${m[1]},${m[2]},${m[3]})`; try { return mw == null ? ft.call(this, t, x, y) : ft.call(this, t, x, y, mw); } finally { this.fillStyle = keep; } }
      }
      return mw == null ? ft.call(this, t, x, y) : ft.call(this, t, x, y, mw);
    };
    nf.__outl = true; CanvasRenderingContext2D.prototype.fillText = nf;
  })();
  function rrPath(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW) {
    const words = String(text).split(" "), lines = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }

  /* ───── 게이지 테마 (2026-12-07, 2026-12-08 화질·부드러움 개선): 설정에서 고른 테마로 영상도 그린다 ─────
     게이지 몸통은 시안 SVG를 그대로 큰 비트맵으로 그려서 쓴다(구워 둔 작은 그림은 쓰지 않는다). 값을 VG(120)칸 격자로 나눠 필요한 칸만 그릴 때마다 만들고(LRU 보관),
     프레임의 값은 이웃 두 칸을 (1-f)·A + f·B 로 섞어 그린다 → 값이 연속으로 움직여 뚝뚝 끊기지 않고, 섞을 때 밝기가 튀지 않는다. 오래 걸려도 품질을 우선한다.
     숫자·글자는 그때그때 SVG 조각을 캔버스에 옮겨 그린다. */
  const PADV = 1 / 16;   // 게이지 그림 바깥 여백 비율: 빛 번짐이 네모나게 잘리지 않게 (app.js GTS.PAD와 같게)
  const TG = {
    cache: new Map(), bytes: 0, MAX: (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 96 : 240) * 1048576,   // 모바일은 메모리가 모자라 앱이 종료되던 일이 있어 낮게 (2026-12-08)
     need: new Map(), texts: new Map(), VG: 120, px: 768, tmp: null,
    kinds: [["c", "spd"], ["c", "acc"], ["c", "lat"], ["t", "spd"], ["t", "acc"], ["t", "lat"]],
    /** 영상 만들기 전에 한 번: 그림 크기만 정하고 보관소를 비운다 (그림은 프레임을 그리며 필요할 때 만든다) */
    async prep(id, onProgress, opt = {}) {
      const px = opt.px || 768; if (px !== this.px) { this.px = px; this.cache.clear(); this.bytes = 0; }
      onProgress && onProgress(1);
    },
    vg(id) { return GT.SNAP[id] ? this.VG * 4 : this.VG; },   // 또렷한 표식이 도는 테마는 섞지 않고 네 배 촘촘한 칸을 쓴다 (2026-12-26)
    free() { this.cache.clear(); this.texts.clear(); this.need.clear(); this.bytes = 0; this.tmp = this.rc = null; },
    key(id, sh, k, i) { return `${id}|${sh}|${k}|${this.px}|${i}`; },
    /** i칸의 그림. 없으면 null을 주고 만들 것을 적어 둔다(settle이 만든 뒤 프레임을 다시 그린다) */
    get(id, sh, k, i) {
      const key = this.key(id, sh, k, i), c = this.cache.get(key);
      if (c) { this.cache.delete(key); this.cache.set(key, c); return c; }
      if (!this.need.has(key)) this.need.set(key, [key, id, sh, k, i]); return null;
    },
    /** 적어 둔 그림을 만든다 (세 장씩 동시에) */
    async fill() {
      const jobs = [...this.need.values()]; this.need.clear(); const px = this.px;
      for (let n = 0; n < jobs.length; n += 3) {
        await Promise.all(jobs.slice(n, n + 3).map(async ([key, id, sh, k, i]) => {
          if (i < 0) { await ROT.load(id, k, px, false); return; }   // 돌려 그리는 원형의 겹 (2026-12-11: 영상 전용 그림을 없애고 앱 게이지 원안 그대로)
          const f = Math.round(px * (1 + 2 * PADV)), c = await GTS.raster(GT.body(id, sh, k, { v: i / this.vg(id), lite: false }, f, PADV), f);
          if (c) { this.cache.set(key, c); this.bytes += f * f * 4; }
        }));
        await new Promise(r => setTimeout(r, 0));
      }
      for (const [k, c] of this.cache) { if (this.bytes <= this.MAX) break; this.cache.delete(k); this.bytes -= c.width * c.height * 4; }
    },
    /** fn(한 프레임 그리기)을 필요한 그림이 다 갖춰질 때까지 되풀이한다 */
    async settle(fn) {
      for (let n = 0; n < 6; n++) { this.need.clear(); fn(); if (!this.need.size) return; await this.fill(); }
    },
    /** SVG 조각(<text>·<rect>·<circle>·<polygon>)을 캔버스에 */
    frag(g, P, f, vb, x, y, d) {
      const sc = d / vb[2], X = v => x + (v - vb[0]) * sc, Y = v => y + (v - vb[1]) * sc;
      const fill = a => (!a || a.startsWith("url(") ? P.ink : a);
      const re = /<(text|rect|circle|polygon)\b([^>]*?)(?:\/>|>([^<]*)<\/text>)/g; let m;
      while ((m = re.exec(f))) {
        const at = {}; m[2].replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => (at[k] = v));
        g.fillStyle = fill(at.fill);
        if (m[1] === "text") {
          g.font = `${at["font-weight"] || 400} ${(+at["font-size"] || 12) * sc}px ${at["font-family"] ? at["font-family"] + ", " : ""}"NanumSquareNeo", sans-serif`; g.textAlign = at["text-anchor"] === "end" ? "right" : at["text-anchor"] === "start" ? "left" : "center"; g.textBaseline = "alphabetic";
          try { g.letterSpacing = `${(+at["letter-spacing"] || 0) * sc}px`; } catch (e) { /* 글자 간격 미지원 */ }
          g.fillText(m[3] || "", X(+at.x), Y(+at.y)); try { g.letterSpacing = "0px"; } catch (e) { /* 무시 */ }
        } else if (m[1] === "rect") { g.beginPath(); rrPath(g, X(+at.x), Y(+at.y), +at.width * sc, +at.height * sc, (+at.rx || 0) * sc); g.fill(); }
        else if (m[1] === "circle") { g.beginPath(); g.arc(X(+at.cx), Y(+at.cy), +at.r * sc, 0, Math.PI * 2); g.fill(); }
        else { const pts = (at.points || "").trim().split(/\s+/).map(q => q.split(",").map(Number)); g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])))); g.closePath(); g.fill(); }
      }
    },
    draw(...a) { OUTL.n++; try { return this.draw0(...a); } finally { OUTL.n--; } },
    draw0(g, P, sh, kind, x, y, d, level, main, unit, main2) {
      const id = P.tg, VG = this.vg(id), snap = GT.SNAP[id], spin = ROT.has(id, sh), pos = Math.max(0, Math.min(1, level)) * VG, i0 = snap ? Math.round(pos) : Math.floor(pos), f = snap ? 0 : pos - i0;
      const A = spin ? null : this.get(id, sh, kind, i0), B = !spin && f > .002 && i0 < VG ? this.get(id, sh, kind, i0 + 1) : null;
      if (spin) {   // 원형 L1·L2: 칸을 섞지 않고 값 그대로 돌려 그린다
        const px = this.px, L = ROT.peek(id, kind, px, false);
        if (!L) this.need.set(`rot|${id}|${kind}`, ["", id, sh, kind, -1]);
        else { const c = this.rc && this.rc.width === px ? this.rc : (this.rc = Object.assign(document.createElement("canvas"), { width: px, height: px })); ROT.paint(c, id, L, level); g.imageSmoothingQuality = "high"; g.drawImage(c, x, y, d, d); }
      } else if (A && B) {   // 이웃 두 칸 섞기: (1-f)·A + f·B 를 따로 합쳐 두고 한 번에 얹는다 (아래 장면과 더해지지 않게)
        const px = A.width, t = this.tmp && this.tmp.width === px ? this.tmp : (this.tmp = Object.assign(document.createElement("canvas"), { width: px, height: px })), q = t.getContext("2d");
        q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, px, px); q.globalAlpha = 1 - f; q.drawImage(A, 0, 0);
        q.globalCompositeOperation = "lighter"; q.globalAlpha = f; q.drawImage(B, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-over";
        g.imageSmoothingQuality = "high"; g.drawImage(t, x - d * PADV, y - d * PADV, d * (1 + 2 * PADV), d * (1 + 2 * PADV));
      } else if (A) { g.imageSmoothingQuality = "high"; g.drawImage(A, x - d * PADV, y - d * PADV, d * (1 + 2 * PADV), d * (1 + 2 * PADV)); }
      main = String(main == null ? "" : main).replace(/[—–−]/g, "-"); main2 = main2 == null || main2 === "" ? null : String(main2).replace(/[—–−]/g, "-"); const key = `${id}|${sh}|${kind}|${main}|${main2}|${unit}`;
      let t = this.texts.get(key); if (t == null) { t = GT.texts(id, sh, kind, { v: .5, main, main2, unit }).join(""); if (this.texts.size > 3000) this.texts.clear(); this.texts.set(key, t); }
      g.save(); g.shadowColor = "transparent"; this.frag(g, P, t, GT.VB[sh], x, y, d); g.restore();
    },
  };

  function loadImg(src) { return new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }); }

  function background(g, P) {
    if (P.key) { g.clearRect(0, 0, W, H); return; }
    if (P.dark) {
      const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, "#0E1325"); lg.addColorStop(1, "#090C16"); g.fillStyle = lg; g.fillRect(0, 0, W, H);
      const glow = (cx, cy, rx, ry, col) => { g.save(); g.translate(cx, cy); g.scale(1, ry / rx); const r = g.createRadialGradient(0, 0, 0, 0, 0, rx); r.addColorStop(0, col); r.addColorStop(.7, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore(); };
      glow(0, 0, W * .7, H * .4, "rgba(63,95,203,.35)"); glow(W, H * .7, W * .6, H * .35, "rgba(79,130,235,.18)");
    } else {
      const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, "#F2F4F9"); lg.addColorStop(1, "#E2E7F0"); g.fillStyle = lg; g.fillRect(0, 0, W, H);
      const glow = (cx, cy, rx, ry, col, col0) => { g.save(); g.translate(cx, cy); g.scale(1, ry / rx); const r = g.createRadialGradient(0, 0, 0, 0, 0, rx); r.addColorStop(0, col); r.addColorStop(.65, col0); g.fillStyle = r; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore(); };
      glow(W * .15, 0, W * 1.2, H * .6, "#FFFFFF", "rgba(255,255,255,0)"); glow(W, H, W * .9, H * .5, "#D3DBEA", "rgba(211,219,234,0)");
    }
  }
  /** 글래스모피즘 판 (2026-11-25 사용자 요청): 반투명 서리 유리 + 빛 받는 테두리 + 윗면 광택 + 부드러운 그림자
   *  영상은 배경 없이(투명) 뽑으므로 판도 반투명으로 남아, 프리미어에서 아래 배경이 비친다 */
  const GLASS = { up: 0 };   // 2026-12-11: 영상·시뮬레이션을 만드는 동안 카드 흰색 농도 +30%p (뒤 배경 줄무늬가 덜 비치게). 왼쪽 위 .62→.92, 오른쪽 아래 .34→.64. 하늬서리(G1)는 제외 (lookOn)
  function glassPanel(g, x, y, w, h, r) {
    const M = g.getTransform(), sc = Math.hypot(M.a, M.b);
    g.save(); rr(g, x, y, w, h, r);
    g.shadowColor = "rgba(27,42,99,.14)"; g.shadowBlur = 34 * sc; g.shadowOffsetY = 12 * sc;
    const fg = g.createLinearGradient(x, y, x + w * .6, y + h);       // 왼쪽 위가 더 하얗고 오른쪽 아래로 옅어짐
    fg.addColorStop(0, "rgba(255,255,255," + (.62 + GLASS.up) + ")"); fg.addColorStop(1, "rgba(255,255,255," + (.34 + GLASS.up) + ")");
    g.fillStyle = fg; g.fill(); g.shadowColor = "transparent";
    g.clip();
    const hl = g.createLinearGradient(0, y, 0, y + Math.min(h, 120));  // 윗면 광택
    hl.addColorStop(0, "rgba(255,255,255,.45)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl; g.fillRect(x, y, w, Math.min(h, 120));
    g.restore();
    g.save(); rr(g, x + .75, y + .75, w - 1.5, h - 1.5, r - .75);      // 빛 받는 테두리: 왼쪽 위 밝게 → 오른쪽 아래 옅게
    const bg = g.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, "rgba(255,255,255,.95)"); bg.addColorStop(.5, "rgba(255,255,255,.45)"); bg.addColorStop(1, "rgba(255,255,255,.75)");
    g.strokeStyle = bg; g.lineWidth = 1.5; g.stroke(); g.restore();
  }
  function panel(g, P, x, y, w, h, r) {
    if (P.glassCard) return glassPanel(g, x, y, w, h, r);
    g.save(); rr(g, x, y, w, h, r);
    if (!P.dark) { const sc = Math.hypot(g.getTransform().a, g.getTransform().b); g.shadowColor = "rgba(27,42,99,.16)"; g.shadowBlur = 40 * sc; g.shadowOffsetY = 16 * sc; }
    // 영상: 다크 판은 다크 모드 배경색, 라이트 판은 앱 라이트 카드 색(흰 68%를 라이트 배경 위에 얹은 색) — 투명 배경 위라 불투명하게
    g.fillStyle = P.key ? (P.dark ? "#0F131B" : "#F8F9FB") : P.dark ? "rgba(255,255,255,.055)" : "rgba(255,255,255,.72)"; g.fill(); g.shadowColor = "transparent";
    g.strokeStyle = P.dark ? "rgba(255,255,255,.10)" : "rgba(255,255,255,.95)"; g.lineWidth = 1.5; g.stroke(); g.restore();
  }
  /** 유리 구슬 게이지 */
  function sphere(...a) { OUTL.n++; try { return sphere0(...a); } finally { OUTL.n--; } }
  function sphere0(g, P, cx, cy, d, kind, level, main, sub, unit, t, fin) {
    if (P.tg) return TG.draw(g, P, "c", kind, cx - d / 2, cy - d / 2, d, level, main, unit, sub);   // 가속·감속은 두 줄로 같이 (2026-12-11)
    const x = cx - d / 2, y = cy - d / 2, a0 = g.globalAlpha;   // 바깥에서 준 투명도(등장·퇴장)를 모든 층이 따르게 (2026-11-25)
    if (P.glass) g.drawImage(P.glass, x, y, d, d);
    g.save(); g.beginPath(); g.ellipse(cx, cy - d * .002, d * .4775, d * .46, 0, 0, Math.PI * 2); g.clip();
    const top = cy + d * .46 - Math.max(level > 0 ? .045 : 0, level) * d * .92;
    if (level > 0) {
      const c = KIND[kind], rg = g.createRadialGradient(x + d * .3, y + d * .34, 0, x + d * .3, y + d * .34, d * .82);
      rg.addColorStop(0, c[0]); rg.addColorStop(.55, c[1]); rg.addColorStop(1, c[2]);
      g.globalCompositeOperation = P.dark ? "source-over" : "multiply"; g.globalAlpha = a0 * (P.dark ? .88 : 1);
      g.beginPath(); g.moveTo(x, y + d);
      for (let k = 0; k <= 40; k++) { const px = x + d * k / 40; g.lineTo(px, top + Math.sin(k / 40 * Math.PI * 4 + t * 1.8) * d * .012); }
      g.lineTo(x + d, y + d); g.closePath(); g.fillStyle = rg; g.fill();
      g.globalAlpha = a0; g.globalCompositeOperation = "source-over";
    }
    const vg = g.createRadialGradient(x + d * .42, y + d * .38, 0, x + d * .42, y + d * .38, d * .62); vg.addColorStop(.58, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.4)");
    g.fillStyle = vg; g.fillRect(x, y, d, d); g.restore();
    if (P.glass) { g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = a0 * (P.dark ? .75 : .38); g.drawImage(P.glass, x, y, d, d); g.restore(); }
    // 숫자: 오른쪽 정렬 묶음, 단위는 아래
    const two = sub != null; let ns = d * (two ? .185 * 1.2 : .25) * ({ acc: 1.05 }[kind] || 1), us = d * .15;   // 가감속(두 줄) 숫자 +20%, 단위는 그대로 (2026-12-16)   // 두 줄은 글자를 조금 줄이고 줄 간격·단위 간격을 넓혀 서로 겹치지 않게 (2026-12-11)
    g.save(); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.shadowColor = "rgba(14,20,62,.38)"; g.shadowBlur = d * .03; g.shadowOffsetX = d * .008; g.shadowOffsetY = d * .012;
    g.font = F(800, ns); const fm = fin ? fin[0] : main, fs = fin ? fin[1] : sub; let wMain = Math.max(g.measureText(fm).width, two ? g.measureText(fs).width : 0);
    if (wMain > d * .76) { const f = d * .76 / wMain; ns *= f; wMain *= f; g.font = F(800, ns); }   // 숫자가 길면(1010.2 등) 구슬 폭의 76%에 맞춰 글씨를 줄여 단위가 끝을 넘지 않게 (2026-12-16)   // 자리는 끝 값 기준 (숫자가 올라가는 동안 흔들리지 않게)
    g.font = F(200, us); const wU = g.measureText(unit).width;
    const right = cx + Math.max(wMain, wU) / 2, lh = ns * (two ? 1.14 : .92), hTot = lh * (two ? 2 : 1) + us;
    const SH = { acc: two ? [-.075, -.095] : [0, .045], lat: [0, .045], spd: [-.01, .03] }[kind] || [0, 0];   // 게이지별 숫자·단위 위아래 이동(구슬 지름 대비, 음수=위) — 사용자 조절값 (2026-12-16). 가감속이 한 줄(시뮬레이션 영상)이면 흔들림과 같은 높이 (2026-12-26)
    let yy = cy - hTot / 2 + d * .05 + lh * .85 + SH[0] * d;
    g.textAlign = "right"; g.font = F(800, ns);
    g.fillText(main, right - (two ? d * .05 : 0), yy); if (two) { yy += lh; g.fillText(sub, right - d * .05, yy); }
    g.font = F(200, us); g.fillStyle = "rgba(255,255,255,.88)"; g.fillText(unit, right + (two ? d * .05 : 0), yy - SH[0] * d + SH[1] * d + us * (two ? 1.2 : .95) + (two ? d * .012 : 0));
    g.restore();
  }
  /** 경사형 직각삼각형 유리 게이지 (앱의 TriGauge와 같은 모양·색, 라이트). x, y: 왼쪽 위, d: 한 변 (2026-11-26)
      왼쪽 변 = 수직, 아래 변 = 앞뒤, along이 있으면 빗변 = 경사 방향. 단위는 오른쪽 아래 */
  function triGauge(...a) { OUTL.n++; try { return triGauge0(...a); } finally { OUTL.n--; } }
  function triGauge0(g, P, x, y, d, kind, level, vText, fText, t, unit, along, labV = "수직", labF = "앞뒤", fFin) {
    if (P.tg) return TG.draw(g, P, "t", kind, x, y, d, level, along != null ? along : fText, unit);
    const a0 = g.globalAlpha;
    g.save(); g.translate(x, y); g.scale(d / 200, d / 200);
    // 유리 이미지(사용자 제공) → 물(밝은 모드 곱하기) → 윗면 광택(화면 합성). 물은 따로 그려 유리 모양으로 잘라 얹는다
    if (P.triGlass) g.drawImage(P.triGlass, 14, 14, 172, 172);
    if (level > 0 && P.triSil) {
      const sc = Math.min(1024, Math.ceil(172 * Math.hypot(g.getTransform().a, g.getTransform().b))), w = P.triW || (P.triW = document.createElement("canvas"));
      if (w.width !== sc) w.width = w.height = sc;
      const q = w.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, sc, sc); q.setTransform(sc / 172, 0, 0, sc / 172, -14 * sc / 172, -14 * sc / 172);
      const top = 186 - Math.max(level, .045) * 172, c = KIND[kind], rg = q.createRadialGradient(50, 140, 0, 50, 140, 190);
      rg.addColorStop(0, c[0]); rg.addColorStop(.55, c[1]); rg.addColorStop(1, c[2]);
      const wave = () => { for (let k = 0; k <= 40; k++) q.lineTo(k * 5, top + Math.sin(k / 40 * Math.PI * 4 + t * 1.8) * 3); };
      q.beginPath(); q.moveTo(0, 200); wave(); q.lineTo(200, 200); q.closePath(); q.fillStyle = rg; q.fill();
      q.beginPath(); wave(); q.strokeStyle = "rgba(255,255,255,.5)"; q.lineWidth = 1.4; q.stroke();
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "destination-in"; q.drawImage(P.triSil, 0, 0, sc, sc);
      g.save(); g.globalCompositeOperation = P.dark ? "source-over" : "multiply"; g.globalAlpha = a0 * (P.dark ? .88 : 1); g.drawImage(w, 14, 14, 172, 172); g.restore();
    }
    if (P.triGlass) { g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = a0 * (P.dark ? .75 : .38); g.drawImage(P.triGlass, 14, 14, 172, 172); g.restore(); }
    g.restore();
    // 숫자 (앱과 같은 자리)
    const lat = kind === "lat", ns = d * (lat ? .17 : .13), ls = d * .06, us = d * .065;   // 흔들림: 종합 흔들림 숫자 하나만 아래 변 가운데에, 더 크게 (2026-12-07)
    g.save(); g.textBaseline = "alphabetic";
    g.font = F(800, ns); g.fillStyle = P.ink; g.textAlign = "right";
    if (!lat) {
      const vx = x + d * .07 - 6, vy = y + d * .6 + ns * .1; g.fillText(vText, vx, vy);
      g.font = F(700, ls); g.fillStyle = P.ink3; g.fillText(labV, vx, vy + ls * 1.25);
    }
    g.font = F(800, ns); const fw = g.measureText(fFin != null ? fFin : fText).width; g.font = F(700, ls); const lw = lat ? 0 : g.measureText(labF).width;
    const fx = x + d * .5 - (fw + (lat ? 0 : 8 + lw)) / 2, fy = y + d * .95 + 4 + ns * .92;
    g.textAlign = "left"; g.font = F(800, ns); g.fillStyle = P.ink; g.fillText(fText, fx, fy);
    if (!lat) { g.font = F(700, ls); g.fillStyle = P.ink3; g.fillText(labF, fx + fw + 8, fy); }
    if (along != null) {
      const sx = x + d * .58, sy = y + d * .47 + ns * .1;
      g.font = F(800, ns); g.fillStyle = P.ink; g.fillText(along, sx, sy);
      g.font = F(700, ls); g.fillStyle = P.ink3; g.fillText("경사 방향", sx + d * .1, sy + ls * 1.25);
    }
    if (unit) { g.font = F(700, us); g.fillStyle = P.ink3; g.fillText(unit, x + d * .95 + 2, y + d * .9 + us); }
    g.restore();
  }
  function star(g, cx, cy, s) {
    g.save(); g.translate(cx - s / 2, cy - s / 2); g.scale(s / 15, s / 15.1); g.translate(-4.5, -2.5);
    g.fill(new Path2D("M12 2.5c.6 4.6 2.9 6.9 7.5 7.5v.1c-4.6.6-6.9 2.9-7.5 7.5h-.1c-.6-4.6-2.9-6.9-7.5-7.5V10c4.6-.6 6.9-2.9 7.5-7.5z")); g.restore();
  }
  /* AI 평가 상자 — 앱 다크 모드의 .ai-box.glass를 그대로 옮김 (2026-11-25 사용자 지정 시안)
     앱(가로 화면)보다 약 1.7배 큼: 테두리 1.5px → 2.6, 번지는 빛 띠 4px → 7, 흐림 9px → 15, 둥근 모서리 22px → 34 */
  const AS = 1.7;
  const conicOf = (g, C, cx, cy, t) => {            // 앱의 conic-gradient(from --ai-a …), 6초에 한 바퀴
    const cg = g.createConicGradient((t / 6) * Math.PI * 2 - Math.PI / 2, cx, cy);
    [...C, C[0]].forEach((c, i) => cg.addColorStop(i / C.length, c)); return cg;
  };
  const ringPath = (g, x, y, w, h, r, out, band) => {   // 상자 둘레의 띠 (바깥 out만큼 나가고 안으로 band 두께)
    g.beginPath(); rrPath(g, x - out, y - out, w + 2 * out, h + 2 * out, r + out);
    rrPath(g, x - out + band, y - out + band, w + 2 * out - 2 * band, h + 2 * out - 2 * band, Math.max(1, r + out - band));
  };
  // 라이트 AI 평가용 진한 무지개 (2026-11-25 사용자 요청 '진하게'): 앱 라이트 파스텔의 채도를 올리고 조금 어둡게
  const vivid = c => {
    let r = parseInt(c.slice(1, 3), 16) / 255, gg = parseInt(c.slice(3, 5), 16) / 255, b = parseInt(c.slice(5, 7), 16) / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); let h = 0, sat = 0, l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (gg - b) / d + (gg < b ? 6 : 0) : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4; h /= 6; }
    sat = Math.min(1, sat * 1.4 + .08); l = l * .92;   // 중간 진하기 (2026-11-25)
    const q = l < .5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q;
    const f = tt => { tt = (tt + 1) % 1; return tt < 1 / 6 ? p + (q - p) * 6 * tt : tt < .5 ? q : tt < 2 / 3 ? p + (q - p) * (2 / 3 - tt) * 6 : p; };
    return "#" + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  };
  const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  function aiFrame(g, P, x, y, w, h, t) {
    const r = 34, C = P.colors, a0 = g.globalAlpha, M = g.getTransform(), sc = Math.hypot(M.a, M.b);
    const cx = x + w / 2, cy = y + h / 2;
    const L = !P.dark;   // 라이트: 앱 라이트 모드의 .ai-box.glass (2026-11-25 사용자 요청)
    // 1) 판: 다크 = 다크 모드 배경색 / 라이트 = 라이트 배경색 + 카드처럼 부드러운 그림자
    const GL = L && P.glassCard;   // 글래스모피즘 (2026-11-25): 판이 반투명으로 남아 아래 배경이 비친다
    g.save(); rr(g, x, y, w, h, r);
    if (L) { g.shadowColor = GL ? "rgba(27,42,99,.14)" : "rgba(27,42,99,.16)"; g.shadowBlur = (GL ? 34 : 40) * sc; g.shadowOffsetY = (GL ? 12 : 16) * sc; }
    if (GL) { const fg = g.createLinearGradient(x, y, x + w * .6, y + h); fg.addColorStop(0, "rgba(255,255,255," + (.62 + GLASS.up) + ")"); fg.addColorStop(1, "rgba(255,255,255," + (.34 + GLASS.up) + ")"); g.fillStyle = fg; }
    else g.fillStyle = L ? "#E9EDF5" : "#0F131B";
    g.fill(); g.restore();
    // 2) 번지는 빛 (.ai-glow): 무지개 띠를 흐려 테두리 안쪽으로 은은하게 — 상자 밖으로는 내보내지 않는다
    //    (앱 다크 화면에서도 바깥 빛은 거의 안 보이고, 영상 합성 때 바깥 반투명 빛이 배경과 섞여 띠가 생겨서, 2026-11-25)
    g.save(); rr(g, x, y, w, h, r); g.clip(); g.filter = `blur(${((L ? 8 : 9) * AS * sc).toFixed(1)}px)`; g.globalAlpha = a0 * (L ? 1 : .75);
    ringPath(g, x, y, w, h, r, 1 * AS, (L ? 5 : 4) * AS + 1 * AS); g.fillStyle = conicOf(g, C, cx, cy, t); g.fill("evenodd");
    g.restore();
    // 3) 유리 판(surface) + 모서리에 고인 색
    //    다크: 흰 5.5% · 오른쪽 아래 c3 14% · 왼쪽 위 c1 10% / 라이트: 흰 68% · 오른쪽 아래 c5 16% · 왼쪽 위 흰 50%
    g.save(); rr(g, x, y, w, h, r); g.clip();
    if (GL) { const hl = g.createLinearGradient(0, y, 0, y + Math.min(h, 120)); hl.addColorStop(0, "rgba(255,255,255,.45)"); hl.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = hl; g.fillRect(x, y, w, Math.min(h, 120)); }   // 윗면 광택
    else { g.fillStyle = L ? "rgba(255,255,255,.58)" : "rgba(255,255,255,.055)"; g.fillRect(x, y, w, h); }
    const tint = (ex, ey, rx, ry, c, al) => { g.save(); g.translate(ex, ey); g.scale(1, ry / rx); const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, rgba(c, al)); rg.addColorStop(.6, rgba(c, 0)); g.fillStyle = rg; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore(); };
    if (L) { tint(x + w, y + h, w * .9, h * 1.2, C[4], .19); tint(x, y, w * .7, h * .9, "#FFFFFF", GL ? .3 : .48); }
    else { tint(x + w, y + h, w * .9, h * 1.2, C[2], .14); tint(x, y, w * .7, h * .9, C[0], .10); }
    g.restore();
    // 4) 또렷한 무지개 테두리 (.ai-box.glass::before): 바깥 1px, 두께 1.5px
    g.save(); ringPath(g, x, y, w, h, r, 1 * AS, (L ? 1.9 : 1.5) * AS); g.fillStyle = conicOf(g, C, cx, cy, t); g.fill("evenodd"); g.restore();
  }
  /** AI 평가 내용 (유리 칩 + 글). (x, y): 상자 왼쪽 위, k: 배율 */
  function aiContent(g, P, x, y, t, L, k) {
    const C = P.colors;
    g.save(); g.translate(x, y); g.scale(k, k);
    const chipH = 52, cx0 = 30, cy0 = 26; g.font = F(800, 22); const tw = g.measureText("AI 평가").width, chipW = 22 + 24 + 9 + tw + 22;
    const a0 = g.globalAlpha, M = g.getTransform(), sc = Math.hypot(M.a, M.b), R = chipH / 2, ccx = cx0 + chipW / 2, ccy = cy0 + chipH / 2;
    VG.HDR.pill = { x: M.a * cx0 + M.e, y: M.d * cy0 + M.f, w: M.a * chipW, h: M.d * chipH, a: a0 };   // HDR에서 밝게 올릴 알약 자리 (화면 픽셀, 2026-12-26)
    // 칩 = 앱의 유리 구슬 칩 (2026-11-25 사용자 지정 시안), 앱 30px 칩의 약 1.7배. P.dark면 다크, 아니면 라이트
    const D = P.dark;
    // 바깥 빛 — 다크: -6px 0 16px -5px c1 75% · 6px 2px 16px -5px c4 80% / 라이트: -6px 2px 14px -6px c1 90% · 6px 3px 14px -6px c5 90%
    const glow = (dx, dy, c, al, bl, sp0) => { g.save(); g.filter = `blur(${(bl / 2 * AS * sc).toFixed(1)}px)`; g.globalAlpha = a0;
      const sp = sp0 * AS; rr(g, cx0 + sp + dx, cy0 + sp + dy, chipW - 2 * sp, chipH - 2 * sp, R - sp); g.fillStyle = rgba(c, al); g.fill(); g.restore(); };
    if (D) { glow(-6 * AS, 0, C[0], .75, 16, 5); glow(6 * AS, 2 * AS, C[3], .8, 16, 5); }
    else { glow(-6 * AS, 2 * AS, C[0], .9, 14, 6); glow(6 * AS, 3 * AS, C[4], .9, 14, 6); }
    g.save(); rr(g, cx0, cy0, chipW, chipH, R); g.clip();
    g.fillStyle = D ? "#191428" : "#F4F2FB"; g.fillRect(cx0, cy0, chipW, chipH);
    // 안에서 번진 색 덩어리 6개가 천천히 소용돌이 (9초에 한 바퀴) — 다크: blur 6px · saturate 120% · 85% / 라이트: blur 7px · 115% · 95%
    g.save(); g.filter = `blur(${((D ? 6 : 7) * AS * sc).toFixed(1)}px) saturate(${D ? 120 : 115}%)`; g.globalAlpha = a0 * (D ? .85 : .95);
    g.translate(ccx, ccy); g.rotate((t / 9) * Math.PI * 2);
    const B = 150 * AS, blobs = [[.28, .32, 0, .12, .34], [.72, .30, 1, .10, .32], [.70, .70, 4, .12, .34], [.30, .72, 3, .10, .32], [.5, .5, 5, .14, .40], [.5, .12, 2, .08, .28]];
    blobs.forEach(([px, py, ci, s0, s1]) => {
      const bx = (px - .5) * B, by = (py - .5) * B, far = Math.hypot(Math.max(px, 1 - px), Math.max(py, 1 - py)) * B;
      const rg = g.createRadialGradient(bx, by, 0, bx, by, far * s1); rg.addColorStop(0, C[ci]); rg.addColorStop(s0 / s1, C[ci]); rg.addColorStop(1, rgba(C[ci], 0));
      g.fillStyle = rg; g.fillRect(-B / 2, -B / 2, B, B);
    });
    g.restore();
    // 윗면 광택 — 다크: .28 → 0 (45%) · 0 (70%) → .12 / 라이트: .62 → .12 (48%) → 0 (60%) → .25
    const gl = g.createLinearGradient(0, cy0, 0, cy0 + chipH);
    if (D) { gl.addColorStop(0, "rgba(255,255,255,.28)"); gl.addColorStop(.45, "rgba(255,255,255,0)"); gl.addColorStop(.7, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(255,255,255,.12)"); }
    else { gl.addColorStop(0, "rgba(255,255,255,.62)"); gl.addColorStop(.48, "rgba(255,255,255,.12)"); gl.addColorStop(.6, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(255,255,255,.25)"); }
    g.fillStyle = gl; g.fillRect(cx0, cy0, chipW, chipH);
    // 안쪽 빛 (다크만): inset 0 0 8px rgba(255,210,240,.35)
    if (D) { g.save(); g.filter = `blur(${(4 * AS * sc).toFixed(1)}px)`; rr(g, cx0, cy0, chipW, chipH, R); g.lineWidth = 8 * AS; g.strokeStyle = "rgba(255,210,240,.35)"; g.stroke(); g.restore(); }
    g.restore();
    // 가는 빛 테두리 — 다크: rgba(255,225,245,.55) / 라이트: 흰 75% + 바깥 c6 70% 0.5px
    if (!D) { rr(g, cx0 - AS / 4, cy0 - AS / 4, chipW + AS / 2, chipH + AS / 2, R + AS / 4); g.lineWidth = AS / 2; g.strokeStyle = rgba(C[5], .7); g.stroke(); }
    rr(g, cx0 + AS / 2, cy0 + AS / 2, chipW - AS, chipH - AS, R - AS / 2); g.lineWidth = AS; g.strokeStyle = D ? "rgba(255,225,245,.55)" : "rgba(255,255,255,.75)"; g.stroke();
    // 별 + 글: 흰색, 0 0 6px rgba(255,220,245,.55) 빛
    g.save(); if (D) { g.shadowColor = "rgba(255,220,245,.55)"; g.shadowBlur = 6 * AS * sc; } g.fillStyle = D ? "#fff" : "#141C38";
    star(g, cx0 + 22 + 12, ccy, 24);
    g.textBaseline = "middle"; g.textAlign = "left"; g.font = F(800, 22); g.fillText("AI 평가", cx0 + 22 + 24 + 9, ccy + 1);
    g.restore();
    g.fillStyle = P.ink; g.font = F(800, L.fs); g.textBaseline = "alphabetic";
    L.lines.forEach((l, i) => g.fillText(l, cx0 + chipW + 26, 26 + L.fs * .9 + 6 + i * L.lh));
    g.restore();
  }
  /** 칩 옆에 글을 맞춰 놓을 때 필요한 상자 크기 (배율 1 기준) */
  function aiLayout(g, text, w, fs, lh) {
    g.font = F(800, 22); const chipW = 22 + 24 + 9 + g.measureText("AI 평가").width + 22;
    g.font = F(800, fs); const lines = wrap(g, text, w - 30 - chipW - 26 - 36);
    return { lines, fs, lh, w, h: Math.max(104, 26 + 10 + lines.length * lh + 26) };
  }
  function card(g, P, c, x, y, w, h, kc) {
    panel(g, P, x, y, w, h, 28);
    g.save(); g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.fillStyle = P.ink2; g.font = F(800, 21); g.fillText(c.l, x + 20, y + 40);
    if (c.v2) {
      c.v2.forEach(([k, v], i) => { g.fillStyle = P.ink3; g.font = F(700, 17); g.fillText(k, x + 20, y + 84 + i * 38); g.fillStyle = P.ink; g.font = F(800, 32); g.fillText(cnt(v, kc), x + 64, y + 86 + i * 38); });
      g.fillStyle = P.ink3; g.font = F(400, 17); g.fillText(c.u, x + 20, y + 152);
    } else {
      g.fillStyle = P.ink; g.font = F(800, c.small ? 34 : 42); g.fillText(cnt(c.v, kc), x + 20, y + 98);
      g.fillStyle = P.ink3; g.font = F(400, 18); g.fillText(c.u, x + 20, y + 126);
    }
    const lines = c.e2 || [c.e]; g.font = F(800, c.e2 ? 15 : 18);
    g.fillStyle = c.lv >= 0 ? (P.dark ? LV.dark : LV.light)[c.lv] : P.ink2;
    const all = []; lines.forEach(l => wrap(g, l, w - 36).forEach(z => all.push(z)));
    all.forEach((l, i) => g.fillText(l, x + 20, y + h - 22 - (all.length - 1 - i) * (c.e2 ? 21 : 24)));
    g.restore();
  }

  /** GPU 영상 만들기 (2026-12-08). 설정 prefs "vdev": "auto"(기본: GPU 먼저, 안 되면 자동으로 CPU) | "cpu"(문제가 있을 때)
   *  ① 인코더: hardwareAcceleration "prefer-hardware"를 먼저 요청한다. 크롬은 기기에 하드웨어 인코더가 있을 때만 이 요청을 받아 주고
   *     (윈도 NVENC·QSV·AMF, 맥 VideoToolbox, 리눅스 VAAPI, 안드로이드 MediaCodec) 그중 무엇을 쓸지는 브라우저가 정한다. 웹 코드에서 고를 수 없다.
   *  ② 색/마스크 나누기: 예전에는 getImageData → JS 반복문(프레임당 약 300만 화소)이었다. 이제 WebGL2 셰이더 한 번으로 하고
   *     결과 캔버스를 그대로 VideoFrame으로 넘겨 GPU→CPU 복사를 없앤다. WebGL2는 브라우저가 ANGLE로 기기의 그래픽 API(Vulkan · D3D11 · Metal · GLES)에 옮겨 돌린다.
   *     어느 것인지는 웹 코드에서 고를 수 없고, 설정 화면에는 브라우저가 알려 주는 이름(UNMASKED_RENDERER)을 그대로 보여 준다.
   *     (WebGPU 방식도 만들어 봤지만 소프트웨어 GPU에서만 시험할 수 있어 프레임을 읽지 못해 확인하지 못했다: 넣지 않음)
   *  시작할 때 시험 무늬 한 장으로 CPU 결과와 맞는지 확인하고, 다르거나 중간에 오류가 나면 CPU 방식으로 처음부터 다시 만든다. */
  const GLV = "#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }";
  const GLF = `#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D u_s; uniform int u_m; out vec4 o;
void main() {
  ivec2 d = textureSize(u_s, 0); ivec2 p = ivec2(int(gl_FragCoord.x), d.y - 1 - int(gl_FragCoord.y));
  vec4 c = texelFetch(u_s, p, 0);
  if (u_m == 1) { o = vec4(vec3(c.a), 1.); return; }
  if (c.a > 0.) { o = vec4(min(c.rgb / c.a, vec3(1.)), 1.); return; }
  float best = 1e9; vec3 col = vec3(0.);
  for (int dy = -2; dy <= 2; dy++) for (int dx = -2; dx <= 2; dx++) {
    ivec2 q = p + ivec2(dx, dy);
    if (q.x < 0 || q.y < 0 || q.x >= d.x || q.y >= d.y) continue;
    vec4 w = texelFetch(u_s, q, 0);
    if (w.a > 0.) { float e = float(dx * dx + dy * dy); if (e < best) { best = e; col = min(w.rgb / w.a, vec3(1.)); } }
  }
  o = vec4(col, 1.);
}`;
  const VG = {
    last: { hw: false, comp: null },
    CODECS: ["avc1.640033", "avc1.640034", "avc1.4D4033", "avc1.420033", "avc1.640032"],   // 2560×1190은 H.264 레벨 5.1 이상이 필요하다
    /** 만드는 방식: "auto" 인코더·합성 모두 GPU / "enc" 인코더만 GPU(합성은 CPU) / "cpu" 모두 CPU */
    dev() { try { const v = typeof prefs !== "undefined" ? prefs.get("vdev", "auto") : "auto"; return v === "cpu" || v === "enc" ? v : "auto"; } catch (e) { return "auto"; } },
    /** 시작 표시: 영상 만들기 도중 앱이 통째로 꺼지면(모바일 메모리 부족 등) 끝났다는 표시가 안 남는다 → 다음에 앱을 열 때 한 단계 가벼운 방식으로 바꾼다 */
    arm(dev) { try { localStorage.setItem("elmotion.vrun", dev); } catch (e) { /* 무시 */ } },
    disarm() { try { localStorage.removeItem("elmotion.vrun"); } catch (e) { /* 무시 */ } },
    recover() {
      let r = null; try { r = localStorage.getItem("elmotion.vrun"); } catch (e) { return null; }
      if (!r) return null; this.disarm();
      const next = r === "auto" ? "enc" : r === "enc" ? "cpu" : null;
      if (!next) return "지난 영상 만들기 중에 앱이 종료됐어요. 기기 메모리가 모자랄 수 있어요.";
      try { prefs.set("vdev", next); } catch (e) { /* 무시 */ }
      return `지난 영상 만들기 중에 앱이 종료돼서 '${next === "enc" ? "인코더만 GPU" : "CPU만"}' 방식으로 바꿨어요.`;
    },
    tag() { return `인코더 ${this.last.hw ? "GPU" : "CPU"} · 합성 ${this.last.comp || "CPU"}${this.last.hdr ? " · HDR " + (this.last.hdr === "vp9" ? "VP9" : "HEVC") : ""}`; },
    /** 저장 알림에 붙이는 말: HDR로 만들었는지, 못 만들어 SDR로 저장했는지 (HDR 테마가 아니면 빈 글) */
    hdrNote() { return this.last.hdr ? (this.last.hdr === "vp9" ? " · HDR(VP9 10비트)" : " · HDR(HEVC 10비트)") : this.last.hdrWant ? " · HDR 인코더가 없어 SDR로 저장" : ""; },
    took(t0) { const s = Math.round((performance.now() - t0) / 1000); return s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`; },
    /** HDR (2026-12-11 사용자 요청): 기본 테마(라이트)의 영상·시뮬레이션은 (게이지 테마를 켜면 SDR) 색 영상을 10비트 HEVC(BT.2020·PQ)로 만든다.
     *  마스크 영상은 지금처럼 8비트 흑백. 흰색에 가까운 곳(반짝임·밝은 테두리)만 SDR 흰색(203니트) 위로 올려 밝게 하고, 나머지는 SDR 밝기 그대로. 인코더가 없으면 SDR로 되돌린다. */
    HDR: {
      CODECS: ["hvc1.2.4.L150.B0", "hvc1.2.4.L153.B0", "hvc1.2.4.L156.B0"],   // 10비트 HEVC: 2560×1190 60프레임은 레벨 5.0 이상 (크롬은 윈도우에서 8비트 HEVC만 되는 경우가 많다)
      VP9: ["vp09.02.51.10", "vp09.02.41.10", "vp09.02.10.10"],               // 10비트 VP9 프로파일 2: 크롬 소프트웨어 인코더가 어디서나 받아 준다 (2026-12-11)
      GAIN: 500 / 203 - 1, SAT: 2.2, REF: 203, N: 4096, T: null,   // SDR #FFFFFF = 500니트 (2026-12-26 사용자 지정, 1000 → 500). 어두운 색·중간색은 SDR 밝기 그대로
      CS: { primaries: "bt2020", transfer: "pq", matrix: "bt2020-ncl", fullRange: false },
      use(themeOn) { return !themeOn; },   // 기본 테마(영상은 항상 라이트 디자인)만 HDR, 게이지 테마를 켠 영상은 SDR (2026-12-11)
      /** 10비트 프레임과 HEVC 인코더를 이 기기가 받아 주는지. 안 되면 null */
      async pick(w, h, fps, bitrate, dev) {
        try { if (typeof VideoEncoder === "undefined") return null; new VideoFrame(new Uint16Array(24), { format: "I420P10", codedWidth: 4, codedHeight: 4, timestamp: 0 }).close(); } catch (e) { return null; }
        const h1 = await VG.enc(this.CODECS, { width: w, height: h, bitrate, framerate: fps, hevc: { format: "hevc" }, latencyMode: "quality" }, dev);
        if (h1) return Object.assign(h1, { kind: "hevc" });
        const v = await VG.enc(this.VP9, { width: w, height: h, bitrate, framerate: fps, latencyMode: "quality" }, dev);
        return v ? Object.assign(v, { kind: "vp9" }) : null;
      },
      tabs() {
        if (this.T) return this.T;
        const N = this.N, lin = new Float32Array(256), fac = new Float32Array(256), pq = new Float32Array(N + 1), xmax = (1 + this.GAIN) * this.REF / 1e4;
        for (let i = 0; i < 256; i++) { const v = i / 255, l = v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), x = Math.min(1, Math.max(0, (l - .7) / .3)); lin[i] = l; fac[i] = 1 + this.GAIN * x * x * (3 - 2 * x); }
        const m1 = .1593017578125, m2 = 78.84375, c1 = .8359375, c2 = 18.8515625, c3 = 18.6875;
        for (let i = 0; i <= N; i++) { const x = xmax * (i / N) * (i / N), y = Math.pow(x, m1); pq[i] = Math.pow((c1 + c2 * y) / (1 + c3 * y), m2); }
        return (this.T = { lin, fac, pq, S: N / Math.sqrt(xmax) });
      },
      /** 8비트 sRGB 색(RGBX) → 10비트 4:2:0 (BT.2020·PQ·제한 범위). out: Uint16Array(W×H×1.5), 값은 아래 10비트 */
      pill: null,   // 'AI 평가' 알약 자리: 옅은 색은 밝은 흰색 옆에서 하얗게 보인다 → 채도를 SAT배로 올리고 가장 밝은 채널을 흰색 니트(500)에. 어두운 글자는 손대지 않는다
      toI420P10(src, W, H, out, P) {   // P: 밝게 올릴 알약 자리 (시뮬레이션 영상은 안 넘긴다)
        const R = P ? P.h / 2 : 0;
        const { lin, fac, pq, S } = this.tabs(), N = this.N, k = this.REF / 1e4, UP = W * H, cw = W >> 1, VP = UP + cw * (H >> 1);
        const pe = x => { const q = (Math.sqrt(x) * S + .5) | 0; return pq[q > N ? N : q]; };
        for (let by = 0; by < H; by += 2) for (let bx = 0; bx < W; bx += 2) {
          let sr = 0, sg = 0, sb = 0;
          for (let dy = 0; dy < 2; dy++) { const row = (by + dy) * W; for (let dx = 0; dx < 2; dx++) {
            const j = (row + bx + dx) * 4, r = src[j], g = src[j + 1], b = src[j + 2], m = r > g ? (r > b ? r : b) : (g > b ? g : b); let f = fac[m], w = 0;
            if (P) { const px = bx + dx + .5, py = by + dy + .5; if (px > P.x - 1 && px < P.x + P.w + 1 && py > P.y - 1 && py < P.y + P.h + 1) {
              const cov = R + .5 - Math.hypot(px - Math.max(P.x + R, Math.min(px, P.x + P.w - R)), py - P.y - R);
              if (cov > 0) { const t = Math.max(0, Math.min(1, (lin[m] - .25) / .35)); w = Math.min(1, cov) * P.a * t * t * (3 - 2 * t); } } }   // 어두운 글자(w = 0)는 그대로
            f *= k; let lr = lin[r] * f, lg = lin[g] * f, lb = lin[b] * f;
            if (w) { const Y = .2126 * lin[r] + .7152 * lin[g] + .0722 * lin[b], sr1 = Math.max(0, Y + (lin[r] - Y) * this.SAT), sg1 = Math.max(0, Y + (lin[g] - Y) * this.SAT), sb1 = Math.max(0, Y + (lin[b] - Y) * this.SAT),
              q = (1 + this.GAIN) * k / Math.max(sr1, sg1, sb1); lr += (sr1 * q - lr) * w; lg += (sg1 * q - lg) * w; lb += (sb1 * q - lb) * w; }
            const er = pe(.6274 * lr + .3293 * lg + .0433 * lb), eg = pe(.0691 * lr + .9195 * lg + .0114 * lb), eb = pe(.0164 * lr + .088 * lg + .8956 * lb);   // sRGB → BT.2020 (선형) → PQ
            out[row + bx + dx] = (64 + 876 * (.2627 * er + .678 * eg + .0593 * eb) + .5) | 0;
            sr += er; sg += eg; sb += eb;
          } }
          sr *= .25; sg *= .25; sb *= .25; const y = .2627 * sr + .678 * sg + .0593 * sb, o = (by >> 1) * cw + (bx >> 1);
          out[UP + o] = (512 + 896 * (sb - y) / 1.8814 + .5) | 0; out[VP + o] = (512 + 896 * (sr - y) / 1.4746 + .5) | 0;
        }
      },
    },
    /** 인코더 설정 고르기: 하드웨어 → 브라우저 자동 순서로 (CPU만이면 소프트웨어 → 자동) 기기가 받아 주는 첫 설정 */
    async enc(codecs, base, dev) {
      for (const a of dev === "cpu" ? ["prefer-software", "no-preference"] : ["prefer-hardware", "no-preference"]) for (const codec of codecs) {   // auto·enc: 하드웨어 먼저
        const c = Object.assign({ codec, hardwareAcceleration: a }, base);
        try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { cfg: c, hw: a === "prefer-hardware" }; } catch (e) { /* 다음 */ }
      }
      return null;
    },
    /** CPU 방식: 캔버스 픽셀(d = getImageData().data) → 색 · 마스크 버퍼
     *  색: 투명도를 뺀 원래 색, 완전히 투명한 곳은 둘레 2px까지 옆 색을 번져 채워 색 압축(4:2:0)이 가장자리에 검은 테를 만들지 않게 / 마스크: 흰색 = 보임, 검정 = 투명 */
    cpuSplit(d, OW, OH, colBuf, matBuf, has) {
      const PX = OW * OH;
      for (let i = 0, j = 0; i < PX; i++, j += 4) {
        const a = d[j + 3]; matBuf[j] = matBuf[j + 1] = matBuf[j + 2] = a; matBuf[j + 3] = 255;
        if (a) { colBuf[j] = d[j]; colBuf[j + 1] = d[j + 1]; colBuf[j + 2] = d[j + 2]; has[i] = 2; } else { colBuf[j] = colBuf[j + 1] = colBuf[j + 2] = 0; has[i] = 0; }
        colBuf[j + 3] = 255;
      }
      const copy = (to, from) => { const a = to * 4, b = from * 4; colBuf[a] = colBuf[b]; colBuf[a + 1] = colBuf[b + 1]; colBuf[a + 2] = colBuf[b + 2]; has[to] = 1; };
      for (let y = 0; y < OH; y++) {                       // 가로로 2px
        const r = y * OW;
        for (let x = 1; x < OW; x++) if (!has[r + x] && has[r + x - 1] === 2) { copy(r + x, r + x - 1); if (x + 1 < OW && !has[r + x + 1]) { copy(r + x + 1, r + x); x++; } }
        for (let x = OW - 2; x >= 0; x--) if (!has[r + x] && has[r + x + 1] === 2) { copy(r + x, r + x + 1); if (x > 0 && !has[r + x - 1]) { copy(r + x - 1, r + x); x--; } }
      }
      for (let i = 0; i < PX; i++) if (has[i]) has[i] = 2;
      for (let x = 0; x < OW; x++) {                       // 세로로 2px
        for (let y = 1; y < OH; y++) { const i = y * OW + x; if (!has[i] && has[i - OW] === 2) { copy(i, i - OW); if (y + 1 < OH && !has[i + OW]) { copy(i + OW, i); y++; } } }
        for (let y = OH - 2; y >= 0; y--) { const i = y * OW + x; if (!has[i] && has[i + OW] === 2) { copy(i, i + OW); if (y > 0 && !has[i - OW]) { copy(i - OW, i); y--; } } }
      }
    },
    /** GPU 나누기 도구 만들기 (WebGL2). 쓸 수 없거나 시험에 떨어지면 null → CPU 방식. 돌려주는 값: { kind, frames(캔버스, {timestamp,duration,alpha}) → [색 프레임, 마스크 프레임], close() } */
    async split(W, H) {
      let s = null;
      try { s = this.webgl(W, H); if (s && await this.check(s, W, H)) return s; } catch (e) { console.warn("GPU 합성 준비 실패:", e); }
      if (s) s.close();
      return null;
    },
    webgl(W, H) {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !window.__vgForce });   // 소프트웨어 GL이면 null → CPU 방식
      if (!gl) return null;
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, GLV)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GLF)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); gl.viewport(0, 0, W, H);
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      const um = gl.getUniformLocation(pr, "u_m");
      return { kind: "WebGL2",
        frames(src, init) {
          if (gl.isContextLost()) throw new Error("GPU 장치 연결이 끊겼어요");
          gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
          const f = [0, 1].map(m => { gl.uniform1i(um, m); gl.drawArrays(gl.TRIANGLES, 0, 3); return new VideoFrame(cv, init); });   // 그린 바로 다음에 프레임으로 떠 둔다
          gl.finish();   // 한 프레임 일이 끝날 때까지 기다린다: 장면 그리기·합성 명령이 GPU에 쌓여 메모리가 넘치지 않게 (모바일)
          return f;
        },
        close() { try { const e = gl.getExtension("WEBGL_lose_context"); e && e.loseContext(); } catch (e) { /* 무시 */ } } };
    },
    /** 시험: 불투명·반투명·투명이 섞인 무늬 한 장을 GPU와 CPU로 나눠 비교. 위아래·색 순서·투명도 곱하기가 틀리면 떨어진다 */
    async check(gs, W, H) {
      const tc = document.createElement("canvas"); tc.width = W; tc.height = H; const g = tc.getContext("2d");
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#ff3b30"); gr.addColorStop(.5, "#34c759"); gr.addColorStop(1, "#0a84ff");
      g.fillStyle = gr; g.fillRect(W * .1, H * .15, W * .5, H * .4);
      g.fillStyle = "rgba(255,200,0,.5)"; g.fillRect(W * .45, H * .35, W * .4, H * .5);
      g.fillStyle = "rgba(10,132,255,.2)"; g.beginPath(); g.arc(W * .75, H * .3, H * .2, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.fillRect(W * .02, H * .9, W * .3, 6);
      const PX = W * H, d = g.getImageData(0, 0, W, H).data, col = new Uint8ClampedArray(PX * 4), mat = new Uint8ClampedArray(PX * 4);
      this.cpuSplit(d, W, H, col, mat, new Uint8Array(PX));
      const [f1, f2] = gs.frames(tc, { timestamp: 0, duration: 1, alpha: "discard" });
      const rd = async f => {
        try {
          try { const b = new Uint8Array(f.allocationSize({ format: "RGBA" })); await f.copyTo(b, { format: "RGBA" }); return b; }
          catch (e) { const b = new Uint8Array(f.allocationSize()); await f.copyTo(b); if (/^B/.test(f.format || "")) for (let i = 0; i < b.length; i += 4) { const t = b[i]; b[i] = b[i + 2]; b[i + 2] = t; } return b; }
        } finally { f.close(); }
      };
      const A = await rd(f1), B = await rd(f2); let bad = 0;
      if (A.length !== col.length || B.length !== mat.length) return false;
      for (let i = 0, j = 0; i < PX; i++, j += 4) {
        const a = mat[j];
        if (Math.abs(B[j] - a) > 2 || Math.abs(B[j + 1] - a) > 2 || Math.abs(B[j + 2] - a) > 2) { bad++; continue; }
        if (a >= 24) { if (Math.abs(A[j] - col[j]) > 6 || Math.abs(A[j + 1] - col[j + 1]) > 6 || Math.abs(A[j + 2] - col[j + 2]) > 6) bad++; }
        else if (a === 0 && (col[j] | col[j + 1] | col[j + 2]) !== 0 !== ((A[j] | A[j + 1] | A[j + 2]) > 3)) bad++;   // 번짐이 생기는 자리가 같은지
      }
      if (bad / PX > .0005) { console.warn(`GPU 합성 시험 불일치(${gs.kind}): ${bad}/${PX}`); return false; }
      return true;
    },
    /** 설정 화면 안내용: 이 기기에서 쓸 수 있는 것. { enc: 하드웨어 인코더 있음, gl: 그래픽 API 이름(예: "Vulkan") 또는 "WebGL2" 또는 null } */
    async probe() {
      const o = { enc: false, gl: null };
      try { if (typeof VideoEncoder !== "undefined") { const p = await this.enc(this.CODECS, { width: OW, height: OH, bitrate: 22e6, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" }, "auto"); o.enc = !!(p && p.hw); } } catch (e) { /* 무시 */ }
      try {
        const c = document.createElement("canvas"), gl = c.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
        if (gl) { const x = gl.getExtension("WEBGL_debug_renderer_info"), r = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "", m = /ANGLE \([^,]*, (Vulkan|Direct3D\d*|Metal|OpenGL ES|OpenGL)/i.exec(r);
          o.gl = m ? m[1].replace(/^Direct3D/i, "D3D") : "WebGL2"; const e = gl.getExtension("WEBGL_lose_context"); e && e.loseContext(); }
      } catch (e) { /* 무시 */ }
      return o;
    },
  };

  /** 기록 하나 → 영상 */
  /** 영상 = 색 영상 + 흑백 마스크 영상 두 개 (2026-11-25 사용자 확정: 프리미어 '트랙 매트 키' · '매트 루마') */
  async function make(rec, onProgress, isCancelled, stillAt) {
    lookOn(lookFor()); try { return await make0(rec, onProgress, isCancelled, stillAt); } finally { lookOn(false); }
  }
  async function make0(rec, onProgress, isCancelled, stillAt) {
    const dev = VG.dev();
    if (stillAt == null) VG.arm(dev);
    try { return await makeOnce(rec, onProgress, isCancelled, stillAt, dev); }
    catch (e) {   // GPU(인코더·합성)에서 난 오류면 CPU 방식으로 처음부터 다시 (2026-12-08)
      if (!(e && e.vgFail) || dev === "cpu" || stillAt != null || (isCancelled && isCancelled())) throw e;
      console.warn("GPU로 영상 만들기 실패 → CPU로 다시 만듦:", e);
      onProgress && onProgress(0, "GPU 오류, CPU로 다시 만들어요");
      VG.arm("cpu");
      return await makeOnce(rec, onProgress, isCancelled, stillAt, "cpu");
    } finally { if (stillAt == null) VG.disarm(); }
  }
  /** HDR로 만들다 오류가 나면(인코더 문제 등) 같은 방식의 SDR로 처음부터 다시 */
  async function makeOnce(rec, onProgress, isCancelled, stillAt, dev) {
    try { return await makeRun(rec, onProgress, isCancelled, stillAt, dev, true); }
    catch (e) {
      if (!(e && e.hdrRun) || (isCancelled && isCancelled())) throw e;
      console.warn("HDR로 영상 만들기 실패 → SDR로 다시 만듦:", e);
      onProgress && onProgress(0, "HDR 오류, SDR로 다시 만들어요");
      return await makeRun(rec, onProgress, isCancelled, stillAt, dev, false);
    }
  }
  async function makeRun(rec, onProgress, isCancelled, stillAt, dev, hdr) {
    if (stillAt == null && typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") throw new Error("이 브라우저는 영상 만들기를 지원하지 않아요. 크롬 최신 버전에서 해 주세요.");
    const picked = stillAt == null ? await VG.enc(VG.CODECS, { width: OW, height: OH, bitrate: 22e6, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" }, dev) : null;
    if (!picked && stillAt == null) throw new Error("이 기기에서는 2560×1190 영상을 만들 수 없어요.");
    const wantH = hdr && stillAt == null && VG.HDR.use(gt.hdrOff), pickedH = wantH ? await VG.HDR.pick(OW, OH, FPS, 30e6, dev) : null, isHdr = !!pickedH, hdrKind = isHdr ? pickedH.kind : false;   // HDR: 색 영상만 10비트 (HEVC 또는 VP9)
    const cfg = picked && picked.cfg, bad = e => { if (e) { if (isHdr) e.hdrRun = true; else if (dev !== "cpu") e.vgFail = true; } return e; };   // bad: GPU 방식에서 난 오류 표시 (HDR는 CPU 합성이라 HDR 오류로 표시)

    const A = analysisOf(rec), m = A.m, ev = m.eval, S = A.series, dark = false;   // 앱이 다크 모드여도 게이지 장면은 항상 라이트 디자인(확정 시안) (2026-11-25)
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const pal = (dark ? RAINBOW.dark : RAINBOW.light).slice(); for (let i = pal.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pal[i], pal[j]] = [pal[j], pal[i]]; }
    try { await document.fonts.load(F(800, 40)); await document.fonts.load(F(200, 40)); await document.fonts.load(F(400, 20)); if (gt.on) await Promise.all(GT.fontsOf(gt.id).map(f => document.fonts.load(`20px "${f}"`, "0"))); } catch (e) { /* 기본 글꼴 */ }
    const P = { key: true, dark, ink: "#131A2B", ink2: "#48526A", ink3: "#8691A7", colors: pal, glass: await loadImg(dark ? "assets/glass-dark.webp" : "assets/glass.webp"),
      triGlass: await loadImg(dark ? "assets/glass-tri-dark.webp" : "assets/glass-tri.webp"), triSil: await loadImg("assets/glass-tri-sil.webp") };
    if (gt.on) {   // 설정에서 고른 게이지 테마로 (2026-12-07): 게이지 장면의 글자 색·게이지를 그 테마로
      const M = GT.META[gt.id]; P.tg = gt.id; P.dark = M.dark; P.ink = M.dark ? "#FFFFFF" : M.ink; P.ink2 = M.dark ? "rgba(255,255,255,.72)" : "rgba(38,42,53,.72)"; P.ink3 = M.dark ? "rgba(255,255,255,.5)" : "rgba(38,42,53,.5)";
      if (gt.id === "L2") { P.ink = "#E6E6E6"; P.ink2 = "rgba(230,230,230,.72)"; P.ink3 = "rgba(230,230,230,.5)"; }   // 자운 HDR: 글자 흰색이 게이지보다 훨씬 밝게(HDR 올림 2.8배) 떠 보이지 않게, 게이지 밝은 부분과 비슷한 밝기(약 1.4배)로 (2026-12-16)
      const lvl = m.incl ? (() => { const sn = Math.sin(m.incl.theta * Math.PI / 180), along = m.incl.speedAlong != null ? m.incl.speedAlong : m.speedMax / sn;
        return { acc: m.accPeak / sn / LEGEND_INC.acc, lat: (vibMean(m) || 0) / LEGEND_INC.vib, spd: along / LEGEND_INC.spd }; })()
        : { acc: m.accPeak / LEGEND.acc, lat: (vibMean(m) || 0) / LEGEND.vib, spd: m.speedMax / LEGEND.spd };
      await TG.prep(gt.id, null, { px: 768 });
    }
    // 게이지가 사라진 뒤의 장면은 모두 다크 모드 디자인 (2026-11-25 사용자 확정). 무지개 순서는 같게
    const order = pal.map(c => (dark ? RAINBOW.dark : RAINBOW.light).indexOf(c));
    const P2 = { key: true, dark: true, ink: "#EEF2FF", ink2: "#A6B0CC", ink3: "#6B7594", colors: order.map(i => RAINBOW.dark[i]), glass: P.glass };
    const P3 = Object.assign({}, P2, { dark: false, ink: "#141C38", ink2: "#4E5876", ink3: "#8D96AE", colors: order.map(i => RAINBOW.light[i]), glassCard: true });   // AI 평가 무지개: 앱 라이트 파스텔 그대로 (2026-11-25 사용자 확정)   // AI 평가·수치 카드·그래프: 라이트 (2026-11-25)
    const DARK_CSS = { "--ink": "#EEF2FF", "--ink-2": "#A6B0CC", "--ink-3": "#6B7594", "--line": "rgba(255, 255, 255, .08)" };
    // 수치 카드·그래프는 라이트 모드 디자인 (2026-11-25 사용자 요청). AI 평가 상자는 다크 그대로
    const LIGHT_CSS = { "--ink": "#141C38", "--ink-2": "#4E5876", "--ink-3": "#8D96AE", "--line": "rgba(20, 28, 56, .08)", "--bg": "#E9EDF5" };

    const cv = document.createElement("canvas"); cv.width = OW; cv.height = OH; const g = cv.getContext("2d");
    // 장면 1: 간단히 게이지 3개
    const gauges = [
      { k: "acc", lbl: "가감속도", lv: m.accPeak / LEGEND.acc, a: m.accMax.toFixed(2), bv: m.decMax.toFixed(2), u: "m/s²" },
      { k: "lat", lbl: "종합 흔들림", lv: (vibMean(m) || 0) / LEGEND.vib, a: vibTxt(m), bv: null, u: "gal" },   // 종합 흔들림: 상하·앞뒤·좌우 평균 (2026-12-07)
      { k: "spd", lbl: "속력", lv: m.speedMax / LEGEND.spd, a: m.speedMax.toFixed(1), bv: null, u: "m/min" },
    ];
    // 게이지 아래 글 (간단히 화면과 같은 내용): 위 라벨은 앱의 3배, 아래 글은 2배 (1920 폭 기준 76 · 64 · 44px)
    const sent = x => (/[.!?요]$/.test(x) ? (/[요]$/.test(x) ? x + "." : x) : x + ".");
    const accB = /^가속은 .+ 감속은 /.test(ev.acc.t) ? ev.acc.t.replace(/,? 감속은 /, ",\n감속은 ").split("\n").map((l, i) => (i ? sent(l) : l)) : [sent(ev.acc.t)];
    gauges[0].b = accB; gauges[0].bl = -1; gauges[0].p = "";                                     // '가속 최대 ~' 줄은 뺌 (사용자 확정)
    if (vibMax(m) > 0) { const w = worstVib(ev); gauges[1].b = [w.t]; gauges[1].bl = w.lv; gauges[1].bScale = 1.3; /* '좋음' 같은 등급 글자는 130% */ gauges[1].p = ""; /* 흔들림 성격 문구('좌우로 잘게 들썩여요')는 영상에서 뺌 (2026-12-11 사용자 요청) */ }
    else { gauges[1].b = ["기록이 없어요."]; gauges[1].bl = -1; gauges[1].p = ""; }
    gauges[2].b = [ev.speed.t.replace(/요$/, "요.")]; gauges[2].bl = 0; gauges[2].p = "";
    // 경사형 (2026-11-26 사용자 확정): 앱의 간단히와 같은 직각삼각형 게이지 (왼쪽 변 수직, 아래 변 앞뒤)
    const I = m.incl, TRI = !!I;
    if (I) {
      const sn = Math.sin(I.theta * Math.PI / 180), along = I.speedAlong != null ? I.speedAlong : m.speedMax / sn;
      gauges[0].lbl = "가감속도"; gauges[0].lv = m.accPeak / sn / LEGEND_INC.acc; gauges[0].a = Math.max(m.accMax, m.decMax).toFixed(2); gauges[0].bv = Math.max(I.accMax, I.decMax).toFixed(2);
      gauges[1].lbl = "종합 흔들림"; gauges[1].lv = (vibMean(m) || 0) / LEGEND_INC.vib; gauges[1].a = vibTxt(m);   // 종합 흔들림 (2026-12-07)
      { const w = worstVib(ev); gauges[1].b = [w.t]; gauges[1].bl = w.lv === "n" ? -1 : w.lv; } gauges[1].bScale = 1.3;
      gauges[1].p = "";   // 흔들림 성격 문구는 영상에서 뺌 (2026-12-11 사용자 요청)
      // 가감속도: 한 줄로, 2초마다 가속도 ↔ 감속도 (글자·수치·게이지 높이 같이, 2026-12-11)
      gauges[0].alt = [
        { lbl: "가속도", lv: m.accMax / sn / LEGEND_INC.acc, a: m.accMax.toFixed(2), bv: I.accMax.toFixed(2) },
        { lbl: "감속도", lv: m.decMax / sn / LEGEND_INC.acc, a: m.decMax.toFixed(2), bv: I.decMax.toFixed(2) },
      ];
      gauges[2].lv = along / LEGEND_INC.spd; gauges[2].a = m.speedMax.toFixed(1); gauges[2].bv = I.speedMax.toFixed(1);
      gauges[2].al = along.toFixed(1); gauges[2].b = [ev.brief.spd]; gauges[2].bl = -1;
      gauges[0].b = [ev.brief.acc]; gauges[0].p = "";
    }
    // 게이지: 크기는 예전(400)의 125% → 500, 사이 빈틈은 예전(가운데 간격 W/3 ≈ 774 − 400 = 374)의 1/2 → 187 (2026-11-25 사용자 확정)
    const G1 = { lbl: 76, lblF: 114, drop: 50, b: 64, bLh: 80, p: 44, pLh: 56, d: 500, gap: 500 + (W / 3 - 400) / 2 };
    G1.colW = G1.gap - 30;   // lbl: 자리 계산용, lblF: 실제 글자(1.5배)
    G1.sp = (G1.lbl * .15 + 30 + G1.drop) * .8;   // 제목 글 ↔ 게이지 간격: 원래의 80% (2026-11-25)
    // 숫자와 단위, '약 7.5 Hz' 같은 묶음은 줄이 바뀌어도 떨어지지 않게 붙여 둔다
    const glue = x => x.replace(/(최대|약) ([\d.]+)/g, "$1\u00a0$2").replace(/([\d.]+) (m\/s²|gal|m\/min|Hz)/g, "$1\u00a0$2").replace(/ · /g, "\u00a0· ");
    // 큰 글은 정해 둔 줄 그대로 (가속 줄·감속 줄), 작은 글만 옆 게이지 글과 겹치지 않을 폭에서 줄바꿈
    g.font = F(400, G1.p); gauges.forEach(q => { q.pl = q.p ? q.p.split("\n").flatMap(l => wrap(g, glue(l), G1.colW - 60)) : []; });
    g.font = F(800, G1.b); gauges.forEach(q => { q.bl2 = q.b.slice(); });
    if (I) {   // 경사형: 한 문장은 한 줄 — 칸 폭에 안 들어가면 글자를 줄인다 (2026-11-27)
      const fw = G1.colW - 60;
      gauges.forEach(q => {
        g.font = F(800, G1.b * (q.bScale || 1)); const wb = Math.max(...q.bl2.map(l => g.measureText(l).width));
        if (wb > fw) q.bScale = (q.bScale || 1) * fw / wb;
        q.pl = q.p ? q.p.split("\n") : []; g.font = F(400, G1.p); const wp = Math.max(0, ...q.pl.map(l => g.measureText(l).width));
        q.pScale = wp > fw ? fw / wp : 1;
      });
    }
    const TRI_D = 520, TRI_EX = TRI ? TRI_D * .95 + 4 + TRI_D * .13 + 20 - G1.d : 0;   // 삼각형: 한 변 520 (예전 400의 1.3배, 2026-11-26), 아래 숫자만큼 글을 내린다
    const colH = q => G1.lbl + G1.sp + G1.d + TRI_EX + 40 + q.bl2.length * G1.bLh * (q.bScale || 1) + (q.pl.length ? 12 + q.pl.length * G1.pLh : 0);
    const G1top = Math.max(40, (H - Math.max(...gauges.map(colH))) / 2);
    // 자세히 배치 (1920 폭의 긴 쪽 위 좌표)
    const MX = 120, CW = W - 2 * MX;
    // AI 평가: 클로즈업 때는 글자를 크게 한 상자(배율 KH)로 화면 가운데에, 줌아웃되며 자세히의 자리로 옮겨 간다
    const LP = aiLayout(g, ev.overall, CW, 34, 50);
    const ai = { x: MX, y: 80, w: CW, h: LP.h };
    const KH = 1.5, LH = aiLayout(g, ev.overall, (W - 260) / KH, 34, 50);
    const hero = { w: LH.w * KH, h: LH.h * KH }; hero.x = (W - hero.w) / 2; hero.y = (H - hero.h) / 2;
    const NO = "기록이 없어요.";
    const gal = (v, gr) => (v == null ? { v: "—", u: "", e: NO, lv: -1 } : { v: v.toFixed(0), u: "gal", e: gr.s, lv: gr.lv });
    const cards = [
      m.jerk == null ? { l: "저크", v: "—", u: "", e: NO, lv: -1 } : { l: "저크", v: m.jerk.toFixed(2), u: "m/s³", e: ev.jerk.s, lv: ev.jerk.lv },
      { l: "가감속도", v2: [["가속", m.accMax.toFixed(2)], ["감속", m.decMax.toFixed(2)]], u: "m/s²", e2: [`가속 ${ev.acc.a}`, `감속 ${ev.acc.d}`], lv: -1 },
      { l: "속력", v: m.speedMax.toFixed(1), u: "m/min", e: ev.speed.card || (m.speedMax <= 500 ? `${ev.speed.s} 승강기` : ev.speed.s), lv: -1 },
      { l: "운행 거리", v: m.distance.toFixed(1), u: "m", e: Math.ceil(m.distance / 2.55 - 1e-9) >= 1 ? `건물 약 ${Math.ceil(m.distance / 2.55 - 1e-9)}층 높이` : "거의 움직이지 않았어요", lv: -1 },
      { l: "상하 흔들림", ...(m.vibV && m.vibV.n ? { v: m.vibV.pp95.toFixed(1), u: "gal", e: ev.vibV.s, lv: ev.vibV.lv } : { v: "—", u: "", e: NO, lv: -1 }) },
      ...(!I ? [{ l: "앞뒤 흔들림", ...(m.vibF && m.vibF.n && ev.vibF ? { v: m.vibF.pp95.toFixed(1), u: "gal", e: ev.vibF.s, lv: ev.vibF.lv } : { v: "—", u: "", e: NO, lv: -1 }) }] : []),
      { l: "좌우 흔들림", ...(m.vibL && m.vibL.n ? { v: m.vibL.pp95.toFixed(1), u: "gal", e: ev.vibL.s, lv: ev.vibL.lv } : { v: "—", u: "", e: NO, lv: -1 }) },
      { l: "출발 거칠기", ...gal(m.start, ev.start) }, { l: "가감속 울렁임", ...gal(m.wave, ev.wave) }, { l: "도착 거칠기", ...gal(m.arrive, ev.arrive) },
    ];
    // 경사형 (2026-11-26 사용자 확정): 앱의 자세히와 같이 머리글 + 경사형 지표 6개 + '기본 지표 · 수직 방향' + 9개, 그래프에 앞뒤 2개
    let inclCards = [], heads = [];
    if (I) {
      const sn = Math.sin(I.theta * Math.PI / 180), along = I.speedAlong != null ? I.speedAlong : m.speedMax / sn, floors = Math.ceil(m.distance / 2.55 - 1e-9);
      const slope = th => (th < 25 ? "완만한 편이에요" : th < 40 ? "보통 기울기예요" : "가파른 편이에요");
      inclCards = [
        { l: "경사도", v: I.changes.length ? [I.theta, ...I.changes.map(c => c.to)].map(v => v + "°").join("→") : `${I.theta}°`, small: I.changes.length > 0, u: "", e: I.changes.length ? `운행 중 ${I.changes.length}번 바뀌었어요` : slope(I.theta), lv: -1 },
        { l: "앞뒤 가감속도", v2: [["가속", I.accMax.toFixed(2)], ["감속", I.decMax.toFixed(2)]], u: "m/s²", e2: [`가속 ${ev.fa.a}`, `감속 ${ev.fa.d}`], lv: -1 },
        { l: "앞뒤 속력", v: I.speedMax.toFixed(1), u: "m/min", e: `경사 방향 ${along.toFixed(1)} m/min`, lv: -1 },
        { l: "앞뒤 흔들림", ...(I.vibF.n ? { v: I.vibF.pp95.toFixed(1), u: "gal", e: ev.vibF.s, lv: ev.vibF.lv } : { v: "—", u: "", e: NO, lv: -1 }) },
        { l: "수직 이동거리", v: I.distV.toFixed(1), u: "m", e: floors >= 1 ? `건물 약 ${floors}층 높이` : "거의 움직이지 않았어요", lv: -1 },
        { l: "앞뒤 이동거리", v: I.distF.toFixed(1), u: "m", e: `경사 방향 ${I.distAlong.toFixed(1)} m`, lv: -1 },
      ];
      const ang = I.changes.length ? `경사 ${[I.theta, ...I.changes.map(c => c.to)].map(v => v + "°").join(" → ")}` : `경사 ${I.theta}°`;
      heads = [["경사형 엘리베이터", `${ang} · 수직 ${I.distV.toFixed(1)} m · 앞뒤 ${I.distF.toFixed(1)} m`], ["기본 지표", "수직 방향"]];
    }
    const CK = I ? .72 : 1, HH = 46;                       // 경사형: 카드 두 줄이라 72%로 줄여 그린다
    const CG = 14, cw = (CW - CG * (cards.length - 1)) / cards.length, ch = 214 * CK, hy1 = ai.y + ai.h + 26, iy0 = hy1 + HH, hy2 = iy0 + ch + 18;
    const cy0 = I ? hy2 + HH : ai.y + ai.h + 34;
    const allCards = inclCards.map((c, i) => ({ c, x: MX + i * (cw + CG), y: iy0 })).concat(cards.map((c, i) => ({ c, x: MX + i * (cw + CG), y: cy0 })));
    // 그래프 4개 (속력 제외, 사용자 확정): 그래프 그리기는 앱의 Chart를 그대로 쓴다 (화면 밖 캔버스)
    const keys = ["acc", "jerk", "vibV", "vibL"].filter(k => k !== "vibL" || (m.vibL && m.vibL.n)).concat(I ? ["fa", "vibF"] : []);
    const GC = I ? 3 : 2;                                  // 경사형: 그래프 6개를 3열로
    const GG = 26, gw = (CW - GG * (GC - 1)) / GC, gy0 = cy0 + ch + 30, gh = Math.floor((H - 36 - gy0 - GG) / 2);
    // 2026-11-25: 스크롤 없이 카드 아래 한 화면에. 폭은 카드 줄에 맞춰 좌우로 길게, 높이만 남은 자리에 맞춘다
    const GK = 1, gx0 = MX;
    const host = document.createElement("div"); host.style.cssText = `position:fixed;left:-99999px;top:0;width:${gw - 20}px;`; document.body.appendChild(host);
    const charts4 = keys.map(k => {
      const s = SERIES.find(x => x.key === k) || SERIES_INC.find(x => x.key === k), c = document.createElement("canvas");
      c.style.cssText = `display:block;width:${gw - 20}px;height:${gh - 74}px`; host.appendChild(c);
      const comment = { acc: ev.acc.s, jerk: ev.jerk.s, vibV: ev.vibV.s, vibL: ev.vibL ? ev.vibL.s : "", fa: I ? (ev.fa.a === ev.fa.d ? ev.fa.a : `${ev.fa.a}·${ev.fa.d}`) : "", vibF: ev.vibF ? ev.vibF.s : "" }[k];
      const chObj = new Chart(c, { values: S[k], rate: rec.rate, color: s.color, half: s.half, dec: s.dec, unit: s.unit, animate: false, hiRes: true, marks: true, spans: (k === "vibV" || k === "vibL" || k === "vibF") && m.cruise.length ? m.cruise : null, pauses: m.pauses });
      return { s, c, ch: chObj, comment };
    });

    // 시간표 (초)
    // 2026-11-25: 게이지·AI 평가는 움직임이 멎은 뒤 1초만 보여 주고, 그래프는 카드와 함께 한 화면에 차례로 등장
    //  게이지는 약 1.8초, AI 평가 상자는 등장 후 약 0.6초에 멎는다
    const SEQ = TRI ? 1.4 : 0;   // 경사형: 가속도 → 감속도 전환(2초 뒤)이 다 보이도록 게이지 장면만 그만큼 늘린다. 게이지 등장 타이밍은 그대로 (2026-12-11)
    const T = { gIn: 0, gOut: 2.8 + SEQ, aiIn: 3.1 + SEQ, zoom: 4.7 + SEQ, zoomEnd: 5.9 + SEQ, cardsIn: 5.3 + SEQ, cardGap: .07, chartGap: .1 };
    T.chartsIn = T.cardsIn + allCards.length * T.cardGap;                // 카드 9개에 이어 그래프 4개가 차례로 (한 물결)
    let tNum = 0;   // 숫자 올라가기는 모션 블러 4장에 걸쳐 같은 값으로 (숫자끼리 겹쳐 번지지 않게)
    const drawFrame = t => {
      VG.HDR.pill = null; g.setTransform(U, 0, 0, U, 0, 0); g.globalAlpha = 1; g.filter = "none";
      background(g, P);
      // ── 장면 1: 게이지
      const kOut = ease(seg(t, T.gOut, T.gOut + .55));
      if (kOut < 1) {
        g.save(); g.globalAlpha = 1 - kOut; g.translate(W / 2, H / 2); g.scale(1 + kOut * .06, 1 + kOut * .06); g.translate(-W / 2, -H / 2 - kOut * 40);
        const d = G1.d, gap = G1.gap, kN = out(seg(tNum, .5, 2.0));   // 모든 숫자가 같이 올라간다
        gauges.forEach((q0, i) => {
          let q = q0;
          if (q0.alt) {   // 경사형 가감속도: 보이는 동안 2초마다 가속도 ↔ 감속도
            const n = clamp(Math.floor((t - .15) / 2), 0, 1), fr = t - .15 - 2 * n, cur = q0.alt[n % 2], prv = q0.alt[(n + 1) % 2];
            q = Object.assign({}, q0, cur, { lv: n === 0 ? cur.lv : prv.lv + (cur.lv - prv.lv) * ease(seg(fr, 0, .6)) });
          }
          const t0 = .15 + i * .12, kIn = spring(seg(t, t0, t0 + .9)), kA = out(seg(t, t0, t0 + .35)), x = W / 2 + (i - 1) * gap;
          const yL = G1top + G1.lbl, y = G1top + G1.lbl + G1.sp + d / 2;
          g.save(); g.globalAlpha *= kA; g.translate(x, y); g.scale(.7 + .3 * kIn, .7 + .3 * kIn); g.translate(-x, -y);
          g.fillStyle = P.ink2; g.font = F(800, G1.lblF); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(q.lbl, x, yL);
          const lv = clamp(q.lv, q.a === "—" ? 0 : .03, 1) * glide(seg(t, .5 + i * .15, 2.1 + i * .15));
          if (TRI) triGauge(g, P, x - TRI_D / 2 + TRI_D * .05, y - d / 2, TRI_D, q.k, lv, q.k === "lat" ? null : cnt(q.a, kN), q.k === "lat" ? cnt(q.a, kN) : cnt(q.bv, kN), t, q.u, q.al != null ? cnt(q.al, kN) : q.al, q.lv1, q.lf1, q.k === "lat" ? q.a : q.bv);
          else sphere(g, P, x, y, d, q.k, lv, cnt(q.a, kN), cnt(q.bv, kN), q.u, t, [q.a, q.bv]);
          g.restore();
          // 아래 글: 게이지보다 살짝 늦게 통 올라옴
          const kT = spring(seg(t, t0 + .25, t0 + 1.15)), kTA = out(seg(t, t0 + .25, t0 + .6));
          g.save(); g.globalAlpha *= kTA; g.translate(0, (1 - kT) * 46); g.textAlign = "center";
          const bs = q.bScale || 1;
          let yy = y + d / 2 + TRI_EX + 40 + G1.b * bs * .82;
          g.font = F(800, G1.b * bs); g.fillStyle = q.bl >= 0 ? (P.dark ? LV.dark : LV.light)[q.bl] : P.ink;
          q.bl2.forEach(l => { g.fillText(l, x, yy); yy += G1.bLh * bs; });
          g.font = F(400, G1.p * (q.pScale || 1)); g.fillStyle = P.ink2; yy += 12 - G1.bLh * bs + G1.pLh;
          q.pl.forEach(l => { g.fillText(l, x, yy); yy += G1.pLh; });
          g.restore();
        });
        g.restore();
      }
      // ── 장면 2~4: 자세히 (카메라: 클로즈업 → 줌아웃 → 스크롤)
      if (t >= T.gOut + .2) {
        const fade = out(seg(t, T.gOut + .2, T.aiIn + .5));
        const z = glide(seg(t, T.zoom, T.zoomEnd + .3));
        // 줌아웃: 카드·그래프는 크게 다가와 있던 데서 제자리로 (가운데 기준 1.25 → 1)
        const s = lerp(1.25, 1, z), fy = H / 2;
        g.save(); g.globalAlpha = fade; g.translate(W / 2, H / 2); g.scale(s, s); g.translate(-W / 2, -fy);
        // AI 평가: 클로즈업 상자 → 자세히 자리 (테두리는 하나로 옮겨 가고, 글은 큰 글 → 보통 글로 겹쳐 바뀜)
        {
          const aiK = out(seg(t, T.aiIn, T.aiIn + .45)), aiS = spring(seg(t, T.aiIn, T.aiIn + 1.0));
          g.save(); g.setTransform(U, 0, 0, U, 0, 0); g.globalAlpha = fade * aiK;
          if (aiS < 1 && z === 0) { g.translate(W / 2, H / 2); g.scale(.82 + .18 * aiS, .82 + .18 * aiS); g.translate(-W / 2, -H / 2); }
          const R = { x: lerp(hero.x, ai.x, z), y: lerp(hero.y, ai.y, z), w: lerp(hero.w, ai.w, z), h: lerp(hero.h, ai.h, z) };
          aiFrame(g, P3, R.x, R.y, R.w, R.h, t);
          g.save(); rr(g, R.x, R.y, R.w, R.h, 34); g.clip();
          const kz = lerp(KH, 1, z), zc = clamp(z, 0, 1);
          const zh = clamp(1 - 2 * zc, 0, 1), zp = clamp(2 * zc - 1, 0, 1);          // 앞 절반은 큰 글이 사라지고, 뒤 절반에 보통 글이 나타남
          if (zh > 0) { g.globalAlpha = fade * aiK * zh; aiContent(g, P3, R.x, R.y, t, LH, kz); }
          if (zp > 0) { g.globalAlpha = fade * aiK * zp; aiContent(g, P3, R.x, R.y, t, LP, kz); }
          g.restore(); g.restore();
        }
        // 경사형 머리글 (알약 + 설명): 앱의 .incl-sec
        heads.forEach(([tag, sub], i) => {
          const t0 = T.cardsIn + (i ? inclCards.length * T.cardGap : -T.cardGap), k = out(seg(t, t0, t0 + .3)); if (k <= 0) return;
          const hy = i ? hy2 : hy1;
          g.save(); g.globalAlpha *= k; g.textBaseline = "middle"; g.font = F(800, 21);
          const tw = g.measureText(tag).width + 36; panel(g, P3, MX + 4, hy, tw, 36, 18);
          g.fillStyle = P3.ink; g.textAlign = "left"; g.fillText(tag, MX + 22, hy + 19);
          g.font = F(700, 21); g.fillStyle = P3.ink3; g.fillText(sub, MX + tw + 20, hy + 19); g.restore();
        });
        const kC = out(seg(tNum, T.cardsIn + .15, T.cardsIn + 1.35));   // 카드 숫자도 모두 같이 올라간다
        allCards.forEach(({ c, x: cx, y: cy }, i) => {
          const t0 = T.cardsIn + i * T.cardGap, k = out(seg(t, t0, t0 + .3)), kS = spring(seg(t, t0, t0 + .85)); if (k <= 0) return;
          const x = cx + cw / 2, y = cy + ch / 2;
          g.save(); g.globalAlpha *= k; g.translate(x, y + (1 - kS) * 60); g.scale(.85 + .15 * kS, .85 + .15 * kS); g.translate(-x, -y);
          if (CK !== 1) { g.translate(cx, cy); g.scale(CK, CK); card(g, P3, c, 0, 0, cw / CK, 214, kC); }
          else card(g, P3, c, cx, cy, cw, ch, kC);
          g.restore();
        });
        charts4.forEach((q, i) => {
          const t0 = T.chartsIn + i * T.chartGap, k = out(seg(t, t0, t0 + .3)), kS = spring(seg(t, t0, t0 + .9)); if (k <= 0) return;
          const x = (i % GC) * (gw + GG), y = Math.floor(i / GC) * (gh + GG);
          g.save(); g.translate(gx0, gy0); g.scale(GK, GK); g.globalAlpha *= k; g.translate(x + gw / 2, y + gh / 2 + (1 - kS) * 70); g.scale(.9 + .1 * kS, .9 + .1 * kS); g.translate(-x - gw / 2, -y - gh / 2);
          panel(g, P3, x, y, gw, gh, 30);
          g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillStyle = P3.ink; g.font = F(800, 26); g.fillText(q.s.title, x + 24, y + 48);
          const tw = g.measureText(q.s.title).width; g.fillStyle = P3.ink3; g.font = F(400, 19); g.fillText(q.s.unit, x + 24 + tw + 10, y + 48);
          g.textAlign = "right"; g.font = F(700, 19); g.fillText(q.comment || "", x + gw - 24, y + 48);
          q.ch.prog = ease(seg(t, t0 + .1, t0 + 1.2)); q.ch.cursor = -1; window.__cssOverride = LIGHT_CSS; try { q.ch.draw(); } finally { window.__cssOverride = null; }
          g.drawImage(q.c, x + 10, y + 64, gw - 20, gh - 74);
          g.restore();
        });
        g.restore();
      }
    };

    // 모션 블러 (2026-11-25 사용자 요청): 움직이는 구간은 프레임 반 동안(셔터 180°) 4번 그려 평균, 멈춘 구간은 한 번
    const gs = stillAt == null && dev === "auto" && !isHdr ? await VG.split(OW, OH) : null;   // GPU 합성 (안 되면 null → CPU 방식). HDR는 CPU에서 10비트로 바꾼다
    if (stillAt == null) VG.last = { hw: !!((isHdr ? pickedH : picked) && (isHdr ? pickedH : picked).hw), comp: gs ? gs.kind : null, hdr: hdrKind, hdrWant: wantH };
    const fcv = document.createElement("canvas"); fcv.width = OW; fcv.height = OH; const fg = fcv.getContext("2d", { willReadFrequently: !gs });   // GPU 합성이면 화면 캔버스를 GPU에 둔다 (CPU로 읽을 때만 willReadFrequently)
    const MOVING = [[.1, 2.4], ...(TRI ? [[2.1, 2.8]] : []), [T.gOut - .05, T.aiIn + 1.1], [T.zoom - .05, Math.max(T.zoomEnd + .9, T.chartsIn + (charts4.length - 1) * T.chartGap + 1.3)]];
    const renderFrame = t => {
      tNum = t;
      const K = MOVING.some(([a, b]) => t >= a && t <= b) ? 4 : 1;
      fg.globalCompositeOperation = "copy"; fg.globalAlpha = 1;
      if (K === 1) { drawFrame(t); fg.drawImage(cv, 0, 0); fg.globalCompositeOperation = "source-over"; return; }
      fg.clearRect(0, 0, OW, OH); fg.globalCompositeOperation = "lighter"; fg.globalAlpha = 1 / K;   // 투명도까지 함께 평균 (곱해진 색끼리 더하기)
      for (let j = 0; j < K; j++) { drawFrame(t + (j / (K - 1) - .5) * (.5 / FPS)); fg.drawImage(cv, 0, 0); }
      fg.globalCompositeOperation = "source-over"; fg.globalAlpha = 1;
    };
    if (stillAt != null) {            // 한 장면만 그림으로
      try { if (P.tg) await TG.settle(() => renderFrame(stillAt)); else renderFrame(stillAt); return await new Promise(ok => fcv.toBlob(ok, "image/png")); }
      finally { charts4.forEach(q => q.ch.destroy()); host.remove(); }
    }
    // 한 프레임을 색 영상 · 마스크 영상으로 나눈다 (GPU: VG.split 셰이더 / CPU: VG.cpuSplit, 설명은 VG에)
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
    const N = Math.round((DUR + SEQ) * FPS);
    try {
      for (let i = 0; i < N; i++) {
        if (E1.err || E2.err) throw E1.err || E2.err;
        if (isCancelled && isCancelled()) throw new Error("취소");
        if (P.tg) await TG.settle(() => renderFrame(i / FPS)); else renderFrame(i / FPS);   // 테마 게이지 그림이 모자라면 만들고 다시 그린다
        const ts = { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }, key = { keyFrame: i % (FPS * 2) === 0 };
        let f1, f2;
        if (gs) [f1, f2] = gs.frames(fcv, Object.assign({ alpha: "discard" }, ts));
        else {
          VG.cpuSplit(fg.getImageData(0, 0, OW, OH).data, OW, OH, colBuf, matBuf, has);
          if (isHdr) { VG.HDR.toI420P10(colBuf, OW, OH, hbuf, VG.HDR.pill); f1 = new VideoFrame(hbuf, Object.assign({ format: "I420P10", codedWidth: OW, codedHeight: OH, colorSpace: VG.HDR.CS }, ts)); }
          else f1 = new VideoFrame(colBuf, Object.assign({ format: "RGBX", codedWidth: OW, codedHeight: OH }, ts));
          f2 = new VideoFrame(matBuf, Object.assign({ format: "RGBX", codedWidth: OW, codedHeight: OH }, ts));
        }
        E1.enc.encode(f1, key); f1.close(); E2.enc.encode(f2, key); f2.close();
        while (E1.enc.encodeQueueSize > QMAX || E2.enc.encodeQueueSize > QMAX) await new Promise(r => setTimeout(r, 4));
        if (i % 6 === 0) { onProgress && onProgress(i / N); await new Promise(r => setTimeout(r, 0)); }   // 테마 게이지 준비가 앞 15%
      }
      await E1.enc.flush(); await E2.enc.flush();
    } catch (e) { if (!(e && e.message === "취소")) bad(e); throw e;
    } finally {
      for (const o of [E1, E2]) { try { o.enc.close(); } catch (e) { /* 무시 */ } }
      gs && gs.close();
      charts4.forEach(q => q.ch.destroy()); host.remove();
    }
    if (E1.err || E2.err) throw bad(E1.err || E2.err);
    if ((!E1.avcC && hdrKind !== "vp9") || !E2.avcC) throw bad(new Error("영상 정보를 만들지 못했어요."));   // VP9는 설정 상자를 인코더가 주지 않는다
    onProgress && onProgress(1, "영상 합치는 중");
    await new Promise(r => setTimeout(r, 40));   // 안내 글이 먼저 그려지게
    return { color: mux(E1.samples, E1.avcC, OW, OH, FPS, hdrKind), matte: mux(E2.samples, E2.avcC, OW, OH, FPS), hdr: hdrKind };
  }

  /** 상세 화면의 영상 버튼 */
  async function run(rec) {
    if (isMobileDevice()) { toast("영상 만들기는 PC에서만 할 수 있어요.", 4000); return; }   // 모바일은 막는다 (2026-12-08)
    window.__vidBusy = true;
    let cancelled = false, close = null;
    dialog(`<h3>영상 만드는 중</h3><p id="vidP">0%</p><div class="vid-bar"><i id="vidB"></i></div>
      <div class="acts"><button id="dC">취소</button></div>`, (b, c) => { close = c; b.querySelector("#dC").onclick = () => { cancelled = true; }; });
    $("#dlgBack").onclick = null;
    const t0 = performance.now();
    try {
      const out = await make(rec, (p, lab) => { const t = Math.round(p * 100); const a = $("#vidP"), bb = $("#vidB"); if (a) a.textContent = lab ? `${t}% · ${lab}` : `${t}% · 2560×1190 60프레임 · 색 + 마스크 · ${VG.tag()}`; if (bb) bb.style.width = t + "%"; }, () => cancelled);
      const base = ((rec.name || "").trim() || "elMotion").replace(/[\\/:*?"<>|]/g, "_") + "_elMotion";
      const mb = bl => (bl.size / 1048576).toFixed(1), took = VG.took(t0);   // took: 만드는 데 걸린 시간 (GPU·CPU 비교용)
      let ok = false;
      try {
        ok = await saveBlobs([{ blob: out.color, name: base + "_색.mp4" }, { blob: out.matte, name: base + "_마스크.mp4" }], "영상 저장·공유", m => { const a = $("#vidP"); if (a) a.textContent = m; });
      } catch (e) { close && close(); close = null; saveFailDlg(e); return; }
      close && close(); close = null;
      if (ok === "dev") toast(`다운로드/elMotion 폴더에 영상 두 개를 저장했어요: 색 ${mb(out.color)} MB · 마스크 ${mb(out.matte)} MB · ${took}${VG.hdrNote()}`, 6500);
      else if (ok) toast(`영상 두 개를 저장했어요: 색 ${mb(out.color)} MB · 마스크 ${mb(out.matte)} MB · ${took}${VG.hdrNote()}`, 5200);
    } catch (e) {
      close && close();
      toast(cancelled ? "영상 만들기를 취소했어요." : (e && e.message) || "영상을 만들지 못했어요.", 4500);
    } finally {
      TG.free();
      setTimeout(() => { window.__vidBusy = false; }, 10000);   // 저장이 끝날 틈을 두고 나서야 새 버전으로 바꿀 수 있게
    }
  }
  return { make, run, mux, kit: { F, rr, panel, sphere, triGauge, loadImg, ease, out, seg, lerp, TG, VG, lookOn, lookFor } };   // kit: 시뮬레이션(sim.js)이 같은 그리기 도구를 쓴다
})();
