import { channels, validateFrames, type Result, type Frame, type Mapping } from './analysis'

function quote(value: string | number) {
  if (typeof value === 'number') return String(value)
  const safe = /^(?:[\t\r\n]|\s*[=+@-])/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function resultsData(results: Result[], source: Result['source'], csv: boolean) {
  if (!results.length || results.some(r => r.source !== source)) throw Error('Select results from one source.')
  if (!csv) return JSON.stringify(results, null, 2)
  const rows = results.flatMap(r => r.metrics.map(m => [
    r.timestamp, r.source, r.device, r.phase, r.kind, r.driver ?? '', r.durationMs, r.samples,
    ...channels.map(c => r.mapping[c]), m.channel, m.name, m.value, m.unit || 'normalized',
  ]))
  return ['timestamp,source,device,phase,test,driven_axis,duration_ms,samples,roll_axis,pitch_axis,yaw_axis,throttle_axis,channel,metric,value,unit',
    ...rows.map(row => row.map(quote).join(','))].join('\r\n')
}

export function trace(frames: Frame[], device: string, source: Result['source'], mapping: Mapping, csv: boolean) {
  validateFrames(frames)
  const samples = frames.map(f => ({ elapsedMs: f.t - frames[0].t, axes: f.axes }))
  if (!csv) return JSON.stringify({ device, source, mapping, samples })
  return [
    ['source', 'device', 'elapsed_ms', ...frames[0].axes.map((_, i) => 'axis_' + i)].join(','),
    ...samples.map(s => [source, device, s.elapsedMs, ...s.axes].map(quote).join(',')),
  ].join('\r\n')
}

export function download(data: string, name: string, csv: boolean) {
  const url = URL.createObjectURL(new Blob([data], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'sticklab-' + name + '-' + Date.now() + (csv ? '.csv' : '.json')
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
