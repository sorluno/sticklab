import { useState } from 'react'
import { Activity, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleDot, Download, Github, GitCompareArrows, LockKeyhole, Menu, Move, Play, ScanLine, ShieldCheck, SlidersHorizontal, Usb, X } from 'lucide-react'
import mark from './mark.svg?inline'
import { StickPreview } from './StickPreview'
import { analyze, channels, kinds } from './analysis'
import { initialMapping, simulatedTest, synthetic } from './input'
import { format, Tag, colors, Select } from './ui'
import './landing.css'

const repo = 'https://github.com/sorluno/sticklab'
const features = [
  [Activity, 'Live Input Monitor', 'Move one stick at a time to identify your channels. Watch the traces, pause the graph and inspect individual readings.'],
  [CircleDot, 'Center Offset & Jitter', 'Release the spring-loaded axes to check their resting position. Hold all controls still to measure signal variation.'],
  [Move, 'Full Range', 'Sweep each axis to both ends. Check the lowest and highest readings alongside the percentage of travel observed.'],
  [ScanLine, 'Cross-axis Analysis', 'Move one axis and watch the others. Repeat slowly to see how much your hand movement affects the result.'],
  [SlidersHorizontal, 'Calibration Assistant', 'Record a baseline and follow the EdgeTX steps on your radio. StickLab guides the process and never changes radio settings.'],
  [GitCompareArrows, 'Before / After', 'Repeat the same test and compare matching readings. Check how far the mean sits from zero, regardless of its sign.'],
  [Download, 'JSON & CSV Export', 'Save completed measurements or the last 30 seconds of raw input history. Export before closing the tab.'],
] as const

const map = initialMapping(8)
function example(index: number) {
  const kind = kinds[index]
  const frames = Array.from({length:301}, (_,i) => ({t:i*1000/60, axes:simulatedTest(i/60,kind,'Yaw',map)}))
  return analyze(kind, frames, map, 'Yaw')
}
function Illustration({ id }: { id: number }) {
  const [[center,jitter,range,cross]] = useState(() => kinds.map((_,i) => example(i)))
  const means = center.filter(m => m.name === 'Mean offset')
  const values = synthetic(1.2)
  if (id === 0) return <>{channels.map(c => {
    const n = values[map[c]]
    return <div key={c} className="axis-row"><small>A{map[c]}</small><Tag channel={c}/><div className="meter">
      <div style={{background:colors[c],left:Math.min(50,50+n*50)+'%',width:Math.abs(n)*50+'%'}}/>
    </div><code>{format(n)}</code></div>
  })}</>
  if (id === 4) return <ol className="cal-steps">{['Record your Before measurements','Calibrate manually in EdgeTX','Reconnect and confirm axis mapping','Record After and compare'].map((step,i) =>
    <li key={step}>{i===0 ? <Check/> : '0'+(i+1)}<span>{step}</span></li>)}</ol>
  if (id === 6) return <pre>{'channel,metric,value\n'+means.map(m => m.channel+','+m.name+','+m.value.toFixed(5)).join('\n')}</pre>
  const headings = id===1 ? ['Mean offset','Std. dev.'] : id===2 ? ['Min','Max','Coverage'] : id===3 ? ['Metric','Value'] : ['Before','After','Δ']
  return <div className="table-wrap"><table><thead><tr><th>Axis</th>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{channels.map((c,i) => {
      if ((id===1 || id===5) && c==='Throttle') return null
      const mean = means[i]?.value
      const cells = id===1 ? [format(mean,5), jitter[2*i].value.toFixed(5)] :
        id===2 ? [format(range[i*3].value), format(range[i*3+1].value),range[i*3+2].value.toFixed(1)+'%'] :
        id===3 ? [cross[i].name,cross[i].value.toFixed(5)] :
        [format(mean,4),format(mean/2,4),format(mean/2-mean,4)]
      return <tr key={c}><td><Tag channel={c}/></td>{cells.map((v,j)=><td key={j}>{v}</td>)}</tr>
    })}</tbody></table></div>
}

function Features() {
  const [id,select] = useState(0)
  return <section id="features" className="site-width block">
    <div className="kicker">Features</div>
    <h2>See what your radio sends.</h2>
    <div className="showcase">
      <div className="feature-choice">
        <Select label="Feature" value={id} onChange={v=>select(Number(v))}>
          {features.map(([,title],i)=><option key={title} value={i}>{title}</option>)}
        </Select>
        <p>{features[id][2]}</p>
      </div>
      <div className="feature-list">{features.map(([Icon,title,description],i) =>
        <div key={title}>
          <button aria-pressed={id===i} onClick={()=>select(i)}><Icon/>{title}<ChevronRight/></button>
          {id===i && <p>{description}</p>}
        </div>)}</div>
      <div className="example" aria-live="polite">
        <div className="example-head"><span>{features[id][1]}</span><small>Illustrative data</small></div>
        <Illustration id={id}/>
        <a href="?demo">Explore the demo <ArrowRight/></a>
      </div>
    </div>
  </section>
}

export function Landing() {
  const [open,toggle] = useState(false)
  return <div className="landing" id="top">
    <header><div className="site-width header-row">
      <a className="brand" href="#top"><img src={mark} alt=""/>StickLab</a>
      <nav className={open ? 'open' : ''} onClick={()=>toggle(false)}>
        <a href="#features">Features</a><a href="#how">How it works</a><a href={repo}><Github/>GitHub<ArrowUpRight/></a>
      </nav>
      <a className="cta" href="?app">Launch App <ArrowUpRight/></a>
      <button aria-label="Toggle navigation" aria-expanded={open} onClick={()=>toggle(!open)}>{open ? <X/> : <Menu/>}</button>
    </div></header>
    <main>
      <section className="hero"><div className="site-width hero-inner">
        <div className="pitch">
          <div className="kicker">FPV &amp; RC diagnostics</div>
          <h1>Know your sticks.<br/><em>Fly with confidence.</em></h1>
          <p>Test your FPV radio, measure stick drift and compare inputs directly in your browser.</p>
          <div className="launch"><a className="cta" href="?app">Launch StickLab <ArrowRight/></a><a className="cta secondary" href="?demo"><Play/>Try Demo</a></div>
          <div className="assurances"><ShieldCheck/>Read-only <i/> Local processing <i/> Open source</div>
        </div>
        <StickPreview/>
      </div></section>
      <Features/>
      <section id="how" className="block"><div className="site-width">
        <div className="kicker">How it works</div>
        <h2>From USB to measurements.</h2>
        <div className="steps">{([
          [Usb,'Connect your radio.','Use a USB data cable and select USB Joystick. Open StickLab in a desktop browser and move a stick to wake up the connection.'],
          [Move,'Move your sticks.','Check each axis in the monitor. Match Roll, Pitch, Yaw and Throttle to your radio and confirm the mapping.'],
          [Activity,'Analyze your inputs.','Run a guided test and compare the results. Readings reflect the browser signal and cannot identify the cause of a hardware issue.'],
        ] as const).map(([Icon,title,copy],i)=><div key={title}><span>0{i+1}<Icon/></span><h3>{title}</h3><p>{copy}</p></div>)}</div>
      </div></section>
      <section className="site-width privacy"><LockKeyhole/><div><h2>Your inputs stay on your device.</h2><p>StickLab processes radio data locally in this tab. No account, installation or telemetry. Export the readings you want to keep before reloading.</p></div>
        <a href="?app" className="cta">Launch StickLab <ArrowRight/></a></section>
    </main>
    <footer><div className="site-width"><a className="brand" href="#top"><img src={mark} alt=""/>StickLab</a>
      <a href={repo}>GitHub</a><a href={repo+'#readme'}>Documentation</a><a href="https://github.com/sorluno">@sorluno</a>
    </div></footer>
  </div>
}
