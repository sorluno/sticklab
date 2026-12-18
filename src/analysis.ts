export const channels = ['Roll', 'Pitch', 'Yaw', 'Throttle'] as const
export type Channel = typeof channels[number]
export type Mapping = Record<Channel, number>
export const kinds = ['Center offset', 'Jitter & stability', 'Full range', 'Cross-axis movement'] as const
export type Kind = typeof kinds[number]
export type Phase = 'Before' | 'After'
export type Frame = { t: number; axes: readonly number[] }
export const maxGapMs = 500
export type Metric = { channel: Channel; name: string; value: number; unit: '' | '%' }
export type Result = {
  source: 'Synthetic' | 'Gamepad'
  device: string
  mapping: Mapping
  kind: Kind
  driver?: Channel
  phase: Phase
  timestamp: string
  samples: number
  durationMs: number
  metrics: Metric[]
}

export function validMapping(map: Mapping, count: number) {
  const values = channels.map(c => map[c])
  return new Set(values).size === 4 && values.every(v => Number.isInteger(v) && v >= 0 && v < count)
}

export function validAxes(axes: readonly number[]) {
  for (const n of axes) {
    if (!Number.isFinite(n) || n < -1 || n > 1) return false
  }
  return true
}

export function validateFrames(frames: readonly Frame[]) {
  const count = frames[0]?.axes?.length
  if (!count) throw Error('No axis data available.')
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]
    if (f?.axes?.length !== count || !validAxes(f.axes)) throw Error('Invalid or missing axis data.')
    if (!Number.isFinite(f.t) || (i && f.t <= frames[i - 1].t)) throw Error('Invalid sample timing.')
  }
}

export function stats(values: readonly number[]) {
  if (!values.length) throw Error('Invalid sample data.')
  let min = Infinity, max = -Infinity, mean = 0, m2 = 0
  for (const [i, value] of values.entries()) {
    if (!Number.isFinite(value)) throw Error('Invalid sample data.')
    min = Math.min(min, value)
    max = Math.max(max, value)
    const delta = value - mean
    mean += delta / (i + 1)
    m2 += delta * (value - mean)
  }
  return { min, max, mean, span: max - min, deviation: Math.sqrt(m2 / values.length) }
}

export function analyze(kind: Kind, frames: readonly Frame[], map: Mapping, driver: Channel): Metric[] {
  validateFrames(frames)
  if (frames.length < 2 || !validMapping(map, frames[0].axes.length)) throw Error('Insufficient data or invalid mapping.')
  if (frames.some((f, i) => i > 0 && f.t - frames[i - 1].t > maxGapMs)) throw Error('Gap in browser samples.')
  if (kind === 'Cross-axis movement' && !channels.includes(driver)) throw Error('Invalid driven axis.')
  const metrics: Metric[] = []
  for (const channel of channels) {
    if (kind === 'Center offset' && channel === 'Throttle') continue
    const values = frames.map(f => f.axes[map[channel]])
    const { min, max, mean, span, deviation } = stats(values)
    const add = (name: string, value: number, unit: Metric['unit'] = '') =>
      metrics.push({ channel, name, value, unit })
    switch (kind) {
      case 'Center offset':
        add('Mean offset', mean)
        add('Peak |offset|', Math.max(Math.abs(min), Math.abs(max)))
        break
      case 'Jitter & stability':
        add('Std. deviation', deviation)
        add('Peak to peak', span)
        break
      case 'Full range':
        add('Minimum', min)
        add('Maximum', max)
        add('Coverage', span / 2 * 100, '%')
        break
      case 'Cross-axis movement':
        if (channel === driver) add('Driven span', span)
        else add('Peak change', Math.max(Math.abs(max - values[0]), Math.abs(min - values[0])))
    }
  }
  return metrics
}

export function comparable(a: Result, b: Result) {
  return a.phase === 'Before' && b.phase === 'After' &&
    a.source === b.source && a.device === b.device && a.kind === b.kind &&
    a.driver === b.driver && channels.every(c => a.mapping[c] === b.mapping[c]) &&
    a.metrics.length === b.metrics.length && a.metrics.every((m, i) => {
      const peer = b.metrics[i]
      return peer?.channel === m.channel && peer.name === m.name && peer.unit === m.unit &&
        Number.isFinite(m.value) && Number.isFinite(peer.value)
    })
}

export function changes(before: Result, after: Result) {
  if (!comparable(before, after)) throw Error('Incompatible measurements.')
  return before.metrics.map((m, i) => ({
    ...m, after: after.metrics[i].value, delta: after.metrics[i].value - m.value,
  }))
}
