import asyncio, os
from playwright.async_api import async_playwright
D = os.path.dirname(os.path.abspath(__file__))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1260, "height": 660}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://" + D + "/preview.html"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=D + "/preview.png"); print("errors:", errs); await b.close()
asyncio.run(main())
