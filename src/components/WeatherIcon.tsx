type WeatherIconProps = {
  condition: string
  className?: string
}

export type WeatherCardMood =
  | 'rain'
  | 'cloudy'
  | 'partlycloudy'
  | 'sunny'
  | 'night'
  | 'storm'
  | 'snow'
  | 'fog'
  | 'windy'
  | 'exceptional'
  | 'unknown'

const PREVIEW_CONDITIONS: Record<string, string> = {
  rain: 'rainy',
  rainy: 'rainy',
  pouring: 'pouring',
  'snowy-rainy': 'snowy-rainy',
  cloud: 'cloudy',
  cloudy: 'cloudy',
  partlycloudy: 'partlycloudy',
  'partly-cloudy': 'partlycloudy',
  sun: 'sunny',
  sunny: 'sunny',
  clear: 'sunny',
  lightning: 'lightning',
  'lightning-rainy': 'lightning-rainy',
  storm: 'lightning',
  hail: 'hail',
  snow: 'snowy',
  snowy: 'snowy',
  fog: 'fog',
  windy: 'windy',
  'windy-variant': 'windy-variant',
  night: 'clear-night',
  'clear-night': 'clear-night',
  exceptional: 'exceptional',
  unknown: 'unknown',
}

export function previewWeatherCondition(value: string | null): string | null {
  if (!value) return null
  const key = value.trim().toLowerCase()
  return PREVIEW_CONDITIONS[key] ?? (key ? key : null)
}

export function weatherCardMood(condition: string): WeatherCardMood {
  const key = condition.toLowerCase().trim()
  if (
    key === 'hail' ||
    key === 'storm' ||
    key.includes('lightning') ||
    key.includes('storm')
  ) {
    return 'storm'
  }
  if (key === 'pouring' || key === 'snowy-rainy' || key.includes('rain')) return 'rain'
  if (key.includes('snow')) return 'snow'
  if (key === 'fog') return 'fog'
  if (key === 'windy' || key === 'windy-variant') return 'windy'
  if (key === 'exceptional') return 'exceptional'
  if (key === 'clear-night' || key === 'night') return 'night'
  if (key === 'sunny' || key === 'clear') return 'sunny'
  if (key === 'partlycloudy' || key === 'partly-cloudy') return 'partlycloudy'
  if (key.includes('cloud')) return 'cloudy'
  if (key === 'unknown' || key === '' || key === 'unavailable') return 'unknown'
  return 'unknown'
}

export function weatherCardClass(condition: string): string {
  return `weather-card weather-${weatherCardMood(condition)}`
}

export function weatherTone(condition: string): string {
  const key = condition.toLowerCase()
  if (key.includes('lightning') || key === 'hail' || key === 'storm') return 'text-sky-100'
  if (key.includes('rain') || key === 'pouring') return 'text-sky-300'
  if (key.includes('snow')) return 'text-cyan-100'
  if (key === 'clear-night' || key === 'night') return 'text-indigo-300'
  if (key === 'fog') return 'text-slate-200'
  if (key.includes('cloud') || key === 'partlycloudy') return 'text-slate-100'
  if (key === 'windy' || key === 'windy-variant') return 'text-teal-200'
  if (key === 'exceptional') return 'text-rose-200'
  if (key === 'unknown' || key === 'unavailable') return 'text-slate-300'
  return 'text-amber-300'
}

export function weatherChipTone(
  condition: string,
): 'cyan' | 'amber' | 'green' | 'orange' | 'violet' | 'rose' | 'slate' | 'yellow' {
  const key = condition.toLowerCase()
  if (key.includes('lightning') || key === 'hail' || key === 'storm') return 'cyan'
  if (key.includes('rain') || key === 'pouring') return 'cyan'
  if (key.includes('snow')) return 'cyan'
  if (key === 'clear-night' || key === 'night') return 'violet'
  if (key === 'fog' || key.includes('cloud') || key === 'partlycloudy') return 'slate'
  if (key === 'exceptional') return 'rose'
  if (key === 'unknown' || key === 'unavailable') return 'slate'
  return 'amber'
}

export function WeatherIcon({ condition, className }: WeatherIconProps) {
  const key = condition.toLowerCase()

  if (key.includes('lightning')) {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 15.2A4.5 4.5 0 0 1 8.2 6.4 5.5 5.5 0 0 1 18.7 8.7 3.5 3.5 0 0 1 18 15.7H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M12.4 12.2 10 16.2h2.4L11.2 20.2 15.4 14.8h-2.4l1.4-2.6Z" fill="currentColor" />
      </svg>
    )
  }

  if (key.includes('rain') || key === 'pouring') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 15.4A4.5 4.5 0 0 1 8.2 6.6 5.5 5.5 0 0 1 18.7 8.9 3.5 3.5 0 0 1 18 15.9H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M9 18.2 8 20.4M13 18.2 12 20.4M17 18.2 16 20.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }

  if (key.includes('snow') || key === 'hail') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 15.2A4.5 4.5 0 0 1 8.2 6.4 5.5 5.5 0 0 1 18.7 8.7 3.5 3.5 0 0 1 18 15.7H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M9 18.6h.01M12 20.2h.01M15 18.6h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }

  if (key === 'partlycloudy') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="9.2" cy="9" r="2.6" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M8.2 17.2A3.8 3.8 0 0 1 9.2 9.8 4.6 4.6 0 0 1 18 11.8 3 3 0 0 1 17.4 17.6H8.6"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (key.includes('cloud') || key === 'fog') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7.5 17A4.5 4.5 0 0 1 8.6 8.1 5.5 5.5 0 0 1 19 10.5 3.5 3.5 0 0 1 18.2 17.5H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (key === 'clear-night' || key === 'night') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M15.5 4.5A7.5 7.5 0 1 0 19.5 16 6 6 0 0 1 15.5 4.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  if (key === 'windy' || key === 'windy-variant') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 9.5h10.2a2.3 2.3 0 1 0-2.1-3.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M4 13h13.4a2.4 2.4 0 1 1-2.2 3.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M4 16.6h7.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6.1 6.1l1.3 1.3M16.6 16.6l1.3 1.3M17.9 6.1l-1.3 1.3M7.4 16.6l-1.3 1.3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
