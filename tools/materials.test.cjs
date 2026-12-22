const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

module.exports = async (browser, url) => {
  for (const width of [1366, 390, 320]) {
    const page = await browser.newPage({ viewport: {width, height: 850}, reducedMotion: "reduce" })
    const errors = [], requests = []
    page.setDefaultTimeout(10000)
    page.on("pageerror", e => errors.push(e.message))
    page.on("request", r => { if (r.url().startsWith(url + "media/")) requests.push(r.url()) })
    await page.goto(url + "?lang=en")
    await page.click("nav a[href='#projectMaterials']")
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    assert.deepEqual(requests, [])
    const cards = page.locator("#projectMaterials article")
    assert.equal(await cards.count(), 6)
    for (const card of await cards.all()) {
      const v = card.locator("video")
      const src = await v.getAttribute("src")
      const link = card.locator("a[download]")
      assert.equal(await link.getAttribute("href"), src)
      await v.scrollIntoViewIfNeeded()
      await v.evaluate(video => video.play())
      await page.waitForFunction(el => el.currentTime > 0.05, await v.elementHandle())
      const duration = await v.evaluate(el => {
        el.playbackRate = 12
        return el.duration
      })
      assert(duration >= 30 && duration <= 90)
      await page.waitForFunction(el => el.ended && !el.error, await v.elementHandle())
      const [download] = await Promise.all([page.waitForEvent("download"), link.click()])
      assert.deepEqual(fs.readFileSync(await download.path()), fs.readFileSync(path.resolve(__dirname, "..", src)))
      console.log(width, src, duration)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
}
