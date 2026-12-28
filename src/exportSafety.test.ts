import { expect, it } from 'vitest'
import type { Result } from './analysis'
import { resultsData, trace } from './export'

const mapping = { Roll: 0, Pitch: 1, Yaw: 3, Throttle: 2 }
const frames = [{ t: 10, axes: [-.125, 0, -1, 0] }, { t: 20, axes: [-.125, 0, -1, 0] }]

function fixture(device: string): Result {
  return {
    source: 'Gamepad', device, mapping, kind: 'Center offset', phase: 'Before',
    timestamp: '2026-01-01T00:00:00Z', durationMs: 10, samples: 2,
    metrics: [{ channel: 'Roll', name: 'Mean offset', value: -.125, unit: '' }],
  }
}

it('preserves a Unicode device name with delimiters, quotes and line breaks in both exports', () => {
  const device = 'Пульт, "Профиль 1"\r\nUSB'
  const csvName = '"Пульт, ""Профиль 1""\r\nUSB"'
  const result = fixture(device)
  expect(resultsData([result], 'Gamepad', true)).toContain('"Gamepad",' + csvName + ',"Before"')
  expect(trace(frames, device, 'Gamepad', mapping, true)).toContain('"Gamepad",' + csvName + ',0,-0.125,0,-1,0')
  expect(JSON.parse(resultsData([result], 'Gamepad', false))).toEqual([result])
  expect(JSON.parse(trace(frames, device, 'Gamepad', mapping, false)).device).toBe(device)
})

it('formats formula-like device names as text only in CSV and keeps negative readings numeric', () => {
  for (const prefix of ['=', ' +', '-', '@', '\t', '\r', '\n']) {
    const device = prefix + 'RC'
    const result = fixture(device)
    const raw = trace(frames, device, 'Gamepad', mapping, true)
    const csv = resultsData([result], 'Gamepad', true)
    const safe = '"Gamepad","\'' + device + '",'
    expect(raw).toContain(safe + '0,-0.125,0,-1,0')
    expect(csv).toContain(safe + '"Before"')
    expect(csv).toContain('"Mean offset",-0.125,"normalized"')
    expect(JSON.parse(trace(frames, device, 'Gamepad', mapping, false)).device).toBe(device)
    expect(JSON.parse(resultsData([result], 'Gamepad', false))[0].device).toBe(device)
  }
})
