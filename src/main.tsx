import { useEffect, useState } from 'react'
import { Activity, CircleHelp, Download, FlaskConical, GitCompareArrows, ShieldCheck, SlidersHorizontal, Usb, X } from 'lucide-react'
import { createRoot } from 'react-dom/client'

import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { Compare, Diagnostics } from './Diagnostics'
import { Dialogs, type DialogName } from './Dialogs'
import { Dashboard } from './Monitor'
import { useMonitor } from './useMonitor'
import mark from './mark.svg?inline'
import './style.css'
import { Landing } from './Landing'

const query = new URLSearchParams(location.search)
const demoRequested = query.has('demo')
const showTool = demoRequested || query.has('app') || document.body.hasAttribute('data-standalone')

function RadioIcon() {
  return <svg className="radio" viewBox="0 0 74 62" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M34 14V5q0-2 2-2h2q2 0 2 2v9M15 17l-2-7 4-1 3 7m39 1 2-7-4-1-3 7"/>
    <path fill="#20252a" d="M12 17l9-3 7 3h18l7-3 9 3q5 2 6 9l3 23q1 7-6 7h-3l-10-9H22l-10 9H8q-6 0-5-7l3-23q1-7 6-9Z"/>
    {[20,54].map((x,i) => <g key={x}>
      <circle cx={x} cy="30" r="9" fill="#121619"/>
      <circle cx={x} cy="30" r="5" stroke="#656e78"/>
      <path d={'M' + x + ' 30l' + (i ? 3 : -3) + ' -6'} strokeWidth="2.6" stroke="#62e6a8"/>
      <path d={'M' + (x-3) + ' 43h6'}/>
    </g>)}
    <path d="M34 22h6m-5 4h4"/>
    <rect x="31" y="34" width="12" height="9" rx="1.5" fill="#11161a"/>
  </svg>
}

const pages = { Monitor: Activity, Diagnostics: FlaskConical, Compare: GitCompareArrows }
const preview = import.meta.env.MODE === 'preview'
if (showTool) document.title = demoRequested ? 'StickLab — Demo' : preview ? 'StickLab Preview — Calibration Assistant' : 'StickLab — RC Diagnostics'
type Page = keyof typeof pages

function App() {
  const m = useMonitor(demoRequested)
  const [page, setPage] = useState<Page>('Monitor')
  const [beforeId, setBeforeId] = useState('')
  const [dialog, open] = useState<DialogName | null>(null)
  useEffect(() => {
    if (m.device && !m.demoMode) open(null)
    if (!m.device) open(prev => prev === 'Axis mapping' ? null : prev)
  }, [m.device, m.demoMode])

  return <>
    <header>
      <div className="wrap header-inner">
        <div className="brand"><img src={mark} alt=""/>StickLab</div>
        <nav>{(Object.keys(pages) as Page[]).map(name => {
          const Icon = pages[name]
          return <button key={name} onClick={() => { setBeforeId(''); setPage(name) }} aria-current={page === name ? 'page' : undefined}>
            <Icon/>{name}{name === 'Diagnostics' && !!m.run && <i className="dot"/>}
          </button>
        })}</nav>
        <div className="actions">
          <button className="guide" onClick={() => open('Guide')}><CircleHelp/>Guide</button>
          <button onClick={() => open('Export data')} disabled={!m.device?.count && !m.results.length}><Download/>Export</button>
        </div>
      </div>
    </header>
    <main className="wrap">
      {preview && <p className="amber"><strong>PREVIEW</strong> · Calibration Assistant · Test build</p>}
      <section className="device">
        <RadioIcon/>
        <div className="description">
          <div className="title-line">
            <h1 title={m.device?.id}>{m.device?.id ?? 'No device connected'}</h1>
            {m.demoMode && <span className="badge">Demo mode</span>}
          </div>
          <div className="sub">
            {m.device ? <><span className="live"><i className="dot"/>{m.demoMode ? 'Synthetic data' : 'Connected'}</span>
              <b/> {m.demoMode ? 'EdgeTX' : 'Gamepad ' + m.device.index} <b/> {m.device.count} axes</>
              : 'Connect a USB joystick and move a stick to begin.'}
          </div>
        </div>
        <div className="actions">
          <button disabled={(m.device?.count ?? 0) < 4 || !!m.run} onClick={() => open('Axis mapping')}><SlidersHorizontal/>Axis mapping</button>
          <button className="primary" disabled={!!m.run} onClick={() => open('Input source')}><Usb/>{!m.device || m.demoMode ? 'Connect device' : 'Input source'}</button>
        </div>
      </section>
      {m.error && <div role="alert">{m.error}<button className="icon" aria-label="Dismiss" onClick={m.dismiss}><X/></button></div>}
      {m.needsMapping && <div role="alert">{m.device!.count < 4 ? 'Diagnostics require four axes. Monitoring available inputs.' :
        'Axis labels are provisional. Verify each channel in Axis mapping and apply the mapping to enable tests.'}</div>}
      {m.apiError && !m.demoMode && <div role="alert">{m.apiError}</div>}
      {page === 'Monitor' && <Dashboard m={m}/>}
      <div hidden={page !== 'Diagnostics'} className="diagnostics">
        <Diagnostics key={m.source} m={m} compare={before => { setBeforeId(before?.timestamp ?? ''); setPage('Compare') }}/>
      </div>
      {page === 'Compare' && <Compare key={m.source} initialBefore={beforeId} results={m.results} go={() => setPage('Diagnostics')}/>}
      <footer>
        <span><ShieldCheck/>Read-only · Local processing</span>
        <span>{m.run ? 'Recording · ' + m.run.kind : preview ? 'StickLab Preview' : 'StickLab v0.1.0'}</span>
      </footer>
    </main>
    {dialog && <Dialogs name={dialog} m={m} close={() => open(null)}/>}
  </>
}

createRoot(document.getElementById('root')!).render(showTool ? <App/> : <Landing/>)
