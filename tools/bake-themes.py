#!/usr/bin/env python3
"""무거운 테마(L1·L2) 게이지 몸통을 미리 그려 assets/themes/s/에 넣는다 (2026-12-07).
앱이 시안 SVG를 기기에서 그리면 한 장에 0.2~0.5초(폰) 걸려 화면이 끊겨서, 단계별 그림을 한 장짜리 모음 사진(atlas)으로 구워 둔다.
themes.js의 L1·L2 그림이나 GTS.LVS(단계 수)를 바꾸면 다시 실행할 것.
쓰는 법:  python3 -m http.server 8123 &   python3 tools/bake-themes.py [L1,L2]
(playwright 필요. 파일: assets/themes/s/<테마>-<c|t>-<spd|acc|lat>.webp, 한 칸 384px, 열 수 = ceil(sqrt(단계+1)))"""
import asyncio, base64, os, sys
from playwright.async_api import async_playwright
IDS = (sys.argv[1] if len(sys.argv) > 1 else "L1,L2").split(","); PX = 384; Q = 0.8
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "themes", "s")
JS = """async([id, sh, k, px, q]) => {
  const N = GTS.lv(id), cols = Math.ceil(Math.sqrt(N + 1)), rows = Math.ceil((N + 1) / cols);
  const A = document.createElement('canvas'); A.width = cols * px; A.height = rows * px; const g = A.getContext('2d');
  for (let i = 0; i <= N; i++) { const c = await GTS.raster(GT.body(id, sh, k, { v: i / N }, px), px); g.drawImage(c, (i % cols) * px, Math.floor(i / cols) * px); }
  return await new Promise(ok => A.toBlob(b => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(b); }, 'image/webp', q));
}"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 400, "height": 400})
        await pg.add_init_script("localStorage.setItem('elmotion.tut.seen','1')")
        await pg.goto("http://localhost:8123/index.html"); await pg.wait_for_timeout(1500)
        tot = 0
        for id in IDS:
            for sh in "ct":
                for k in ("spd", "acc", "lat"):
                    d = base64.b64decode(await pg.evaluate(JS, [id, sh, k, PX, Q])); tot += len(d)
                    open(os.path.join(OUT, f"{id}-{sh}-{k}.webp"), "wb").write(d)
            print(id, "누계", tot // 1024, "KB")
        await b.close()
asyncio.run(main())
