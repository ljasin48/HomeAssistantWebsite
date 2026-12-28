import type { Device, DeviceRoom } from '../lib/devices'

type HomeMapProps = {
  rooms: DeviceRoom[]
  devices: Device[]
  selectedId: string | null
  onSelect: (deviceId: string) => void
  onToggle: (deviceId: string) => void
}

export function HomeMap({ rooms, devices, selectedId, onSelect, onToggle }: HomeMapProps) {
  const selected = devices.find((device) => device.id === selectedId) ?? null

  return (
    <div className="flex min-h-[220px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#081018] lg:min-h-0">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full lg:h-full lg:min-h-0 lg:flex-1"
        role="img"
        aria-label="Home map"
      >
        <rect x="1.5" y="2" width="97" height="96" rx="3" fill="#0b1219" stroke="rgba(56,189,248,0.22)" />
        {rooms.map((room) => (
          <g key={room.id}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              rx="1.6"
              fill="rgba(8,16,24,0.92)"
              stroke="rgba(56,189,248,0.28)"
            />
            <text x={room.x + 1.6} y={room.y + 4.2} fill="#7dd3fc" fontSize="2.4" letterSpacing="0.08em">
              {room.name.toUpperCase()}
            </text>
          </g>
        ))}
        {devices.map((device) => {
          const on = device.state === 'on'
          const selectedMarker = device.id === selectedId
          return (
            <g
              key={device.id}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${device.name}, ${on ? 'on' : 'off'}`}
              onClick={() => {
                onSelect(device.id)
                onToggle(device.id)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(device.id)
                  onToggle(device.id)
                }
              }}
            >
              <circle
                cx={device.x}
                cy={device.y}
                r={selectedMarker ? 3.4 : 2.8}
                fill={on ? '#f5a623' : '#0f1720'}
                stroke={selectedMarker ? '#e2e8f0' : on ? '#fbbf24' : '#38bdf8'}
                strokeWidth="0.6"
              />
              <circle cx={device.x} cy={device.y} r="1.1" fill={on ? '#0b1219' : '#38bdf8'} />
              <text
                x={device.x}
                y={device.y + 4.6}
                textAnchor="middle"
                fill={on ? '#fbbf24' : '#94a3b8'}
                fontSize="1.9"
              >
                {shortName(device.name)}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="border-t border-white/5 px-3 py-0.5 text-[11px] text-slate-400">
        {selected
          ? `${selected.name} is ${selected.state}. Click a marker or control to toggle.`
          : 'Click a marker or control to toggle a light, switch, or plug.'}
      </p>
    </div>
  )
}

function shortName(name: string): string {
  const cleaned = name
    .replace(/^Garage Power Strip /, '')
    .replace(/^Master Bedroom Plugs /, '')
    .replace(/^Patio Plugs /, '')
    .replace(/ Lights$/, '')
    .replace(/ Light$/, '')
    .replace(/ Plug$/, '')
    .replace(/ Lamp$/, '')
    .replace(/ Switch$/, '')
  return cleaned.length > 11 ? `${cleaned.slice(0, 10)}…` : cleaned
}
