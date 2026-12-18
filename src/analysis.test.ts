import { describe, expect, it } from 'vitest'
import { analyze, changes, comparable, stats, validMapping, type Frame, type Result } from './analysis'
import { initialMapping } from './input'

const map = initialMapping(4)
const frames: Frame[] = [
  { t: 0, axes: [-1, .2, -.01, -.9] },
  { t: 15, axes: [0, .1, .01, -.9] },
  { t: 30, axes: [1, .15, .02, -.9] },
]

describe('Sample statistics', () => {
  it('computes population standard deviation around the mean', () => {
    const s = stats([1, 2, 3, 4])
    expect(s.mean).toBe(2.5)
    expect(s.deviation).toBeCloseTo(Math.sqrt(1.25), 12)
    expect(s.span).toBe(3)
  })
  it('preserves tiny variations around a nonzero offset', () => {
    expect(stats([.8 - 1e-9, .8 + 1e-9]).deviation).toBeCloseTo(1e-9, 14)
  })
  it('returns zero for constant input variation', () => {
    expect(stats([-.5, -.5, -.5])).toMatchObject({ mean: -.5, span: 0, deviation: 0 })
  })
  it('rejects empty or nonfinite data', () => {
    expect(() => stats([])).toThrow()
    expect(() => stats([0, Infinity])).toThrow()
    expect(() => stats([NaN])).toThrow()
    expect(() => stats(new Array(2))).toThrow()
  })
})

describe('Axis measurements', () => {
  it('requires four distinct valid indices', () => {
    expect(validMapping(map, 4)).toBe(true)
    for (const Yaw of [-1, .5, 0, 4, NaN]) expect(validMapping({ ...map, Yaw }, 4)).toBe(false)
    expect(validMapping(initialMapping(3), 3)).toBe(false)
  })
  it('skips Throttle even if the axes have been swapped', () => {
    const swapped = { ...map, Roll: 3, Throttle: 0 }
    const result = analyze('Center offset', frames, swapped, 'Pitch')
    expect(result).toHaveLength(6)
    expect(result.some(m => m.channel === 'Throttle')).toBe(false)
    expect(result[0]).toMatchObject({ channel: 'Roll', value: -.9 })
    expect(result[1].value).toBe(.9)
    expect(result[4].value).toBeCloseTo(.02 / 3)
    expect(result[5].value).toBe(.02)
  })
  it('reports both jitter metrics including stationary throttle', () => {
    const metrics = analyze('Jitter & stability', frames, map, 'Roll')
    expect(metrics).toHaveLength(8)
    expect(metrics[0].value).toBeCloseTo(Math.sqrt(2 / 3))
    expect(metrics[1].value).toBe(2)
    expect(metrics.slice(-2).map(m => m.value)).toEqual([0, 0])
  })
  it('normalizes observed spans against two units of full scale', () => {
    const metrics = analyze('Full range', frames, map, 'Roll')
    expect(metrics.slice(0, 3).map(m => m.value)).toEqual([-1, 1, 100])
    expect(metrics.filter(m => m.unit === '%').map(m => m.value)).toEqual([100, 5, 1.5, 0])
  })
  it('uses the first reading as baseline and includes the driven span', () => {
    const metrics = analyze('Cross-axis movement', frames, map, 'Roll')
    expect(metrics[0]).toMatchObject({ channel: 'Roll', name: 'Driven span', value: 2 })
    expect(metrics.slice(1).map(m => m.value)).toEqual([.1, .03, 0])
    expect(analyze('Cross-axis movement', frames, map, 'Throttle')[3].value).toBe(0)
  })
  it('rejects an incomplete capture', () => {
    expect(() => analyze('Full range', frames.slice(0, 1), map, 'Yaw')).toThrow()
    expect(() => analyze('Full range', [...frames, { t: 41, axes: [1] }], map, 'Yaw')).toThrow()
  })
  it('rejects malformed or out-of-range samples even in auxiliary channels', () => {
    for (const n of [1.01, -1.01, NaN, Infinity]) {
      const capture = frames.map(f => ({ ...f, axes: [...f.axes, n] }))
      expect(() => analyze('Full range', capture, map, 'Yaw')).toThrow()
    }
    expect(() => analyze('Center offset', [...frames, { t: 31, axes: [0, 0, 0] }], map, 'Roll')).toThrow()
  })
  it('requires chronological finite sample times and rejects gaps above 500 ms', () => {
    for (const t of [NaN, Infinity, -1, 0, 501]) {
      expect(() => analyze('Jitter & stability', [frames[0], { ...frames[1], t }], map, 'Roll')).toThrow()
    }
    expect(analyze('Full range', [frames[0], { ...frames[1], t: 500 }], map, 'Roll')).toHaveLength(12)
  })
  it('measures cross-axis change relative to the first reading, not the span', () => {
    const data = [0, -.3, .2].map((p, i) => ({ t: i, axes: [0, p, i - 1, 0] }))
    const metrics = analyze('Cross-axis movement', data, { ...map, Yaw: 3, Throttle: 2 }, 'Throttle')
    expect(metrics.map(m => m.value)).toEqual([0, .3, 0, 2])
  })
  it('measures signed mean and absolute peak independently when readings straddle zero', () => {
    const data = [-.3, .1].map((v, t) => ({ t, axes: [v, 0, 0, -1] }))
    const result = analyze('Center offset', data, map, 'Pitch')
    expect(result[0].value).toBeCloseTo(-.1, 12)
    expect(result[1].value).toBe(.3)
  })
})

const before: Result = {
  source: 'Synthetic', device: 'Test fixture', kind: 'Full range', phase: 'Before',
  mapping: map, durationMs: 30, timestamp: '2026-01-01T00:00:00Z', samples: 3,
  metrics: analyze('Full range', frames, map, 'Roll'),
}

describe('Comparison', () => {
  it('calculates after minus before, including percentage points', () => {
    const after: Result = { ...before, phase: 'After', metrics: analyze('Full range', frames.slice(1), map, 'Roll') }
    expect(changes(before, after).slice(0, 3).map(m => m.delta)).toEqual([1, 0, -50])
  })
  it('rejects a changed source, device, mapping, test or driver', () => {
    for (const change of [{ source: 'Gamepad' }, { device: 'Other' }, { mapping: { ...map, Pitch: 4 } },
      { kind: 'Center offset' }, { driver: 'Yaw' }] as Partial<Result>[]) {
      const after: Result = { ...before, phase: 'After', ...change }
      expect(comparable(before, after)).toBe(false)
      expect(() => changes(before, after)).toThrow()
    }
  })
  it('rejects two Before runs, reversed phases, and missing, reordered or mismatched metrics', () => {
    const after: Result = { ...before, phase: 'After' }
    expect(comparable(before, after)).toBe(true)
    expect(comparable(before, before)).toBe(false)
    expect(comparable(after, before)).toBe(false)
    const [first, ...rest] = before.metrics
    for (const metrics of [rest, [...rest, first], [{ ...first, unit: '%' as const }, ...rest],
      [{ ...first, value: NaN }, ...rest]]) {
      expect(() => changes(before, { ...after, metrics })).toThrow()
    }
  })
})
