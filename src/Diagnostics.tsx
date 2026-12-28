import { memo, useState } from 'react'
import { ArrowLeftRight, ChevronRight, CircleDot, ClipboardList, FlaskConical, GitCompareArrows, Move, Play, Square, Waves } from 'lucide-react'
import { changes, channels, comparable, kinds, type Channel, type Kind, type Phase, type Result } from './analysis'
import { durations, type Monitor } from './useMonitor'
import { format, Select, Tag } from './ui'
import { useLocale } from './i18n'

const symbols = [CircleDot, Waves, Move, ArrowLeftRight]

function Assistant({ demo, before, paired }: { demo: boolean; before?: Result; paired: boolean }) {
  const { t: { diagnostics: d } } = useLocale()
  return <details className="assistant">
    <summary>{d.assistant}</summary>
    <p>{demo ? d.practice : d.readOnly}</p>
    <ol>
      <li>{d.firstStep}</li>
      {!demo && d.radioSteps.map(step => <li key={step}>{step}</li>)}
      <li>{d.lastStep}</li>
    </ol>
    <p>{before ? d.recorded + ' · ' + new Date(before.timestamp).toLocaleTimeString('en-GB') +
      ' · ' + (paired ? d.paired : d.waitingAfter) : d.noBaseline}</p>
  </details>
}

function useResultLabels() {
  const { t } = useLocale()
  const d = t.diagnostics
  const describeResult = (r: Result) => d.kinds[r.kind] + (r.driver ? ' · ' + r.driver : '') +
    ' · ' + new Date(r.timestamp).toLocaleTimeString('en-GB') + ' · ' + d.source[r.source] + ' · ' + t.deviceName(r.device)
  return { d, describeResult }
}

function DataTable({ result, after }: { result: Result; after?: Result }) {
  const { d, describeResult } = useResultLabels()
  const compared = after && changes(result, after)
  const metrics: Record<string, string> = d.metrics
  return <>
    {after && <p>{d.interpretation[result.kind]} {result.source === 'Synthetic' ? d.syntheticTiming : d.checkRadio}</p>}
    {[result, ...(after ? [after] : [])].map(r =>
      <p className="metadata" key={r.timestamp}>{d.phase[r.phase]} · {describeResult(r)} · {d.samples(r.samples)} · {(r.durationMs / 1000).toFixed(2)} {d.seconds}</p>)}
    <div className="table-wrap" tabIndex={0} role="region" aria-label={d.kinds[result.kind]}>
      <table className={after ? 'comparison' : undefined}><thead><tr>
        <th>{d.axis}</th><th>{d.metric}</th><th>{d.phase[result.phase]}</th>
        {after && <><th>{d.phase.After}</th><th>{d.delta}</th></>}
      </tr></thead>
        <tbody>{result.metrics.map(({ channel, name, value, unit }, i) => <tr key={channel + name}>
          <td><Tag channel={channel}/> <small>A{result.mapping[channel]}</small></td>
          <td>{metrics[name] ?? name}</td>
          <td>{value.toFixed(unit ? 2 : 5)}{unit}</td>
          {compared && <>
            <td>{compared[i].after.toFixed(unit ? 2 : 5)}{unit}</td>
            <td>{format(compared[i].delta, unit ? 2 : 5)}{unit ? ' ' + d.pp : ''}</td>
          </>}
        </tr>)}</tbody>
      </table>
    </div>
    {result.driver && [result, after].some(r => r && r.metrics.find(m => m.channel === r.driver)!.value < .1) &&
      <p className="amber">{d.lowMovement}</p>}
  </>
}

export function Diagnostics({ m, compare }: { m: Monitor; compare: (before?: Result) => void }) {
  const { t: { diagnostics: d } } = useLocale()
  const [kind, setKind] = useState<Kind>(m.run?.kind ?? kinds[0])
  const [phase, setPhase] = useState<Phase>(m.run?.phase ?? 'Before')
  const [driver, setDriver] = useState<Channel>(m.run?.driver ?? 'Roll')
  const [canceledInput, setCanceled] = useState<Pick<Monitor, 'device' | 'mapping'> | null>(null)
  const canceled = canceledInput?.device === m.device && canceledInput.mapping === m.mapping
  const matches = (r: Result) => r.kind === kind && (kind !== kinds[3] || r.driver === driver) &&
    r.device === m.device?.id && r.source === m.source &&
    channels.every(c => m.mapping[c] === r.mapping[c])
  const last = m.results.find(matches)
  const before = m.results.find(r => r.phase === 'Before' && matches(r))
  const paired = !!before && !!last && comparable(before, last)
  return <>
    <div className="test-layout">
      <section className="test-list">
        <div className="head"><h2><FlaskConical/>{d.title}</h2></div>
        {kinds.map((name, i) => {
          const Icon = symbols[i]
          return <button key={name} disabled={!!m.run} aria-pressed={kind === name} onClick={() => { setCanceled(null); setKind(name) }}>
            <Icon/>{d.kinds[name]}<ChevronRight/>
          </button>
        })}
      </section>
      <section className="setup">
        <div className="head"><h2>{d.kinds[kind]}</h2><span className="counter">{durations[kind]} {d.seconds}</span></div>
        <Assistant demo={m.demoMode} before={before} paired={paired}/>
        <p>{m.demoMode ? d.synthetic : d.instructions[kind]}</p>
        <div className="fields" onChange={() => setCanceled(null)}>
          <label>{d.calibration}
            <Select label={d.phaseLabel} value={phase} disabled={!!m.run} onChange={v => setPhase(v as Phase)}>
              <option value="Before">{d.phase.Before}</option><option value="After">{d.phase.After}</option>
            </Select>
          </label>
          {kind === kinds[3] && <label>{d.driver}
            <Select label={d.driver} value={driver} disabled={!!m.run} onChange={v => setDriver(v as Channel)}>
              {channels.map(c => <option key={c}>{c}</option>)}
            </Select>
          </label>}
          {m.run ? <button key="cancel" onClick={() => { setCanceled({ device: m.device, mapping: m.mapping }); m.cancel() }}><Square/>{d.cancel} · {Math.max(0, durations[kind] - m.elapsed).toFixed(1)} {d.seconds}</button>
            : <button key="start" className="primary" disabled={!m.ready} onClick={() => { setCanceled(null); m.start(kind, phase, driver) }}>
              <Play/>{m.demoMode ? d.startDemo : d.start}</button>}
        </div>
        <progress aria-label={d.progress} max={durations[kind]} value={Math.max(0,m.elapsed)}/>
        <p role="status">{m.run ? d.running : canceled ? d.canceled :
          m.error ? d.interrupted : !m.ready ? d.waiting :
          phase === 'After' && !before ? d.needBefore :
          last?.phase === phase ? d.available(d.phase[phase]) : d.ready(d.phase[phase])}</p>
        {!m.ready && !m.needsMapping && <p className="amber">{d.needDevice}</p>}
        <div className="readings">{channels.filter(c => kind !== kinds[0] || c !== 'Throttle').map(c =>
          <span key={c}><Tag channel={c}/><code>{format(m.frame.axes[m.mapping[c]])}</code></span>)}</div>
      </section>
    </div>
    <section className="report">
      <div className="head"><h2><ClipboardList/>{m.run && !last ? d.recording :
        last && (m.run || canceled || m.error || last.phase !== phase) ? d.previous : d.latest}</h2>
        <button disabled={!before || !!m.run} onClick={() => compare(before)}><GitCompareArrows/>{d.compare}</button></div>
      {last ? <DataTable result={last}/> : <p>{m.run ? d.pending : d.empty}</p>}
    </section>
  </>
}

// Completed results do not change with each live monitor frame.
export const Compare = memo(function Compare({ results, go, initialBefore = '', demo = false }: {
  results: Result[]; go: () => void; initialBefore?: string; demo?: boolean
}) {
  const { d, describeResult } = useResultLabels()
  const [beforeId, setBefore] = useState(initialBefore)
  const [afterId, setAfter] = useState('')
  const before = results.filter(r => r.phase === 'Before')
  const a = before.find(r => r.timestamp === beforeId) ?? before[0]
  // Results are newest first. An earlier After run belongs to a previous comparison.
  const after = a ? results.slice(0, results.indexOf(a)).filter(r => comparable(a, r)) : []
  const b = after.find(r => r.timestamp === afterId) ?? after[0]
  return <section className="report">
    <div className="head"><h2><GitCompareArrows/>{d.compareTitle}</h2><button className="primary" onClick={go}><FlaskConical/>{d.title}</button></div>
    <p>{demo ? d.compareDemo : d.compareHelp}</p>
    <div className="pairs">
      {(['Before','After'] as const).map((label, i) => {
        const list = i ? after : before
        return <label key={label}>{d.pairLabel[label]}
          <Select label={d.phase[label]} value={(i ? b : a)?.timestamp ?? ''} disabled={!list.length} onChange={i ? setAfter : setBefore}>
            {list.length ? list.map(r => <option value={r.timestamp} key={r.timestamp}>{describeResult(r)}</option>) :
              <option value="">{d.noMatch}</option>}
          </Select>
        </label>
      })}
    </div>
    {a && b ? <DataTable result={a} after={b}/> : <p>{a ? d.recordAfter : d.recordBefore}</p>}
    {results.length > 0 && <details><summary>{d.session} ({results.length})</summary>
      {results.map(r => <details key={r.timestamp}><summary>{d.phase[r.phase]} · {describeResult(r)}</summary><DataTable result={r}/></details>)}
    </details>}
  </section>
})
