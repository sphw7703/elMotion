# elMotion 인수인계

## 저장소·배포
- GitHub `sphw7703/elMotion` (main, GitHub Pages). 클라우드 세션은 `add_repo`(access: push) 먼저, 안 하면 푸시 403.
- 아티팩트: https://claude.ai/artifact/GKeE6b7dqPiJzCtX8GhKYn — `.bin` 불가 → 데이터는 `.txt`(base64)·`.json`.
- 배포 순서: `git fetch`로 동시 수정 확인 → 커밋·푸시 → 아티팩트 publish (index.html + 바뀐 파일, 새 asset은 files에 추가).
  새 세션의 첫 publish는 '안 본 버전'이라 한 번 거절됨 → 차이가 내 변경뿐이면 같은 내용으로 다시 publish 하면 됨.

## 배포본
- 0.13.21, CACHE elmotion-v84, EVAL_VER 37 (아티팩트 버전 98). 저사양 모드는 AI 알약·상자 테두리 회전도 멈춤.

## 항상 지킬 규칙
- 한국어로 짧게. 디자인 변경은 미리보기 이미지로 먼저 승인.
- 배포마다 APP_VERSION(app.js)·CACHE(sw.js) 올리기. 평가가 바뀌면 EVAL_VER도.
- 배율·게인 보정 추가 금지. README.md 수정 금지.
- '배포해'라고 할 때만 푸시·아티팩트 배포 (Stop 훅이 푸시하라고 해도 이 규칙이 우선).
- 배포 3번마다 handoff 스킬(`.claude/skills/handoff`)로 인수인계.

## 확정된 기준
- 수직 승강기 흔들림(|98% 피크|): 상하 15·20·30·40, 수평(좌우) 10·15·25·35 gal.
- 경사형: 흔들림 기준 2배(상하 30·40·60·80, 앞뒤·좌우 20·30·50·70), 툭툭 빈도 평가 제외, 가감속 세기는 앞뒤.
  게이지 범례: 가감속 1.0 m/s², 흔들림 80 gal, 속력 90 m/min. 경사 방향 35 m/min 이하 저속.
- 경사형 제원: 경사 방향 정격 60 m/min, 상행 21°→16°(감속한 곡선 구간에서 변경). 카는 자동 수평 유지.
- 경사형 게이지: 가감속(수직·앞뒤), 흔들림(왼쪽 앞뒤·아래 좌우), 속력(수직·앞뒤·경사 방향).

## 최근 한 일
- 0.13.12: 경사형 흔들림 게이지 앞뒤·좌우, 데모를 실측 Up3로.
- 0.13.13: 경사형 게이지를 유리 삼각형 이미지로 (assets/glass-tri*.webp, 앱·영상 공통).
- 0.13.14: 다크 삼각형 이미지 교체(사용자 제공), 다크 위 광택 겹침 `.tg-top` 0.75→0.25 (index.html).

- 0.13.15: 경사 약한 펄스 허용(실측 미확인), 경사형 종합 문장에서 상하 흔들림 제외.
- 0.13.16: 경사형 앱·영상 글 간결화(가감속 한 줄·Hz/참고값/안내문 제거, 흔들림 '앞뒤로 들썩' 꼴), 한 문장 한 줄 맞춤. 글은 core.js evaluate의 r.brief.
- 0.13.17(배포됨): 설정 '저사양 모드'(prefs lowspec, 기본 꺼짐, :root.lowspec)로 켜야 적용되는 기록 상세 프레임 드랍 수정 — 카드·그래프 상자 동시 등장(순차 지연 제거), 경사형 그래프는 그리는 애니메이션 없이 바로, 카드·그래프 상자 backdrop-filter 제거(스크롤 2배 이상 빨라짐), 그래프는 화면 근처에 올 때 한 프레임에 하나씩 그림(Chart lazy+enqueue). 영상은 그대로. AI 상자 장식 회전은 저사양 모드에서 멈춤(0.13.21), 꺼 둔 상태에서는 그대로.

- 0.14.8~0.15.4 (2026-12-01, 미배포·아티팩트 테스트만): 성능 5단계(최소 평면 디자인·낮음 애니 끔·보통·높음·극한) + glass-lite(블렌드 모드 제거) + 보통 전용 glass-bare(물 마스크→clip-path, 삼각형은 TRI_SIL 윤곽, 물 농도 .68). 측정 중 '자세히' 전환 시 tick 죽던 오류 수정(ctl.live에 vibF가 없던 게 원인, 0.14.3부터: live에 vibF 추가·push). 보통 이하는 목록 펜 아이콘 pop 제거, 보통은 기록 상세 구슬·삼각형·큐브(c.fill) 물 차오름만 허용(낮음 제외). CACHE v107.·푸시·기록 문서는 "배포해" 때.
- 0.15.5 (2026-12-01, 미배포): 경사형 간단히 게이지 최소 96px(fitOne min, 이전 76)·머리글 경사/거리 글 뺌(inclHead brief). 최적화: 상시 60Hz 루프 제거(ctl.dirty setter가 필요할 때만 rAF), CubeTick은 극한만, 큐브 띠 극한 96·그 밖 1개, stagger 배치 계산 1번, scrolling 클래스는 극한만, 대기 화면 글이 그대로면 위치 재측정 안 함, cssVar 캐시(:root 속성 바뀌면 비움). CACHE v108. 커밋·푸시·기록 문서는 "배포해" 때.
- 0.15.6 (2026-12-01, 미배포): 기록 목록 경사형 삼각형 70→56px(구슬과 같게, 글자도 비례 축소·기록 안은 그대로). 간단히→자세히 쓸기: 아래로 더 내릴 게 남아 있으면 살짝 쓸기는 스크롤만, 필요 거리=min(남은 거리+70, 230)px 이상 쓸어야 전환(vswipe). CACHE v109.
- 0.15.7 (2026-12-01, 미배포): 낮음↔보통 배경 흐림(backdrop-filter) 맞바꿈(낮음=전부 끔 :root.perf2 *, 보통=카드 일부만 끔·lowspec 규칙). 성능 모드 바꿀 때 뜨던 토스트 삭제. 높음에도 큐브 물결 모양(마루·골 색, CUBE.FROZEN=3.4로 멈춘 채 띠 96개; 움직임은 극한만). CACHE v110.
- 0.15.8 (2026-12-01, 미배포): 물 차오름 재정리 — 최소·낮음은 찬 상태로 바로(flat에 water transition none, lowSpec.water()=n>=3, 큐브 fill 예외 삭제), 보통·높음·극한은 어디서나 차오름(perf3 transition none·상세 전용 규칙 삭제). 물결 일렁임(.w1/.wl)은 극한만(원래 그랬음). CACHE v111.

## 남은 일
(1·4번은 0.13.15로 배포됨. 1번은 Up1·Up4·Down3·Down4 CSV가 없어 실측 확인 못 함 — 합성 데이터로만 확인. W_SEC 2.0이 합성 약한 펄스(1.7~1.9초)엔 길어서 실측에서 안 잡히면 1.5로 낮출 것)
1. 경사 각도 변화 감지 완화: "속도 변화 ≥0.02, 길이 ≥2초, 성분 비율 ≥0.88"이면 약한 펄스도 받기 (Up1 20°→18°). Up4·Down3·Down4 실측으로 확인 후 반영 + EVAL_VER.
2. 하행·정지 직전 펄스 오류(곡선 구간 오염) → 앞뒤 가감속(fa)에서 곡선 구간 빼기 검토.
3. 비정상 기록(최고 속력 13705.7 m/min, 가감속 7.95 m/s²) 원인 — 그 CSV 받아 `inclineSpeed` 폭주 확인.
5. 실제 휴대폰에서 경사형 측정·영상(mp4) 확인.
6. 이동거리: Up3 46 m vs 예전 분석 56 m → 현장 운행 길이 확인. 실시간 추정이 펄스 동안 튐.

## 작업 팁
- 성능 측정: Playwright(headless Chrome)+CDP CPU 4배 감속, detail.open(rec)→setDetail(true) 뒤 rAF 간격·스크롤 측정 (rec는 demo-incline.txt 또는 업로드 CSV).
- 미리보기: elMotion 폴더에서 `python3 -m http.server` + Playwright. 경사형 게이지는 `ctl.startDemo(true)` 후 `.tri-svg` 나올 때까지 대기(약 10초). 다크: localStorage `elmotion.theme`=`dark`.
- 전역: `Core`, `ctl`, `detail`, `store`, `records`, `videoMaker`, `analysisOf`.
- CSV → 화면: `Core.importCsv(text)` → `detail.open(rec,"records")`. 영상 한 장면: `videoMaker.make(rec,null,null,초)`.
- node 분석: `const r=Core.importCsv(text); Core.analyze(r.vert,r.lat,r.rate,r.segs,r.lon)`.
- 데모 `assets/demo-incline.txt`: base64 Int16 [상하, 전후, 좌우] × 0.001 m/s², 60 Hz.

- 0.13.21: 성능 모드 3단계(설정 세그먼트: 끔/중사양/저사양). 중사양("2")=기존 저사양+AI 회전 유지, 저사양("1")=중사양+모든 CSS 애니메이션·전환·차트 등장 끔(`:root.lowspec-none`). prefs `lowspec` 값 0/1/2.

- 0.13.20: 측정 중 자세히 화면 빈 오류 수정(home.build에서 정의 안 된 LOW 참조). 교훈: 전역 치환 후 모든 스코프 확인.
- 0.13.21: 화면 종류 4가지(uiMode: phone/wide/fold/flip, :root 클래스 wide·ui-fold·ui-flip). 플립 커버=위아래 쪽 이동(vpager)·하단 바 오른쪽·왼쪽 쓸기로 자세히(hswipe, 가로 쪽 .fl-strip, 끝에서 다시 왼쪽이면 간단히). 폴드 커버=큰 게이지·카드 아래 문장·2열 지표. 성능 모드 설명 문구 삭제.

- 0.13.22/v85 (미배포): 기록 탭 전환 때마다 records.render()가 목록을 통째로 다시 그려 삼각형 게이지 SVG 이미지가 다시 로드되며 깜빡임 → draw()에서 게이지 id(tm/tg/gw/s/m+번호)를 뺀 내용이 같으면 다시 그리지 않음. glass-tri/sil preload 추가.
- 0.13.22 추가: 플립에서 다른 탭→홈 전환 시 대기 문구가 페이지 이동 중 좌표로 계산돼 화면 밖(-426px)으로 1.5초간 밀리던 문제 → centerCaption이 #pHome 윗단 기준으로 계산.
- 0.13.23/v86 (미배포): 화면 종류(일반/태블릿/폴더블/플립) 전환 효과. heal.run→View Transition(교차 페이드), 미지원 시 .app.ui-swap(페이드+확대+블러). 저사양(none)과 reduced-motion은 즉시 전환.
- 0.13.24: 운행 거리 카드의 '건물 약 N층 높이'를 층당 2.55 m, 소수점은 올림으로 (app.js·render.js, 38.2 m → 15층). 0.0 초과면 최소 1층.
- 0.14.0 (미배포, 확인 대기): 흔들림 평가 3축(상하 Wk·앞뒤/좌우 Wd, ISO 8041 가중) 인접 p-p A95(texture().pp95/ppMax), 기준 10·15·20·25 gal(경사형 2배), EVAL_VER 38. 일반 기록도 lon 있으면 m.vibF.
  흔들림 게이지 → CubeGauge(app.js, assets/glass-cube(-dark).webp, 코랄 물, 흰 글자 윗면 상하·왼쪽 면 앞뒤·오른쪽 면 좌우). 기록 상세·측정 중·경사형·영상(render.js cubeGauge) 적용, 기록 목록 미리보기는 그대로.
  기록 상세: 게이지 제목 200%, 회색 작은 글 삭제, '~고' 뒤 줄바꿈(brk). 영상은 큐브 관련만.
- 0.14.3 (미배포, 확인 대기, CACHE v95): 큐브 물 찰랑임(CUBE.water(h,t,k), 세기 .075·수위 변화 여운 최대 .06, CubeTick 33ms, 성능 중·저사양은 정지, 영상도 t 사용), 물 색 = 좌우 구슬 장밋빛(#BBA3B8/#94657F/#8A3A5A; index.html .cube, render.js), 'gal' 은 좌우 숫자 오른쪽 아래, 측정 중 흔들림 게이지 갱신 LIVE_MS.lat=1000/8, 자세히 모드에 일반 기록 앞뒤 흔들림 카드·그래프(SERIES vibF, m.vibF 있을 때만; 카드 10장이면 .m6 --n, 세로 마지막 1장은 전체 폭).
- 0.14.4 (미배포, 시안 확인 대기, CACHE v96): 큐브 수면 = 잔물결 높이장 CUBE.surf(h,t,m,n)(띠 N개, tone()으로 마루 밝게·골 어둡게, 수면 둘레 얇은 선 rgba(255,255,255,.5)). 띠 개수 CUBE.strips(): 저사양 24(애니메이션 없음)·중사양 48·고사양(끔) 96, 영상은 항상 96. 찰랑임 정지는 lowSpec.none()일 때만. 물결 한 주기(마루·골 1개), AR .024·TA .03, gal 끝은 CUBE.GAL_END(34.1) 안쪽으로 제한.
- 0.14.5 (미배포, CACHE v97): 큐브 찰랑임 속도 4배 느리게 (CUBE.SLOW=4, surf()에서 t/=SLOW; 앱·영상 공통).
- 0.14.6/v98 (푸시 완료): ① '4:3비율 폴더블 UI'(:root.ui-f43, 가로·비율 1.5 이하): 간단히=wide, 자세히가 보이는 동안만 phone 배치(dvOn·relay(), home.render/detail.setDetail/showSheet/hideSheet에서 호출). ② 폭>520 세로 화면(폴드 Ultra 펼침): .app max-width 해제, .page 좌우 패딩으로 520 기둥 가운데(쪽 넘김이 기둥 가장자리에서 잘리던 것). ③ installer.orient: 플립 커버(거의 정사각·긴 변≤640)면 세로 고정 안 함·unlock(커버에서 실행 안 되던 원인 추정, 실기기 확인 필요). 테스트: /tmp/fx2.py(f8wide ultra), fx3.py.
- 0.14.6 추가: uiMode fold 기준 가로세로비 2.35→2.25 (폴드 7·8 커버 411x960=2.336 포함, 상황 5). 상황 6·11(960x411 가로)은 가로배치(wide)/세로배치(phone) 두 시안 비교 중 — 세로배치는 측정 중 게이지가 잘림.
- 0.14.6 추가: 낮은 가로 화면(wide, 높이≤560, 상황 6·11)은 측정 중 버튼 줄을 탭 바 가운데 원 기준 좌(자세히)/우(리셋·일시정지·즉시 정지) 분리. renderActions에 <span class="act-grp"> 묶음(display:contents) 추가.
- 0.14.7/v99: 기록 열람 숫자 연출. numFx(app.js): 고사양=0→값 rAF 카운트업(0.25초 뒤·1.2초·easeOutCubic, 모든 숫자 동시, 끝 값 폭으로 min-width 고정), 중사양=.nrise(아래→위 페이드, translate 속성), 저사양=없음. 대상: 구슬·큐브·삼각형 게이지, 지표 카드(.cn/.v2 b). 영상(render.js)은 고사양 연출(cnt(), 게이지 0.5~2.0초·카드 cardsIn+.15~+1.35초, tNum으로 모션 블러 4장 값 고정). 테스트: /tmp/nf/run.py, vid.py.
- 0.15.9/v113 (배포, EVAL_VER 39): ①속력 오차: 정지 판정에 '문 열림' 규칙(P.DOOR_RATIO .4·DOOR_GAL 3·CALM_GAL 1.5·DOOR_CALM_SEC 4·VIB_TAU .4, RideAnalyzer.door/stopAfter) — 조용한 중 속력이 최고의 40% 미만인데 세 축 흔들림 제곱평균이 잔잔(1.5 gal 미만)했다가 3 gal 이상으로 거세지면 정지. 감속 끝 잔여 속력이 25% 문턱을 넘어 정지를 못 알아보고 다음 운행이 한 덩어리로 합쳐지던 문제(13:48 기록, 정적 최장 8.7초라 시간 규칙은 불가). door는 다음 샘플의 stopNext와 맞추려 push 끝에서 갱신. phases(…, merge): 착상 직전 작은 흔들림이 마지막 감속으로 잡히면 앞 2초 안의 2.5배 큰 감속 덩어리 시작(최고값 15% 문턱)으로 거슬러 올라감, 보통 방식이 안 될 때만·멈춘 뒤 영점이 출발 전과 0.04 안일 때만(tryTrip). 한쪽 방향만 정속으로 못 쟀으면 그 방향은 곡선 최고값(6 m/min 초과일 때). 업로드 CSV 59개 회귀: 53개 동일, 6개 개선. ②출발 거칠기: 구간 앞 0.6→1.5초, p-p→절댓값 최대(peakIn), 기준 [20,40,60,90]→[15,30,45,67.5] (25%만 낮춤). 13:51 기록 21.9→48.8 gal, 좋음→나쁨.
- 0.15.10/v114 (미배포): 간단히→자세히→간단히 뒤 화면이 위아래로 늘어진 채 굳는 버그. 추정 원인=바닥에서 위로 쓸 때 오버스크롤(늘어남) 효과 중 내용 교체(브라우저 실행이 권한 거부돼 재현 못 함). 고침: unstick(el)(overflow 두 프레임 잠금 후 scrollTop 0), detail.setDetail·home 토글에 적용, .sheet-in overscroll-behavior-y contain→none.
- 0.16.0/v115 (미배포, 시안 확인 대기): ①안드로이드: package.json·capacitor.config.json(appId io.github.sphw7703.elmotion)·.github/workflows/android-apk.yml·tools/(prepare-www.sh, android-setup.sh, ANDROID-APK.md). isNative()로 CSV는 Filesystem+Share, SW 건너뜀. ②sync.js를 Firebase(fbauth: 웹 SDK 팝업/네이티브 플러그인) + Firestore REST(users/{uid}/rides, parts 70만자 조각, gzip)로 교체, gsync API 이름 유지. firebase-config.js는 빈 값(없으면 '준비 중'). 설정 카드에 #syncLogin(Google/Apple 버튼). 가짜 Firestore 2기기 시뮬(/tmp/synctest.js) 통과. ③튜토리얼(7장, 첫 실행 1회·건너뛰기·도움말 버튼) 시안만 보여 줌 — 승인 후 구현(help 객체 확장, prefs tut.seen).
- 0.16.1/v116 (미배포): 튜토리얼 구현(app.js help 객체 전면 개편). 17장·3구역(측정 6/기록 관리 5/설정 5)+마지막 '? 버튼' 장(s:-1). 위쪽 구역 버튼으로 선택, '다음'·가로 쓸기로 구역이 자동 전환(첫 실행). 첫 실행(prefs tut.seen != 1)에 900ms 뒤 자동으로 열리고 건너뛰기 버튼, 닫으면 seen=1(hideSheet). 평소엔 ? 버튼(btnHelp)만. 그림은 scr()/ball()/ring() 등 SVG 헬퍼. 렌더링(영상) 기능은 설명 제외. 브라우저 실행 불가라 node로 build()·SVG 유효성만 확인, rsvg로 그림 렌더 확인.

## 0.16.2~0.16.5 (2026-12-02)
- 0.16.2 setup-node npm 캐시 옵션 삭제 / 0.16.3 Firebase 설정값 적용 / 0.16.4 아이콘 스크립트 보강·setup-java v5: APK 빌드 성공, 설치까지 확인.
- 0.16.5 (bf5e6b2): 로그인 버튼 nowrap, 앱에서 1.5초 안 취소는 오류 이유 토스트(9초). Google 로그인 무응답 원인은 기기에서 이유 문구 확인 필요(SHA-1·google-services.json 의심).
- 다음: 새 APK 설치 → Google 버튼 → 이유 문구 확인. 애플 로그인은 보류.
- 0.16.6 (94810ce): 앱 로그인 취소·무응답 이유 표시. 확인: 패키지·SHA-1·Google 사용 설정 모두 정상, 15초 무응답 알림 확인됨.
- 0.16.7: 원인 = android/variables.gradle에 rgcfaIncludeGoogle=true, androidxCredentialsVersion='1.3.0' 없음 → tools/android-setup.sh에 추가(멱등). 다음: 새 APK 설치 후 Google 로그인 확인. 스크린샷 촬영은 Artifact 테스트 본, 폰 세로 하나(사용자 선택), JS는 claude.ai에서 막혀 클릭·스크린샷만.
- 0.16.8: 15초 무응답 지속(0.16.7 빌드 확인: variables.gradle 적용됨, SHA-1 일치). 플러그인 코드상 Credential Manager 경로는 자격 증명 종류가 다르면 대기 상태로 남음 → sync.js에서 signInWithGoogle({useCredentialManager:false}) 옛 방식으로. Play 앱 서명 SHA-1은 Play 배포 때만 필요. 다음: 새 APK에서 계정 선택 창·오류 문구 확인.
- 0.16.8 결과: google-services.json(type1+SHA-1, type3) 확인, 로그인 정상(2026-12-02).
- 0.16.9: AI 접근 차단. index.html에 noindex/noai 메타 + 자동화 탐지 스크립트(웹드라이버·헤드리스 UA 즉시 차단, 스크립트 클릭·정중앙 클릭·마우스 이동 없는 클릭 점수 3 이상이면 sessionStorage 표시 후 새로 고침 → 차단 화면; localhost·127.0.0.1(APK)는 건너뜀). robots.txt(AI 크롤러), LICENSE(All rights reserved), _headers, wrangler.jsonc(assets ./www), tools/build-web.sh. 저장소 비공개 + Cloudflare Workers 정적 배포로 이전 중(Firebase Hosting은 접음). 의심 클릭 경로는 실제 시험 못 함(위장 시험 거부됨). 다음: Cloudflare 빌드 명령을 `bash tools/build-web.sh`로 → 배포 성공 확인 → 도메인 연결·AI Crawl Control → Firebase 승인된 도메인 추가 → 저장소 비공개·Pages 끄기 → App Check.
- 웹 이전 완료(2026-12-02): 웹 = Cloudflare Workers 정적 배포 https://elmotion.madebyloen.workers.dev (빌드 `bash tools/build-web.sh`, 배포 `npx wrangler deploy`, main 푸시 때 자동 빌드). 저장소 비공개로 전환, GitHub Pages 내려감(sphw7703.github.io/elMotion 404). Cloudflare GitHub 앱에 elMotion 저장소 접근 추가함(비공개 빌드 확인됨). Firebase 승인된 도메인에 workers.dev 주소 추가, 웹 로그인 이상 없음. 남은 것: 내 도메인 연결 + AI Crawl Control, Firebase App Check, 태블릿 PWA는 새 주소로 재설치.
- 0.16.10 (2026-12-02): Firebase App Check 도입. 웹=Fraud Defense(reCAPTCHA Enterprise, 키 6Lcgi…IG_y, 허용 도메인 elmotion.madebyloen.workers.dev), Android=Play Integrity(PLAY_RECOGNIZED 해제). sync.api가 X-Firebase-AppCheck 헤더 첨부(실패 시 토큰 없이 재시도). 강제 적용은 새 APK 설치·지표 확인 뒤에만. 남은 일: Play Console↔Cloud 프로젝트 연결(사용자), APK 재빌드, 지표 확인. CACHE v123.
- 0.16.11 (2026-12-02): 측정 직후 열린 기록(detail.open from="home")은 nav.go(0)로 기록 목록 쪽을 먼저 쌓아서 뒤로가기 → 기록 목록(그다음 홈). CACHE v124. Play Console 연결은 불필요: 이 계정에 개발자 계정 없음, Play 밖 배포 앱은 연결 불가·불필요(하루 1만 건 제한). 남은 일: Firebase 앱 체크 Android 앱 설정에서 '기기 무결성' 확인, 새 APK 설치 후 지표 확인 → 강제 적용.
- 0.16.12 (2026-12-02, 미배포·아티팩트 테스트만): ①앱 뒤로가기: 웹은 정상(헤드리스로 확인), APK는 하드웨어 뒤로가기를 못 받아 종료 → @capacitor/app 추가 + nav.init에서 backButton 리스너(대화상자 먼저 닫기, stack>1이면 nav.back, 아니면 exitApp). 새 APK에서 실기기 확인 필요. ②시뮬레이션 영상(sim.js, 주인 모드 전용, 상세 머리글 #dSim 버튼): 저장 기록을 Core.RideAnalyzer·InclineDetector·AxisChannel로 측정 때처럼 다시 흘려 실시간 게이지 화면(간단히 3게이지, 경사형이면 감지 시점에 삼각형 전환 + 알림) 재현. 1920×1080 60fps 색+마스크, 5분 제한, 숫자 갱신 15/30/8Hz, 물 높이 1차 지연(구슬.37·큐브.3·삼각형.21초). render.js는 videoMaker.kit으로 그리기 도구만 내보냄. 시험: /tmp/bt/sim.js(장면 PNG), enc2.js(짧은 전체 인코딩) — playwright + page.route로 정적 서빙(로컬 서버 실행은 거부됨). 자세히(실시간 그래프) 화면은 재현 범위 밖. CACHE v125.
- 0.16.12~0.16.15 (2026-12-02, 배포): 0.16.12 앱 뒤로가기(@capacitor/app backButton)+시뮬레이션 영상(sim.js, 주인 모드 #dSim). 0.16.13 시뮬레이션 출력 1280×720·30fps(배치는 1920×1080 좌표를 SC=OW/LW 배로 줄여 그림, 비트레이트 6e6, H.264 3.1/4.0). 0.16.14 index.html의 자동화 접근 차단 스크립트 삭제(noindex/noai 메타·robots·LICENSE는 유지). 0.16.15 시뮬레이션에서 '측정 중' 알약 삭제(경사형은 경사 알약만 왼쪽 위 56,46). CACHE v128.
- 웹 호스팅 되돌림(2026-12-02): 저장소 공개 → GitHub Pages(main /root) 다시 켬 https://sphw7703.github.io/elMotion/ . reCAPTCHA 키(elMotion Web)에 허용 도메인 sphw7703.github.io 추가, Firebase 승인 도메인엔 이미 있음. Cloudflare Workers(elmotion.madebyloen.workers.dev)는 병행 중 — 새 주소 확인 뒤 정리(사용자 결정). 태블릿 PWA는 github.io로 재설치.
- 남은 일: 새 APK 설치 후 ①하드웨어 뒤로가기(기록→목록→홈) 실기기 확인 ②Firebase 앱 체크 Android '기기 무결성' 확인·지표 확인(강제 적용은 그 뒤에만, 지금은 모니터링 모드) ③시뮬레이션 영상 실기록 렌더 속도(5분 제한) ④경사 알약도 지울지 사용자 결정 ⑤'인증 기능 제거'를 자동화 차단으로 해석함 — App Check까지 뜻하는지 확인 필요.
