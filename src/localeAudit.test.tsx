// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Compare, Diagnostics } from './Diagnostics'
import { analyze, type Result } from './analysis'
import { LanguageSwitch, LocaleProvider, useLocale } from './i18n'
import { initialMapping, type Pad } from './input'
import { useMonitor } from './useMonitor'

const pad: Pad = { connected: true, id: '', axes: [0, 0, 0, -1], index: 0 }
let pads: Pad[]
let root: Root
let view: HTMLDivElement

function TestView() {
  const { t } = useLocale()
  const m = useMonitor()
  return <>
    <LanguageSwitch/>
    <button id="confirm" onClick={() => m.saveMapping(m.mapping)}/>
    {m.pads[1] && <button id="next" onClick={() => m.select(m.pads[1])}/>}
    <output id="device">{m.device && t.deviceName(m.device.id)}</output>
    <div id="api">{m.apiError && t.error(m.apiError)}</div>
    <div id="message">{m.error && t.error(m.error)}</div>
    <Diagnostics m={m} compare={() => {}}/>
  </>
}

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms) })
}

function click(selector: string) {
  act(() => view.querySelector<HTMLButtonElement>(selector)!.click())
}

function text(selector: string) {
  return view.querySelector(selector)!.textContent
}

beforeEach(() => {
  pads = [pad]
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('localStorage', { getItem: () => 'en', setItem: vi.fn() })
  vi.stubGlobal('navigator', { getGamepads: () => pads })
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  view = document.createElement('div')
  root = createRoot(view)
  act(() => root.render(<LocaleProvider page="app"><TestView/></LocaleProvider>))
  advance(20)
  advance(20)
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('distinguishes a restored input from a currently interrupted measurement in both locales', () => {
  expect(text('#device')).toBe('Unnamed gamepad')
  click('#confirm')
  click('.fields button')
  advance(20)
  pads = []
  advance(20)
  expect(text('#message')).toContain('Measurement canceled.')
  click('[lang=ru]')
  expect(text('#message')).toContain('Замер отменён.')
  pads = [pad]
  advance(280)
  advance(20)
  click('#confirm')
  expect(text('#device')).toBe('Пульт без названия')
  expect(text('#message')).toContain('Сигнал восстановлен.')
  expect(view.querySelector<HTMLButtonElement>('.fields button')!.disabled).toBe(false)
  expect(text('.setup [role=status]')).toBe('Проверьте уведомление выше.')
  click('[lang=en]')
  expect(text('#message')).toContain('Input restored.')
  expect(text('.setup [role=status]')).toBe('Check the alert above.')
})

it('reports the current API error even when access changes without an intervening success', () => {
  vi.stubGlobal('navigator', { getGamepads: () => { throw new DOMException('Denied', 'SecurityError') } })
  advance(20)
  expect(text('#api')).toMatch(/access blocked/)
  click('[lang=ru]')
  expect(text('#api')).toContain('Доступ к пульту заблокирован.')
  vi.stubGlobal('navigator', {})
  advance(280)
  expect(text('#api')).toContain('Gamepad API недоступен.')
  click('[lang=en]')
  expect(text('#api')).toContain('Gamepad API unavailable.')
  vi.stubGlobal('navigator', { getGamepads: () => pads })
  advance(280)
  expect(text('#api')).toBe('')
})

it('does not present a manual cancellation as the status of a different controller', () => {
  pads = [pad, { ...pad, id: 'Other controller', index: 1 }]
  advance(280)
  click('#confirm')
  click('.fields button')
  advance(20)
  click('.fields button')
  expect(text('.setup [role=status]')).toContain('Canceled')
  click('#next')
  advance(20)
  click('#confirm')
  expect(text('#device')).toBe('Other controller')
  expect(text('.setup [role=status]')).toContain('Ready to record')
  click('[lang=ru]')
  expect(text('.setup [role=status]')).toContain('Можно начать запись')
})

it('relabels historical range measurements and percentage points without changing data', () => {
  const mapping = initialMapping(4)
  function measure(phase: Result['phase'], last: number): Result {
    const frames = [-1, last].map((n, t) => ({ t, axes: [n, 0, 0, 0] }))
    return {
      phase, kind: 'Full range', device: 'Fixture', source: 'Synthetic', mapping,
      samples: frames.length, durationMs: 1, timestamp: new Date(phase === 'Before' ? 0 : 1000).toISOString(),
      metrics: analyze('Full range', frames, mapping, 'Roll'),
    }
  }
  const pair = [measure('After', 1), measure('Before', .75)]
  act(() => root.render(<LocaleProvider page="demo">
    <LanguageSwitch/><Compare demo results={pair} go={() => {}}/>
  </LocaleProvider>))
  const delta = '.comparison tbody tr:nth-child(3) td:last-child'
  expect(text(delta)).toBe('+12.50 pp')
  expect(text('.pairs option')).toContain('Full range')
  click('[lang=ru]')
  expect(text(delta)).toBe('+12.50 п. п.')
  expect(text('.pairs option')).toContain('Полный диапазон')
  expect(text('.metadata')).toContain('Синтетические данные')
  expect(text('.metadata')).toContain('Отсчётов: 2')
  expect(text('.comparison th:last-child')).toBe('Δ После − До')
  expect(pair[0].metrics[2]).toMatchObject({ name: 'Coverage', unit: '%', value: 100 })
})
