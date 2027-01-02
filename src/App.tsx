import { useState } from 'react'
import { CalendarSection } from './components/CalendarSection'
import { DailySection } from './components/DailySection'
import { DevicesSection } from './components/DevicesSection'
import { MarketsSection } from './components/MarketsSection'
import { NewsSection } from './components/NewsSection'
import { Header } from './components/Header'
import { KioskNav, type KioskSectionId } from './components/KioskNav'
import { TeslaSection } from './components/TeslaSection'
import { VoiceChat } from './components/VoiceChat'
import { useAssistVoice } from './hooks/useAssistVoice'
import { useClimate } from './hooks/useClimate'
import { useClock } from './hooks/useClock'
import { useDaily } from './hooks/useDaily'
import { useDevices } from './hooks/useDevices'
import { useHaConnection } from './hooks/useHaConnection'
import { useTesla } from './hooks/useTesla'

export default function App() {
  const clock = useClock()
  const { status, weather } = useHaConnection()
  const daily = useDaily()
  const climate = useClimate()
  const devices = useDevices()
  const tesla = useTesla()
  const voice = useAssistVoice()
  const [section, setSection] = useState<KioskSectionId>('overview')
  const headerWeather = daily.data
    ? {
        condition: daily.data.weather.current.condition,
        temperatureF: daily.data.weather.current.temperatureF,
      }
    : weather

  return (
    <div className="kiosk-shell h-dvh overflow-hidden p-1.5">
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1219]/95 shadow-[0_0_40px_rgba(8,47,73,0.35)]">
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
        <div className="flex min-h-0 min-w-0 flex-1">
          <KioskNav active={section} onChange={setSection} />
          <main className="min-h-0 min-w-0 flex-1 overflow-hidden bg-[#071018]/70 p-2" aria-label="Dashboard canvas">
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'overview' ? 'flex' : 'hidden'}`}
              hidden={section !== 'overview'}
            >
              <DailySection
                data={daily.data}
                error={daily.error}
                loading={daily.loading}
                climate={climate.data}
                climateError={climate.error}
                climateLoading={climate.loading}
                climateBusy={climate.busy}
                onClimateNudge={(direction) => {
                  void climate.nudgeTemperature(direction)
                }}
                onClimatePreset={(preset) => {
                  void climate.setPreset(preset)
                }}
                onClimateHvacMode={(hvacMode) => {
                  void climate.setHvacMode(hvacMode)
                }}
                onClimateFanMode={(fanMode) => {
                  void climate.setFanMode(fanMode)
                }}
              />
            </div>
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'news' ? 'flex' : 'hidden'}`}
              hidden={section !== 'news'}
            >
              <NewsSection />
            </div>
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'markets' ? 'flex' : 'hidden'}`}
              hidden={section !== 'markets'}
            >
              <MarketsSection />
            </div>
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'calendar' ? 'flex' : 'hidden'}`}
              hidden={section !== 'calendar'}
            >
              <CalendarSection />
            </div>
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'devices' ? 'flex' : 'hidden'}`}
              hidden={section !== 'devices'}
            >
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
            <div
              className={`h-full min-h-0 min-w-0 ${section === 'tesla' ? 'flex' : 'hidden'}`}
              hidden={section !== 'tesla'}
            >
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
    </div>
  )
}
