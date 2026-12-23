// node tests/browser.mjs [URL] with installed Playwright Chromium. Without an address it starts a server.
// For headed Mesa use LIBGL_ALWAYS_SOFTWARE=true CHROME_PATH=/path/to/chrome xvfb-run -a node tests/browser.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { moves } from '../src/motion.js'
import { host } from './host.mjs'

const own = process.argv[2] ? null : await host()
const url = new URL('/lab.html', process.argv[2] || own.url).href
const executablePath = process.env.CHROME_PATH
const fallback = process.env.NO_WEBGL === '1'
const args = executablePath
  ? ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage']
  : ['--enable-unsafe-swiftshader']
if (fallback) args.push('--disable-webgl')
const browser = await chromium.launch({ headless: !executablePath, executablePath, args })
const errors = []

async function open(width, height, mobile = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
  // Where the three axes of the orientation gizmo end. Its pixels are no good
  // for a comparison: Chrome soon draws a canvas that is read without the GPU.
  await page.addInitScript(() => {
    const { lineTo } = CanvasRenderingContext2D.prototype
    window.axes = []
    CanvasRenderingContext2D.prototype.lineTo = function (x, y) {
      if (this.canvas.id === 'axis') window.axes = [...window.axes, x.toFixed(2), y.toFixed(2)].slice(-6)
      lineTo.call(this, x, y)
    }
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()) })
  assert.equal((await page.goto(url)).status(), 200)
  await page.waitForSelector('#motions button')
  assert.equal(await page.locator('#error').isVisible(), false, errors.join('\n'))
  const scene = page.locator(fallback ? 'canvas.software' : '#scene')
  assert.ok(await scene.evaluate((c, kind) => c.clientHeight > 200 && !!c.getContext(kind), fallback ? '2d' : 'webgl2'))
  assert.equal(await page.locator('#motions button').count(), 9)
  return page
}

try {
  const page = await open(1150, 830)
  const frame = async () => Number(await page.textContent('#current'))
  const pressed = id => page.getAttribute(id, 'aria-pressed')
  const waitForChange = async () => page.waitForFunction(
    old => Number(document.getElementById('current').textContent) !== old, await frame())
  await waitForChange()
  await page.keyboard.press('Space')
  assert.equal(await page.getAttribute('#play', 'aria-label'), '재생')
  await page.click('#scrub')
  assert.ok(Math.abs(await frame() - 48) <= 1)
  const paused = await frame()
  await page.click('#next')
  assert.equal(await frame(), paused + 1)
  await page.click('#prev')
  assert.equal(await frame(), paused)
  await page.locator('#scrub').press('Home')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await frame(), 96)
  await page.keyboard.press('ArrowRight')
  assert.equal(await frame(), 1)
  await page.click('[data-speed=".25"]')
  assert.equal(await pressed('[data-speed=".25"]'), 'true')
  await page.click('#play')
  await waitForChange()
  await page.click('[data-speed="1"]')
  await page.click('#loop')
  assert.equal(await pressed('#loop'), 'false')
  await page.waitForSelector('#play[aria-label="재생"]')
  assert.equal(await frame(), 96)
  console.log('Playback, pause, scrub, step, wrap, speed, end of clip OK')

  await page.click('#loop')
  await page.locator('#motions button').nth(2).click()
  await page.keyboard.press('Space')
  assert.equal(await page.getAttribute('#play', 'aria-label'), '재생')
  await page.click('#active')
  await page.keyboard.press('Space')
  assert.equal(await page.getAttribute('#play', 'aria-label'), '일시 정지')
  await waitForChange()
  console.log('Space toggles playback after pointer actions OK')

  for (const [i, move] of moves.entries()) {
    await page.locator('#motions button').nth(i).click()
    assert.equal(await page.textContent('#title'), move.name)
    assert.equal(await page.locator('#motions [aria-pressed=true] span').textContent(), move.name)
    assert.equal(Number(await page.getAttribute('#scrub', 'max')), move.frames)
    assert.equal(await page.isVisible('#active'), !!move.active)
    if (move.active) {
      await page.click('#active')
      assert.equal(await frame(), move.active[0])
      assert.equal(await page.getAttribute('#play', 'aria-label'), '재생')
    }
  }
  console.log('Nine motion selectors and active frame jumps OK')

  await page.keyboard.press('2')
  await page.click('#active')
  await page.check('#target')
  await page.waitForSelector('#contact')
  assert.equal(await page.textContent('#contact'), 'HIT')
  await page.click('#prev')
  assert.equal(await page.isVisible('#contact'), false)
  await page.locator('#scrub').press('End')
  assert.ok(await page.isVisible('#contact'))
  assert.equal(await page.textContent('#contact'), 'HIT')
  await page.click('#active')
  for (const [key, id, checked] of [['h', '#hit', false], ['j', '#hurt', true], ['b', '#bones', true]]) {
    await page.keyboard.press(key)
    assert.equal(await page.isChecked(id), checked)
  }
  assert.equal(await page.textContent('#contact'), 'HIT')
  await page.locator('#distance').press('End')
  assert.equal(await page.textContent('#meters'), '1.60 m')
  assert.equal(await page.textContent('#contact'), 'MISS')
  await page.uncheck('#target')
  assert.equal(await page.isVisible('#contact'), false)
  await page.click('#keys')
  assert.ok(await page.isVisible('#guide'))
  await page.keyboard.press('Escape')
  assert.equal(await page.isVisible('#guide'), false)
  console.log('Target hit, miss, overlays and shortcuts OK')

  // The orientation gizmo only changes when the 3D camera turns.
  const before = await page.evaluate(() => String(axes))
  assert.equal(before.split(',').length, 6)
  const { x, y, width, height } = await page.locator('#scene').boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width * .7, y + height / 2, { steps: 3 })
  await page.mouse.up()
  await page.waitForFunction(old => String(axes) !== old, before)
  await page.click('#reset')
  await page.waitForFunction(old => String(axes) === old, before)
  console.log('Camera rotation and reset OK')
  await page.close()

  const mobile = await open(390, 844, true)
  await mobile.locator('#motions button').nth(5).tap()
  await mobile.tap('#active')
  assert.equal(await mobile.textContent('#title'), '하이킥')
  assert.equal(Number(await mobile.textContent('#current')), moves[5].active[0])
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await mobile.tap('#expand')
  assert.equal(await mobile.isVisible('aside'), false)
  await mobile.tap('#reset')
  await mobile.tap('#expand')
  assert.ok(await mobile.isVisible('aside'))
  await mobile.tap('#target')
  assert.ok(await mobile.isVisible('#distance'))
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Mobile taps, expanded view, horizontal fit and browser errors OK')
} finally {
  await browser.close()
  await own?.close()
}
