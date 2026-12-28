import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { Activity, CircleHelp, Download, FlaskConical, GitCompareArrows, ShieldCheck, SlidersHorizontal, Usb, X } from 'lucide-react'
import { createRoot } from 'react-dom/client'

import '@fontsource/ibm-plex-mono/cyrillic-400.css'
import '@fontsource/ibm-plex-mono/cyrillic-500.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { LanguageSwitch, LocaleProvider, useLocale } from './i18n'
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
type Page = keyof typeof pages

function App() {
  const { t } = useLocale()
  const { app, monitor, deviceName } = t
  const m = useMonitor(demoRequested)
  const [page, setPage] = useState<Page>('Monitor')
  const openDiagnostics = useCallback(() => setPage('Diagnostics'), [])
  useLayoutEffect(() => {
    document.title = m.demoMode ? app.titles.demo : preview ? app.titles.preview : app.titles.app
  }, [m.demoMode, app])
  const [beforeId, setBeforeId] = useState('')
  const [dialog, open] = useState<DialogName | null>(null)
  useEffect(() => {
    if (m.device && !m.demoMode) open(null)
    if (!m.device) open(prev => prev === 'Axis mapping' ? null : prev)
  }, [m.device, m.demoMode])

  return <>
    <a className="skip" href="#workspace">{app.skip}</a>
    <header>
      <div className="wrap header-inner">
        <div className="brand"><img src={mark} alt=""/>StickLab</div>
        <nav>{(Object.keys(pages) as Page[]).map(name => {
          const Icon = pages[name]
          return <button key={name} onClick={() => { setBeforeId(''); setPage(name) }} aria-current={page === name ? 'page' : undefined}>
            <Icon/>{app.pages[name]}{name === 'Diagnostics' && !!m.run && <i className="dot"/>}
          </button>
        })}</nav>
        <div className="actions">
          <LanguageSwitch/>
          <button className="guide" title={monitor.dialogs.Guide} onClick={() => open('Guide')}><CircleHelp/><span>{monitor.dialogs.Guide}</span></button>
          <button className="export" title={app.export} onClick={() => open('Export data')} disabled={!m.device?.count && !m.results.length}><Download/><span>{app.export}</span></button>
        </div>
      </div>
    </header>
    <main className="wrap" id="workspace" tabIndex={-1}>
      {preview && <p className="amber"><strong>{app.preview}</strong></p>}
      <section className="device">
        <RadioIcon/>
        <div className="description">
          <div className="title-line">
            <h1 title={m.device ? deviceName(m.device.id) : undefined}>{m.device ? deviceName(m.device.id) : app.empty}</h1>
            {m.demoMode && <span className="badge">{monitor.demo}</span>}
          </div>
          <div className="sub">
            {m.device ? <><span className="live"><i className="dot"/>{m.demoMode ? monitor.synthetic : app.connected}</span>
              <span>{m.demoMode ? 'EdgeTX' : monitor.gamepad + ' ' + m.device.index}</span><span>{monitor.axesCount(m.device.count)}</span></>
              : app.prompt}
          </div>
        </div>
        <div className="actions">
          <button disabled={(m.device?.count ?? 0) < 4 || !!m.run} onClick={() => open('Axis mapping')}><SlidersHorizontal/>{monitor.dialogs['Axis mapping']}</button>
          <button className="primary" disabled={!!m.run} onClick={() => open('Input source')}><Usb/>{!m.device || m.demoMode ? app.connect : monitor.dialogs['Input source']}</button>
        </div>
      </section>
      {m.error && <div role="alert">{t.error(m.error)}<button className="icon" aria-label={app.dismiss} onClick={m.dismiss}><X/></button></div>}
      {m.needsMapping && <div role="alert">{m.device!.count < 4 ? app.missing : app.provisional}</div>}
      {m.apiError && !m.demoMode && <div role="alert">{t.error(m.apiError)}</div>}
      {page === 'Monitor' && <Dashboard m={m}/>}
      <div hidden={page !== 'Diagnostics'} className="diagnostics">
        <Diagnostics key={m.source} m={m} compare={before => { setBeforeId(before?.timestamp ?? ''); setPage('Compare') }}/>
      </div>
      {page === 'Compare' && <Compare key={m.source} demo={m.demoMode} initialBefore={beforeId} results={m.results} go={openDiagnostics}/>}
      <footer>
        <span><ShieldCheck/>{app.privacy}</span>
        <span>{m.run ? app.recording + ' · ' + t.diagnostics.kinds[m.run.kind] : preview ? 'StickLab Preview' : 'StickLab v0.3.0-dev'}</span>
      </footer>
    </main>
    {dialog && <Dialogs name={dialog} m={m} close={() => open(null)}/>}
  </>
}

createRoot(document.getElementById('root')!).render(
  <LocaleProvider page={showTool ? undefined : 'landing'}>{showTool ? <App/> : <Landing/>}</LocaleProvider>
)
