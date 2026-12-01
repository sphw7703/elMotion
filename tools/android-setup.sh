#!/usr/bin/env bash
# `npx cap add android`로 만든 android/ 폴더를 elMotion용으로 다듬는다: 실행 아이콘, 상태 표시줄 색
set -euo pipefail
RES=android/app/src/main/res
SRC=assets/app-icon-512.png
declare -A SIZE=( [mdpi]=48 [hdpi]=72 [xhdpi]=96 [xxhdpi]=144 [xxxhdpi]=192 )
IM=$(command -v magick || command -v convert)
for d in "${!SIZE[@]}"; do
  s=${SIZE[$d]}
  for n in ic_launcher ic_launcher_round ic_launcher_foreground; do
    "$IM" "$SRC" -resize ${s}x${s} "$RES/mipmap-$d/$n.png"
  done
done
rm -rf "$RES/mipmap-anydpi-v26"          # 어댑티브 아이콘 대신 위 PNG를 그대로 쓴다
echo "android 아이콘 적용 완료"
