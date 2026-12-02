#!/usr/bin/env bash
# 웹 배포용 폴더(www)를 만든다. Cloudflare 빌드 명령: bash tools/build-web.sh
set -euo pipefail
bash tools/prepare-www.sh
cp sw.js robots.txt _headers www/
