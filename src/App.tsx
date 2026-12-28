import { Header } from './components/Header'
import { useClock } from './hooks/useClock'
import { useHaConnection } from './hooks/useHaConnection'

export default function App() {
  const clock = useClock()
  const { status, weather } = useHaConnection()

  return (
    <div className="min-h-screen bg-[#060b10] p-3 sm:p-5">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] shadow-[0_0_40px_rgba(8,47,73,0.35)] sm:min-h-[calc(100vh-2.5rem)]">
        <Header status={status} weather={weather} clock={clock} />
        <main className="flex-1 bg-[#060b10]/40" aria-label="Dashboard canvas" />
      </div>
    </div>
  )
}
