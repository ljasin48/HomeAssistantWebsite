import { DailySection } from './components/DailySection'
import { Header } from './components/Header'
import { useClock } from './hooks/useClock'
import { useDaily } from './hooks/useDaily'
import { useHaConnection } from './hooks/useHaConnection'

export default function App() {
  const clock = useClock()
  const { status, weather } = useHaConnection()
  const daily = useDaily()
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
        <main className="flex min-w-0 flex-1 flex-col bg-[#060b10]/40" aria-label="Dashboard canvas">
          <DailySection data={daily.data} error={daily.error} loading={daily.loading} />
        </main>
      </div>
    </div>
  )
}
