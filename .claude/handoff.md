# elMotion 인수인계

## 저장소·배포
- GitHub `sphw7703/elMotion` (main, 공개, GitHub Pages https://sphw7703.github.io/elMotion/). 클라우드 세션은 `add_repo`(access: push) 먼저.
- 아티팩트 https://claude.ai/artifact/GKeE6b7dqPiJzCtX8GhKYn (`.bin` 불가 → `.txt`·`.json`).
- 배포: `git fetch`로 동시 수정 확인 → 커밋·푸시 → 아티팩트 publish(바뀐 파일) → 기록 문서·changelog 스킬 카드.
- APK: package.json version을 올려 푸시하면 GitHub Actions가 빌드, 릴리스 `apk-<버전>`에 첨부.
- Cloudflare Workers(elmotion.madebyloen.workers.dev) 병행 중(정리는 사용자 결정).

## 배포본
- 0.18.14, CACHE elmotion-v144, EVAL_VER 39. L1·L2 원형은 겹 그림을 실제로 회전(app.js `ROT`, `GT.layer`), 경사형만 모음 사진. L2 모양: 360° 고리 + 아래 '어둠에 잠김' (`.claude/handoff-L2.md`).

## 항상 지킬 규칙
- 한국어로 짧게. 코드를 고치면 바뀐 코드를 답에 보여 주고 아티팩트 테스트본을 자동으로 제시.
- 디자인 변경은 미리보기로 먼저 승인. 푸시는 사용자가 말할 때만.
- 배포마다 APP_VERSION(app.js)·CACHE(sw.js), 평가가 바뀌면 EVAL_VER. 배율·게인 보정 금지. README.md 수정 금지.
- 수정 3번마다 인수인계.

## 확정된 기준
- 흔들림: ISO 8041 가중 3축 p-p A95, 10·15·20·25 gal (경사형 2배). 게이지는 세 축 평균 '종합 흔들림'.
- 경사형: 정격 60 m/min, 상행 21°→16°, 가감속 세기는 앞뒤, 툭툭 빈도 제외, 35 m/min 이하 저속.

## 최근 한 일
- 0.18.10 시뮬레이션 재현 공개 / 0.18.11~13: L2 새 원형, 테마 카드 넘침 수정, 시뮬레이션 네모 정지 + 하단 타임라인 / 0.18.14 L1·L2 원형 실제 회전.

## 남은 일
1. 실기기 확인: L1·L2 회전 게이지(부드러움), 타임라인, 하드웨어 뒤로가기, 경사형 측정·영상.
2. Firebase App Check 지표 확인 뒤 강제 적용.
3. 경사형: Up4·Down3·Down4 실측으로 약한 펄스 확인, 하행 정지 직전 펄스 오류, 속력 폭주 기록(CSV 필요), Up3 거리 46 vs 56 m.

## 작업 팁
- 로컬 서버 대신 Playwright page.route로 정적 서빙. 전역: `Core`,`ctl`,`detail`,`store`,`videoMaker`,`GT`,`GTS`,`gt`.
- CSV → 화면: `Core.importCsv(text)` → `detail.open(rec,"records")`.
