#!/usr/bin/env bash
# `npx cap add android`로 만든 android/ 폴더를 elMotion용으로 다듬는다: 실행 아이콘, Google 로그인 설정
set -eu
RES=android/app/src/main/res
SRC=assets/app-icon-512.png
if command -v magick >/dev/null 2>&1; then IM="magick"; elif command -v convert >/dev/null 2>&1; then IM="convert"; else
  echo "ImageMagick이 없어 설치합니다"; sudo apt-get update -qq; sudo apt-get install -y -qq imagemagick; IM="convert"; fi
for pair in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  d=${pair%%:*}; s=${pair##*:}; mkdir -p "$RES/mipmap-$d"
  for n in ic_launcher ic_launcher_round ic_launcher_foreground; do
    $IM "$SRC" -resize ${s}x${s} "$RES/mipmap-$d/$n.png"
  done
done
rm -rf "$RES/mipmap-anydpi-v26"          # 어댑티브 아이콘 대신 위 PNG를 그대로 쓴다
echo "android 아이콘 적용 완료"

# Google 로그인: 플러그인 설명서대로 variables.gradle에 두 줄이 있어야 Google 로그인 코드가 앱에 들어간다 (없으면 버튼을 눌러도 응답이 없다)
VG=android/variables.gradle
if ! grep -q rgcfaIncludeGoogle "$VG"; then
  sed -i "0,/ext {/s//ext {\n    rgcfaIncludeGoogle = true\n    androidxCredentialsVersion = '1.3.0'/" "$VG"
fi
grep -q "rgcfaIncludeGoogle = true" "$VG" || { echo "variables.gradle에 Google 로그인 설정을 넣지 못했어요"; exit 1; }
echo "Google 로그인 설정 적용 완료"

# 다운로드 폴더에 저장하는 네이티브 플러그인(SaveFile)과 그것을 등록하는 MainActivity (2026-12-07)
JAVA_DIR=android/app/src/main/java/io/github/sphw7703/elmotion
[ -f "$JAVA_DIR/MainActivity.java" ] || { echo "MainActivity.java를 찾지 못했어요 ($JAVA_DIR)"; exit 1; }
cp tools/android/SaveFilePlugin.java "$JAVA_DIR/SaveFilePlugin.java"
cp tools/android/MainActivity.java "$JAVA_DIR/MainActivity.java"
echo "SaveFile 플러그인 적용 완료"
