import { useState } from 'react'
import { ArrowLeftRight, ChevronRight, CircleDot, ClipboardList, FlaskConical, GitCompareArrows, Move, Play, Square, Waves } from 'lucide-react'
import { changes, channels, comparable, kinds, type Channel, type Kind, type Phase, type Result } from './analysis'
import { durations, type Monitor } from './useMonitor'
import { format, Select, Tag } from './ui'

const instructions: Record<Kind, string> = {
  'Center offset': 'Release Roll, Pitch and Yaw. Let them settle before starting and keep them untouched. Throttle is excluded.',
  'Jitter & stability': 'Keep all sticks still throughout the recording. Leave Throttle at a stable position. Smaller variation means a steadier browser signal.',
  'Full range': 'Move each stick slowly to both endpoints of each axis during the recording. Coverage is the observed span divided by the full normalized span of 2.',
  'Cross-axis movement': 'Move only the selected axis back and forth through its range. Hold the others still. Peak change is measured from the first sample. Check the driven span before interpreting the result.',
}
const symbols = [CircleDot, Waves, Move, ArrowLeftRight]

function describeResult(r: Result) {
  return r.kind + (r.driver ? ' · ' + r.driver : '') + ' · ' + new Date(r.timestamp).toLocaleTimeString('en-GB') +
    ' · ' + r.source + ' · ' + r.device
}

function DataTable({ result, after }: { result: Result; after?: Result }) {
  const compared = after && changes(result, after)
  return <>
    {[result, ...(after ? [after] : [])].map(r =>
      <p className="metadata" key={r.timestamp}>{r.phase} · {describeResult(r)} · {r.samples} samples · {(r.durationMs / 1000).toFixed(2)} s</p>)}
    <div className="table-wrap">
      <table><thead><tr><th>Axis</th><th>Metric</th><th>{after ? 'Before' : result.phase}</th>{after && <><th>After</th><th>Δ After − Before</th></>}</tr></thead>
        <tbody>{result.metrics.map(({ channel, name, value, unit }, i) => <tr key={channel + name}>
          <td><Tag channel={channel}/> <small>A{result.mapping[channel]}</small></td>
          <td>{name}</td>
          <td>{value.toFixed(unit ? 2 : 5)}{unit}</td>
          {compared && <>
            <td>{compared[i].after.toFixed(unit ? 2 : 5)}{unit}</td>
            <td>{format(compared[i].delta, unit ? 2 : 5)}{unit ? ' pp' : ''}</td>
          </>}
        </tr>)}</tbody>
      </table>
    </div>
    {result.driver && [result, after].some(r => r && r.metrics.find(m => m.channel === r.driver)!.value < .1) &&
      <p className="amber">Very little movement recorded on the driven axis. Repeat the test with a wider sweep.</p>}
  </>
}

export function Diagnostics({ m, compare }: { m: Monitor; compare: () => void }) {
  const [kind, setKind] = useState<Kind>(m.run?.kind ?? kinds[0])
  const [phase, setPhase] = useState<Phase>(m.run?.phase ?? 'Before')
  const [driver, setDriver] = useState<Channel>(m.run?.driver ?? 'Roll')
  const last = m.results.find(r => r.kind === kind && (kind !== kinds[3] || r.driver === driver) &&
    r.device === m.device?.id && r.source === m.source &&
    channels.every(c => m.mapping[c] === r.mapping[c]))
  return <>
    <div className="test-layout">
      <section className="test-list">
        <div className="head"><h2><FlaskConical/>Diagnostics</h2></div>
        {kinds.map((name, i) => {
          const Icon = symbols[i]
          return <button key={name} disabled={!!m.run} aria-pressed={kind === name} onClick={() => setKind(name)}>
            <Icon/>{name}<ChevronRight/>
          </button>
        })}
      </section>
      <section className="setup">
        <div className="head"><h2>{kind}</h2><span className="counter">{durations[kind]} s</span></div>
        <p>{instructions[kind]}</p>
        <div className="fields">
          <label>Calibration
            <Select label="Calibration phase" value={phase} disabled={!!m.run} onChange={v => setPhase(v as Phase)}>
              <option>Before</option><option>After</option>
            </Select>
          </label>
          {kind === kinds[3] && <label>Driven axis
            <Select label="Driven axis" value={driver} disabled={!!m.run} onChange={v => setDriver(v as Channel)}>
              {channels.map(c => <option key={c}>{c}</option>)}
            </Select>
          </label>}
          {m.run ? <button onClick={m.cancel}><Square/>Cancel · {Math.max(0, durations[kind] - m.elapsed).toFixed(1)} s</button>
            : <button className="primary" disabled={!m.ready} onClick={() => m.start(kind, phase, driver)}>
              <Play/>{m.demoMode ? 'Run demo test' : 'Start test'}</button>}
        </div>
        {m.run && <progress aria-label="Test progress" max={durations[kind]} value={Math.max(0,m.elapsed)}/>}
        {!m.ready && !m.needsMapping && <p className="amber">Connect a device with four mapped axes to run this test.</p>}
        {m.demoMode && <p className="amber">Synthetic data · Stick motion is simulated automatically.</p>}
        <div className="readings">{channels.filter(c => kind !== kinds[0] || c !== 'Throttle').map(c =>
          <span key={c}><Tag channel={c}/><code>{format(m.frame.axes[m.mapping[c]])}</code></span>)}</div>
      </section>
    </div>
    <section className="report">
      <div className="head"><h2><ClipboardList/>Latest result</h2>
        <button onClick={compare}><GitCompareArrows/>Compare</button></div>
      {last ? <DataTable result={last}/> : <p>No measurement yet for this test and axis mapping.</p>}
    </section>
  </>
}

export function Compare({ results, go }: { results: Result[]; go: () => void }) {
  const [beforeId, setBefore] = useState('')
  const [afterId, setAfter] = useState('')
  const before = results.filter(r => r.phase === 'Before')
  const a = before.find(r => r.timestamp === beforeId) ?? before[0]
  // Results are newest first. An earlier After run belongs to a previous comparison.
  const after = a ? results.slice(0, results.indexOf(a)).filter(r => comparable(a, r)) : []
  const b = after.find(r => r.timestamp === afterId) ?? after[0]
  return <section className="report">
    <div className="head"><h2><GitCompareArrows/>Compare measurements</h2><button className="primary" onClick={go}><FlaskConical/>Diagnostics</button></div>
    <p>Run a test before calibration, calibrate separately, then repeat with After selected. Keep this tab open. Only later runs with matching sources, device names, mappings and tests can be paired.</p>
    <div className="pairs">
      {(['Before','After'] as const).map((label, i) => {
        const list = i ? after : before
        return <label key={label}>{label} calibration
          <Select label={label} value={(i ? b : a)?.timestamp ?? ''} disabled={!list.length} onChange={i ? setAfter : setBefore}>
            {list.length ? list.map(r => <option value={r.timestamp} key={r.timestamp}>{describeResult(r)}</option>) :
              <option value="">No matching measurement</option>}
          </Select>
        </label>
      })}
    </div>
    {a && b ? <DataTable result={a} after={b}/> : <p>{a ? 'Record a matching After test to see changes.' : 'Record a Before test to begin.'}</p>}
    {results.length > 0 && <details><summary>Session results ({results.length})</summary>
      {results.map(r => <details key={r.timestamp}><summary>{r.phase} · {describeResult(r)}</summary><DataTable result={r}/></details>)}
    </details>}
  </section>
}
