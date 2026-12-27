import { useState } from 'react'
import { Check, Download, Gamepad2, Radio, Usb } from 'lucide-react'
import { channels, validMapping } from './analysis'
import { demo, sameDevice } from './input'
import { download, resultsData, trace } from './export'
import { format, Modal, Select, Tag } from './ui'
import type { Monitor } from './useMonitor'
import { useLocale } from './i18n'

export type DialogName = 'Axis mapping' | 'Input source' | 'Export data' | 'Guide'

export function Dialogs({ m, name, close }: { m: Monitor; name: DialogName; close: () => void }) {
  const { t } = useLocale()
  const copy = t.monitor
  const [map, setMap] = useState(m.mapping)
  const [reversed, setReversed] = useState(m.reversedAxes)
  const [scope, setScope] = useState(m.results.length || !m.device ? 'Results' : 'Trace')
  const [csv, setCsv] = useState(false)
  const [failure, setFailure] = useState('')
  const hasTrace = !!m.device?.count && m.history.length > 0
  const valid = validMapping(map, m.device?.count ?? 0)
  function save() {
    try {
      if (scope === 'Trace' && (!m.device || !hasTrace)) return
      const data = scope === 'Results'
        ? resultsData(m.results, m.source, csv)
        : trace(m.history, m.device!.id, m.source, m.mapping, csv)
      download(data, scope.toLowerCase() + '-' + m.source.toLowerCase(), csv)
      close()
    } catch (e) {
      setFailure((e as Error).message)
    }
  }
  return <Modal title={copy.dialogs[name]} close={close}>
    {name === 'Axis mapping' && <>
      <p>{copy.mappingHelp}</p>
      {channels.map(c => <div key={c} className="map-row">
        <Tag channel={c}/>
        <Select label={c} value={map[c]} onChange={v => {
          setMap({ ...map, [c]: +v })
          setReversed({ ...reversed, [c]: false })
        }}>
          <option value={-1}>{copy.unassigned}</option>
          {m.frame.axes.map((n, i) => <option value={i} key={i}>A{i} · {format(n)}</option>)}
        </Select>
        <code>{format(m.frame.axes[map[c]])}</code>
        <label className="axis-reverse">
          <input type="checkbox" aria-label={copy.reverseLabel(c)} checked={!!reversed[c]}
            onChange={e => setReversed({ ...reversed, [c]: e.target.checked })}/>
          {copy.reverse}
        </label>
      </div>)}
      {!valid && <p className="amber">{copy.invalid}</p>}
      <div className="end"><button onClick={close}>{copy.cancel}</button><button className="primary" disabled={!valid} onClick={() => {m.saveMapping(map, reversed); close()}}>{copy.apply}</button></div>
    </>}
    {name === 'Input source' && <>
      <p>{copy.connectionHelp}</p>
      {m.apiError && <p className="amber">{t.error(m.apiError)}</p>}
      {!m.pads.length && !m.apiError && <p className="waiting"><Usb/>{copy.waiting}</p>}
      {[...m.pads, demo].map(d => <button className="source" key={d.index} onClick={() => {m.select(d); close()}}>
        {d === demo ? <Radio/> : <Gamepad2/>}
        <span>{d === demo ? copy.demo : t.deviceName(d.id)}
          <small>{d === demo ? copy.synthetic : copy.gamepad + ' ' + d.index} · {copy.axesCount(d.count)}</small></span>
        {m.device && sameDevice(d, m.device) && <Check/>}
      </button>)}
      {m.device && <button className="wide" onClick={() => {m.select(null, !m.pads.length); close()}}>
        {m.demoMode ? copy.exit : copy.stop}
      </button>}
    </>}
    {name === 'Export data' && <>
      <label>{copy.content}<Select label={copy.content} value={scope} onChange={setScope}>
        <option value="Results">{copy.results(m.source)} ({m.results.length})</option>
        <option value="Trace" disabled={!hasTrace}>{copy.trace(m.source)}</option>
      </Select></label>
      <p>{scope === 'Results' ? copy.resultsHelp(m.source) : copy.traceHelp}</p>
      {failure && <p role="alert">{t.error(failure)}</p>}
      <label>{copy.format}<Select label={copy.format} value={csv ? 'CSV' : 'JSON'} onChange={v => setCsv(v === 'CSV')}>
        <option>JSON</option><option>CSV</option>
      </Select></label>
      <div className="end"><button className="primary" disabled={scope === 'Results' ? !m.results.length : !hasTrace} onClick={save}><Download/>{copy.download} {csv ? 'CSV' : 'JSON'}</button></div>
    </>}
    {name === 'Guide' && <>
      <h3>{copy.connectTitle}</h3>
      <p>{copy.connect}</p>
      <h3>{copy.verifyTitle}</h3>
      <p>{copy.verify}</p>
      <h3>{copy.testTitle}</h3>
      <p>{copy.test}</p>
      <h3>{copy.limitsTitle}</h3>
      <p>{copy.limits}</p>
    </>}
  </Modal>
}
