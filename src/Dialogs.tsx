import { useState } from 'react'
import { Check, Download, Gamepad2, Radio, Usb } from 'lucide-react'
import { channels, validMapping } from './analysis'
import { demo, sameDevice } from './input'
import { download, resultsData, trace } from './export'
import { format, Modal, Select, Tag } from './ui'
import type { Monitor } from './useMonitor'

export type DialogName = 'Axis mapping' | 'Input source' | 'Export data' | 'Guide'

export function Dialogs({ m, name, close }: { m: Monitor; name: DialogName; close: () => void }) {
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
  return <Modal title={name} close={close}>
    {name === 'Axis mapping' && <>
      <p>Move one control at a time and match it to a unique browser axis. If moving right or up makes its raw value decrease, check Reverse display for that channel. This only changes the stick marker.</p>
      {channels.map(c => <div key={c} className="map-row">
        <Tag channel={c}/>
        <Select label={c} value={map[c]} onChange={v => {
          setMap({ ...map, [c]: +v })
          setReversed({ ...reversed, [c]: false })
        }}>
          <option value={-1}>Unassigned</option>
          {m.frame.axes.map((n, i) => <option value={i} key={i}>A{i} · {format(n)}</option>)}
        </Select>
        <code>{format(m.frame.axes[map[c]])}</code>
        <label className="axis-reverse">
          <input type="checkbox" aria-label={'Reverse ' + c + ' display'} checked={!!reversed[c]}
            onChange={e => setReversed({ ...reversed, [c]: e.target.checked })}/>
          Reverse display
        </label>
      </div>)}
      {!valid && <p className="amber">Choose four different axes.</p>}
      <div className="end"><button onClick={close}>Cancel</button><button className="primary" disabled={!valid} onClick={() => {m.saveMapping(map, reversed); close()}}>Apply mapping</button></div>
    </>}
    {name === 'Input source' && <>
      <p>Connect a data-capable USB cable and select USB Joystick on EdgeTX. Move a stick or press a radio button with this tab in focus.</p>
      {m.apiError && <p className="amber">{m.apiError}</p>}
      {!m.pads.length && !m.apiError && <p className="waiting"><Usb/>Waiting for a gamepad…</p>}
      {[...m.pads, demo].map(d => <button className="source" key={d.index} onClick={() => {m.select(d); close()}}>
        {d === demo ? <Radio/> : <Gamepad2/>}
        <span>{d === demo ? 'Demo mode' : d.id}
          <small>{d === demo ? 'Synthetic data' : 'Gamepad ' + d.index} · {d.count} axes</small></span>
        {m.device && sameDevice(d, m.device) && <Check/>}
      </button>)}
      {m.device && <button className="wide" onClick={() => {m.select(null, !m.pads.length); close()}}>
        {m.demoMode ? 'Exit demo' : 'Stop monitoring'}
      </button>}
    </>}
    {name === 'Export data' && <>
      <label>Content<Select label="Content" value={scope} onChange={setScope}>
        <option value="Results">{m.source} results ({m.results.length})</option>
        <option value="Trace" disabled={!hasTrace}>{m.source} axis history (up to 30 s)</option>
      </Select></label>
      <p>{scope === 'Results' ? 'Includes completed ' + m.source.toLowerCase() + ' tests in this tab, with calibration phases and axis mappings.' : 'All raw axes from the current input. Pausing the chart does not stop recording.'}</p>
      {failure && <p role="alert">{failure}</p>}
      <label>Format<Select label="Format" value={csv ? 'CSV' : 'JSON'} onChange={v => setCsv(v === 'CSV')}>
        <option>JSON</option><option>CSV</option>
      </Select></label>
      <div className="end"><button className="primary" disabled={scope === 'Results' ? !m.results.length : !hasTrace} onClick={save}><Download/>Download {csv ? 'CSV' : 'JSON'}</button></div>
    </>}
    {name === 'Guide' && <>
      <h3>01 · Connect your radio</h3>
      <p>Use a USB data cable and select USB Joystick in EdgeTX. Focus this tab and move a stick or press a button. Check the input name. Demo mode uses synthetic data.</p>
      <h3>02 · Verify the mapping</h3>
      <p>Move one control at a time and match its browser axis to a channel in Axis mapping. In Mode 2, the left stick shows Yaw and Throttle, and the right stick shows Roll and Pitch. If moving up or right decreases the reading, check Reverse display for that channel.</p>
      <h3>03 · Inspect and test</h3>
      <p>Toggle traces by name and pause the chart to inspect samples. Run Diagnostics before and after a separate calibration. Keep this tab open and export results before reloading.</p>
      <h3>Measurement limits</h3>
      <p>StickLab is read-only. Values are browser samples from −1 to +1. Firmware, mixes, drivers and browser timing may affect them. Observed deviations cannot establish a hardware fault, its cause, physical latency or USB polling rate.</p>
    </>}
  </Modal>
}
