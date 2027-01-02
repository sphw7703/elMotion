#!/usr/bin/env bash
# 웹 배포용 폴더(www)를 만든다. Cloudflare 빌드 명령: bash tools/build-web.sh
set -euo pipefail
bash tools/prepare-www.sh
cp sw.js robots.txt _headers www/

# bash tools/build-web.sh beta: 로그인 없는 베타판. 로그인 설정을 빼고 앱 이름에 '베타'를 붙인다 (원본 파일은 그대로)
if [ "${1:-}" = "beta" ]; then
  cp notice.txt www/   # 베타 공지 글
  printf '/* elMotion 베타판: 로그인·서버 없음 */\nwindow.ELM_BETA = true;\nwindow.ELM_FIREBASE = {};\n' > www/firebase-config.js
  sed -i 's#<title>elMotion</title>#<title>elMotion 베타</title>#; s#content="elMotion">#content="elMotion 베타">#g' www/index.html
  sed -i 's#"name": "elMotion",#"name": "elMotion 베타",#; s#"short_name": "elMotion",#"short_name": "elMotion 베타",#' www/manifest.webmanifest www/manifest-desktop.webmanifest
fi
