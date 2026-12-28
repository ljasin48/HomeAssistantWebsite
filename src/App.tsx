import { DailySection } from './components/DailySection'
import { DevicesSection } from './components/DevicesSection'
import { Header } from './components/Header'
import { useClock } from './hooks/useClock'
import { useDaily } from './hooks/useDaily'
import { useDevices } from './hooks/useDevices'
import { useHaConnection } from './hooks/useHaConnection'

export default function App() {
  const clock = useClock()
  const { status, weather } = useHaConnection()
  const daily = useDaily()
  const devices = useDevices()
  const headerWeather = daily.data
    ? {
        condition: daily.data.weather.current.condition,
        temperatureF: daily.data.weather.current.temperatureF,
      }
    : weather

  return (
    <div className="min-h-screen bg-[#060b10] p-3 sm:p-5">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] shadow-[0_0_40px_rgba(8,47,73,0.35)] sm:min-h-[calc(100vh-2.5rem)]">
        <Header status={status} weather={headerWeather} clock={clock} />
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#060b10]/40" aria-label="Dashboard canvas">
          <DailySection data={daily.data} error={daily.error} loading={daily.loading} />
          <DevicesSection
            rooms={devices.rooms}
            devices={devices.devices}
            demo={devices.demo}
            error={devices.error}
            loading={devices.loading}
            onToggle={(deviceId) => {
              void devices.toggle(deviceId)
            }}
          />
        </main>
      </div>
    </div>
  )
}
