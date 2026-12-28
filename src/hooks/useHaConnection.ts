import { useEffect, useRef, useState } from 'react'
import {
  fetchHealth,
  fetchWeatherEntity,
  websocketUrl,
  WEATHER_ENTITY_ID,
  type ConnectionStatus,
  type HaEntityState,
} from '../lib/ha'
import { weatherFromEntity, type WeatherSnapshot } from '../lib/weather'

type HaMessage = {
  id?: number
  type?: string
  status?: ConnectionStatus
  success?: boolean
  result?: unknown
  event?: {
    event_type?: string
    data?: {
      entity_id?: string
      new_state?: HaEntityState | null
    }
  }
}

export function useHaConnection(): {
  status: ConnectionStatus
  weather: WeatherSnapshot
} {
  const [status, setStatus] = useState<ConnectionStatus>('reconnecting')
  const [weatherEntity, setWeatherEntity] = useState<HaEntityState | null>(null)
  const nextId = useRef(1)
  const demoRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    let socket: WebSocket | null = null
    let reconnectTimer: number | null = null
    let reconnectDelay = 1000
    let subscribed = false

    const setSafeStatus = (next: ConnectionStatus) => {
      if (!cancelled) setStatus(next)
    }

    const loadWeather = async () => {
      try {
        const entity = await fetchWeatherEntity()
        if (!cancelled) setWeatherEntity(entity)
      } catch {
        if (!cancelled && demoRef.current) {
          setWeatherEntity(null)
        }
      }
    }

    const send = (payload: Record<string, unknown>) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return
      socket.send(JSON.stringify(payload))
    }

    const requestLiveData = () => {
      if (subscribed) return
      subscribed = true
      const statesId = nextId.current++
      const eventsId = nextId.current++
      send({ id: statesId, type: 'get_states' })
      send({ id: eventsId, type: 'subscribe_events', event_type: 'state_changed' })
    }

    const connect = () => {
      if (cancelled) return
      subscribed = false
      socket = new WebSocket(websocketUrl())

      socket.addEventListener('open', () => {
        reconnectDelay = 1000
      })

      socket.addEventListener('message', (event) => {
        let message: HaMessage
        try {
          message = JSON.parse(String(event.data)) as HaMessage
        } catch {
          return
        }

        if (message.type === 'proxy_status' && message.status) {
          setSafeStatus(message.status)
          if (message.status === 'connected' || message.status === 'demo') {
            requestLiveData()
            void loadWeather()
          }
          return
        }

        if (message.type === 'result' && message.success && Array.isArray(message.result)) {
          const states = message.result as HaEntityState[]
          const weather =
            states.find((entity) => entity.entity_id === WEATHER_ENTITY_ID) ??
            states.find((entity) => entity.entity_id.startsWith('weather.'))
          if (weather && !cancelled) setWeatherEntity(weather)
          return
        }

        if (
          message.type === 'event' &&
          message.event?.event_type === 'state_changed' &&
          message.event.data?.new_state &&
          (message.event.data.entity_id === WEATHER_ENTITY_ID ||
            String(message.event.data.entity_id || '').startsWith('weather.'))
        ) {
          setWeatherEntity(message.event.data.new_state)
        }
      })

      socket.addEventListener('close', () => {
        if (cancelled) return
        if (!demoRef.current) setSafeStatus('reconnecting')
        reconnectTimer = window.setTimeout(() => {
          reconnectDelay = Math.min(reconnectDelay * 2, 15000)
          connect()
        }, reconnectDelay)
      })

      socket.addEventListener('error', () => {
        socket?.close()
      })
    }

    const boot = async () => {
      try {
        const health = await fetchHealth()
        if (cancelled) return
        demoRef.current = health.mode === 'demo'
        if (health.mode === 'demo') {
          setSafeStatus('demo')
          await loadWeather()
        } else if (!health.haReachable) {
          setSafeStatus('disconnected')
        } else {
          setSafeStatus('reconnecting')
        }
      } catch {
        if (!cancelled) setSafeStatus('disconnected')
      }

      if (!cancelled) connect()
    }

    void boot()

    return () => {
      cancelled = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      socket?.close()
    }
  }, [])

  return {
    status,
    weather: weatherFromEntity(weatherEntity, status === 'demo'),
  }
}
