import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import type { Channel } from './analysis'
import { useLocale } from './i18n'

export const colors: Record<Channel, string> = {
  Roll: '#51e5a0', Pitch: '#65acff', Yaw: '#ffb758', Throttle: '#bd95ff',
}

export function format(n?: number, digits = 3) {
  if (n === undefined) return '—'
  const magnitude = Math.abs(n).toFixed(digits)
  return (Number(magnitude) === 0 ? '' : n < 0 ? '−' : '+') + magnitude
}

export function Tag({ channel }: { channel: Channel }) {
  return <span className="tag"><i style={{ background: colors[channel] }}/>{channel}</span>
}

export function Select({ label, value, onChange, children, disabled }: {
  label: string; value: string | number; onChange: (value: string) => void; children: ReactNode; disabled?: boolean
}) {
  return <span className="select">
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}>{children}</select>
    <ChevronDown size={14}/>
  </span>
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const { t } = useLocale()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog aria-label={title} ref={ref} onCancel={close} onClick={e => {
    if (e.target === ref.current) close()
  }}>
    <div className="modal">
      <div className="head"><h2>{title}</h2><button className="icon" aria-label={t.app.close} onClick={close}><X/></button></div>
      {children}
    </div>
  </dialog>
}
