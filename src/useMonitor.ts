import { useLayoutEffect, useRef, useState } from 'react'
import { analyze, maxGapMs, validAxes, validMapping, type Frame, type Mapping, type Result, type Kind, type Phase, type Channel } from './analysis'
import { demo, describe, initialMapping, padName, readPads, sameDevice, simulatedTest, synthetic, type Device, type Pad } from './input'
import type { ReversedAxes } from './stickView'

export const durations: Record<Kind, number> = {
  'Center offset': 5, 'Jitter & stability': 5, 'Full range': 12, 'Cross-axis movement': 8,
}
type Run = { kind: Kind; phase: Phase; driver: Channel; frames: Frame[] }
const empty: Frame = { t: 0, axes: [] }

export function useMonitor(startInDemo = false) {
  const [device, setDevice] = useState<Device | null>(demo)
  const [pads, setPads] = useState<Device[]>([])
  const [frame, setFrame] = useState(empty)
  const [mapping, setMapping] = useState(initialMapping(8))
  const [reversedAxes, setReversedAxes] = useState<ReversedAxes>({})
  const [error, setError] = useState('')
  const [apiError, setApiError] = useState('')
  const [run, setRun] = useState<Run | null>(null)
  const [sessions, setSessions] = useState<Record<Result['source'], Result[]>>({ Gamepad: [], Synthetic: [] })
  const [confirmed, setConfirmed] = useState(false)
  const history = useRef<Frame[]>([])
  // React may commit a state change after another rAF is already queued.
  // Retire that reader synchronously before clearing its buffer or canceling a run.
  const stopReader = useRef(() => {})
  const mappings = useRef(new Map<string, { mapping: Mapping; reversed: ReversedAxes }>())
  // On reconnect, never silently pick another controller just because it took the same slot.
  const auto = useRef<'discover' | 'manual' | { id: string; interrupted: boolean }>(startInDemo ? 'manual' : 'discover')
  const demoMode = device === demo
  const source = demoMode ? 'Synthetic' : 'Gamepad'
  const results = sessions[source]
  const needsMapping = !!device && !demoMode && !confirmed
  const ready = !!device && !needsMapping && validMapping(mapping, device.count) && frame.axes.length === device.count

  function select(next: Device | null, automatic = false) {
    auto.current = automatic ? 'discover' : 'manual'
    if (device === next || (device && next && sameDevice(device, next))) return
    stopReader.current()
    setConfirmed(false)
    setRun(null)
    setError('')
    history.current = []
    setFrame(empty)
    setDevice(next)
    const saved = next && mappings.current.get(key(next))
    setReversedAxes(saved ? saved.reversed : {})
    if (next) setMapping(saved ? saved.mapping : initialMapping(next.count, next === demo ? undefined : next.id))
  }

  function key(d: Device) {
    return JSON.stringify([d === demo, d.id, d.index, d.count])
  }

  function saveMapping(map: Mapping, reversed: ReversedAxes = {}) {
    if (!device || !validMapping(map, device.count) || run) return
    mappings.current.set(key(device), { mapping: { ...map }, reversed: { ...reversed } })
    setMapping({ ...map })
    setReversedAxes({ ...reversed })
    setConfirmed(true)
  }

  function start(kind: Kind, phase: Phase, driver: Channel) {
    if (!ready || run) return
    auto.current = 'manual'
    setError('')
    setRun({ kind, phase, driver, frames: [] })
  }

  function cancel() {
    if (!run) return
    stopReader.current()
    setRun(null)
  }

  useLayoutEffect(() => {
    let raf = 0, lastDisplay = -Infinity, lastScan = -Infinity
    let previous = history.current.at(-1)?.t
    let stopped = false
    stopReader.current = () => { stopped = true }

    function disconnect(message: string) {
      stopped = true
      select(null)
      if (device) auto.current = { id: device.id, interrupted: !!run }
      setError(message + (run ? ' Measurement canceled.' : ''))
    }
    function onDisconnect(e: GamepadEvent) {
      if (!stopped && device && e.gamepad?.index === device.index && padName(e.gamepad) === device.id) {
        disconnect('Device disconnected.')
      }
    }
    function onVisibility() {
      if (!stopped && document.hidden && run) {
        stopped = true
        setRun(null)
        setError('Measurement canceled because the tab was hidden.')
      }
    }

    function poll(t: number) {
      if (stopped) return
      raf = requestAnimationFrame(poll)
      if (document.hidden) return
      let connected: Pad[] = []
      try {
        if ((device && !demoMode) || t - lastScan >= 250) {
          connected = readPads(navigator)
          if (apiError) setApiError('')
        }
      } catch (e) {
        const message = (e as Error).message
        if (apiError !== message) setApiError(message)
        if (device && !demoMode) return disconnect('Device unavailable.')
      }
      if (t - lastScan >= 250) {
        lastScan = t
        const list = connected.map(describe)
        if (list.length !== pads.length || list.some((d, i) => !sameDevice(d, pads[i]))) setPads(list)
        const target = auto.current
        if (target !== 'manual' && list.length && (!device || demoMode)) {
          const candidates = target === 'discover' ? connected : connected.filter(p => padName(p) === target.id)
          const valid = candidates.filter(p => validAxes(p.axes))
          if (valid.length && (target === 'discover' || candidates.length === 1)) {
            select(describe(valid.find(p => p.axes.length >= 4) ?? valid[0]))
            if (target !== 'discover' && target.interrupted) setError('Input restored. The interrupted measurement was canceled.')
            return
          }
          if (candidates.length && !valid.length) setError(prev => prev || 'Invalid axis data. Check the controller output.')
        }
      }
      if (!device) return
      let axes: readonly number[]
      if (demoMode) {
        axes = run ? simulatedTest((t - (run.frames[0]?.t ?? t)) / 1000, run.kind, run.driver, mapping) : synthetic(t / 1000)
      } else {
        const pad = connected.find(p => p.index === device.index)
        if (!pad || !sameDevice(device, describe(pad))) return disconnect('Device disconnected or changed.')
        axes = Array.from(pad.axes)
        if (!validAxes(axes)) return disconnect('Invalid axis data. Check the controller output.')
      }

      if (previous === t) return
      if (previous !== undefined && (t < previous || t - previous > maxGapMs)) {
        history.current = []
        if (run?.frames.length) {
          stopped = true
          setRun(null)
          setError('Measurement canceled due to a gap in browser samples.')
          return
        }
      }
      previous = t
      const sample = { t, axes }
      const buffer = history.current
      if (demoMode && !buffer.length) {
        // Anchor the preview to the first animation frame so timestamps stay ordered.
        for (let i = 1800; i > 0; i--) {
          const time = t - i * 1000 / 60
          buffer.push({ t: time, axes: synthetic(time / 1000) })
        }
      }
      buffer.push(sample)
      while (buffer[0].t < t - 30_000) buffer.shift()
      if (t - lastDisplay >= 30) {
        lastDisplay = t
        setFrame(sample)
      }

      if (!run) return
      run.frames.push(sample)
      const elapsed = t - run.frames[0].t
      if (elapsed < durations[run.kind] * 1000) return
      stopped = true
      setRun(null)
      try {
        const result: Result = {
          source, device: device.id, mapping,
          kind: run.kind, phase: run.phase,
          driver: run.kind === 'Cross-axis movement' ? run.driver : undefined,
          timestamp: new Date().toISOString(), durationMs: elapsed,
          samples: run.frames.length, metrics: analyze(run.kind, run.frames, mapping, run.driver),
        }
        setSessions(prev => ({ ...prev, [source]: [result, ...prev[source]] }))
      } catch (e) {
        setError((e as Error).message)
      }
    }
    raf = requestAnimationFrame(poll)
    window.addEventListener('gamepaddisconnected', onDisconnect)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      window.removeEventListener('gamepaddisconnected', onDisconnect)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [device, run, mapping, pads, apiError, demoMode, source])

  const elapsed = run?.frames.length ? (frame.t - run.frames[0].t) / 1000 : 0
  return { device, demoMode, source, pads, frame, history: history.current, mapping, reversedAxes, saveMapping, apiError, error,
    ready, needsMapping, select, results, start, run, elapsed, cancel, dismiss: () => setError('') } as const
}

export type Monitor = ReturnType<typeof useMonitor>
