#!/usr/bin/env bash
# 웹 앱 파일을 www/로 모은다 (Capacitor가 앱 안에 넣는 폴더)
set -euo pipefail
rm -rf www && mkdir -p www
cp index.html themes.js themes.css minlight.js minlight.css app.js phrases.js core.js render.js sim.js sync.js firebase-config.js manifest.webmanifest manifest-desktop.webmanifest www/
cp -r assets www/assets
