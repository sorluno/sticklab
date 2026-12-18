import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Activity, ChartNoAxesColumn, Crosshair, Maximize, Minimize, Pause, Play } from 'lucide-react'
import { channels, type Channel, type Frame, type Mapping } from './analysis'
import { colors, format, Select, Tag } from './ui'
import { stickLayouts, stickPoint } from './stickView'
import type { Monitor } from './useMonitor'

function useDrawing(ref: RefObject<HTMLCanvasElement | null>, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void) {
  const renderer = useRef(draw)
  const paint = () => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { width, height } = canvas.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    const w = Math.round(width * ratio), h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.save()
    renderer.current(ctx, width, height)
    ctx.restore()
  }
  useLayoutEffect(() => {
    renderer.current = draw
    paint()
  })
  useLayoutEffect(() => {
    const observer = new ResizeObserver(paint)
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
}

function line(c: CanvasRenderingContext2D, x: number, y: number, x2: number, y2: number) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}

function Stick({ m, x, y, side }: { m: Monitor; x: Channel; y: Channel; side: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useDrawing(canvas, (ctx, w) => {
    const mid = w / 2, r = mid - 1
    ctx.translate(mid, mid)
    ctx.lineWidth = 1
    for (let i = -4; i <= 4; i++) {
      if (!i) continue
      const p = i * r / 5
      ctx.strokeStyle = '#24292f'
      line(ctx, -mid, p, mid, p)
      line(ctx, p, -mid, p, mid)
      ctx.strokeStyle = '#68717d'
      line(ctx, p, -3, p, 3)
      line(ctx, -3, p, 3, p)
    }
    ctx.strokeStyle = '#555f67'
    line(ctx, -mid, 0, mid, 0)
    line(ctx, 0, -mid, 0, mid)
    ctx.strokeStyle = '#3e4750'
    ctx.setLineDash([3, 5])
    ctx.beginPath()
    ctx.arc(0, 0, r * .8, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#9099a3'
    ctx.beginPath()
    ctx.arc(0, 0, 2.5, 0, 2 * Math.PI)
    ctx.fill()
    const point = stickPoint(m.frame.axes, m.mapping, m.reversedAxes, x, y)
    if (!point) return
    const [px, py] = point
    const color = colors[x]
    ctx.lineCap = 'round'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = color
    let prev = point
    for (let i = m.history.length - 1; i >= 0; i--) {
      const f = m.history[i], age = m.frame.t - f.t
      if (age > 600) break
      const next = stickPoint(f.axes, m.mapping, m.reversedAxes, x, y)
      if (!next) break
      ctx.globalAlpha = .68 * (1 - age / 600)
      line(ctx, prev[0] * r, prev[1] * r, next[0] * r, next[1] * r)
      prev = next
    }
    ctx.globalAlpha = 1
    ctx.translate(px * r, py * r)
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(0, 0, 5, 0, 2 * Math.PI)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 0, 9.5, 0, 2 * Math.PI)
    ctx.stroke()
  })
  return <div className="stick">
    <div className="pad">
      <canvas ref={canvas} aria-label={side + ' stick position. X: ' + x + ', Y: ' + y}/>
      <span>{side}</span>
    </div>
    <div className="coordinates">
      {[x, y].map((channel, i) => <div key={channel}>
        <span className="axis-id">{i === 0 ? 'X' : 'Y'}</span>
        <Tag channel={channel}/><code>{format(m.frame.axes[m.mapping[channel]])}</code>
      </div>)}
    </div>
  </div>
}

function Axes({ m }: { m: Monitor }) {
  const count = m.device?.count ?? 0
  return <section className="axes">
    <div className="head"><h2><ChartNoAxesColumn/>Axis monitor</h2><span className="counter">{count} axes</span></div>
    <div className="axis-list">
      {Array.from({ length: count }, (_, i) => {
        const channel = channels.find(c => m.mapping[c] === i)
        const n = m.frame.axes[i]
        const color = channel ? colors[channel] : '#828c99'
        const percent = Math.min(1, Math.abs(n ?? 0)) * 50
        return <div className="axis-row" key={i}>
          <span className="axis-id">A{i}</span>
          {channel ? <Tag channel={channel}/> : <span className="aux">Aux {i + 1 - channels.filter(c => m.mapping[c] >= 0 && m.mapping[c] < i).length}</span>}
          <div className="meter">
            <div style={{ background: color, width: percent + '%', left: (n < 0 ? 50 - percent : 50) + '%' }}/>
          </div>
          <code style={{ color: channel ? color : undefined }}>{format(n)}</code>
        </div>
      })}
      {!count && <p className="empty">No axes available</p>}
    </div>
  </section>
}

const left = 44, right = 10, top = 10, bottom = 28
function drawPlot(ctx: CanvasRenderingContext2D, width: number, height: number, frames: Frame[],
  seconds: number, visible: Channel[], mapping: Mapping, cursor: number | null) {
  const w = width - left - right, h = height - top - bottom
  const end = frames.at(-1)?.t ?? 0, start = end - 1000 * seconds
  const x = (f: Frame) => left + (f.t - start) / (1000 * seconds) * w
  const y = (v: number) => top + (1 - v) * h / 2
  ctx.font = '11px "IBM Plex Mono", monospace'
  ctx.fillStyle = '#929ca8'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (const n of [-1, -.5, 0, .5, 1]) {
    ctx.strokeStyle = n === 0 ? '#444c55' : '#2b3037'
    const yy = Math.round(y(n)) + .5
    line(ctx, left, yy, left + w, yy)
    ctx.fillText(format(n, 1), left - 11, yy)
  }
  const ticks = w < 560 || seconds === 5 ? 5 : 10
  ctx.strokeStyle = '#292e34'
  for (let i = 0; i <= ticks; i++) {
    const xx = Math.round(left + w * i / ticks) + .5
    line(ctx, xx, top, xx, top + h)
    ctx.textAlign = i === ticks ? 'right' : 'center'
    ctx.fillText(i === ticks ? '0s' : '−' + (seconds * (ticks-i) / ticks) + 's', xx, height - 8)
  }
  if (!frames.length) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, top - 2, w + 3, h + 4)
  ctx.clip()
  const first = Math.max(0, frames.findIndex(f => f.t >= start) - 1)
  for (const channel of visible) {
    const axis = mapping[channel]
    if (axis < 0) continue
    ctx.strokeStyle = ctx.fillStyle = colors[channel]
    ctx.lineWidth = 1.85
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = first; i < frames.length; i++) {
      const f = frames[i]
      ctx.lineTo(x(f), y(f.axes[axis]))
    }
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(left + w, y(frames.at(-1)!.axes[axis]), 3, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()
  if (cursor === null || cursor < Math.max(left, x(frames[0])) || cursor > w + left) return
  const nearest = frames.reduce((a, b) => Math.abs(x(a)-cursor) < Math.abs(x(b)-cursor) ? a : b)
  const xx = x(nearest)
  ctx.strokeStyle = '#b1b8c2'
  ctx.setLineDash([3, 3])
  line(ctx, xx, top, xx, h + top)
  const bx = xx + 150 > width ? xx - 146 : xx + 10
  ctx.fillStyle = '#0c0f13f5'
  ctx.beginPath()
  ctx.roundRect(bx, top, 136, 34 + visible.length * 20, 6)
  ctx.fill()
  ctx.fillStyle = '#dde2e8'
  ctx.textAlign = 'left'
  ctx.fillText(((nearest.t - end) / 1000).toFixed(3) + ' s', bx + 12, top + 16)
  visible.forEach((c, i) => {
    const n = nearest.axes[mapping[c]]
    ctx.fillStyle = colors[c]
    ctx.fillText(c.padEnd(10) + format(n), bx + 12, top + 38 + i * 20)
    if (n !== undefined) {
      ctx.beginPath()
      ctx.arc(xx, y(n), 3.5, 0, 2 * Math.PI)
      ctx.fill()
    }
  })
}

export function History({ m }: { m: Monitor }) {
  const [seconds, setSeconds] = useState(10)
  const [paused, setPaused] = useState<Frame[] | null>(null)
  const [visible, setVisible] = useState<Channel[]>([...channels])
  const [cursor, setCursor] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  useDrawing(canvas, (ctx, w, h) => drawPlot(ctx, w, h, paused ?? m.history, seconds, visible, m.mapping, cursor))
  useLayoutEffect(() => {
    if (!expanded) return
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [expanded])
  return <section className={'history' + (expanded ? ' expanded' : '')}>
    <div className="head">
      <h2><Activity/>Signal history</h2>
      <div className="legend">{channels.map(c =>
        <button key={c} aria-pressed={visible.includes(c)}
          onClick={() => setVisible(visible.includes(c) ? visible.filter(v => v !== c) : [...visible, c])}>
          <Tag channel={c}/>
        </button>)}</div>
      <div className="actions">
        {paused && <small className="amber">Paused</small>}
        <Select label="History window" value={seconds} onChange={v => setSeconds(+v)}>
          {[5, 10, 30].map(n => <option value={n} key={n}>{n} s</option>)}
        </Select>
        <button className="square" title={paused ? 'Resume chart' : 'Pause chart'} disabled={!m.device}
          onClick={() => setPaused(paused ? null : m.history.slice())}>{paused ? <Play/> : <Pause/>}</button>
        <button className="square" title={expanded ? 'Collapse chart' : 'Expand chart'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize/> : <Maximize/>}</button>
      </div>
    </div>
    <div className="plot">
      <canvas aria-label="Axis values over time" ref={canvas}
        onPointerMove={e => setCursor(e.clientX - e.currentTarget.getBoundingClientRect().left)}
        onPointerLeave={() => setCursor(null)}/>
    </div>
  </section>
}

export function Dashboard({ m }: { m: Monitor }) {
  const [mode, setMode] = useState(2)
  const layout = stickLayouts[mode - 1]
  return <>
    <div className="panels">
      <section className="sticks">
        <div className="head"><h2><Crosshair/>Stick positions</h2>
          <Select label="Stick mode" value={mode} onChange={v => setMode(+v)}>
            {[1, 2, 3, 4].map(n => <option value={n} key={n}>Mode {n}</option>)}
          </Select>
        </div>
        <div className="pads">
          <Stick m={m} side="L" {...layout.left}/>
          <Stick m={m} side="R" {...layout.right}/>
        </div>
      </section>
      <Axes m={m}/>
    </div>
    <History key={JSON.stringify([m.device, m.mapping])} m={m}/>
  </>
}
