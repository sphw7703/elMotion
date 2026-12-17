#!/usr/bin/env python3
"""스플래시 이미지 만들기: 배경 없는 로고(틀+문짝 두 장)와 남색 그라데이션 배경 그림, 안드로이드 12용 아이콘 캔버스를 assets/에 만든다."""
from PIL import Image
A = "assets/"
f, l, r = (Image.open(A + n).convert("RGBA") for n in ("lift-frame.webp", "lift-leafL.webp", "lift-leafR.webp"))
logo = Image.alpha_composite(Image.alpha_composite(f, l), r)
logo = logo.crop(logo.getbbox())
logo.resize((logo.width * 2, logo.height * 2), Image.LANCZOS).save(A + "splash-logo.png")        # 배경 없는 로고
def gradient(w, h, top=(30, 46, 118), bot=(8, 13, 48)):
    g = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / (h - 1); g.putpixel((0, y), tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return g.resize((w, h))
bg = gradient(1080, 1920).convert("RGBA"); lg = logo.resize((int(1080 * .4), int(1080 * .4 * logo.height / logo.width)), Image.LANCZOS)
bg.alpha_composite(lg, ((1080 - lg.width) // 2, (1920 - lg.height) // 2)); bg.convert("RGB").save(A + "splash.png")   # 미리보기·웹용 전체 그림
ic = Image.new("RGBA", (1152, 1152)); w = 560; li = logo.resize((w, int(w * logo.height / logo.width)), Image.LANCZOS)
ic.alpha_composite(li, ((1152 - li.width) // 2, (1152 - li.height) // 2)); ic.save(A + "splash-icon.png")          # 안드로이드 12+ 시스템 스플래시용
print("완료", logo.size)
