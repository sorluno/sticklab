import { expect, it } from 'vitest'
import { describe, initialMapping, readPads, sameDevice, simulatedTest, synthetic } from './input'
import { resultsData, trace } from './export'
import { analyze, type Result } from './analysis'

it('filters empty slots and disconnected gamepads', () => {
  const pad = { connected: true, id: 'Mock', index: 2, axes: [0, 1] }
  expect(readPads({ getGamepads: () => [null, { ...pad, connected: false }, pad] })).toEqual([pad])
  expect(describe(pad)).toEqual({ id: 'Mock', index: 2, count: 2 })
  expect(sameDevice(describe(pad), { ...describe(pad), count: 3 })).toBe(false)
})

it('reports missing and denied browser access', () => {
  expect(() => readPads({})).toThrow(/unavailable/)
  expect(() => readPads({ getGamepads: () => { throw Error() } })).toThrow(/blocked/)
})

it('keeps eight demo axes inside normalized bounds', () => {
  for (let t = -30; t <= 30; t += .1) {
    const axes = synthetic(t)
    expect(axes.length).toBe(8)
    expect(axes.every(n => Math.abs(n) <= 1)).toBe(true)
  }
})

it('drives the assigned channel in a synthetic cross-axis test', () => {
  const map = { ...initialMapping(8), Yaw: 6 }
  const axes = simulatedTest(Math.PI / 4.8, 'Cross-axis movement', 'Yaw', map)
  expect(axes[6]).toBeCloseTo(1)
  expect(Math.abs(axes[0])).toBeLessThan(.02)
})

const mapping = initialMapping(4)
const frames = [{ t: 101, axes: [0, 0, 0, 1] }, { t: 121, axes: [1, 0, 0, 1] }]

it('labels synthetic records and escapes CSV strings', () => {
  const result: Result = {
    device: '=test,"unit"', source: 'Synthetic', phase: 'After', kind: 'Center offset',
    durationMs: 20, timestamp: '2026-01-01T00:00:00Z', mapping, samples: 2,
    metrics: analyze('Center offset', frames, mapping, 'Roll'),
  }
  const csv = resultsData([result], 'Synthetic', true)
  expect(csv.split('\r\n')).toHaveLength(7)
  expect(csv).toContain('"Synthetic","\'=test,""unit""","After"')
  expect(csv).not.toContain('"Throttle"')
})

it('exports relative sample time and all raw axis values in both formats', () => {
  const json = JSON.parse(trace(frames, 'Test', 'Synthetic', mapping, false))
  expect(json.source).toBe('Synthetic')
  expect(json.mapping).toEqual(mapping)
  expect(json.samples[1]).toEqual({ elapsedMs: 20, axes: frames[1].axes })
  const csv = trace(frames, 'Test', 'Synthetic', mapping, true)
  expect(csv).toContain('elapsed_ms,axis_0,axis_1,axis_2,axis_3')
  expect(csv).toContain('"Synthetic","Test",20,1,0,0,1')
})

it('ignores a malformed controller with no axis array', () => {
  const pad = { connected: true, index: 1, id: 'Mock' }
  expect(readPads({ getGamepads: () => [pad as Gamepad] })).toEqual([])
})

it('rejects invalid controller metadata without losing a valid unnamed gamepad', () => {
  const valid = { connected: true, index: 0, id: '', axes: [0, 0, 0, -1] }
  const invalid = [
    { ...valid, id: { label: 'Not a gamepad ID' } },
    ...[-1, NaN, 1.5].map(index => ({ ...valid, index })),
  ] as unknown as Gamepad[]
  expect(readPads({ getGamepads: () => [...invalid, null, valid] })).toEqual([valid])
})

it('rejects empty or incomplete raw data in both formats', () => {
  for (const csv of [false, true]) {
    expect(() => trace([], 'Test', 'Synthetic', mapping, csv)).toThrow()
    expect(() => trace([{ t: 0, axes: [] }], 'Test', 'Synthetic', mapping, csv)).toThrow()
    expect(() => trace([...frames, { t: 150, axes: [0] }], 'Test', 'Synthetic', mapping, csv)).toThrow()
  }
})

it('keeps phase, driven axis, timestamps, mapping order and precision in both result formats', () => {
  const result: Result = {
    device: 'Fixture', source: 'Synthetic', phase: 'Before', kind: 'Cross-axis movement', driver: 'Pitch',
    durationMs: 20.25, timestamp: '2026-01-01T00:00:00.001Z', mapping: { ...mapping, Yaw: 3, Throttle: 2 },
    samples: 2, metrics: [{ channel: 'Roll', name: 'Peak change', value: 0.000123456789, unit: '' }],
  }
  expect(JSON.parse(resultsData([result], 'Synthetic', false))).toEqual([result])
  const csv = resultsData([result], 'Synthetic', true)
  expect(csv.split('\r\n')[1]).toBe('"2026-01-01T00:00:00.001Z","Synthetic","Fixture","Before","Cross-axis movement","Pitch",20.25,2,0,1,3,2,"Roll","Peak change",0.000123456789,"normalized"')
})
