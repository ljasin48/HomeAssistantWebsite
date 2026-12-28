type WeatherIconProps = {
  condition: string
  className?: string
}

export function WeatherIcon({ condition, className }: WeatherIconProps) {
  const key = condition.toLowerCase()

  if (key.includes('rain') || key === 'pouring' || key === 'lightning-rainy') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 16.5A4.5 4.5 0 0 1 8.2 7.7 5.5 5.5 0 0 1 18.7 10 3.5 3.5 0 0 1 18 17H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M9 19.5 8 21.5M13 19.5 12 21.5M17 19.5 16 21.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }

  if (key.includes('snow') || key === 'hail') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 15.5A4.5 4.5 0 0 1 8.2 6.7 5.5 5.5 0 0 1 18.7 9 3.5 3.5 0 0 1 18 16H8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M9 19h.01M12 20.5h.01M15 19h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }

  if (key.includes('cloud') || key === 'fog' || key === 'partlycloudy') {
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
