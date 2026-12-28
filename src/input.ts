import { channels, type Mapping, type Kind, type Channel } from './analysis'

export type Device = { id: string; index: number; count: number }
export const demo: Device = { id: 'RadioMaster Pocket', index: -1, count: 8 }

export type Pad = Pick<Gamepad, 'connected' | 'axes' | 'index' | 'id'>
export function readPads(nav: { getGamepads?: () => (Pad | null)[] }) {
  if (!nav.getGamepads) throw Error('Gamepad API unavailable. Try a current browser on localhost or HTTPS.')
  let pads: (Pad | null)[]
  try {
    pads = Array.from(nav.getGamepads())
  } catch {
    throw Error('Gamepad access blocked. Open StickLab in a top-level tab and check browser permissions.')
  }
  return pads.filter((p): p is Pad => !!p?.connected && typeof p.id === 'string' &&
    Number.isSafeInteger(p.index) && p.index >= 0 && Array.isArray(p.axes))
}

export function padName(pad: Pick<Pad, 'id'>) {
  return pad.id || 'Unnamed gamepad'
}

export function describe(pad: Pad): Device {
  return { id: padName(pad), index: pad.index, count: pad.axes.length }
}

export function sameDevice(a: Device, b: Device) {
  return a.id === b.id && a.index === b.index && a.count === b.count
}

export function initialMapping(count: number, deviceId = ''): Mapping {
  if (count >= 4 && /\bRadioMaster Pocket\b/i.test(deviceId)) {
    return { Roll: 0, Pitch: 1, Yaw: 3, Throttle: 2 }
  }
  return Object.fromEntries(channels.map((c, i) => [c, i < count ? i : -1])) as Mapping
}

// Times in seconds. Demo traces are deterministic and never sampled from a device.
export function synthetic(t: number) {
  const s = Math.sin
  return [
    .47*s(1.48*t) + .21*s(3.35*t + .5) + .065*s(6*t),
    .42*s(1.14*t + .9) - .18*s(2.83*t) + .08*s(4.2*t),
    .29*s(1.72*t - .8) + .13*s(3.7*t) + .055*s(7.5*t),
    -.36 + .31*s(.88*t - 1) - .087*s(2.55*t),
    -1, 1, 0, -.5,
  ]
}

export function simulatedTest(t: number, kind: Kind, driver: Channel, mapping: Mapping) {
  const axes = synthetic(t)
  channels.forEach((c, i) => {
    const noise = .002 * Math.sin(t * (42 + i)) + .001 * Math.cos(t * 91)
    const sweep = Math.sin(t * 2.4)
    let value = (c === 'Throttle' ? -.8 : .005 * (i - 1)) + noise
    if (kind === 'Full range') value = sweep * (.996 - .01*i)
    if (kind === 'Cross-axis movement') value = c === driver ? sweep : value + .006*sweep
    axes[mapping[c]] = value
  })
  return axes
}
