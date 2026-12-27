# elMotion 인수인계

## 저장소·배포
- GitHub `sphw7703/elMotion` (main, 공개, GitHub Pages https://sphw7703.github.io/elMotion/). 클라우드 세션은 `add_repo`(access: push) 먼저.
- 아티팩트 https://claude.ai/artifact/GKeE6b7dqPiJzCtX8GhKYn (`.bin` 불가 → `.txt`·`.json`).
- 배포: `git fetch`로 동시 수정 확인 → 커밋·푸시 → 아티팩트 publish(바뀐 파일) → 기록 문서·changelog 스킬 카드.
- APK: package.json version을 올려 푸시하면 GitHub Actions가 빌드, 릴리스 `apk-<버전>`에 첨부.
- Cloudflare Workers(elmotion.madebyloen.workers.dev) 병행 중(정리는 사용자 결정).

## 배포본
- **푸시된 것 0.19.16** (CACHE v195, EVAL_VER 49. 버그 13개 모두 고침):
  - 기록(1~3): ① 동기화 중 지운 기록이 되살아남(sync.js `undead`, `pull(id, keep)`, `this.dead`를 그때그때 읽음) ② 측정 중 뒤로 가기·앱 종료(뒤로 가기 확인 창 + `keepDraft`/`restoreDraft` 5초마다 임시 저장, 다시 열면 기록으로) ③ 센서가 1초 넘게 끊기면(`GAP_MS`) 일시정지하고 안내(`onGap`).
  - 4 약한 신호: sw.js. 첫 화면을 3초(`WAIT`) 안에 다 못 받으면 저장본으로 열고 그 창은 끝까지 저장본(`mode` "saved"). 첫 화면이 저장본과 다르면 새 버전("fresh")이라 나머지를 끝까지 기다림.
  - 5 수동 대기 '취소' 버튼(`renderActions` 키에 `ctl.state`, 가로는 가운데로) · 6 앱 뒤로 가기가 모든 창을 닫음 · 7 앱에서 여러 개 내보내기는 `saveNative(ids)`로 저장 위치를 한 번만 묻고 이름이 같으면 (2), (3).
  - 8 눕힌 휴대폰(2026-12-27 사용자 선택: 1안 아래 메뉴, **자세히만 2안**): `isLow()`(가로이고 높이 440 이하) → `:root.ui-low`. 자세히는 `isPaged()`(플립·눕힌 휴대폰)로 지표 10장 한 쪽 + 그래프 한 쪽씩. 측정 중 자세히도 같은 방식. CSS는 index.html '화면 문제 고침 (2026-12-27)' 묶음, 게이지 테마 제목은 themes.css '눕힌 휴대폰'.
  - 9 처음 안내 '다음' 버튼 · 10 글자 크기 130%까지(MainActivity.java `setTextZoom`, 여기서 컴파일 못 해 봄) · 11 폭 320 · 12 키보드가 떠도 배치 유지(`typing()`/`layW`) · 13 속력 그래프 최고값 = 카드 값(`o.top`).
  - 확인 못 한 것: 실제 휴대폰.
  - AI 평가는 실제 AI가 아니라 phrases.js 문장 모음(681개)에서 고르는 방식이라고 설명함. 2026-12-27 사용자 결정: 'AI 평가' 이름 유지(다시 묻지 않기).
- **푸시된 것 0.19.15** (CACHE v194, EVAL_VER 49): 영상의 AI 평가 카드가 위로 이동할 때 글자가 지워졌다 다시 뜨던 것 → 클로즈업도 최종 자리와 같은 줄바꿈(`aiLayout().cw`, `KH`), 글자 교차 전환 제거.
- **푸시된 것 0.19.14** (CACHE v193, EVAL_VER 49): HDR 영상의 SDR #FFFFFF를 1000 → 500니트로(`VG.HDR.GAIN = 500/203 - 1`, 2026-12-26 사용자 지정). 기본·자운·새벽별 영상·시뮬레이션.
- **푸시된 것 0.19.13** (CACHE v192, EVAL_VER 49): 0.19.12의 알약 `WHITE` .5가 글자·색을 바래게 한 버그 → 제거하고 `VG.HDR.SAT` 2.2(채도 올림, 최대 채널 1000니트, 어두운 글자는 제외). HDR 확인은 평균값 말고 되돌린 그림(scratchpad ai/p.js)으로.
- **푸시된 것 0.19.12** (CACHE v191, EVAL_VER 49): HDR 영상에서 SDR #FFFFFF = 1000니트(`VG.HDR.GAIN = 1000/203 - 1`, 2026-12-26 사용자 지정), AI 평가 알약은 `PILL` 1.4 + `WHITE` .5(카드만큼 밝게). 기본·자운·새벽별(L1·L2)만 HDR.
- **푸시된 것 0.19.11** (CACHE v190, EVAL_VER 49): 영상의 AI 평가 글자가 나타날 때 위로 튀던 버그(render.js 반투명 글자 `layered`가 textBaseline을 무시), HDR에서 AI 평가 알약을 밝게(`VG.HDR.PILL` 1.4, `toI420P10`의 5번째 인자).
- **기록 문서 번호**: 앱 0.18.46부터 문서에서는 0.19.01~0.19.09로 적음(0.19.09 = 앱 0.19.1). 앱 번호는 안 바꿈. 0.19.10부터 앱과 문서 번호가 같음(2026-12-26 사용자 결정).
- **푸시된 것 0.19.10** (CACHE v189, EVAL_VER 49): 시뮬레이션 영상 기본 테마의 가감속 숫자·단위를 흔들림과 같은 높이로. 그 앞은 0.19.1(CACHE v188, EVAL_VER 49; 0.18.53은 main 047b1e9). 0.18.53 다음 번호는 사용자가 0.19.1로 정함(0.18.54·0.19.0 없음). 아래 줄들은 0.18.21 무렵 기록이라 테마 이름 등은 옛것일 수 있음.
- **0.18.53에 들어간 것: 게이지 테마 개편** (2026-12-26)
  - 남은 테마 7종 `ORDER`: A4 조약돌 · G1 하늬서리 · G3 살얼음 · N3 샛노을 · L1 새벽별 · L2 자운 · D2 달무리. 물마루(A1)·볕뉘(A2)·길눈(A3)은 사용자 지시로 삭제(2026-12-26, 배포된 적 없음). 그 전에 N1·N2·D1·D3·D4도 사용자 요청으로 삭제. 지운 테마를 골라 둔 기기는 기본 테마로 돌아간다.
  - 대기 화면(과 도움말 '보세요.')의 엘리베이터 그림은 모든 테마가 원래 유리 그림(`assets/lift-*.webp`)을 쓴다. 테마별 엘리베이터 그림(`GT.lift`)은 사용자 요청으로 삭제(2026-12-26). 하단 메뉴 그림은 테마별 그대로.
  - A4는 표식이 또렷해 이웃 단계를 섞지 않음(`GT.SNAP`, 앱 `GTS.LVS` 96단계 · 영상 `TG.vg` 480칸). 두 줄 숫자 간격은 digits 옵션 `u2`.
  - 테마 디자인 아티팩트(가로·세로로 모두 보기 + 편집 + 값 복사·붙여넣기 + 제목 글꼴 34가지 + 숫자·단위 글꼴): https://claude.ai/artifact/9yerdcVuDDqVzoTo3FzHuM (slug 48b216fd-d683-434e-8deb-b3e0ad7a6ba4). `edits` 모음의 base r3 값까지 앱에 다 넣었음: 숫자·단위는 themes.js `TUNE`, 제목 자간 +.07em은 테마별 `--gt-ls`, 화면별 배치는 themes.css의 '화면별 배치' 묶음(일곱 테마 공통 한 벌, 지름 `--g`에 비례, 자리가 모자라면 `--air`로 여백부터 줄임. app.js `wideAir`·`dial`·`fitAir`·`fitTitles`). 지금 편집 바탕은 `base: "r4"`(r4 문서만 새로 고친 값): `ttl.font`·`ttl.ls`(모든 화면 공통), `w`(가로 1280×800)·`p`(세로 393×852)의 `c`·`c2`·`t` 배치 {ts,tx,ty,gs,gx,gy,gap}. `w.t.own`이 0이면 가로 경사형은 `w.c`를 따른다. 글꼴을 고르면 그 글꼴을 제목 글자만 담아 assets/fonts에 넣고 `--gt-tf`로 연결(모두 OFL 1.1, LICENSE-title-fonts.txt에 추가). 앱에 넣은 뒤에는 편집 화면의 `BASE`를 올릴 것.
    - 숫자·단위 글꼴(2026-12-26): r4 문서의 `num: { font, uf }`(빈 값 = 원래 글꼴)이 고른 이름(`N-xx` 숫자용 34가지, `F-xx` 제목용). 앱에 넣을 때: 그 글꼴의 숫자·단위 부분집합(woff2)을 assets/fonts에 넣고 @font-face와 LICENSE-title-fonts.txt에 적은 뒤, themes.js `NUMF`에 치수(fam·c·b·w·d, 아티팩트 index.html의 NUMF 값 그대로)를, `TUNE[테마].num`에 이름을 적으면 앱과 영상이 같은 코드로 그린다. 넓은 글꼴은 `numK`가 원래 너비에 맞춰 줄인다. 영상 만들기 전에 그 글꼴이 불려 있어야 하고(document.fonts.load), sw.js 캐시 목록에도 넣을 것.
    - r4 값은 앱에 다 넣었음(2026-12-26 08:09 UTC까지의 저장 값). 제목: 조약돌 오르빗, 새벽별·자운 네오 얇게, 살얼음·샛노을·달무리 플렉스 산스. 숫자/단위: 조약돌 소라/송명, 하늬서리 아웃핏/오르비트론, 살얼음·달무리 도트/도토, 샛노을 7세그먼트/오디오와이드, 새벽별 라지다니 300/인터 300, 자운 네오/라지다니. 안 쓰게 된 `title-hahm`은 삭제. 영상은 `GT.fontsOf(id)`로 미리 불러 둔다.
    - 이다음 저장 값을 넣을 때: 문서의 updatedAt이 위 시각보다 늦은 테마만 바뀐 것.
  - **0.19.1에 들어간 것**(2026-12-26): 하늬서리·자운·달무리의 리셋·일시정지·즉시 정지 버튼을 1안 '원판'(하단 메뉴 가운데 버튼과 같은 재질)으로 바꿈(2026-12-26 사용자 선택). 그림은 themes.js `GT.btn(id, name)`(다른 테마는 빈 값 → 원래 `ICON`), 모양은 themes.css 맨 아래. 누르는 동안 테두리 고리(`--hp`)가 0.3초에 차고, 다 차면 바깥 고리(`.ready::after`). 좁은 접는 폰(ui-fold)은 셋 다 42×42. '측정 재개' 버튼은 그대로.
  - 게이지 테마의 경사 측정 화면: 세로는 왼쪽 제목 칸 + 오른쪽 게이지 칸(app.js `side`, index.html `.incl.side`, 제목 크기는 `fitLbls`가 칸에 맞춤). 가로는 일반 엘리베이터와 같은 크기·자리로 제목을 게이지 위에(`.incl.top`, 지름은 둘 다 `wideDial()`, 2026-12-26 사용자 요청). 기본 테마(옆에 숫자가 있음)·플립 커버·기록 화면·영상은 예전 배치 그대로.
  - 눌러 보는 테스트본: https://claude.ai/artifact/6k9iCuvXVoaTYAtEyFXNoJ
- 푸시된 것 0.18.21 (CACHE v155, EVAL_VER 40). 영상·시뮬레이션: 카드 흰색 +30%p(render.js GLASS_UP .3), 게이지 안 글자를 뺀 모든 글자에 흰 외곽선 30%(OUTL: 획 두께 기준, make()가 켜고 sphere·triGauge·TG.draw 안은 제외), 기본 구슬 두 줄 숫자 간격·단위. 하늬서리(G1)는 카드 흰색·외곽선 둘 다 제외(render.js lookFor). 아티팩트 테스트본도 0.18.21.
- L1·L2 원형은 겹 그림을 실제로 회전(app.js `ROT`, `GT.layer`), 경사형만 모음 사진. L2 모양: 360° 고리 + 아래 '어둠에 잠김' (`.claude/handoff-L2.md`).
- 영상 게이지는 앱과 같은 원안(2026-12-11: `D.vid` 훅 해제, render.js `ROT.load(..,false)`·`GT.body` vid 없음. themes.js의 VK/VG/`D.vid` 가지는 안 쓰는 코드로 남김). 패널·글자색은 사용자가 툴에서 따로 고침. HDR은 기본 테마(영상은 항상 라이트 디자인)만(`VG.HDR.use(gt.on)`), 게이지 테마를 켠 영상은 SDR. HDR 경로: HEVC 10비트 → 안 되면 VP9 프로파일 2, BT.2020·PQ.

## 항상 지킬 규칙
- 한국어로 짧게. 코드를 고치면 바뀐 코드를 답에 보여 주고 아티팩트 테스트본을 자동으로 제시.
- 디자인 변경은 미리보기로 먼저 승인. 푸시는 사용자가 말할 때만.
- 배포마다 APP_VERSION(app.js)·CACHE(sw.js), 평가가 바뀌면 EVAL_VER. 배율·게인 보정 금지(예외: 2026-12-25 사용자 승인, 측정 후 속력·거리만 중력 크기로 눈금 맞춤 `gravityScale`). README.md 수정 금지.
- 수정 3번마다 인수인계. 글꼴은 원형 그대로. 시안부터 제시하라고 하면 이미지 시안 먼저(로컬 서버 금지, file:// + playwright).
- 테마 게이지 숫자: `main`(가속)·`main2`(감속)를 주면 원형은 두 줄(themes.js `digits`, app.js ThemeGauge.text, render.js sphere→TG.draw). 경사형은 두 줄이 아니라 한 줄로 2초마다 가속도↔감속도 전환(app.js simpleIncl altS · render.js gauges[0].alt; 글자·수치·게이지 높이 같이). 두 줄 숫자는 안쪽 도형 여백 2까지 최대 크기, 단위는 숫자 밑(themes.js digits·T).
- 경사형 결과: 게이지 3개를 2초마다 하나씩(앱 simpleIncl STEP, 영상 render.js GSTEP·SEQ=4초, 영상 길이 +4초).

## 확정된 기준
- 흔들림: ISO 8041 가중 3축 p-p A95, 10·15·20·25 gal (경사형 2배). 게이지는 세 축 평균 '종합 흔들림'.
- 경사형: 정격 60 m/min, 상행 21°→16°, 가감속 세기는 앞뒤, 툭툭 빈도 제외, 35 m/min 이하 저속.

## 최근 한 일
- 0.18.15 로그아웃·휴지통 보안 패치 / 0.18.16 영상 HDR·검정 60%·하늬서리 유리 10% / 0.18.17 HDR를 VP9 10비트로 / 0.18.18(미푸시) 가감속 한 줄 평을 짧게('부드럽게, 미끄러지듯.', core.js WORDS.strength·ACC_ADV, 경사형 brief.acc도 같은 말투), 속력 '(참고값)' 삭제, 가로·플립 게이지 제목 한 줄 자동 맞춤(app.js fitLbls), 기록 시뮬레이션 화면 전환 경쟁 상태 방어(ctl.playRecord/startReplay), 자운 영상 검정이 불투명하던 것(고리 그림·원판 겹침) 수정, 원형 모든 테마 가속·감속 두 줄, 경사형은 2초마다 가속도↔감속도 전환.

## 남은 일
0. 사용자 확정 대기: 경사형 영상 SEQ=1.4 유지 여부(0이면 감속 장면 0.65초). HDR 실기기(PotPlayer P010) 확인. 경사형 삼각 게이지 영상의 검정 리본은 아직 불투명(L2 삼각). 사용자가 '경사형 시뮬레이션 에러'를 신고했으나 재현 못 함(방어 수정만, 콘솔 오류 문구 요청 중).
1. 실기기 확인: L1·L2 회전 게이지(부드러움), 타임라인, 하드웨어 뒤로가기, 경사형 측정·영상.
2. Firebase App Check 지표 확인 뒤 강제 적용.
3. 경사형: Up4·Down3·Down4 실측으로 약한 펄스 확인, 하행 정지 직전 펄스 오류, 속력 폭주 기록(CSV 필요), Up3 거리 46 vs 56 m.

## 작업 팁
- 로컬 서버 대신 Playwright page.route로 정적 서빙. 전역: `Core`,`ctl`,`detail`,`store`,`videoMaker`,`GT`,`GTS`,`gt`.
- CSV → 화면: `Core.importCsv(text)` → `detail.open(rec,"records")`.
