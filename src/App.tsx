import { DailySection } from './components/DailySection'
import { DevicesSection } from './components/DevicesSection'
import { Header } from './components/Header'
import { TeslaSection } from './components/TeslaSection'
import { VoiceChat } from './components/VoiceChat'
import { useAssistVoice } from './hooks/useAssistVoice'
import { useClock } from './hooks/useClock'
import { useDaily } from './hooks/useDaily'
import { useDevices } from './hooks/useDevices'
import { useHaConnection } from './hooks/useHaConnection'
import { useTesla } from './hooks/useTesla'

export default function App() {
  const clock = useClock()
  const { status, weather } = useHaConnection()
  const daily = useDaily()
  const devices = useDevices()
  const tesla = useTesla()
  const voice = useAssistVoice()
  const headerWeather = daily.data
    ? {
        condition: daily.data.weather.current.condition,
        temperatureF: daily.data.weather.current.temperatureF,
      }
    : weather

  return (
    <div className="min-h-dvh bg-[#060b10] p-2 lg:h-dvh lg:overflow-hidden lg:p-3">
      <div className="mx-auto flex min-h-[calc(100dvh-1rem)] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] shadow-[0_0_40px_rgba(8,47,73,0.35)] lg:h-full lg:min-h-0">
        <Header
          status={status}
          weather={headerWeather}
          clock={clock}
          voiceActive={voice.active}
          onVoiceClick={() => {
            void voice.start()
          }}
        />
        <VoiceChat phase={voice.phase} message={voice.message} onClose={voice.close} />
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#060b10]/40 p-2 lg:p-3" aria-label="Dashboard canvas">
          <div className="grid min-h-0 min-w-0 gap-2 lg:h-full lg:grid-rows-[auto_minmax(0,1fr)]">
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
              onBrightness={(deviceId, brightness) => {
                void devices.setBrightness(deviceId, brightness)
              }}
            />
          </div>
          <div className="mt-2">
            <TeslaSection
              data={tesla.data}
              error={tesla.error}
              loading={tesla.loading}
              refreshing={tesla.refreshing}
              onRefresh={() => {
                void tesla.refresh()
              }}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
