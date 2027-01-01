/* elMotion · 로그인 + 기기 연동 (2026-12-02)
   구글 또는 애플 계정으로 로그인(Firebase Authentication)하고, 기록(직접 잰 것 + 가져온 파일)을 계정별 Firestore에 모아 기기끼리 맞춘다.
   (이전: 구글 드라이브 앱 전용 공간. 애플 로그인은 드라이브를 쓸 수 없어 Firestore로 바꿨다.)
   - 저장 위치: users/{uid}/rides/{기록 id}  (요약: rid 기록 id · upd 마지막 수정 시각 · del 지운 시각(0 = 살아 있음) · key 가져온 파일의 '이름+용량' 지문 · nm 이름 앞부분 · st 측정 시각 · n 조각 수 · z 압축 여부)
     본문(JSON을 gzip·base64)은 70만 글자씩 users/{uid}/rides/{id}/parts/{0,1,...}에 나눠 담는다 (문서 하나 1MiB 제한).
   - 같은 파일: 가져온 파일의 이름과 용량이 모두 같으면 같은 기록으로 보고 하나만 남긴다 (id가 작은 쪽).
   - 지우기: 어느 기기에서 지우든 모든 기기에서 지운다. 서버에는 30일 동안 남겨 '지운 기록'에서 되살릴 수 있다.
   - 고친 기록(이름 바꾸기 등): 나중에 고친 쪽이 이긴다.
   - 계정 삭제: 서버의 rides(조각 포함)·reports를 모두 지우고 로그인 계정까지 지운다. 이 기기의 기록은 그대로 둔다 (gsync.erase).
   - 신호가 없을 때(엘리베이터 안)는 그대로 쓰고, 신호가 돌아오면 맞춘다.
   - 웹(브라우저)은 Firebase 웹 SDK 팝업 로그인, 안드로이드 앱은 @capacitor-firebase/authentication 네이티브 로그인. 서버 통신은 둘 다 Firestore REST + 로그인 ID 토큰. */
const FB_SDK = "11.0.2";

const fbauth = {
  user: null, _web: null, webReady: false, known: false,
  get cfg() { return window.ELM_FIREBASE || {}; },
  get ready() { const c = this.cfg; return !!(c.apiKey && c.projectId && c.appId); },
  get native() { return typeof isNative === "function" && isNative(); },
  plug() { return window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.FirebaseAuthentication; },
  pick(u) { return { uid: u.uid, email: u.email || "", name: u.displayName || "", prov: (u.providerData || []).map(p => p.providerId).join(" ") }; },
  /** 웹: Firebase SDK를 미리 불러 둔다 (로그인 팝업은 버튼을 누른 그 순간에 열어야 막히지 않아서) */
  webSdk() {
    if (!this._web) {
      this._web = (async () => {
        const base = `https://www.gstatic.com/firebasejs/${FB_SDK}/`;
        const [app, auth] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js")]);
        const au = auth.getAuth(app.initializeApp(this.cfg));
        await au.authStateReady();
        this.webReady = true;
        return { A: auth, au };
      })().catch(e => { this._web = null; throw e; });
    }
    return this._web;
  },
  /** 앱을 켤 때: 이전에 로그인했으면 그 계정을 되살린다 */
  async restore() {
    if (!this.ready) return null;
    try {
      if (this.native) { const r = await this.plug().getCurrentUser(); this.user = r && r.user ? this.pick(r.user) : null; }
      else { const w = await this.webSdk(); this.user = w.au.currentUser ? this.pick(w.au.currentUser) : null; }
      this.known = true;                                                   // 로그인 상태를 확실히 읽었다 (인터넷이 없어 못 읽은 것과 구분)
    } catch (e) { this.user = null; }
    return this.user;
  },
  /** kind: "google" | "apple" */
  async signIn(kind) {
    if (this.native) {
      const P = this.plug(); if (!P) throw new Error("no-plugin");
      // Google은 옛 방식(계정 선택 화면)으로: 새 방식(Credential Manager)은 창이 안 뜨고 응답도 없이 멈추는 경우가 있어서(0.16.8), 옛 방식은 실패하면 이유(예: 코드 10 = SHA-1 불일치)를 돌려 준다
      const r = kind === "apple" ? await P.signInWithApple() : await P.signInWithGoogle({ useCredentialManager: false });
      this.user = this.pick(r.user); return this.user;
    }
    if (!this.webReady) { this.webSdk().catch(() => {}); const e = new Error("not-ready"); e.notReady = true; throw e; }
    const { A, au } = await this._web;
    const r = await A.signInWithPopup(au, this.prov(A, kind));
    this.user = this.pick(r.user); return this.user;
  },
  prov(A, kind) {
    if (kind !== "apple") return new A.GoogleAuthProvider();
    const p = new A.OAuthProvider("apple.com"); p.addScope("email"); p.addScope("name"); return p;
  },
  /** 계정 삭제 전 본인 확인: 같은 계정으로 한 번 더 로그인한다 (Firebase는 방금 로그인한 사람만 계정을 지울 수 있게 한다).
      돌려주는 값: Apple 연결을 끊을 때 쓰는 토큰 (Google이면 "") */
  async reauth() {
    const u = this.user, apple = /apple\.com/.test(u.prov || "");
    if (this.native) {
      const P = this.plug(), r = apple ? await P.signInWithApple() : await P.signInWithGoogle({ useCredentialManager: false });
      if (r.user.uid !== u.uid) {                                          // 다른 계정을 골랐다: 앱은 이미 그 계정으로 바뀌었으므로 로그아웃한다 (방금 새로 생긴 계정이면 지운다)
        if (r.additionalUserInfo && r.additionalUserInfo.isNewUser) await P.deleteUser().catch(() => {});
        await this.signOut(); const e = new Error("user-mismatch"); e.other = true; throw e;
      }
      return (apple && r.credential && r.credential.accessToken) || "";
    }
    if (!this.webReady) { this.webSdk().catch(() => {}); const e = new Error("not-ready"); e.notReady = true; throw e; }
    const { A, au } = await this._web, prov = this.prov(A, apple ? "apple" : "google");
    if (!apple && u.email) prov.setCustomParameters({ login_hint: u.email });
    const r = await A.reauthenticateWithPopup(au.currentUser, prov), c = apple && A.OAuthProvider.credentialFromResult(r);
    return (c && c.accessToken) || "";
  },
  /** 계정 지우기. 앱 플러그인의 deleteUser는 실패해도 성공처럼 끝나므로 로그인이 풀렸는지로 확인한다. 돌려주는 값: Apple 연결까지 끊었는가 */
  async remove(token) {
    let cut = !/apple\.com/.test(this.user.prov || "");
    try {
      if (this.native) {
        const P = this.plug();
        if (token) cut = await P.revokeAccessToken({ token }).then(() => true, () => false);
        await P.deleteUser();
        const r = await P.getCurrentUser(); if (r && r.user) throw new Error("delete-failed");
      } else {
        const { A, au } = await this.webSdk();
        if (token) cut = await A.revokeAccessToken(au, token).then(() => true, () => false);
        await A.deleteUser(au.currentUser);
      }
    } catch (e) { if (!this.gone(e)) throw e; }
    this.user = null; return cut;
  },
  /** 서버에 계정이 이미 없는가 */
  gone(e) { return /user.not.found|token.expired|user.disabled|invalid.refresh.token|no user record/i.test(String((e && e.code) || "") + " " + String((e && e.message) || "")); },
  async idToken(force) {
    try {
      if (this.native) { const r = await this.plug().getIdToken({ forceRefresh: !!force }); return r && r.token; }
      const { au } = await this.webSdk();
      return au.currentUser ? await au.currentUser.getIdToken(!!force) : null;
    } catch (e) { if (!this.gone(e)) throw e; this.user = null; return null; }   // 다른 기기에서 계정을 지웠다
  },
  /** App Check 토큰: 정식 앱·웹에서 온 요청임을 서버가 확인하게 한다. 못 받으면 null (강제 적용 전에는 토큰 없이도 동작) */
  async appToken() {
    try {
      if (!this.ready) return null;
      if (this.native) {
        const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.FirebaseAppCheck; if (!P) return null;
        if (!this._acInit) this._acInit = P.initialize({ isTokenAutoRefreshEnabled: true });
        await this._acInit;
        const r = await P.getToken({ forceRefresh: false }); return (r && r.token) || null;
      }
      const key = this.cfg.appCheckSiteKey; if (!key) return null;
      if (!this._ac) this._ac = (async () => {
        const base = `https://www.gstatic.com/firebasejs/${FB_SDK}/`;
        const [app, ac] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-app-check.js")]);
        await this.webSdk();
        return { ac, inst: ac.initializeAppCheck(app.getApp(), { provider: new ac.ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true }) };
      })().catch(e => { this._ac = null; throw e; });
      const w = await this._ac; const r = await w.ac.getToken(w.inst, false); return (r && r.token) || null;
    } catch (e) { return null; }
  },
  async signOut() {
    // 실패를 돌려준다: 세션이 남으면 다음 실행 때 복원되므로 호출한 쪽이 알아야 한다
    let ok = true;
    try { if (this.native) await this.plug().signOut(); else { const { A, au } = await this.webSdk(); await A.signOut(au); } } catch (e) { ok = false; }
    this.user = null;
    return ok;
  },
};
const isCancel = e => !!e && (/cancel|closed|dismiss/i.test(String(e.code || "") + " " + String(e.message || "")));

const gsync = {
  KEEP: 30 * 864e5,                 // 지운 기록을 서버에 남겨 두는 기간
  CH: 700000,                       // 본문 조각 하나의 글자 수
  busy: false, again: false, timer: 0, state: "", checking: false, erasing: "",

  get ready() { return fbauth.ready; },
  get on() { return prefs.get("sync.on", "0") === "1"; },
  set on(v) { prefs.set("sync.on", v ? "1" : "0"); },
  get dead() { try { return JSON.parse(prefs.get("sync.dead", "{}")) || {}; } catch (e) { return {}; } },
  set dead(o) { prefs.set("sync.dead", JSON.stringify(o)); },
  get last() { return +prefs.get("sync.last", "0") || 0; },
  tokenOk() { return !!fbauth.user; },                                  // (이름은 예전 그대로) 로그인되어 있는가
  get live() { return this.on && !!fbauth.user; },

  init() {
    this.render();
    if (!fbauth.ready) return;
    this.checking = true; this.render();
    fbauth.restore().then(u => {
      this.checking = false;
      if (!u && fbauth.known && this.half) this.erased();                                // 계정은 지워졌는데 마무리 전에 앱이 꺼졌다
      else if (u && prefs.get("sync.out", "0") === "1") fbauth.signOut();     // 직접 로그아웃했는데 세션이 남아 있으면 연동을 켜지 않고 다시 로그아웃
      else if (u) this.on = true;                                        // 로그인 상태가 남아 있으면 연동 켬
      this.render(); if (this.live) this.soon(800);
    });
    this.preload();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && this.live) this.soon(400); });
    window.addEventListener("online", () => { if (this.live) this.soon(400); });
  },
  preload() { if (fbauth.ready && !fbauth.native) fbauth.webSdk().then(() => this.render()).catch(() => {}); },

  /* ───── 로그인 · 로그아웃 ───── */
  async connect(kind) {
    if (!fbauth.ready) { toast("로그인 설정이 아직 없어요."); return; }
    if (fbauth.native) toast("로그인 창을 여는 중이에요…", 1800);
    const wd = fbauth.native ? setTimeout(() => toast("로그인 창이 15초째 응답이 없어요. (설정 문제일 수 있어요)", 6000), 15000) : 0;
    try { await fbauth.signIn(kind); }
    catch (e) {
      // 앱에서는 '취소'로 돌아와도 사용자가 닫은 건지 설정(SHA-1·google-services.json) 문제인지 구분이 안 되므로 이유를 항상 보여 준다
      if (e && e.notReady) toast("로그인을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.");
      else if (!isCancel(e) || fbauth.native) {
        const why = String((e && ((e.code ? e.code + " " : "") + (e.message || e))) || "").slice(0, 140);
        toast((isCancel(e) ? "로그인이 취소됐어요." : (kind === "apple" ? "Apple로 로그인하지 못했어요." : "Google로 로그인하지 못했어요.")) + (why ? "\n" + why : ""), 9000);
      }
      return;
    } finally { clearTimeout(wd); }
    const u = fbauth.user;
    prefs.set("sync.who", u.email || u.name || (kind === "apple" ? "Apple 계정" : "Google 계정"));
    prefs.set("sync.out", "0"); prefs.set("sync.half", "0");
    this.on = true; this.render(); toast("로그인했어요. 동기화할게요.");
    this.run();
  },
  async disconnect() {
    if (!(await confirmDlg("로그아웃할까요?", "이 기기의 기록은 그대로 남고, 서버의 기록도 지워지지 않아요."))) return;
    prefs.set("sync.out", "1");                                          // signOut이 실패해도 다음 실행 때 자동으로 연동하지 않게
    const ok = await fbauth.signOut();
    this.on = false; this.state = ""; this.render();
    toast(ok ? "로그아웃했어요." : "로그아웃을 끝내지 못했어요. 이 기기에서는 동기화를 껐고, 다음 실행 때 다시 시도할게요.", ok ? undefined : 6000);
  },
  /* ───── 계정 삭제 (2026-12-29, 사용자 요청) ─────
     본인 확인 → 맞추기 세우기 → 서버의 기록·지운 기록·오류 보고 → Apple 연결 → 계정 순서. 이 기기의 기록은 건드리지 않는다.
     중간에 끊기면 sync.half = "1"로 남아 맞추기가 서 있고(지운 기록을 다시 올리지 않게), 다시 누르면 이어서 지운다 */
  get half() { return prefs.get("sync.half", "0") === "1"; },
  askErase() {
    if (this.erasing) return;
    if (!navigator.onLine) { toast("인터넷에 연결한 뒤 계정을 삭제해 주세요."); return; }
    dialog(`<h3>계정을 삭제할까요?</h3><p>${phr("지운 계정과 서버의 기록은|되돌릴 수 없어요.")}</p>
      <dl class="rep"><dt>지워요</dt><dd>${phr("서버의 기록과 지운 기록,|보낸 오류 보고,|로그인 계정")}</dd><dt>남아요</dt><dd>이 기기의 기록</dd></dl>
      <p>${phr("본인 확인을 위해|한 번 더 로그인해요.")}</p>
      <div class="acts"><button id="dN">취소</button><button class="warn" id="dY">계정 삭제</button></div>`, (b, close) => {
      b.querySelector("#dN").onclick = close;
      b.querySelector("#dY").onclick = () => { close(); this.erase(); };   // 누른 그 순간에 로그인 창을 열어야 막히지 않는다
    });
  },
  async erase() {
    let tok;
    try { tok = await fbauth.reauth(); }
    catch (e) {
      if (fbauth.gone(e)) { this.erased(); toast("이미 삭제된 계정이에요. 로그아웃했어요."); }
      else if (e && e.notReady) toast("로그인을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.");
      else if (e && e.other) { this.on = false; this.state = ""; this.render(); toast("다른 계정을 골라 삭제를 멈추고 로그아웃했어요. 지울 계정으로 다시 로그인해 주세요.", 6000); }
      else if (/mismatch/.test(String(e && e.code))) toast("지금 로그인한 계정과 달라요. 같은 계정을 골라 주세요.", 5000);
      else toast(isCancel(e) ? "계정 삭제를 취소했어요." : "본인 확인을 하지 못했어요. 계정은 그대로 있어요.\n" + String((e && (e.code || e.message)) || "").slice(0, 120), 6000);
      return;
    }
    this.erasing = "계정을 지우고 있어요..."; prefs.set("sync.half", "1"); clearTimeout(this.timer); this.again = false; this.render();
    try {
      while (this.busy || report.busy) await new Promise(res => setTimeout(res, 100));   // 하던 맞추기는 다음 요청에서 멈춘다 (api)
      await this.wipe();
      const cut = await fbauth.remove(tok);
      this.erased();
      toast("계정을 삭제했어요. 이 기기의 기록은 그대로 있어요." + (cut ? "" : "\nApple 연결은 Apple 계정 설정에서 끊어 주세요."), 6000);
    } catch (e) { this.erasing = ""; this.render(); toast("계정 삭제를 끝내지 못했어요. 연결을 확인하고 다시 눌러 주세요.", 6000); }
  },
  /** 서버에 둔 것 모두 지우기. 이 기기의 기록 번호로도 한 번 지워 예전 버전이 올리다 끊긴 조각까지 없애고, 지우는 사이 다른 기기가 올린 것이 없는지 다시 본다 */
  async wipe() {
    const DEL = { method: "DELETE" }, enc = encodeURIComponent;
    const names = async path => {
      const out = []; let pt = "";
      do {
        const r = await (await this.api(`${path}?pageSize=300&mask.fieldPaths=rid${pt ? "&pageToken=" + enc(pt) : ""}`)).json();
        for (const d of r.documents || []) out.push(enc(d.name.split("/").pop()));
        pt = r.nextPageToken || "";
      } while (pt);
      return out;
    };
    const each = async (list, fn) => {                                  // 여섯 개씩. 하나가 실패하면 나머지도 멈춘 뒤에 알린다
      let i = 0, bad = null;
      await Promise.all(Array.from({ length: 6 }, async () => { while (!bad && i < list.length) try { await fn(list[i++]); } catch (e) { bad = e; } }));
      if (bad) throw bad;
    };
    for (let k = 0; k < 4; k++) {
      const rides = await names("/rides"), reps = await names("/reports"); let n = 0;
      if (!k) for (const id of [...(await store.list()).map(m => m.id), ...Object.keys(this.dead)].map(enc)) if (!rides.includes(id)) rides.push(id);
      const all = rides.length + reps.length; if (!all) return;
      const did = () => { this.erasing = `계정을 지우고 있어요 · ${++n}/${all}`; this.render(); };
      await each(rides, async id => { await each(await names(`/rides/${id}/parts`), x => this.api(`/rides/${id}/parts/${x}`, DEL)); await this.api(`/rides/${id}`, DEL); did(); });
      await each(reps, async id => { await this.api(`/reports/${id}`, DEL); did(); });
    }
    throw new Error("not-empty");
  },
  /** 계정이 없어진 뒤 이 기기에 남은 로그인·동기화 정보 지우기 */
  erased() {
    fbauth.user = null; this.erasing = ""; this.state = ""; this.on = false;
    for (const [k, v] of [["sync.half", "0"], ["sync.out", "1"], ["sync.who", ""], ["sync.dead", "{}"], ["sync.last", "0"], ["rep.q", "[]"], ["rep.sweep", "0"]]) prefs.set(k, v);
    this.render();
  },
  /** '지금 맞추기' */
  async now() {
    if (!this.on) return;
    if (!fbauth.user) { this.setState("need"); toast("다시 로그인해 주세요."); return; }
    this.run();
  },

  /* ───── 기록 저장소에서 부르는 곳 ───── */
  touched(id, deleted) {
    if (deleted) { const d = this.dead; d[id] = Date.now(); this.dead = d; }
    if (this.live) this.soon(1500);
  },
  soon(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms); },

  /* ───── Firestore (REST) ───── */
  url(path) { return `https://firestore.googleapis.com/v1/projects/${fbauth.cfg.projectId}/databases/(default)/documents/users/${fbauth.user.uid}${path}`; },
  async api(path, opt, retry = true) {
    if (!fbauth.user) { const e = new Error("auth"); e.auth = true; throw e; }
    if (this.erasing && this.busy) throw new Error("erasing");          // 계정을 지우는 중: 하던 맞추기를 멈춘다
    const tok = await fbauth.idToken(!retry);
    if (!tok) { const e = new Error("auth"); e.auth = true; throw e; }
    opt = opt || {};
    const ac = this.noAc ? null : await Promise.race([fbauth.appToken(), new Promise(res => setTimeout(() => res(null), 5000))]);
    const go = h => fetch(this.url(path), Object.assign({}, opt, { headers: Object.assign({ "Content-Type": "application/json" }, opt.headers || {}, { Authorization: "Bearer " + tok }, h) }));
    let r;
    try { r = await go(ac ? { "X-Firebase-AppCheck": ac } : {}); }
    catch (e) { if (!ac) throw e; this.noAc = true; r = await go({}); }   // 헤더 때문에 요청이 막히면(CORS) 토큰 없이 다시
    if (r.status === 401) { if (retry) return this.api(path, opt, false); const e = new Error("auth"); e.auth = true; throw e; }
    if (!r.ok && r.status !== 404) throw new Error("firestore " + r.status);
    return r;
  },
  fields(o) { const f = {}; for (const k of Object.keys(o)) f[k] = { stringValue: String(o[k]) }; return f; },
  plain(f) { const o = {}; for (const k of Object.keys(f || {})) o[k] = f[k].stringValue != null ? f[k].stringValue : f[k].integerValue != null ? f[k].integerValue : ""; return o; },
  async listRemote() {
    const files = []; let pt = "";
    do {
      const r = await (await this.api(`/rides?pageSize=300${pt ? "&pageToken=" + encodeURIComponent(pt) : ""}`)).json();
      for (const d of r.documents || []) files.push({ id: d.name.split("/").pop(), appProperties: this.plain(d.fields) });
      pt = r.nextPageToken || "";
    } while (pt);
    return files;
  },
  async getMeta(id) { const r = await this.api(`/rides/${id}`); return r.status === 404 ? null : this.plain((await r.json()).fields); },
  props(rec, del) {
    return { rid: rec.id, upd: String(rec.updatedAt || 0), del: String(del || 0), key: rec.srcKey || "",
      nm: (rec.name || "").slice(0, 30), st: String(rec.startedAt || 0) };
  },
  async upload(rec) {
    const id = rec.id, { s, z } = await zipText(packRec(rec));
    const n = Math.max(1, Math.ceil(s.length / this.CH));
    let old = 0, m; try { m = await this.getMeta(id); old = m ? +m.n || 0 : 0; } catch (e) { /* 새 기록 */ }
    if (m === null)                                                    // 처음 올리는 기록: 빈 요약(rid 없음)을 먼저 둔다. 올리다 끊겨도 조각을 찾아 지울 수 있게 (요약 없는 조각은 목록에 나오지 않는다)
      await this.api(`/rides/${id}`, { method: "PATCH", body: JSON.stringify({ fields: this.fields({ rid: "", upd: Date.now() }) }) });
    for (let k = 0; k < n; k++)                                        // 본문 조각을 먼저, 요약은 맨 마지막에 (요약이 있으면 본문이 다 올라간 것)
      await this.api(`/rides/${id}/parts/${k}`, { method: "PATCH", body: JSON.stringify({ fields: this.fields({ s: s.slice(k * this.CH, (k + 1) * this.CH) }) }) });
    await this.api(`/rides/${id}`, { method: "PATCH", body: JSON.stringify({ fields: this.fields(Object.assign(this.props(rec), { n, z: z ? 1 : 0 })) }) });
    for (let k = n; k < old; k++) await this.api(`/rides/${id}/parts/${k}`, { method: "DELETE" });
    return id;
  },
  /** 지운 표시를 없앤다. when: 그때 지운 것일 때만 (그 사이 다시 지웠으면 남긴다) */
  undead(rid, when) { const d = this.dead; if (d[rid] && (when == null || d[rid] === when)) { delete d[rid]; this.dead = d; } },
  /** keep: 받는 사이에 이 기기에서 지웠으면 저장하지 않는다 */
  async pull(id, keep) {
    const m = await this.getMeta(id); if (!m) throw new Error("missing");
    const n = +m.n || 1, parts = [];
    for (let k = 0; k < n; k++) parts.push(this.plain((await (await this.api(`/rides/${id}/parts/${k}`)).json()).fields).s || "");
    const rec = unpackRec(await unzipText(parts.join(""), m.z === "1"));
    if (!(keep && this.dead[rec.id])) await store.put(rec, { quiet: true });
    return rec;
  },
  patchMeta(id, p) {
    const mask = Object.keys(p).map(k => "updateMask.fieldPaths=" + encodeURIComponent(k)).join("&");
    return this.api(`/rides/${id}?${mask}`, { method: "PATCH", body: JSON.stringify({ fields: this.fields(p) }) });
  },
  async drop(id) {
    try {
      const r = await (await this.api(`/rides/${id}/parts?pageSize=300`)).json();
      for (const d of r.documents || []) await this.api(`/rides/${id}/parts/${d.name.split("/").pop()}`, { method: "DELETE" });
    } catch (e) { /* 조각이 없으면 넘어간다 */ }
    return this.api(`/rides/${id}`, { method: "DELETE" });
  },

  /* ───── 맞추기 ───── */
  async run() {
    if (!this.on || !fbauth.ready || this.erasing || this.half) return;
    if (this.busy) { this.again = true; return; }
    if (!navigator.onLine) { this.setState("offline"); return; }
    if (!fbauth.user) { this.setState("need"); return; }
    this.busy = true; this.setState("busy"); report.flush();
    let changed = false;
    try {
      const now = Date.now();                                   // 지운 표시(this.dead)는 그때그때 다시 읽는다: 맞추는 사이에 지운 기록이 되살아나지 않게 (2026-12-27)
      const R = new Map();
      for (const f of await this.listRemote()) {
        const p = f.appProperties || {};
        if (p.rid) R.set(p.rid, { id: f.id, upd: +p.upd || 0, del: +p.del || 0, key: p.key || "" });
        else if (now - (+p.upd || 0) > 864e5) await this.drop(f.id);   // 올리다 끊긴 지 하루가 지난 빈 요약과 조각
      }
      const metas = await store.list();
      const L = new Map(metas.map(m => [m.id, m]));
      // 맞춘 적 있는 기록이 서버에 없다: 다른 기기에서 계정을 지웠을 수 있다. 로그인은 최대 1시간 더 살아 있어 그대로 두면 기록을 다시 올리게 되므로, 계정이 있는지 먼저 묻는다
      if (metas.some(m => !R.has(m.id) && !this.dead[m.id] && (m.updatedAt || 0) < this.last) && !(await fbauth.idToken(true))) { const e = new Error("auth"); e.auth = true; throw e; }
      // 같은 파일(이름+용량)이면 id가 가장 작은 기록만 남긴다 — 두 기기가 같은 답을 내도록
      const owner = new Map();
      const vote = (key, rid) => { if (key && (!owner.has(key) || rid < owner.get(key))) owner.set(key, rid); };
      for (const [rid, f] of R) if (!f.del && !this.dead[rid]) vote(f.key, rid);
      for (const m of metas) if (!this.dead[m.id]) vote(m.srcKey, m.id);
      const dupe = (key, rid) => !!key && owner.get(key) !== rid;

      for (const [rid, f] of R) {
        const m = L.get(rid);
        if (f.del) {                                            // 지운 기록 (어느 기기에서든)
          this.undead(rid);                                     // 서버에 이미 반영됨
          if (now - f.del > this.KEEP) await this.drop(f.id);
          else if (m) { await store.del(rid, { quiet: true }); changed = true; }
          continue;
        }
        const when = this.dead[rid];
        if (when) {                                             // 이 기기에서 지움
          if (f.upd > when) { this.undead(rid, when); await this.pull(f.id, true); changed = true; continue; }   // 그 뒤 다른 기기에서 되살림·고침 → 살린다
          await this.patchMeta(f.id, { del: String(when) }); this.undead(rid, when); continue;
        }
        if (dupe(f.key, rid)) { await this.drop(f.id); if (m) { await store.del(rid, { quiet: true }); changed = true; } continue; }
        if (!m) { await this.pull(f.id, true); changed = true; continue; }                          // 다른 기기의 새 기록
        const lu = m.updatedAt || 0;
        if (f.upd > lu) { await this.pull(f.id, true); changed = true; }
        else if (lu > f.upd) { const rec = await store.get(rid); if (rec) await this.upload(rec); }
      }
      for (const m of metas) {                                  // 이 기기에만 있는 기록
        if (R.has(m.id) || this.dead[m.id]) continue;
        if (dupe(m.srcKey, m.id)) { await store.del(m.id, { quiet: true }); changed = true; continue; }
        const rec = await store.get(m.id); if (rec) await this.upload(rec);
      }
      const dead = this.dead;
      for (const k of Object.keys(dead)) if (now - dead[k] > this.KEEP) delete dead[k];
      this.dead = dead;
      prefs.set("sync.last", String(Date.now()));
      this.setState("ok"); report.sweep();
    } catch (e) {
      this.setState(e && e.auth ? "need" : navigator.onLine ? "err" : "offline");
    } finally {
      this.busy = false;
      if (changed) { try { await records.render(); } catch (e) { /* 무시 */ } }
      if (this.again) { this.again = false; this.soon(500); }
    }
  },

  /* ───── 지운 기록 (30일) ───── */
  async trash() {
    if (!fbauth.user) { toast("먼저 로그인해 주세요."); return; }
    let list = [];
    try {
      const now = Date.now();
      list = (await this.listRemote()).map(f => ({ id: f.id, p: f.appProperties || {} }))
        .filter(x => +x.p.del && now - +x.p.del <= this.KEEP).sort((a, b) => +b.p.del - +a.p.del);
    } catch (e) { toast("지운 기록을 불러오지 못했어요."); return; }
    const row = x => {
      const left = Math.max(1, Math.ceil((this.KEEP - (Date.now() - +x.p.del)) / 864e5));
      const nm = x.p.nm || fmtDate(+x.p.st || 0);
      return `<div class="trash-row"><div class="t"><b>${esc(nm)}</b><span>${left}일 뒤 완전히 지워져요</span></div><button class="pill-btn" data-fid="${esc(x.id)}">되살리기</button></div>`;
    };
    dialog(`<h3>지운 기록</h3><p>지운 기록은 30일 동안 서버에 남아 있어요.</p>
      <div class="trash-list">${list.length ? list.map(row).join("") : `<p class="empty">지운 기록이 없어요.</p>`}</div>
      <div class="acts"><button class="solid" id="tOk">닫기</button></div>`, (b, close) => {
      b.querySelector("#tOk").onclick = close;
      b.querySelectorAll("[data-fid]").forEach(btn => btn.onclick = async () => {
        btn.disabled = true;
        try {
          const rec = await this.pull(btn.dataset.fid);
          rec.updatedAt = Date.now(); await store.put(rec, { quiet: true });
          await this.upload(rec);                                  // del 0 + 새 수정 시각
          this.undead(rec.id);
          btn.closest(".trash-row").remove(); await records.render(); toast("기록을 되살렸어요.");
        } catch (e) { btn.disabled = false; toast("되살리지 못했어요."); }
      });
    });
  },

  /* ───── 화면 ───── */
  setState(s) { this.state = s; this.render(); },
  render() {
    const card = $("#syncCard"); if (!card) return;
    if (window.ELM_BETA) { card.hidden = true; return; }                  // 베타판: 로그인 없음
    const desc = $("#syncDesc"), login = $("#syncLogin"), acts = $("#syncActs"), icons = $("#syncIcons");   // 동기화 상태는 설정에서만 보여 준다 (2026-11-25)
    const live = this.live;
    icons.hidden = !live || !!this.erasing || this.half;
    $("#syncNow").classList.toggle("spin", this.state === "busy");      // 동기화 중: 새로 고침 아이콘이 돈다
    const t = this.last ? fmtClock(this.last) : "";
    if (!fbauth.ready) { desc.textContent = "준비 중이에요. Firebase 설정을 넣으면 로그인할 수 있어요."; login.hidden = true; acts.hidden = true; }
    else if (this.checking) { desc.textContent = "로그인 상태를 확인하고 있어요..."; login.hidden = true; acts.hidden = true; }
    else if (!live) {
      desc.textContent = this.on ? "로그인이 풀렸어요. 다시 로그인하면 기록을 이어서 동기화해요." : "로그인하면 태블릿과 휴대폰의 기록을 내 계정으로 동기화해요.";
      login.hidden = false; acts.hidden = true;
      const ap = $("#syncApple"); if (ap) ap.hidden = false;
    }
    else {
      const who = prefs.get("sync.who", "") || fbauth.user.email || fbauth.user.name;
      const st = this.state === "busy" ? "동기화 중..."
        : this.state === "err" ? "동기화하지 못했어요. 새로 고침을 눌러 주세요"
        : this.state === "offline" ? "신호가 돌아오면 동기화해요"
        : this.state === "need" ? "다시 로그인해 주세요"
        : t ? `${t}에 동기화됨` : "로그인됨";
      desc.textContent = this.erasing || (this.half ? "계정 삭제가 끝나지 않았어요. 다시 눌러 주세요." : `${who ? who + " · " : ""}${st}`);
      login.hidden = true; acts.hidden = !!this.erasing;
    }
  },
};

/** 글자 ↔ 압축 + base64 (CompressionStream이 없는 오래된 웹뷰는 압축 없이) */
function bytesB64(u) { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function b64Bytes(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
async function zipText(text) {
  if (typeof CompressionStream === "undefined") return { s: bytesB64(new TextEncoder().encode(text)), z: 0 };
  const buf = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  return { s: bytesB64(buf), z: 1 };
}
async function unzipText(b64, z) {
  const u = b64Bytes(b64);
  if (!z) return new TextDecoder().decode(u);
  if (typeof DecompressionStream === "undefined") throw new Error("no-gunzip");
  return new TextDecoder().decode(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

/* 기록 ↔ 글자: 숫자 배열(Float32Array 등)은 base64로 담아 크기와 정밀도를 지킨다 */
function packRec(rec) {
  const o = {};
  for (const k of Object.keys(rec)) {
    const v = rec[k];
    if (ArrayBuffer.isView(v)) {
      const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); let s = "";
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      o[k] = { $t: v.constructor.name, b64: btoa(s) };
    } else o[k] = v;
  }
  return JSON.stringify(o);
}
function unpackRec(text) {
  const o = JSON.parse(text);
  const T = { Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array, Uint16Array };
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v && typeof v === "object" && v.$t && typeof v.b64 === "string" && T[v.$t]) {
      const s = atob(v.b64), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      o[k] = new T[v.$t](u.buffer);
    }
  }
  return o;
}
/** 가져온 파일의 지문: 이름 + 용량 (둘 다 같아야 같은 파일) */
async function fileKey(name, size) {
  const s = `${name}|${size}`;
  try {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
    return [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, "0")).join("");
  } catch (e) { return encodeURIComponent(s).slice(0, 100); }
}
function fmtClock(t) {   // 오늘이면 "16:50", 아니면 "11/24 16:50"
  const d = new Date(t), n = new Date(), p = x => String(x).padStart(2, "0"), hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return d.toDateString() === n.toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
