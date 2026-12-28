// Run after pnpm build, or use --pages after pnpm build:pages.
// Playwright is a separate test tool. The product does not depend on it.
const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')

const id = 'RadioMaster Pocket · Simulated <b>USB</b>'
const axes = [.125, -.25, -1, .0625, 0, 0, 1, -1]
const mapping = { Roll: 0, Pitch: 1, Throttle: 2, Yaw: 3 }

async function exportFile(page, scope, format) {
  await page.locator('.export').click()
  const dialog = page.locator('dialog')
  await dialog.locator('select').first().selectOption(scope)
  await dialog.locator('select').last().selectOption(format)
  const downloading = page.waitForEvent('download')
  await dialog.locator('.primary').click()
  return readFile(await (await downloading).path(), 'utf8')
}

async function confirmMapping(page) {
  await page.locator('.device button').first().click()
  for (const [channel, index] of Object.entries(mapping)) {
    assert.equal(await page.getByLabel(channel, { exact: true }).inputValue(), String(index))
  }
  await page.locator('dialog .primary').click()
}

async function checks(browser, url) {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const errors = []
  context.on('page', p => {
    p.on('pageerror', e => errors.push(e.message))
    p.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
  })
  // No test reads a physical gamepad. Include a vacant slot and literal markup in the ID.
  await context.addInitScript(({ id, axes }) => {
    window.pad = { connected: true, index: 1, id, axes }
    window.pads = [null, window.pad]
    window.reads = 0
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => { window.reads++; return window.pads },
    })
  }, { id, axes })

  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const select = code => page.locator('.language [lang=' + code + ']').click()
  const status = page.locator('.setup [role=status]')
  await page.goto(url)
  await page.locator('.instrument').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  assert.equal(await page.evaluate(() => window.reads), 0)
  await select('ru')
  await page.locator('.launch [href="?app"]').click()
  await page.locator('h1').filter({ hasText: id }).waitFor()
  assert.equal(await page.locator('h1 b').count(), 0)
  assert.equal(await page.title(), 'StickLab — диагностика пульта')
  await page.goto(url + '?app&demo')
  await page.locator('.badge').waitFor()
  assert.match(await page.title(), /деморежим/)
  await page.goto(url + '?demo')
  await page.locator('.badge').waitFor()
  await page.locator('.device .primary').click()
  await page.locator('dialog .source').filter({ hasText: id }).click()
  await page.locator('h1').filter({ hasText: id }).waitFor()
  assert.equal(await page.title(), 'StickLab — диагностика пульта')
  await select('en')
  assert.equal(await page.title(), 'StickLab — RC Diagnostics')
  await confirmMapping(page)
  const trace = JSON.parse(await exportFile(page, 'Trace', 'JSON'))
  assert.equal(trace.source, 'Gamepad')
  assert.deepEqual(trace.mapping, mapping)
  assert.ok(trace.samples.length > 0)
  for (const sample of trace.samples) assert.deepEqual(sample.axes, axes)

  await page.locator('nav button').nth(1).click()
  const start = page.locator('.fields button.primary')
  await start.click()
  await page.locator('.fields button:not(.primary)').waitFor()
  await page.evaluate(() => { window.pads = [] })
  await page.getByRole('alert').filter({ hasText: 'Measurement canceled' }).waitFor()
  assert.ok(await start.isDisabled())
  await select('ru')
  await page.evaluate(() => { window.pads = [null, window.pad] })
  await page.getByRole('alert').filter({ hasText: 'Сигнал восстановлен' }).waitFor()
  assert.ok(await start.isDisabled())
  await confirmMapping(page)
  assert.ok(await start.isEnabled())
  assert.equal(await status.textContent(), 'Проверьте уведомление выше.')
  assert.equal(await page.locator('.report table').count(), 0)

  for (const phase of ['Before', 'After']) {
    await page.locator('.fields select').selectOption(phase)
    await start.click()
    await select(phase === 'Before' ? 'en' : 'ru')
    await start.waitFor()
  }
  await page.locator('.report button').click()
  const rows = page.locator('.comparison tbody tr')
  assert.equal(await rows.count(), 6)
  const cells = await rows.first().locator('td').allTextContents()
  assert.deepEqual(cells.slice(2), ['0.12500', '0.12500', '0.00000'])
  const results = JSON.parse(await exportFile(page, 'Results', 'JSON'))
  assert.deepEqual(results.map(r => r.phase), ['After', 'Before'])
  for (const result of results) {
    assert.equal(result.source, 'Gamepad')
    assert.equal(result.device, id)
    assert.deepEqual(result.mapping, mapping)
    assert.equal(result.metrics.find(m => m.channel === 'Yaw' && m.name === 'Mean offset').value, axes[3])
    assert.ok(!result.metrics.some(m => m.channel === 'Throttle'))
  }
  const csv = await exportFile(page, 'Results', 'CSV')
  assert.equal(csv.split('\r\n').length, 13)
  assert.ok(csv.includes('"Yaw","Mean offset",0.0625,"normalized"'))
  assert.ok(!csv.includes('Synthetic'))
  await page.evaluate(() => {
    window.pads = []
    const gamepad = { id: window.pad.id, index: window.pad.index, connected: false }
    window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad }))
  })
  await page.getByRole('alert').filter({ hasText: 'Пульт отключён.' }).waitFor()
  assert.deepEqual(JSON.parse(await exportFile(page, 'Results', 'JSON')), results)
  console.log('PASS landing, navigation, current source, AETR, reconnect, comparison, exports')

  const offline = await context.newPage()
  const requests = []
  offline.on('request', req => { if (/^https?:/.test(req.url())) requests.push(req.url()) })
  await context.setOffline(true)
  const file = pathToFileURL('dist/StickLab.html').href
  await offline.goto(file)
  await offline.locator('h1').filter({hasText: id}).waitFor()
  await offline.goto(file + '?demo')
  await offline.locator('.badge').waitFor()
  await offline.locator('.language [lang=ru]').click()
  await offline.reload()
  await offline.locator('.badge').waitFor()
  assert.equal(await offline.locator('html').getAttribute('lang'), 'ru')
  assert.equal(JSON.parse(await exportFile(offline, 'Trace', 'JSON')).source, 'Synthetic')
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log('PASS offline HTML, explicit demo, language persistence, trace, console')
  await context.close()
}

async function main() {
  const { preview } = await import('vite')
  const base = process.argv.includes('--pages') ? '/sticklab/' : '/'
  const server = await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
  try {
    const browser = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' })
    try {
      await checks(browser, 'http://127.0.0.1:' + server.httpServer.address().port + base)
    } finally { await browser.close() }
  } finally { await server.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
