// node scripts/soak.cjs [standalone.html] [seconds] [new log file]
// Requires Playwright and Edge. Keep logs outside the static site.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const log = async data => {
  const line = JSON.stringify(data)
  console.log(line)
  if (process.argv[4]) await fs.appendFile(process.argv[4], line + '\n')
}

async function run(browser) {
  const page = await browser.newPage({ viewport: {width: 1440, height: 900} })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  await page.addInitScript(() => {
    let calls = 0, paints = 0, last = 0, max = 0, long = 0, slow = 0
    const timings = []
    const pad = {connected:true, index:0, id:'RadioMaster Pocket (synthetic soak)', axes:[]}
    window.present = true
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const now = performance.now()
      calls++
      if (last && window.present) {
        const gap = now - last
        max = Math.max(max, gap)
        if (gap > 500) long++
        if (gap > 50) slow++
        timings.push(gap)
      }
      last = window.present ? now : 0
      pad.axes = Array.from({length:8},(_,i)=>Math.sin(now*(i+1)*.001))
      return window.present ? [pad,null] : [null,null]
    }})
    const clear = CanvasRenderingContext2D.prototype.clearRect
    CanvasRenderingContext2D.prototype.clearRect = function(...args) {
      if (this.canvas.matches('.plot canvas')) paints++
      return clear.apply(this,args)
    }
    window.takeStats = () => {
      timings.sort((a,b)=>a-b)
      const stats = {calls,paints,max,long,slow,p95:timings[Math.floor(.95*timings.length)],hidden:document.hidden,
        axes:document.querySelectorAll('.axis-row').length,alert:document.querySelector('[role=alert]')?.textContent}
      calls = paints = long = slow = max = timings.length = 0
      return stats
    }
  })
  await page.goto(pathToFileURL(process.argv[2] || 'dist/StickLab.html').href)
  const map = async () => {
    await page.locator('.device button').first().click()
    await page.locator('dialog .primary').click()
    await page.locator('.history select').selectOption('30')
  }
  await page.locator('h1').filter({hasText:'synthetic soak'}).waitFor()
  await map()
  const seconds = Number(process.argv[3] || 1800)
  const start = performance.now()
  await page.evaluate(()=>window.takeStats())
  if (process.argv[4]) await fs.writeFile(process.argv[4], '', {flag:'wx'})
  await log({version:browser.version(),start:new Date(),seconds})
  let last = start
  for (let i=1; last-start < seconds*1000; i++) {
    await sleep(Math.max(0, start+Math.min(i*30000,seconds*1000)-performance.now()))
    const sample = await page.evaluate(()=>window.takeStats())
    const now = performance.now()
    const {metrics} = await cdp.send('Performance.getMetrics')
    const data = Object.fromEntries(metrics.map(m=>[m.name,m.value]))
    const row = {...sample, seconds:(now-start)/1000, hz:sample.calls*1000/(now-last),
      chartHz:sample.paints*1000/(now-last), heap:data.JSHeapUsedSize,nodes:data.Nodes,
      handlers:data.JSEventListeners,taskSeconds:data.TaskDuration,errors:errors.length}
    last = now
    if (i%2===0) {
      await cdp.send('HeapProfiler.collectGarbage')
      row.live = (await cdp.send('Runtime.getHeapUsage')).usedSize
      row.retained = await cdp.send('Memory.getDOMCounters')
    }
    await log(row)
    if (i*30 >= seconds) {
      await sleep(Math.max(0, seconds*1000 - (performance.now()-start)))
      break
    }
    if (i%10===0) {
      await page.evaluate(()=>{window.present=false})
      await page.locator('.axis-row').first().waitFor({state:'detached'})
      await sleep(600)
      await page.evaluate(()=>{window.present=true})
      await page.locator('.axis-row').first().waitFor()
      await map()
      await log({reconnect:i/10, seconds:(performance.now()-start)/1000})
    }
    if (i%5===0) await page.locator('.language button').nth(i%10 ? 1 : 0).click()
  }
  await page.locator('.export').click()
  const download = page.waitForEvent('download')
  await page.locator('dialog .primary').click()
  const trace = JSON.parse(await fs.readFile(await (await download).path(),'utf8'))
  const {samples} = trace
  await log({end:new Date(),samples:samples.length,ms:samples.at(-1)?.elapsedMs,errors})
  assert.equal(trace.source,'Gamepad')
  assert.ok(samples.length > 1 && samples.at(-1).elapsedMs <= 30000)
  assert.ok(samples.every((s,i)=>s.axes.length===8 && s.axes.every(Number.isFinite) &&
    (!i || s.elapsedMs > samples[i-1].elapsedMs)))
  assert.deepEqual(errors,[])
}

;(async () => {
  const browser = await chromium.launch({channel:process.env.CHANNEL || 'msedge'})
  try { await run(browser) } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
