/* elMotion 서비스 워커: 온라인이면 항상 최신 파일, 신호가 끊기면(엘리베이터 안 등) 저장해 둔 파일로 실행 */
const CACHE = "elmotion-v196";
const FILES = ["./", "index.html", "themes.js", "themes.css", "minlight.js", "minlight.css", "app.js", "phrases.js", "core.js", "render.js", "sim.js", "sync.js", "firebase-config.js", "manifest.webmanifest", "manifest-desktop.webmanifest",
  "assets/glass.webp", "assets/glass-dark.webp", "assets/fonts/NanumSquareNeo-Variable.woff", "assets/fonts/title-plex.woff2", "assets/fonts/title-orbit.woff2",
  "assets/fonts/num-sora.woff2", "assets/fonts/num-outfit.woff2", "assets/fonts/num-songmyung.woff2", "assets/fonts/num-rajdhani.woff2", "assets/fonts/num-rajdhani-light.woff2", "assets/fonts/num-orbitron.woff2", "assets/fonts/num-doto.woff2", "assets/fonts/num-audiowide.woff2", "assets/fonts/num-seg7.woff2", "assets/fonts/num-inter-light.woff2",
  "assets/splash-logo.png", "assets/ic-measure.png", "assets/ic-records.png", "assets/ic-settings.png",
  "assets/lift-frame.webp", "assets/lift-leafL.webp", "assets/lift-leafR.webp",
  "assets/app-icon-180.png", "assets/app-icon-192.png", "assets/app-icon-512.png", "assets/app-icon-blank-192.png", "assets/app-icon-blank-512.png", "assets/demo-incline.txt", "assets/glass-tri.webp", "assets/glass-tri-dark.webp", "assets/glass-tri-sil.webp",
  "assets/themes/N3-p.webp", "assets/themes/N3-w.webp", "assets/themes/N3-f.webp", "assets/themes/D2-p.webp", "assets/themes/D2-w.webp", "assets/themes/D2-f.webp",
  "assets/themes/bg/A4.jpg", "assets/themes/bg/G1.jpg", "assets/themes/bg/G3.jpg", "assets/themes/bg/N3.jpg", "assets/themes/bg/L1.jpg", "assets/themes/bg/L2.jpg", "assets/themes/bg/D2.jpg", "assets/themes/bg/base-light.jpg", "assets/themes/bg/base-dark.jpg"];
// 파일 하나가 없어도 설치가 멈추지 않게 하나씩 담는다
// 새로 받지 못한 파일은 이전 버전 저장소에서 옮겨 담는다 (업데이트 순간 신호가 약해도 유리 이미지 등이 사라지지 않게)
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
    c.add(new Request(f, { cache: "reload" })).catch(() => caches.match(f, { ignoreSearch: true }).then(old => old ? c.put(f, old) : null))
  ))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 신호가 아주 약하면(접속은 되는데 답이 안 옴) 첫 화면이 끝없이 기다리던 것 (2026-12-27):
   첫 화면(index.html)을 WAIT 안에 다 받지 못하면 저장해 둔 앱으로 열고, 그 창의 나머지 파일도 모두 저장본을 쓴다(버전이 섞이지 않게).
   첫 화면을 받았는데 저장본과 내용이 다르면 막 배포된 새 버전이므로, 나머지 파일은 예전처럼 끝까지 기다린다. */
const WAIT = 3000, mode = new Map();   // 창 id → "saved"(저장본으로 연 창) · "fresh"(새 버전을 받은 창)
const setMode = (id, m) => { if (!id) return; mode.set(id, m); if (mode.size > 30) mode.delete(mode.keys().next().value); };
const saved = req => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(r => r || caches.match(req, { ignoreSearch: true }));
const online = async req => {   // 브라우저 HTTP 캐시(깃허브 10분)를 건너뛰고 서버에 확인. 본문까지 다 받아야 성공
  const res = await fetch(req, { cache: "no-cache" }); if (!res.ok || res.type !== "basic") return { res };
  const copy = res.clone(), out = res.clone(), body = await res.arrayBuffer();
  return { res: out, copy, body };
};
const keep = (req, r) => { if (r.copy) caches.open(CACHE).then(c => c.put(req, r.copy)).catch(() => {}); return r.res; };
const same = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); return x.every((v, i) => v === y[i]); };
async function page(req, id) {
  const old = await saved(req) || await saved("index.html"), net = online(req); net.catch(() => {});
  if (!old) return keep(req, await net);   // 처음 여는 것: 끝까지 기다린다
  const r = await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, WAIT, null))]);
  if (!r) { setMode(id, "saved"); return old; }
  if (r.body && !same(r.body, await old.clone().arrayBuffer())) setMode(id, "fresh");
  return keep(req, r);
}
async function part(req, id) {
  const m = mode.get(id), old = await saved(req);
  if (m === "saved" && old) return old;
  const net = online(req); net.catch(() => {});
  if (!old || m === "fresh") { try { return keep(req, await net); } catch (e) { return old || Response.error(); } }   // 이미지 자리에 index.html을 주지 않음
  const r = await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, WAIT, null))]);
  if (!r) { setMode(id, "saved"); return old; }
  return keep(req, r);
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(req.mode === "navigate" ? page(req, e.resultingClientId) : part(req, e.clientId));
});
