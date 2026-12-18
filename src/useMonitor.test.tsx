// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { demo, describe, type Pad } from './input'
import { useMonitor, type Monitor } from './useMonitor'
import { resultsData, trace } from './export'
import { Compare } from './Diagnostics'
import type { Result } from './analysis'

const mapping = { Roll: 0, Pitch: 1, Yaw: 3, Throttle: 2 }
const radio: Pad = { connected: true, id: 'Test controller', index: 0, axes: [0, 0, -1, 0] }
let pads: (Pad | null)[]
let root: Root, monitor: Monitor
let clock: number
const callbacks = new Map<number, FrameRequestCallback>()
const getGamepads = vi.fn(() => pads)

function Probe() {
  monitor = useMonitor()
  return null
}

function tick(step = 100) {
  clock += step
  expect(callbacks.size).toBe(1)
  const [id, callback] = callbacks.entries().next().value!
  callbacks.delete(id)
  act(() => callback(clock))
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
