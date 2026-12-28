import { expect, it } from 'vitest'
import { analyze, changes, type Channel, type Frame, type Kind, type Mapping, type Result } from './analysis'

// Independent fixture in integer counts. None of the traces use the demo generator.
const scale = 2048
const map: Mapping = { Roll: 6, Pitch: 0, Yaw: 4, Throttle: 2 }
const channels: Channel[] = ['Roll', 'Pitch', 'Yaw', 'Throttle']
const counts = {
  Roll: [0, -1800, 2048, 216, -90, 400, 0],
  Pitch: [120, -3, 184, 0, 0],
  Yaw: [-7, -15, 2, -15, 1, 0],
  Throttle: [-2048, -2047, -2048, -2048],
}

// Repeated reads and uneven timing must retain equal per-frame weight.
const frames: Frame[] = Array.from({ length: 2048 }, (_, i) => {
  const axes = [0, -1, 0, 1, 0, -1, 0, 1]
  for (const c of channels) axes[map[c]] = counts[c][i % counts[c].length] / scale
  return { t: i * 5 + (i % 3), axes }
})

it('matches a two-pass population calculation for all axes including one-count throttle jitter', () => {
  const jitter = analyze('Jitter & stability', frames, map, 'Yaw')
  const center = analyze('Center offset', frames, map, 'Yaw')
  for (const channel of channels) {
    const raw = frames.map(f => f.axes[map[channel]] * scale)
    const mean = raw.reduce((s, x) => s + x, 0) / raw.length
    const variance = raw.reduce((s, x) => s + (x - mean) ** 2, 0) / raw.length
    const [sigma, span] = jitter.filter(m => m.channel === channel)
    expect(sigma.name).toBe('Std. deviation')
    expect(sigma.value).toBeCloseTo(Math.sqrt(variance) / scale, 12)
    expect(span.value).toBe((Math.max(...raw) - Math.min(...raw)) / scale)
    const offsets = center.filter(m => m.channel === channel)
    if (channel === 'Throttle') {
      expect(offsets).toEqual([])
    } else {
      expect(offsets[0].value).toBeCloseTo(mean / scale, 12)
      expect(offsets[1].value).toBe(Math.max(...raw.map(Math.abs)) / scale)
    }
  }
})

it.each(channels)('checks every cross-axis peak against all displacements while driving %s', driver => {
  const metrics = analyze('Cross-axis movement', frames, map, driver)
  expect(metrics).toHaveLength(4)
  for (const channel of channels) {
    const raw = counts[channel]
    // Enumerate all pairs for driven travel, otherwise compare to the starting position.
    const origins = channel === driver ? raw : [raw[0]]
    const peak = Math.max(...origins.flatMap(origin => raw.map(x => Math.abs(x - origin))))
    expect(metrics).toContainEqual({
      channel, name: channel === driver ? 'Driven span' : 'Peak change', value: peak / scale, unit: '',
    })
  }
})

function measure(kind: Kind, phase: Result['phase'], yaw: number[]): Result {
  const samples = yaw.map((v, i) => ({ t: i * 250, axes: [0, 0, -1, 0, v, 0, 0, 0] }))
  return {
    source: 'Synthetic', device: 'Reference', mapping: map, kind, phase,
    timestamp: phase === 'Before' ? '2026-01-01T00:00:00Z' : '2026-01-01T00:01:00Z',
    samples: samples.length, durationMs: samples.at(-1)!.t, metrics: analyze(kind, samples, map, 'Yaw'),
  }
}

it('reports signed endpoint changes and percentage points for asymmetric travel', () => {
  const before = measure('Full range', 'Before', [-1, 0, .25])
  const after = measure('Full range', 'After', [-.875, .875])
  const yaw = changes(before, after).filter(m => m.channel === 'Yaw')
  expect(yaw.map(m => [m.name, m.value, m.after, m.delta, m.unit])).toEqual([
    ['Minimum', -1, -.875, .125, ''],
    ['Maximum', .25, .875, .625, ''],
    ['Coverage', 62.5, 87.5, 25, '%'],
  ])
})

it('subtracts unrounded signed offsets even when the displayed means would be identical', () => {
  const before = measure('Center offset', 'Before', [-.000004, -.000004])
  const after = measure('Center offset', 'After', [-.000001, -.000001])
  const yaw = changes(before, after).filter(m => m.channel === 'Yaw')
  expect(yaw[0].value.toFixed(5)).toBe(yaw[0].after.toFixed(5))
  expect(yaw[0].delta).toBeCloseTo(3e-6, 14)
  expect(yaw[1].delta).toBeCloseTo(-3e-6, 14)
})
