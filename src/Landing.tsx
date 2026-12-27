import { useRef, useState } from 'react'
import { Activity, ArrowRight, ArrowUpRight, ChevronRight, CircleDot, Download, Github, GitCompareArrows, LockKeyhole, Menu, Move, Play, ScanLine, SlidersHorizontal, Usb, X } from 'lucide-react'
import mark from './mark.svg?inline'
import { StickPreview } from './StickPreview'
import { analyze, channels, type Kind } from './analysis'
import { initialMapping, simulatedTest } from './input'
import { durations } from './useMonitor'
import { format, Tag, Select } from './ui'
import { useLocale, LanguageSwitch } from './i18n'
import './landing.css'

const repo = 'https://github.com/sorluno/sticklab'
const icons = { compare: GitCompareArrows, center: CircleDot, range: Move, cross: ScanLine, calibration: SlidersHorizontal, export: Download }
type Feature = keyof typeof icons
const features = Object.keys(icons) as Feature[]
const stepIcons = [Usb, Move, Activity]

const map = initialMapping(8)
function example(kind: Kind) {
  const frames = Array.from({length:durations[kind]*60+1}, (_,i) => ({t:i*1000/60, axes:simulatedTest(i/60,kind,'Yaw',map)}))
  return analyze(kind, frames, map, 'Yaw')
}
function Illustration({ id }: { id: Feature }) {
  const { landing: text } = useLocale().t
  const [{ means, repeat, jitter, range, cross }] = useState(() => {
    // Both phases use the same synthetic motion. Never imply a calibration gain.
    const offsets = () => example('Center offset').filter(m => m.name === 'Mean offset')
    return { means: offsets(), repeat: offsets(), jitter: example('Jitter & stability'), range: example('Full range'), cross: example('Cross-axis movement') }
  })
  if (id === 'calibration') return <ol className="cal-steps">{text.calibration.map((step,i) =>
    <li key={step}>0{i+1}<span>{step}</span></li>)}</ol>
  if (id === 'export') return <pre lang="en">{'channel,metric,value\n'+means.map(m => m.channel+','+m.name+','+m.value.toFixed(5)).join('\n')}</pre>
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={text.options[id][0]}><table><thead><tr><th>{text.axis}</th>{text.columns[id].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{channels.map((c,i) => {
      if ((id==='center' || id==='compare') && c==='Throttle') return null
      const mean = means[i]?.value
      const cells = id==='center' ? [format(mean,5), jitter[2*i].value.toFixed(5)] :
        id==='range' ? [format(range[i*3].value), format(range[i*3+1].value),range[i*3+2].value.toFixed(1)+'%'] :
        id==='cross' ? [c === 'Yaw' ? text.driven : text.peak,cross[i].value.toFixed(5)] :
        [format(mean,5),format(repeat[i].value,5),format(repeat[i].value-mean,5)]
      return <tr key={c}><td><Tag channel={c}/></td>{cells.map((v,j)=><td key={j}>{v}</td>)}</tr>
    })}</tbody></table></div>
}

function Features() {
  const { landing: text } = useLocale().t
  const [id,select] = useState<Feature>('compare')
  return <section id="features" className="site-width block">
    <div className="kicker">{text.features}</div>
    <h2>{text.examples}</h2>
    <div className="showcase">
      <div className="feature-choice">
        <Select label={text.feature} value={id} onChange={v=>select(v as Feature)}>
          {features.map(key=><option key={key} value={key}>{text.options[key][0]}</option>)}
        </Select>
        <p>{text.options[id][1]}</p>
      </div>
      <div className="feature-list">{features.map(key => {
        const Icon = icons[key]
        const [title,description] = text.options[key]
        return <div key={key}>
          <button aria-pressed={id===key} onClick={()=>select(key)}><Icon/>{title}<ChevronRight/></button>
          {id===key && <p>{description}</p>}
        </div>
      })}</div>
      <div className="example" aria-live="polite">
        <div className="example-head"><span>{text.options[id][0]}</span><small>{text.synthetic}</small></div>
        <Illustration id={id}/>
        <a href="?demo">{text.demo} <ArrowRight/></a>
      </div>
    </div>
  </section>
}

export function Landing() {
  const { landing: text, app } = useLocale().t
  const menu = useRef<HTMLButtonElement>(null)
  const [open,toggle] = useState(false)
  return <div className="landing" id="top">
    <a className="skip" href="#content">{app.skip}</a>
    <header onKeyDown={event => {
      if (event.key === 'Escape' && open) { toggle(false); menu.current?.focus() }
    }}><div className="site-width header-row">
      <a className="brand" href="#top"><img src={mark} alt=""/>StickLab</a>
      <button ref={menu} className="menu-toggle" aria-label={text.menu} aria-controls="navigation" aria-expanded={open} onClick={()=>toggle(!open)}>{open ? <X/> : <Menu/>}</button>
      <nav id="navigation" className={open ? 'open' : ''} onClick={()=>toggle(false)}>
        <a href="#features">{text.features}</a><a href="#how">{text.how}</a><a href={repo}><Github/>GitHub<ArrowUpRight/></a>
      </nav>
      <LanguageSwitch/>
      <a className="cta" href="?app">{text.launchApp} <ArrowUpRight/></a>
    </div></header>
    <main id="content" tabIndex={-1}>
      <section className="hero"><div className="site-width hero-inner">
        <div className="pitch">
          <div className="kicker">{text.tagline}</div>
          <h1>{text.heading}<br/><em>{text.accent}</em></h1>
          <p>{text.pitch}<strong>{text.comparison}</strong></p>
          <div className="launch"><a className="cta" href="?app" aria-describedby="requirements">{text.launch} <ArrowRight/></a><a className="cta secondary" href="?demo"><Play/>{text.tryDemo}</a></div>
          <div className="requirements" id="requirements"><Usb/>{text.requirements}</div>
        </div>
        <StickPreview/>
      </div></section>
      <Features/>
      <section id="how" className="block"><div className="site-width">
        <div className="kicker">{text.how}</div>
        <h2>{text.instructions}</h2>
        <div className="steps">{stepIcons.map((Icon,i) => {
          const [title,copy] = text.steps[i]
          return <div key={title}><span>0{i+1}<Icon/></span><h3>{title}</h3><p>{copy}</p></div>
        })}</div>
        {import.meta.env.VITE_POCKET_VIDEO === 'true' && <figure className="pocket-video">
          <video controls playsInline muted preload="none" aria-label={text.video} src="./pocket.mp4"/>
          <figcaption>{text.video}</figcaption>
        </figure>}
      </div></section>
      <section className="site-width privacy"><LockKeyhole/><div><h2>{text.privacy}</h2><p>{text.processing}</p></div>
        <a href="?app" className="cta">{text.launch} <ArrowRight/></a></section>
    </main>
    <footer><div className="site-width"><a className="brand" href="#top"><img src={mark} alt=""/>StickLab</a>
      <a href={repo}>GitHub</a><a href={repo+'#readme'}>{text.docs}</a><a href="https://github.com/sorluno">@sorluno</a>
    </div></footer>
  </div>
}
