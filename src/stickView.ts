import type { Channel, Mapping } from './analysis'

export type ReversedAxes = Partial<Record<Channel, boolean>>

export const stickLayouts = [
  { left: { x: 'Yaw', y: 'Pitch' }, right: { x: 'Roll', y: 'Throttle' } },
  { left: { x: 'Yaw', y: 'Throttle' }, right: { x: 'Roll', y: 'Pitch' } },
  { left: { x: 'Roll', y: 'Pitch' }, right: { x: 'Yaw', y: 'Throttle' } },
  { left: { x: 'Roll', y: 'Throttle' }, right: { x: 'Yaw', y: 'Pitch' } },
] as const satisfies readonly {
  left: { x: Channel; y: Channel }; right: { x: Channel; y: Channel }
}[]

export function stickPoint(axes: readonly number[], mapping: Mapping, reversed: ReversedAxes,
  x: Channel, y: Channel) {
  const horizontal = axes[mapping[x]], vertical = axes[mapping[y]]
  if (horizontal === undefined || vertical === undefined) return null
  // Canvas Y increases downward. Keep this transform out of the captured data.
  return [reversed[x] ? -horizontal : horizontal, reversed[y] ? vertical : -vertical] as const
}
