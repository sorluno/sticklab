import { memo, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Activity, Pause, Play } from 'lucide-react'
import { colors, format } from './ui'
import { stickLayouts, stickPoint } from './stickView'
import { initialMapping } from './input'
import { channels } from './analysis'
import { useLocale } from './i18n'

const mapping = initialMapping(4)
const { left, right } = stickLayouts[1]
const ticks = Array.from({length: 72}, (_, i) => i)
const Grid = memo(function Grid() {
  return <g fill="none" stroke="#424c55">
    <path d="M0 120H240 M120 0V240" stroke="#53606b"/>
    <circle cx="120" cy="120" r="95" strokeDasharray="3 4"/>
    {ticks.map(i => <path key={i} transform={`rotate(${i * 5} 120 120)`} d={i % 9 ? 'M120 16v3' : 'M120 12v7'} stroke={i % 9 ? '#374048' : '#89939c'}/>)}
    <path d="M115 120h10M120 115v10" stroke="#b3c0c6" strokeWidth="1.6"/>
  </g>
})

function motion(t: number) {
  return [.48*Math.cos(t*1.7)+.09*Math.sin(t*4.5), .48*Math.sin(t*2.3), .52*Math.sin(t*1.55-1)+.08*Math.sin(t*5), -.42*Math.cos(t*2.2)]
}

export function StickPreview() {
  const { landing: text, monitor } = useLocale().t
  const panel = useRef<HTMLDivElement>(null)
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, show] = useState(false)
  const [time, setTime] = useState(.32)
  const [manual, move] = useState<{side: string; x: number; y: number} | null>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.isIntersecting))
    observer.observe(panel.current!)
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => pause(preference.matches)
    preference.addEventListener('change', update)
    return () => { observer.disconnect(); preference.removeEventListener('change', update) }
  }, [])
  useEffect(() => {
    if (paused || !visible) return
    let frame = 0, last = performance.now()
    const draw = (t: number) => {
      if (t - last >= 32) {
        const dt = Math.min(t-last, 65)
        setTime(prev => prev + dt / 1000)
        last = t
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [paused, visible])

  const axes = motion(time)
  const samples = Array.from({length:181},(_,j) => motion(time+(j-180)*.055))
  function pad(side: 'L' | 'R', { x, y }: typeof left | typeof right) {
    const active = manual?.side === side
    if (active) {
      axes[mapping[x]] = manual.x
      axes[mapping[y]] = manual.y
    }
    const unit = (v: number) => Math.min(1, Math.max(-1, v))
    function drag(e: PointerEvent<SVGSVGElement>) {
      const box = e.currentTarget.getBoundingClientRect()
      move({side, x: unit((e.clientX-box.left)/box.width*2-1), y: unit(1-(e.clientY-box.top)/box.height*2)})
    }
    function point(values: number[]) {
      return stickPoint(values, mapping, {}, x, y)!.map(n => 120 + n * 111)
    }
    const [cx, cy] = point(axes)
    const color = colors[x]
    const path = Array.from({length: 32}, (_, i) => point(motion(time-i*.025)).join(',')).join(' ')
    return <div className="gimbal">
      <svg viewBox="0 0 240 240" role="group" tabIndex={0}
        aria-label={`${side === 'L' ? text.left : text.right} · ${x} / ${y}. ${text.padHelp}`}
        onKeyDown={e => {
          if (e.key === 'Escape') move(null)
          const dx = e.key === 'ArrowLeft' ? -.1 : e.key === 'ArrowRight' ? .1 : 0
          const dy = e.key === 'ArrowDown' ? -.1 : e.key === 'ArrowUp' ? .1 : 0
          if (dx || dy) {
            e.preventDefault()
            move({side, x: unit(axes[mapping[x]]+dx), y: unit(axes[mapping[y]]+dy)})
          }
        }}
        onBlur={() => move(null)}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e) }}
        onLostPointerCapture={() => move(null)}>
        <Grid/>
        <text x="12" y="21" fill="#8d9aa5" fontSize="12">{monitor.side[side]}</text>
        <defs><linearGradient id={'tail'+side} gradientUnits="userSpaceOnUse" x1={cx} y1={cy}
          x2={point(motion(time-.775))[0]} y2={point(motion(time-.775))[1]}>
          <stop stopColor={color}/><stop offset="1" stopColor={color} stopOpacity="0"/>
        </linearGradient></defs>
        {!active && <polyline points={path} fill="none" stroke={`url(#tail${side})`} strokeWidth="3" strokeLinejoin="round"/>}
        <g transform={`translate(${cx} ${cy})`} fill={color}>
          <circle r="16" opacity=".1"/><circle r="10" stroke={color} fill="#11181a" strokeWidth="1.6"/>
          <circle r="5.6" style={{filter: 'drop-shadow(0 0 5px '+color+')'}}/>
        </g>
      </svg>
      <div className="readout">{[x,y].map(c => <div key={c}><span>{c}</span><code style={{color:colors[c]}}>{format(axes[mapping[c]])}</code></div>)}</div>
    </div>
  }
  return <div className="instrument" ref={panel}>
    <div className="instrument-bar"><Activity/>{text.monitor} <span className="hint">· {text.drag}</span><small>{text.synthetic}</small>
      <button aria-label={paused ? text.play : text.pause} onClick={() => pause(!paused)}>{paused ? <Play/> : <Pause/>}</button>
    </div>
    <div className="gimbals">{pad('L',left)}{pad('R',right)}</div>
    <svg className="scope" viewBox="0 0 540 82" preserveAspectRatio="none" aria-hidden="true">
      {channels.map((c,i) => <polyline key={c} stroke={colors[c]} fill="none" strokeWidth="1.6" points={
        samples.map((sample,j) => j*3 + ',' + (41-58*(j===180 ? axes : sample)[i]).toFixed(2)).join(' ')
      }/>)}
    </svg>
  </div>
}
