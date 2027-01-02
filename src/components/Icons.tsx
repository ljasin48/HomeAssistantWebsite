import type { ReactNode } from 'react'

type IconProps = {
  className?: string
}

export function IconChip({
  children,
  tone = 'cyan',
  size = 'md',
}: {
  children: ReactNode
  tone?: 'cyan' | 'amber' | 'green' | 'orange' | 'violet' | 'rose' | 'slate' | 'yellow'
  size?: 'sm' | 'md' | 'lg'
}) {
  const tones: Record<string, string> = {
    cyan: 'bg-sky-400/15 text-sky-300',
    amber: 'bg-amber-400/15 text-amber-300',
    green: 'bg-emerald-400/15 text-emerald-300',
    orange: 'bg-orange-400/15 text-orange-300',
    violet: 'bg-violet-400/15 text-violet-300',
    rose: 'bg-rose-400/15 text-rose-300',
    slate: 'bg-white/8 text-slate-300',
    yellow: 'bg-yellow-400/15 text-yellow-300',
  }
  const sizes = {
    sm: 'h-8 w-8 rounded-lg',
    md: 'h-10 w-10 rounded-xl',
    lg: 'h-12 w-12 rounded-2xl',
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${sizes[size]} ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function HomeIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 11.2 12 4.8l7.5 6.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 10.8V19h10v-8.2" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M10.2 19v-4.4h3.6V19" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  )
}

export function CalendarIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="5.5" width="16" height="14" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 3.8v3.2M16 3.8v3.2M4 10h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function ClockIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 8.2V12l2.6 1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function HumidityIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4.2c2.8 3.4 5.6 6.4 5.6 9.3A5.6 5.6 0 0 1 12 19.2a5.6 5.6 0 0 1-5.6-5.7c0-2.9 2.8-5.9 5.6-9.3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function WindIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5h10.2a2.3 2.3 0 1 0-2.1-3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M4 13h13.4a2.4 2.4 0 1 1-2.2 3.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M4 16.6h7.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function SunriseIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16.5h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.2 16.5a4.8 4.8 0 0 1 9.6 0" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 5.2v3.1M6.4 8.2l1.6 1.6M17.6 8.2 16 9.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 19.2v-2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function SunsetIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16.5h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.2 16.5a4.8 4.8 0 0 1 9.6 0" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 8.4V5.4M6.4 11.2 8 9.6M17.6 11.2 16 9.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 19.4v-2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function LightIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 18h6M10 20.4h4M8.2 14.6A5.4 5.4 0 1 1 15.8 14.6c-.7.8-1.1 1.6-1.2 2.4H9.4c-.1-.8-.5-1.6-1.2-2.4Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SwitchIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.2" y="8" width="15.6" height="8" rx="4" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="15.4" cy="12" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function PlugIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 3.8v4.2M15 3.8v4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.2 8h9.6v3.4a4.8 4.8 0 0 1-9.6 0V8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 16.2V20.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function DevicesIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.8" y="4.2" width="7.2" height="7.2" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
      <rect x="13" y="4.2" width="7.2" height="7.2" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
      <rect x="3.8" y="13.2" width="7.2" height="6.6" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
      <rect x="13" y="13.2" width="7.2" height="6.6" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

export function SolarIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3.6v1.8M12 18.6v1.8M3.6 12h1.8M18.6 12h1.8M6.2 6.2l1.3 1.3M16.5 16.5l1.3 1.3M17.8 6.2l-1.3 1.3M7.5 16.5l-1.3 1.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function GridIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 19.2 9.2 4.8h5.6L19 19.2" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M7.4 12.2h9.2M6.2 15.8h11.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function BoltIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M13.2 3.6 6.4 13.2h5.1L10.6 20.4 17.8 10h-5.2L13.2 3.6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function WallConnectorIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6.2" y="3.8" width="8.4" height="12.4" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10.4 16.2v2.2a2.4 2.4 0 0 0 2.4 2.4h1.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16.8 8.2h1.6a1.8 1.8 0 0 1 1.8 1.8v3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10.4" cy="8.2" r="1.1" fill="currentColor" />
    </svg>
  )
}

export function CarIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.4 14.2 6.2 9.4A2.2 2.2 0 0 1 8.3 8h7.4a2.2 2.2 0 0 1 2.1 1.4l1.8 4.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M3.8 14.2h16.4v3.4a1.4 1.4 0 0 1-1.4 1.4H5.2a1.4 1.4 0 0 1-1.4-1.4v-3.4Z" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="7.4" cy="17.4" r="1.1" fill="currentColor" />
      <circle cx="16.6" cy="17.4" r="1.1" fill="currentColor" />
    </svg>
  )
}

export function BatteryIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.6" y="8" width="14.8" height="8" rx="1.8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M19.4 10.4v3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M6.2 10.4h6.4v3.2H6.2z" fill="currentColor" />
    </svg>
  )
}

export function RefreshIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.2-5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M20 4.5V9h-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function WifiIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.4 9.6a11 11 0 0 1 15.2 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.2 12.6a7 7 0 0 1 9.6 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10 15.5a3.2 3.2 0 0 1 4 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="18.2" r="1" fill="currentColor" />
    </svg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6.4 12.2 10.2 16l7.4-8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AlertIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.6 20.2 19H3.8L12 4.6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 10v4.2M12 16.6h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function RoomIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.2" y="5" width="15.6" height="14" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4.2 12h15.6M12 5v14" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

export function PencilIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14.2 5.4 18.6 9.8M5 19l1.1-4.1L16.4 4.6a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L9.1 17.9 5 19Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5.5v13M5.5 12h13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function EyeOffIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.2 12s2.8-5.4 7.8-5.4c1.5 0 2.8.4 4 1.1M19.8 12s-1.1 2.2-3.1 3.7M9.6 9.7A3.2 3.2 0 0 0 12 15.2c.7 0 1.3-.2 1.8-.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M5 19 19 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function ChevronUpIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6.5 14.2 12 8.8l5.5 5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6.5 9.8 12 15.2l5.5-5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function GripIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="7.5" r="1.15" fill="currentColor" />
      <circle cx="15" cy="7.5" r="1.15" fill="currentColor" />
      <circle cx="9" cy="12" r="1.15" fill="currentColor" />
      <circle cx="15" cy="12" r="1.15" fill="currentColor" />
      <circle cx="9" cy="16.5" r="1.15" fill="currentColor" />
      <circle cx="15" cy="16.5" r="1.15" fill="currentColor" />
    </svg>
  )
}

export function FanIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <path d="M12 10.2c-.4-2.4-2.2-5.4.4-6.4 2.2-.8 2.8 2.4 1.6 4.6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M13.6 13.2c2.2.8 5.6.6 5.2 3.2-.3 2.2-3.4 1.4-5.2-.4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10.4 13.4c-1.4 2-4.8 3.8-4.2 6.2.6 2.2 3.6-.2 5-2.6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function ThermometerIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M10 13.4V6.2a2 2 0 1 1 4 0v7.2a3.4 3.4 0 1 1-4 0Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 8.2v6.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="16.6" r="1.35" fill="currentColor" />
    </svg>
  )
}

export function RotateIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7.2 7.4A6.6 6.6 0 1 1 5.8 14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7.4 3.8v4.2H3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ChartIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 18.5h15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M6.5 14.5 10 10l3.2 3.2 4.8-6.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function NewsIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.2" y="5" width="15.6" height="14" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 9h8M8 12.2h8M8 15.4h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function deviceKindIcon(kind: 'light' | 'switch' | 'plug', className?: string) {
  if (kind === 'light') return <LightIcon className={className} />
  if (kind === 'plug') return <PlugIcon className={className} />
  return <SwitchIcon className={className} />
}

export function mapMarkerIcon(kind: string, className?: string) {
  if (kind === 'light') return <LightIcon className={className} />
  if (kind === 'plug') return <PlugIcon className={className} />
  if (kind === 'fan') return <FanIcon className={className} />
  if (kind === 'climate') return <ThermometerIcon className={className} />
  return <SwitchIcon className={className} />
}
