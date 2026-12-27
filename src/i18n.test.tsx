// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { analyze, kinds } from './analysis'
import { initialMapping } from './input'
import { Compare } from './Diagnostics'
import { LanguageSwitch, LocaleProvider, useLocale } from './i18n'
import { app, russianError } from './locales/app'
import { diagnostics } from './locales/diagnostics'
import { landing } from './locales/landing'
import { monitor } from './locales/monitor'

const storage = new Map<string, string>()
let view: HTMLDivElement, root: Root

function Example() {
  const { t } = useLocale()
  return <><LanguageSwitch/><p>{t.monitor.axesCount(8)}</p></>
}

function show(page: 'landing' | 'demo' | 'app') {
  act(() => root.render(<LocaleProvider key={page} page={page}><Example/></LocaleProvider>))
}

function switchTo(lang: string) {
  act(() => view.querySelector<HTMLButtonElement>('button[lang=' + lang + ']')!.click())
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  view = document.createElement('div')
  root = createRoot(view)
})

afterEach(() => {
  act(() => root.unmount())
  storage.clear()
  vi.unstubAllGlobals()
})

it('uses English by default and ignores unsupported or malformed preferences', () => {
  show('landing')
  expect(document.documentElement.lang).toBe('en')
  expect(storage.size).toBe(0)
  storage.set('sticklab.language', 'constructor')
  show('app')
  expect(view.textContent).toContain('8 axes')
})

it('persists both choices across entry points and updates the document and accessible state', () => {
  show('landing')
  switchTo('ru')
  show('demo')
  expect(document.documentElement.lang).toBe('ru')
  expect(document.title).toBe(app.ru.titles.demo)
  expect(view.querySelector('[aria-pressed=true]')?.textContent).toBe('RU')
  expect(view.textContent).toContain('8 осей')
  switchTo('en')
  show('app')
  expect(document.documentElement.lang).toBe('en')
  expect([...storage]).toEqual([['sticklab.language', 'en']])
})

it('still switches in memory when the browser blocks storage', () => {
  const blocked = () => { throw new DOMException('Denied', 'SecurityError') }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  show('app')
  expect(view.textContent).toContain('8 axes')
  switchTo('ru')
  expect(view.textContent).toContain('8 осей')
})

it('localizes singular, plural and interrupted input errors', () => {
  expect([1, 2, 5, 11, 21].map(monitor.ru.axesCount)).toEqual(['1 ось', '2 оси', '5 осей', '11 осей', '21 ось'])
  expect(russianError('Device disconnected. Measurement canceled.')).toBe('Пульт отключён. Замер отменён.')
  expect(russianError('Input restored. The interrupted measurement was canceled.')).toContain('Сигнал восстановлен')
})

it('keeps demo instructions separate from the manual EdgeTX workflow in both languages', () => {
  act(() => root.render(<LocaleProvider page="demo">
    <LanguageSwitch/><Compare results={[]} demo go={() => {}}/>
  </LocaleProvider>))
  expect(view.textContent).toContain(diagnostics.en.compareDemo)
  expect(view.textContent).not.toContain(diagnostics.en.compareHelp)
  switchTo('ru')
  expect(view.textContent).toContain(diagnostics.ru.compareDemo)
  expect(view.textContent).not.toContain(diagnostics.ru.compareHelp)
})

it('provides corresponding nonempty strings for both languages, including all measured metrics', () => {
  function verify(en: unknown, ru: unknown) {
    expect(typeof ru).toBe(typeof en)
    if (typeof en === 'string') expect(ru).toMatch(/\S/)
    if (en && typeof en === 'object') {
      expect(Object.keys(ru as object).sort()).toEqual(Object.keys(en).sort())
      for (const [k,v] of Object.entries(en)) verify(v, (ru as Record<string, unknown>)[k])
    }
  }
  for (const { en, ru } of [app, landing, monitor, diagnostics]) verify(en, ru)
  const frames = [0, 100].map(t => ({t, axes: [0, 0, 0, 0]}))
  for (const kind of kinds) {
    for (const metric of analyze(kind, frames, initialMapping(4), 'Yaw')) {
      expect(diagnostics.ru.metrics).toHaveProperty([metric.name])
    }
  }
})
