import { chromium } from "<repo>/benchmarks/patterns/node_modules/@playwright/test/index.mjs"
const browser = await chromium.launch({ headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await page.goto(`${process.env.BASE ?? "http://localhost:6831"}/lists-feed`)
await page.waitForFunction(() => Boolean(window.agentUI?.call && window.__lab), null, { timeout: 90000 })
await page.waitForTimeout(700)
const box = await page.locator(".scroller").boundingBox()
await page.mouse.move(box.x + 100, box.y + 100)
for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(250) }
console.log(await page.evaluate(() => { const b = document.querySelector(".scroller"); return `posts=${b.querySelectorAll("article").length} top=${b.scrollTop} h=${b.scrollHeight} ch=${b.clientHeight} border=${getComputedStyle(b).borderBottomWidth} pad=${getComputedStyle(b).paddingBottom}` }))
await browser.close()
