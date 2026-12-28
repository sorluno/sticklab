// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { demo, describe, type Pad } from './input'
import { useMonitor, type Monitor } from './useMonitor'
import { resultsData, trace } from './export'
import { Compare, Diagnostics } from './Diagnostics'
import { LanguageSwitch, LocaleProvider } from './i18n'
import { Dashboard } from './Monitor'
import { analyze } from './analysis'
import type { Result } from './analysis'

const mapping = { Roll: 0, Pitch: 1, Yaw: 3, Throttle: 2 }
const radio: Pad = { connected: true, id: 'Test controller', index: 0, axes: [0, 0, -1, 0] }
let pads: (Pad | null)[]
let root: Root, monitor: Monitor
let clock: number
const callbacks = new Map<number, FrameRequestCallback>()
const getGamepads = vi.fn(() => pads)

it('suggests AETR for Pocket and preserves manual overrides on reconnect', () => {
  const pocket = { ...radio, id: 'Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)' }
  connect(pocket)
  expect(monitor.mapping).toEqual({ Roll: 0, Pitch: 1, Throttle: 2, Yaw: 3 })
  expect(monitor.needsMapping).toBe(true)
  const manual = { Roll: 0, Pitch: 1, Throttle: 3, Yaw: 2 }
  act(() => monitor.saveMapping(manual))
  pads = []
  tick()
  connect(pocket)
  expect(monitor.mapping).toEqual(manual)
})

it('draws Mode 2 markers on the correct axes after manual mapping', () => {
  const manual = { Roll: 4, Pitch: 6, Yaw: 5, Throttle: 2 }
  connect({ ...radio, axes: [0, 0, .75, 0, .125, .5, .25, 0] })
  act(() => monitor.saveMapping(manual))

  const view = document.createElement('div')
  const dashboard = createRoot(view)
  const contexts: Record<string, { translate: ReturnType<typeof vi.fn> }> = {}
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, 202, 202))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const label = this.getAttribute('aria-label')!
    const context = contexts[label] ??= { translate: vi.fn() }
    return new Proxy(context, {
      get: (target, key) => Reflect.get(target, key) ?? (() => {}),
    })
  } as unknown as typeof HTMLCanvasElement.prototype.getContext)

  try {
    act(() => dashboard.render(<Dashboard m={monitor}/>))
    expect(contexts['L stick position. X: Yaw, Y: Throttle'].translate).toHaveBeenLastCalledWith(50, -75)
    expect(contexts['R stick position. X: Roll, Y: Pitch'].translate).toHaveBeenLastCalledWith(12.5, -25)

    pads = [{ ...radio, axes: [0, 0, -.75, 0, .125, -.5, .25, 0] }]
    tick()
    act(() => monitor.saveMapping(manual, { Yaw: true, Throttle: true }))
    act(() => dashboard.render(<Dashboard m={monitor}/>))
    expect(contexts['L stick position. X: Yaw, Y: Throttle'].translate).toHaveBeenLastCalledWith(50, -75)
    expect(contexts['R stick position. X: Roll, Y: Pitch'].translate).toHaveBeenLastCalledWith(12.5, -25)
  } finally {
    act(() => dashboard.unmount())
  }
})

it('keeps samples, measurement signs and export intact when display direction changes', () => {
  connect({ ...radio, axes: [-.5, .25, -.75, .125] })
  const raw = () => trace(monitor.history, radio.id, monitor.source, monitor.mapping, false)
  const metrics = () => analyze('Center offset', monitor.history, monitor.mapping, 'Roll')
  act(() => monitor.saveMapping(mapping))
  tick()
  const before = raw()
  const beforeMetrics = metrics()
  act(() => monitor.saveMapping(mapping, { Roll: true, Pitch: true, Throttle: true, Yaw: true }))
  expect(monitor.reversedAxes).toEqual({ Roll: true, Pitch: true, Throttle: true, Yaw: true })
  expect(monitor.mapping).toEqual(mapping)
  expect(raw()).toBe(before)
  expect(metrics()).toEqual(beforeMetrics)
  expect(monitor.frame.axes).toEqual([-.5, .25, -.75, .125])
})

function Probe({ demoOnly = false }: { demoOnly?: boolean }) {
  monitor = useMonitor(demoOnly)
  return null
}

it('keeps an explicit demo synthetic even if a radio is already connected', () => {
  act(() => root.render(<Probe key="demo" demoOnly/>))
  connect()
  expect(monitor.source).toBe('Synthetic')
  expect(monitor.pads).toEqual([describe(radio)])
  act(() => monitor.select(describe(radio)))
  tick()
  expect(monitor.source).toBe('Gamepad')
  expect(monitor.needsMapping).toBe(true)
})

function tick(step = 100) {
  clock += step
  expect(callbacks.size).toBe(1)
  const [id, callback] = callbacks.entries().next().value!
  callbacks.delete(id)
  act(() => callback(clock))
}

// Model a queued rAF delivered before React flushes the current state updates.
function queuedFrame(step: number) {
  clock += step
  const task = callbacks.entries().next().value
  if (!task) return
  callbacks.delete(task[0])
  task[1](clock)
}

function connect(pad = radio) {
  pads = [pad]
  tick(250)
  tick()
}

function start() {
  act(() => monitor.saveMapping(mapping))
  act(() => monitor.start('Center offset', 'Before', 'Roll'))
  tick()
  expect(monitor.run).not.toBeNull()
}

function finish() {
  for (let i = 0; i < 20; i++) tick(250)
  expect(monitor.run).toBeNull()
}

it('retains the selected phase and raw export when switching languages during a demo run', () => {
  vi.stubGlobal('localStorage', { getItem: () => 'ru', setItem: vi.fn() })
  const view = document.createElement('div')
  const ui = createRoot(view)
  const render = () => act(() => ui.render(<LocaleProvider page="demo">
    <LanguageSwitch/><Diagnostics m={monitor} compare={() => {}}/>
  </LocaleProvider>))
  const click = (selector: string) => act(() => view.querySelector<HTMLButtonElement>(selector)!.click())
  try {
    tick()
    render()
    expect(view.textContent).toContain('Помощник по калибровке')
    const phase = view.querySelector('select')!
    act(() => {
      phase.value = 'After'
      phase.dispatchEvent(new Event('change', { bubbles: true }))
    })
    click('.fields button')
    tick()
    render()
    click('[lang=en]')
    expect(phase.selectedOptions[0].textContent).toBe('After')
    expect(monitor.run?.phase).toBe('After')
    finish()
    render()
    const files = () => [false, true].map(csv => resultsData(monitor.results, monitor.source, csv))
    const english = files()
    click('[lang=ru]')
    expect(phase.selectedOptions[0].textContent).toBe('После')
    expect(view.textContent).toContain('Среднее смещение')
    expect(files()).toEqual(english)
    expect(JSON.parse(english[0])[0]).toMatchObject({ kind: 'Center offset', phase: 'After', source: 'Synthetic' })
  } finally {
    act(() => ui.unmount())
  }
})

beforeEach(() => {
  pads = []
  clock = 0
  let id = 0
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('navigator', { getGamepads })
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    callbacks.set(++id, cb)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => callbacks.delete(key))
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  root = createRoot(document.createElement('div'))
  act(() => root.render(<Probe/>))
})

afterEach(() => {
  act(() => root.unmount())
  expect(callbacks.size).toBe(0)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  getGamepads.mockClear()
})

it('cancels on a disconnect event and starts a fresh buffer after reconnecting on another slot', () => {
  connect()
  start()
  finish()
  start()
  const event = Object.assign(new Event('gamepaddisconnected'), { gamepad: radio })
  pads = [null]
  act(() => { window.dispatchEvent(event) })
  expect(monitor.device).toBeNull()
  expect(monitor.run).toBeNull()
  expect(monitor.error).toMatch(/canceled/)
  expect(monitor.history).toEqual([])
  expect(monitor.frame.axes).toEqual([])
  pads = [null, { ...radio, index: 1 }]
  tick(300)
  tick()
  expect(monitor.device?.index).toBe(1)
  expect(monitor.ready).toBe(false)
  expect(monitor.history).toHaveLength(1)
  expect(monitor.results).toHaveLength(1)
  start()
  finish()
  expect(monitor.results).toHaveLength(2)
})

it('does not silently follow a different controller in the same slot', () => {
  connect()
  start()
  pads = [{ ...radio, id: 'Other' }]
  tick()
  tick(300)
  expect(monitor.device).toBeNull()
  expect(monitor.run).toBeNull()
  expect(monitor.results).toEqual([])
  connect()
  expect(monitor.mapping).toEqual(mapping)
  expect(monitor.needsMapping).toBe(true)
  expect(monitor.ready).toBe(false)
})

it('ignores a late disconnect event for a previous occupant of the same slot', () => {
  const replacement = { ...radio, id: 'Other radio' }
  connect()
  pads = [replacement]
  tick()
  act(() => monitor.select(describe(replacement)))
  tick()
  start()
  act(() => { window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: radio })) })
  expect(monitor.device?.id).toBe(replacement.id)
  finish()
  expect(monitor.results[0].device).toBe(replacement.id)
})

it('can process a matching disconnect when an adapter no longer exposes axes', () => {
  connect()
  start()
  pads = []
  const gamepad = { id: radio.id, index: radio.index, connected: false }
  act(() => { window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad })) })
  expect(monitor.device).toBeNull()
  expect(monitor.run).toBeNull()
  expect(monitor.results).toHaveLength(0)
})

it('waits for explicit selection when two reconnect candidates share a name', () => {
  connect()
  start()
  pads = []
  tick()
  const other = { ...radio, index: 1, axes: [.125, 0, -1, 0] }
  pads = [radio, other]
  tick(300)
  expect(monitor.device).toBeNull()
  expect(monitor.pads).toHaveLength(2)
  act(() => monitor.select(describe(other)))
  tick()
  expect(monitor.needsMapping).toBe(true)
  expect(monitor.history.map(f => f.axes)).toEqual([other.axes])
  expect(monitor.results).toHaveLength(0)
})

it('keeps only the current 30-second raw window and restarts it after an idle gap', () => {
  connect()
  for (let i = 0; i < 125; i++) tick(250)
  expect(monitor.history).toHaveLength(121)
  expect(monitor.history[0].t).toBe(clock - 30_000)
  tick(501)
  expect(monitor.history).toEqual([{ t: clock, axes: radio.axes }])
})

it('does not count an idle gap before the first recorded sample as a measurement gap', () => {
  connect()
  act(() => monitor.saveMapping(mapping))
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  tick(1200)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  act(() => monitor.start('Center offset', 'Before', 'Roll'))
  tick(16)
  expect(monitor.run?.frames).toHaveLength(1)
  expect(monitor.history).toHaveLength(1)
  finish()
  expect(monitor.results[0].durationMs).toBe(5000)
})

it('commits only once if two animation frames arrive before React commits completion', () => {
  connect()
  start()
  for (let i = 0; i < 19; i++) tick(250)
  act(() => {
    queuedFrame(250)
    queuedFrame(16)
  })
  expect(monitor.run).toBeNull()
  expect(monitor.results).toHaveLength(1)
  expect(monitor.results[0].durationMs).toBe(5000)
  tick()
})

it('cannot save a measurement canceled just before the last scheduled frame', () => {
  connect()
  start()
  for (let i = 0; i < 19; i++) tick(250)
  act(() => {
    monitor.cancel()
    queuedFrame(250)
  })
  expect(monitor.results).toHaveLength(0)
  tick()
})

it('cannot write a queued demo sample into the new gamepad trace', () => {
  act(() => root.render(<Probe key="manual" demoOnly/>))
  connect()
  act(() => {
    monitor.select(describe(radio))
    queuedFrame(16)
  })
  tick()
  expect(monitor.source).toBe('Gamepad')
  expect(monitor.history).toHaveLength(1)
  expect(monitor.history[0].axes).toEqual(radio.axes)
})

it('detects removal by polling and preserves the last completed result for export', () => {
  connect()
  start()
  finish()
  pads = [null]
  tick()
  expect(monitor.frame.axes).toEqual([])
  expect(monitor.history).toEqual([])
  expect(monitor.device).toBeNull()
  expect(JSON.parse(resultsData(monitor.results, monitor.source, false))[0].source).toBe('Gamepad')
})

it.each([0, 1, 2, 3])('disables tests with %i axes', count => {
  connect({ ...radio, axes: radio.axes.slice(0, count) })
  expect(monitor.frame.axes).toHaveLength(count)
  act(() => monitor.saveMapping(mapping))
  act(() => monitor.start('Full range', 'Before', 'Yaw'))
  expect(monitor.ready).toBe(false)
  expect(monitor.run).toBeNull()
})

it('discards the active test if an axis disappears', () => {
  connect()
  start()
  pads = [{ ...radio, axes: [0, 0, -1] }]
  tick()
  expect(monitor.run).toBeNull()
  expect(monitor.history).toEqual([])
  tick(300)
  tick()
  expect(monitor.ready).toBe(false)
  expect(monitor.frame.axes).toHaveLength(3)
  expect(monitor.results).toHaveLength(0)
})

it.each([Infinity, NaN, -1.01, 1.01])('rejects invalid input %s without retaining stale values', value => {
  connect()
  start()
  pads = [{ ...radio, axes: [value, 0, -1, 0] }]
  tick()
  tick(300)
  expect(monitor.error).toMatch(/Invalid axis/)
  expect(monitor.frame.axes).toHaveLength(0)
  expect(monitor.history).toHaveLength(0)
  expect(monitor.run).toBeNull()
  expect(monitor.results).toHaveLength(0)
  connect()
  expect(monitor.needsMapping).toBe(true)
})

it('cancels a run if access is revoked and recovers when access returns', () => {
  connect()
  start()
  getGamepads.mockImplementationOnce(() => { throw Error('Access revoked') })
  tick()
  expect(monitor.device).toBeNull()
  expect(monitor.apiError).toMatch(/blocked/)
  expect(monitor.run).toBeNull()
  tick(300)
  tick()
  expect(monitor.apiError).toBe('')
  expect(monitor.device).toEqual(describe(radio))
})

it('cancels on a sampling gap or a hidden tab without saving partial data', () => {
  connect()
  start()
  tick(501)
  expect(monitor.run).toBeNull()
  expect(monitor.error).toMatch(/gap/)
  tick()
  start()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(monitor.run).toBeNull()
  expect(monitor.error).toMatch(/hidden/)
  expect(monitor.results).toEqual([])
})

it('separates histories, results, mapping confirmation and exports even for identical source names', () => {
  tick()
  start()
  finish()
  const sim = monitor.results[0]
  expect(sim.source).toBe('Synthetic')
  const pad = { ...radio, id: demo.id, axes: [0, 0, -1, 0, 0, 0, 0, 0] }
  pads = [pad]
  act(() => monitor.select(describe(pad)))
  tick()
  expect(monitor.needsMapping).toBe(true)
  expect(monitor.history).toHaveLength(1)
  expect(monitor.results).toEqual([])
  start()
  finish()
  expect(monitor.results).toHaveLength(1)
  expect(monitor.results[0].source).toBe('Gamepad')
  for (const csv of [false, true]) {
    expect(resultsData(monitor.results, monitor.source, csv)).not.toContain('Synthetic')
    expect(trace(monitor.history, pad.id, monitor.source, mapping, csv)).not.toContain('Synthetic')
    expect(() => resultsData([sim, ...monitor.results], monitor.source, csv)).toThrow()
  }
  act(() => monitor.select(demo))
  tick()
  expect(monitor.results).toEqual([sim])
  expect(monitor.history.every(f => f.axes[4] === -1)).toBe(true)
  expect(resultsData(monitor.results, monitor.source, true)).not.toContain('Gamepad')
})

it('offers only later compatible After results in the comparison UI', () => {
  connect()
  start()
  finish()
  const before = monitor.results[0]
  const after: Result = { ...before, phase: 'After', timestamp: '2026-02-02T12:00:00Z' }
  const options = (results: Result[]) => {
    const view = document.createElement('div')
    const ui = createRoot(view)
    act(() => ui.render(<Compare results={results} go={() => {}}/>))
    const values = Array.from(view.querySelectorAll<HTMLOptionElement>('select[aria-label="After"] option'), opt => opt.value)
    act(() => ui.unmount())
    return values
  }
  expect(options([before, after])).toEqual([''])
  expect(options([{ ...after, source: 'Synthetic' }, after, before])).toEqual([after.timestamp])
})

it.each([
  ['Center offset', 5, 6],
  ['Jitter & stability', 5, 8],
  ['Full range', 12, 12],
  ['Cross-axis movement', 8, 4],
] as const)('completes synthetic %s without Gamepad API', (kind, seconds, rows) => {
  vi.stubGlobal('navigator', {})
  tick()
  act(() => monitor.start(kind, 'Before', 'Pitch'))
  tick()
  for (let i = 1; i < seconds * 30; i++) tick(1000 / 30)
  expect(monitor.results).toHaveLength(0)
  expect(monitor.elapsed).toBeGreaterThan(seconds - .1)
  tick(40)
  expect(monitor.run).toBeNull()
  expect(monitor.results).toMatchObject([{ kind, source: 'Synthetic', samples: seconds * 30 + 1 }])
  expect(monitor.results[0].metrics).toHaveLength(rows)
  expect(monitor.results[0].metrics.every(m => Number.isFinite(m.value))).toBe(true)
})

it('distinguishes the previous recording during repeat, cancel and retry', () => {
  tick()
  start()
  finish()
  const view = document.createElement('div')
  const ui = createRoot(view)
  const render = () => act(() => ui.render(<Diagnostics m={monitor} compare={() => {}}/>))
  try {
    render()
    expect(view.querySelector('progress')?.value).toBe(0)
    start()
    tick(250)
    render()
    expect(view.querySelector('.report h2')?.textContent).toBe('Previous result')
    expect(view.querySelector('progress')?.value).toBe(.25)
    act(() => view.querySelector<HTMLButtonElement>('.fields button')!.click())
    render()
    expect(view.textContent).toContain('Canceled')
    expect(monitor.results).toHaveLength(1)
    act(() => view.querySelector<HTMLButtonElement>('.fields button')!.click())
    tick()
    finish()
    render()
    expect(view.querySelector('.report h2')?.textContent).toBe('Latest result')
    expect(monitor.results).toHaveLength(2)
    start()
    tick(501)
    render()
    expect(monitor.error).toContain('Measurement canceled due to a gap')
    expect(view.querySelector('[role=status]')?.textContent).toContain('Check the alert above')
    expect(monitor.results).toHaveLength(2)
  } finally { act(() => ui.unmount()) }
})

it('opens Compare on the requested baseline even when another test was recorded later', () => {
  tick()
  start()
  finish()
  const before = monitor.results[0]
  const other: Result = { ...before, kind: 'Jitter & stability', timestamp: '2026-12-24T11:10:00Z' }
  const after: Result = { ...before, phase: 'After', timestamp: '2026-12-24T11:11:00Z' }
  const view = document.createElement('div')
  const ui = createRoot(view)
  try {
    act(() => ui.render(<Compare results={[after, other, before]} initialBefore={before.timestamp} go={() => {}}/>))
    expect(view.querySelector<HTMLSelectElement>('select[aria-label="Before"]')?.value).toBe(before.timestamp)
    expect(view.querySelector<HTMLSelectElement>('select[aria-label="After"]')?.value).toBe(after.timestamp)
  } finally { act(() => ui.unmount()) }
})

it('guides a matching After test and explains the center comparison after reconnection', () => {
  connect()
  start()
  finish()
  pads = []
  tick()
  connect()
  act(() => monitor.saveMapping(mapping))
  const view = document.createElement('div')
  const ui = createRoot(view)
  try {
    act(() => ui.render(<Diagnostics m={monitor} compare={() => {}}/>))
    expect(view.textContent).toContain('Calibration Assistant')
    expect(view.textContent).toContain('Hardware')
    const phase = view.querySelector('select')!
    act(() => {
      phase.value = 'After'
      phase.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(view.textContent).toContain('Before recorded')
    act(() => view.querySelector<HTMLButtonElement>('.fields button')!.click())
    tick()
    finish()
    expect(monitor.results[0].phase).toBe('After')
    act(() => ui.render(<Compare results={monitor.results} go={() => {}}/>))
    expect(view.textContent).toContain('closer to zero')
    expect(view.querySelectorAll('.report > .table-wrap tbody tr')).toHaveLength(6)
  } finally { act(() => ui.unmount()) }
})
