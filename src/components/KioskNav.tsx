import type { ReactNode } from 'react'
import { BoltIcon, CalendarIcon, DevicesIcon } from './Icons'

export const KIOSK_SECTIONS = [
  { id: 'today', label: 'Today' },
  { id: 'devices', label: 'Devices' },
  { id: 'tesla', label: 'Tesla' },
] as const

export type KioskSectionId = (typeof KIOSK_SECTIONS)[number]['id']

const SECTION_ICONS: Record<KioskSectionId, (className: string) => ReactNode> = {
  today: (className) => <CalendarIcon className={className} />,
  devices: (className) => <DevicesIcon className={className} />,
  tesla: (className) => <BoltIcon className={className} />,
}

type KioskNavProps = {
  active: KioskSectionId
  onChange: (section: KioskSectionId) => void
}

export function KioskNav({ active, onChange }: KioskNavProps) {
  return (
    <nav
      className="flex w-[5.5rem] shrink-0 flex-col gap-1.5 border-r border-white/8 bg-[#081018]/90 px-1.5 py-2"
      aria-label="Kiosk sections"
    >
      {KIOSK_SECTIONS.map((section) => {
        const selected = section.id === active
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onChange(section.id)}
            aria-current={selected ? 'page' : undefined}
            aria-label={section.label}
            className={`flex min-h-[4.4rem] flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-center transition ${
              selected
                ? 'border-sky-400/40 bg-sky-400/15 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                : 'border-transparent bg-transparent text-slate-400 hover:border-white/10 hover:bg-white/5 hover:text-slate-100'
            }`}
          >
            {SECTION_ICONS[section.id]('h-5 w-5')}
            <span className="text-[10px] font-semibold leading-tight tracking-wide">{section.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
