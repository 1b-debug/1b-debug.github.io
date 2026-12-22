// 需要可用的 playwright-core 和本地 Edge，测试过程中不访问外部网站。
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function check() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    console.log(browser.version())
    for (const width of [1366, 390, 320]) {
      const page = await browser.newPage({
        viewport: { width, height: 844 },
        offline: true,
        hasTouch: width < 500,
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.goto(pathToFileURL(__dirname + '/index.html').href)
      const buttons = page.locator('nav button')
      assert.equal(await buttons.count(), 8)
      const metrics = page.locator('#metrics')
      const plot = page.locator('canvas')
      const pixels = () => plot.evaluate((c) => c.toDataURL())
      for (let i = 0; i < 8; i++) {
        if (width < 500) await buttons.nth(i).tap()
        else await buttons.nth(i).click()
        assert.equal(await buttons.nth(i).getAttribute('aria-pressed'), 'true')
        const orig = await metrics.innerText(),
          image = await pixels()
        assert(orig.length > 0)
        for (const slider of await page.locator('input').all()) {
          await slider.press('Home')
          await slider.press('End')
          assert((await metrics.innerText()).length > 0)
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
        }
        if (page.url().endsWith('#astar') || page.url().endsWith('#grid')) {
          await plot.press('ArrowRight')
          await plot.press('Space')
          const pos = { position: { x: 15, y: 15 } }
          if (width < 500) await plot.tap(pos)
          else await plot.click(pos)
          if (page.url().endsWith('#astar')) {
            assert((await metrics.innerText()).includes('28'))
            for (const tool of ['起点', '终点', '擦除']) {
              await page
                .getByRole('button', { name: tool, exact: true })
                .click()
              await plot.click({
                position: {
                  x: tool === '起点' ? 52 : 15,
                  y: tool === '终点' ? 45 : 15,
                },
              })
            }
          }
        }
        assert(image !== (await pixels()))
        await page.locator('#reset').click()
        assert.equal(orig, await metrics.innerText())
        assert(image === (await pixels()), page.url())
      }
      assert.deepEqual(errors, [])
      console.log(width, '八项切换、编辑和重置通过')
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
