import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import {
  batteryBarClass,
  batteryTone,
  ENERGY_PERIODS,
  formatAmps,
  formatKw,
  formatKwh,
  formatLifetimeKwh,
  formatVolts,
  formatOffsetPercent,
  formatPercent,
  canToggleCharge,
  chargeTimeRemainingMinutes,
  formatChargeTimeRemaining,
  openTeslaVehicleFrunk,
  pressTeslaVehicleHomelink,
  setTeslaVehicleChargeLimit,
  setTeslaVehicleClimate,
  toggleTeslaVehicleCharge,
  toggleTeslaVehicleLock,
  toggleTeslaVehicleTrunk,
  vehicleIsCharging,
  periodButtonLabel,
  periodEnergyLabel,
  periodGridLabel,
  SOLAR_CAPACITY_KW,
  SOLAR_PANEL_COUNT,
  solarGlowIntensity,
  wallConnectorGlowIntensity,
  wallConnectorIsCharging,
  wallConnectorLabel,
  wallConnectorTone,
  type EnergyPeriod,
  type EnergyPeriodTotals,
  type TeslaPayload,
  type TeslaVehicle,
  type TeslaWallConnector,
  vehicleChargingLabel,
  wakeTeslaVehicle,
} from '../lib/tesla'
import {
  BatteryIcon,
  BoltIcon,
  CarIcon,
  GridIcon,
  HomeIcon,
  IconChip,
  RefreshIcon,
  SolarIcon,
  WallConnectorIcon,
} from './Icons'

type TeslaSectionProps = {
  data: TeslaPayload | null
  error: string | null
  loading: boolean
  refreshing: boolean
  onRefresh: () => void
}

export function TeslaSection({ data, error, loading, refreshing, onRefresh }: TeslaSectionProps) {
  const [period, setPeriod] = useState<EnergyPeriod>('day')
  const [wakingId, setWakingId] = useState<string | null>(null)
  const [wakeError, setWakeError] = useState<string | null>(null)
  const [climateBusyId, setClimateBusyId] = useState<string | null>(null)
  const [limitBusyId, setLimitBusyId] = useState<string | null>(null)
  const [chargeBusyId, setChargeBusyId] = useState<string | null>(null)
  const [commandBusyId, setCommandBusyId] = useState<string | null>(null)
  const [vehicleError, setVehicleError] = useState<string | null>(null)
  const vehicles = [...(data?.vehicles ?? [])].sort(
    (a, b) => vehicleOrder(a.model || a.name) - vehicleOrder(b.model || b.name),
  )
  const periodTotals = data?.periods?.[period] ?? fallbackPeriodTotals(data, period)

  async function wakeVehicle(vehicleId: string) {
    setWakingId(vehicleId)
    setWakeError(null)
    try {
      await wakeTeslaVehicle(vehicleId)
      onRefresh()
    } catch {
      setWakeError('Unable to wake vehicle')
    } finally {
      setWakingId(null)
    }
  }

  async function toggleClimate(vehicle: TeslaVehicle) {
    if (!vehicle.canControlClimate || vehicle.climateOn === null) return
    setClimateBusyId(vehicle.id)
    setVehicleError(null)
    try {
      await setTeslaVehicleClimate(vehicle.id, !vehicle.climateOn)
      onRefresh()
    } catch {
      setVehicleError('Unable to change vehicle climate')
    } finally {
      setClimateBusyId(null)
    }
  }

  async function toggleCharge(vehicle: TeslaVehicle) {
    if (!canToggleCharge(vehicle)) return
    setChargeBusyId(vehicle.id)
    setVehicleError(null)
    try {
      await toggleTeslaVehicleCharge(vehicle.id)
      onRefresh()
    } catch {
      setVehicleError('Unable to change charging')
    } finally {
      setChargeBusyId(null)
    }
  }

  async function runVehicleCommand(vehicle: TeslaVehicle, action: () => Promise<unknown>, errorMessage: string) {
    if (vehicle.available === false) return
    setCommandBusyId(vehicle.id)
    setVehicleError(null)
    try {
      await action()
      onRefresh()
    } catch {
      setVehicleError(errorMessage)
    } finally {
      setCommandBusyId(null)
    }
  }

  async function changeChargeLimit(vehicleId: string, limit: number) {
    setLimitBusyId(vehicleId)
    setVehicleError(null)
    try {
      await setTeslaVehicleChargeLimit(vehicleId, limit)
      onRefresh()
    } catch {
      setVehicleError('Unable to change charge limit')
    } finally {
      setLimitBusyId(null)
    }
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden" aria-label="Energy Tesla">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100 lg:text-lg">
            <IconChip tone="green" size="sm">
              <BoltIcon className="h-5 w-5" />
            </IconChip>
            <span className="text-[16px] font-semibold tracking-[0.22em] text-emerald-300 uppercase">Energy</span>
            Tesla
          </h2>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" role="tablist" aria-label="Energy period">
              {ENERGY_PERIODS.map((entry) => {
                const selected = entry === period
                return (
                  <button
                    key={entry}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setPeriod(entry)}
                    className={`rounded-full border px-2.5 py-1 text-[16px] font-semibold tracking-wide transition ${
                      selected
                        ? 'border-emerald-300/70 bg-emerald-400/20 text-emerald-100'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-emerald-300/40 hover:text-emerald-100'
                    }`}
                  >
                    {periodButtonLabel(entry)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data?.demo ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[16px] font-medium tracking-wide text-amber-300">
              Demo Tesla
            </span>
          ) : null}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || refreshing}
            aria-label="Refresh Tesla energy data"
            aria-busy={refreshing}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 transition hover:border-emerald-300/70 hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon className={`h-6 w-6 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? <p className="text-[18px] text-slate-400">Loading Tesla data…</p> : null}
      {error ? <p className="text-[18px] text-rose-300">{error}</p> : null}
      {wakeError ? <p className="text-[18px] text-rose-300">{wakeError}</p> : null}
      {vehicleError ? <p className="text-[18px] text-rose-300">{vehicleError}</p> : null}

      {data && !data.connected ? (
        <article className="dash-card border-dashed px-4 py-6">
          <p className="text-[18px] font-medium text-slate-100">Tesla data is disconnected</p>
          <p className="mt-1 text-[18px] text-slate-400">
            Solar inverter, wall connector, and vehicle status will show here when Tesla is connected.
          </p>
          {data.setupHint ? <p className="mt-3 text-[16px] leading-5 text-slate-500">{data.setupHint}</p> : null}
        </article>
      ) : null}

      {data?.connected ? (
        <div className="grid min-h-0 min-w-0 flex-1 gap-2 overflow-hidden grid-cols-2 grid-rows-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          {data.solar ? (
            <SolarInverterCard solar={data.solar} totals={periodTotals} period={period} />
          ) : (
            <MissingCard title="Solar inverter" detail="No solar inverter entities were found in Home Assistant." />
          )}
          {data.wallConnector ? (
            <WallConnectorCard wallConnector={data.wallConnector} totals={periodTotals} period={period} />
          ) : (
            <MissingCard title="Wall connector" detail="No wall connector entities were found in Home Assistant." />
          )}
          {renderVehicleSlot(vehicles, 'Model 3', data.missing?.model3, wakingId, climateBusyId, limitBusyId, chargeBusyId, commandBusyId, wakeVehicle, toggleClimate, changeChargeLimit, toggleCharge, runVehicleCommand)}
          {renderVehicleSlot(vehicles, 'Model Y', data.missing?.modelY, wakingId, climateBusyId, limitBusyId, chargeBusyId, commandBusyId, wakeVehicle, toggleClimate, changeChargeLimit, toggleCharge, runVehicleCommand)}
          {vehicles
            .filter((vehicle) => vehicle.model !== 'Model 3' && vehicle.model !== 'Model Y' && vehicle.name !== 'Model 3' && vehicle.name !== 'Model Y')
            .map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                waking={wakingId === vehicle.id}
                climateBusy={climateBusyId === vehicle.id}
                limitBusy={limitBusyId === vehicle.id}
                chargeBusy={chargeBusyId === vehicle.id}
                commandBusy={commandBusyId === vehicle.id}
                onWake={wakeVehicle}
                onToggleClimate={toggleClimate}
                onChargeLimit={changeChargeLimit}
                onToggleCharge={toggleCharge}
                onVehicleCommand={runVehicleCommand}
              />
            ))}
        </div>
      ) : null}
      {data?.connected && data.setupHint ? <p className="text-[16px] leading-5 text-slate-500">{data.setupHint}</p> : null}
    </section>
  )
}

function SolarInverterCard({
  solar,
  totals,
  period,
}: {
  solar: NonNullable<TeslaPayload['solar']>
  totals: EnergyPeriodTotals | null
  period: EnergyPeriod
}) {
  const gridState = (solar.gridState ?? '').toLowerCase()
  const exporting = gridState.includes('export')
  const importing = gridState.includes('import')
  const gridDirection = solar.gridState
    ? `${solar.gridState[0].toUpperCase()}${solar.gridState.slice(1)}`
    : 'Flow'
  const producing = (solar.productionKw ?? 0) > 0.05
  const glow = solarGlowIntensity(solar.productionKw)
  const panelCount = solar.panelCount ?? SOLAR_PANEL_COUNT
  const capacityKw = solar.capacityKw ?? SOLAR_CAPACITY_KW

  return (
    <article
      className={`dash-card flex h-full min-h-0 flex-col overflow-hidden p-2.5 ${glow > 0 ? 'solar-producing' : ''}`}
      style={{ '--solar-glow': glow } as CSSProperties}
      data-producing={glow > 0 ? 'true' : 'false'}
      data-solar-glow={glow.toFixed(3)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconChip tone={producing ? 'yellow' : 'slate'} size="sm">
            <SolarIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.18em] text-yellow-300 uppercase">Solar inverter</h3>
        </div>
        {period === 'total' ? (
          <span className="shrink-0 text-right text-[16px] leading-4 text-slate-400">Since December 2026</span>
        ) : null}
      </div>
      <p className="mt-1.5 text-[16px] text-slate-400">
        {panelCount} panels · {capacityKw.toFixed(1)} kW capacity
      </p>
      <div className="mt-2 grid min-h-0 flex-1 gap-1.5">
        <EnergyGroup title="Solar" icon={<SolarIcon className="h-5 w-5" />} tone="yellow" columns={3} row="solar">
          <GroupMetric label="Producing" value={formatKw(solar.productionKw)} accent={producing ? 'text-yellow-200' : undefined} />
          <GroupMetric label={periodEnergyLabel(period)} value={formatLifetimeKwh(totals?.producedKwh ?? null)} />
          <GroupMetric label="Offset" value={formatOffsetPercent(totals?.energyOffsetPercent ?? null)} accent="text-yellow-200" />
        </EnergyGroup>
        <EnergyGroup title="Home" icon={<HomeIcon className="h-5 w-5" />} tone="orange" columns={3} row="home">
          <GroupMetric label="Using" value={formatKw(solar.homeUsageKw)} accent="text-orange-200" />
          <GroupMetric label={periodEnergyLabel(period)} value={formatLifetimeKwh(totals?.usedKwh ?? null)} />
        </EnergyGroup>
        <EnergyGroup
          title="Grid"
          icon={<GridIcon className="h-5 w-5" />}
          tone={exporting ? 'green' : importing ? 'rose' : 'cyan'}
          columns={3}
          row="grid"
        >
          <GroupMetric
            label={gridDirection}
            value={formatKw(solar.gridFlowKw === null ? null : Math.abs(solar.gridFlowKw))}
            accent={exporting ? 'text-emerald-200' : importing ? 'text-rose-200' : undefined}
          />
          <GroupMetric
            label={
              <span aria-label={periodGridLabel(period, 'Exported')}>
                <span aria-hidden="true">↓</span> {periodEnergyLabel(period)}
              </span>
            }
            value={formatLifetimeKwh(totals?.exportedKwh ?? null)}
            accent="text-emerald-200"
          />
          <GroupMetric
            label={
              <span aria-label={periodGridLabel(period, 'Imported')}>
                <span aria-hidden="true">↑</span> {periodEnergyLabel(period)}
              </span>
            }
            value={formatLifetimeKwh(totals?.importedKwh ?? null)}
            accent="text-rose-200"
          />
        </EnergyGroup>
      </div>
    </article>
  )
}

function EnergyGroup({
  title,
  icon,
  tone,
  columns = 2,
  row,
  children,
}: {
  title: string
  icon: ReactNode
  tone: 'yellow' | 'orange' | 'green' | 'rose' | 'cyan'
  columns?: 2 | 3
  row?: string
  children: ReactNode
}) {
  const titles = {
    yellow: 'text-yellow-300',
    orange: 'text-orange-300',
    green: 'text-emerald-300',
    rose: 'text-rose-300',
    cyan: 'text-sky-300',
  }
  return (
    <section className="dash-tile px-2 py-1" data-solar-row={row}>
      <h4 className={`flex items-center gap-1.5 text-[15px] font-semibold tracking-[0.16em] uppercase ${titles[tone]}`}>
        {icon}
        {title}
      </h4>
      <dl className={`mt-1 grid gap-x-2 gap-y-1 ${columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>{children}</dl>
    </section>
  )
}

function GroupMetric({
  label,
  value,
  className,
  accent,
}: {
  label: ReactNode
  value: string
  className?: string
  accent?: string
}) {
  return (
    <div className={`min-w-0 ${className ?? ''}`}>
      <dt className="truncate text-[15px] tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className={`text-[18px] font-semibold tabular-nums ${accent ?? 'text-slate-100'}`}>{value}</dd>
    </div>
  )
}

function WallConnectorCard({
  wallConnector,
  totals,
  period,
}: {
  wallConnector: TeslaWallConnector
  totals: EnergyPeriodTotals | null
  period: EnergyPeriod
}) {
  const charging = wallConnectorIsCharging(wallConnector)
  const glow = wallConnectorGlowIntensity(wallConnector.powerKw)
  const periodKwh =
    totals?.wallKwh ??
    (period === 'day' ? wallConnector.dailyKwh : period === 'total' ? wallConnector.lifetimeKwh : null)
  return (
    <article
      className={`dash-card flex h-full min-h-0 flex-col overflow-hidden p-2.5 ${glow > 0 ? 'wall-providing' : ''}`}
      style={{ '--wall-glow': glow } as CSSProperties}
      data-providing={glow > 0 ? 'true' : 'false'}
      data-wall-glow={glow.toFixed(3)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconChip tone={glow > 0 || charging ? 'green' : 'slate'} size="sm">
            <WallConnectorIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.18em] text-emerald-300 uppercase">Wall connector</h3>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[16px] font-semibold ${wallConnectorTone(wallConnector)}`}>
          {wallConnectorLabel(wallConnector)}
        </span>
      </div>
      <p className="mt-2 text-[18px] font-semibold text-slate-100">{wallConnector.name}</p>
      <p className="text-[16px] text-slate-500">{wallConnectorVehicleLabel(wallConnector.vehicle)}</p>
      <dl className="mt-3 grid grid-cols-3 gap-2" data-wall-row="power">
        <FlowStat label="Power" value={formatKw(wallConnector.powerKw)} icon={<BoltIcon className="h-3 w-3" />} accent={charging ? 'text-emerald-200' : undefined} />
        <FlowStat label="Voltage" value={formatVolts(wallConnector.voltageV)} />
        <FlowStat label="Amperage" value={formatAmps(wallConnector.currentA)} />
      </dl>
      <dl className="mt-2 grid grid-cols-2 gap-2" data-wall-row="usage">
        <FlowStat label="Session" value={formatKwh(wallConnector.sessionKwh)} />
        <FlowStat label={periodEnergyLabel(period)} value={formatLifetimeKwh(periodKwh)} />
      </dl>
    </article>
  )
}

function fallbackPeriodTotals(data: TeslaPayload | null, period: EnergyPeriod): EnergyPeriodTotals | null {
  if (!data) return null
  if (period !== 'day') {
    return {
      producedKwh: null,
      usedKwh: null,
      exportedKwh: null,
      importedKwh: null,
      wallKwh: period === 'total' ? data.wallConnector?.lifetimeKwh ?? null : null,
      energyOffsetPercent: null,
      coverage: { partial: true, daysAvailable: 0, daysExpected: null, from: null, to: null, note: null },
    }
  }
  return {
    producedKwh: data.summary?.producedKwh ?? null,
    usedKwh: data.summary?.usedKwh ?? null,
    exportedKwh: data.summary?.exportedKwh ?? null,
    importedKwh: data.summary?.importedKwh ?? null,
    wallKwh: data.wallConnector?.dailyKwh ?? null,
    energyOffsetPercent: data.summary?.energyOffsetPercent ?? null,
    coverage: { partial: false, daysAvailable: 1, daysExpected: 1, from: null, to: null, note: null },
  }
}

function renderVehicleSlot(
  vehicles: TeslaVehicle[],
  model: string,
  missing: boolean | undefined,
  wakingId: string | null,
  climateBusyId: string | null,
  limitBusyId: string | null,
  chargeBusyId: string | null,
  commandBusyId: string | null,
  onWake: (vehicleId: string) => void,
  onToggleClimate: (vehicle: TeslaVehicle) => void,
  onChargeLimit: (vehicleId: string, limit: number) => void,
  onToggleCharge: (vehicle: TeslaVehicle) => void,
  onVehicleCommand: (vehicle: TeslaVehicle, action: () => Promise<unknown>, errorMessage: string) => void,
) {
  const vehicle = vehicles.find((entry) => entry.model === model || entry.name === model)
  if (vehicle) {
    return (
      <VehicleCard
        key={vehicle.id}
        vehicle={vehicle}
        waking={wakingId === vehicle.id}
        climateBusy={climateBusyId === vehicle.id}
        limitBusy={limitBusyId === vehicle.id}
        chargeBusy={chargeBusyId === vehicle.id}
        commandBusy={commandBusyId === vehicle.id}
        onWake={onWake}
        onToggleClimate={onToggleClimate}
        onChargeLimit={onChargeLimit}
        onToggleCharge={onToggleCharge}
        onVehicleCommand={onVehicleCommand}
      />
    )
  }
  if (missing === false) return null
  return <MissingCard key={model} title={model} detail={`No ${model} entities were found in Home Assistant.`} />
}

function MissingCard({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="dash-card flex h-full min-h-0 flex-col overflow-hidden border-dashed p-2.5">
      <h3 className="text-[16px] font-semibold tracking-[0.18em] text-slate-400 uppercase">{title}</h3>
      <p className="mt-3 text-[18px] font-medium text-slate-100">Unavailable</p>
      <p className="mt-1 text-[16px] leading-5 text-slate-500">{detail}</p>
    </article>
  )
}

function VehicleCard({
  vehicle,
  waking,
  climateBusy,
  limitBusy,
  chargeBusy,
  commandBusy,
  onWake,
  onToggleClimate,
  onChargeLimit,
  onToggleCharge,
  onVehicleCommand,
}: {
  vehicle: TeslaVehicle
  waking: boolean
  climateBusy: boolean
  limitBusy: boolean
  chargeBusy: boolean
  commandBusy: boolean
  onWake: (vehicleId: string) => void
  onToggleClimate: (vehicle: TeslaVehicle) => void
  onChargeLimit: (vehicleId: string, limit: number) => void
  onToggleCharge: (vehicle: TeslaVehicle) => void
  onVehicleCommand: (vehicle: TeslaVehicle, action: () => Promise<unknown>, errorMessage: string) => void
}) {
  const unavailable = vehicle.available === false
  const charging = isCharging(vehicle.chargingState)
  const charge = vehicle.chargePercent ?? 0
  const showWake = Boolean(vehicle.canWake) && unavailable
  const limit = vehicle.chargeLimitPercent
  const limitMin = vehicle.chargeLimitMin ?? 50
  const limitMax = vehicle.chargeLimitMax ?? 100
  const limitStep = vehicle.chargeLimitStep ?? 1
  const [draftLimit, setDraftLimit] = useState<number | null>(null)
  const shownLimit = draftLimit ?? limit
  return (
    <article className="dash-card flex h-full min-h-0 flex-col overflow-hidden p-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <IconChip tone={charging ? 'green' : 'cyan'} size="sm">
            <CarIcon className="h-5 w-5" />
          </IconChip>
          <div className="min-w-0">
            <h3 className="text-[18px] font-semibold text-slate-100">{vehicle.name}</h3>
            <p className="text-[16px] text-slate-500">
              {[vehicle.model, vehicle.location ?? (unavailable ? 'Asleep or unavailable' : 'Location unavailable')]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {showWake ? (
            <button
              type="button"
              onClick={() => onWake(vehicle.id)}
              disabled={waking}
              aria-label={`Wake ${vehicle.name}`}
              className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[16px] font-semibold text-cyan-200 transition hover:border-cyan-300/70 hover:bg-cyan-400/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {waking ? 'Waking' : 'Wake'}
            </button>
          ) : null}
          <span className={`rounded-full px-2 py-0.5 text-[16px] font-semibold ${chargeTone(vehicle.chargingState)}`}>
            {vehicleChargingLabel(vehicle.chargingState)}
          </span>
        </div>
      </div>
      <ChargeLimitBar
        name={vehicle.name}
        charge={charge}
        chargePercent={vehicle.chargePercent}
        charging={charging}
        shownLimit={shownLimit}
        limitMin={limitMin}
        limitMax={limitMax}
        limitStep={limitStep}
        disabled={limitBusy || unavailable}
        onDraft={setDraftLimit}
        onCommit={(next) => {
          setDraftLimit(null)
          if (limit !== null && next !== limit) onChargeLimit(vehicle.id, next)
        }}
      />
      {shownLimit !== null ? (
        <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[16px] text-slate-400">
          <p>Charge limit: {Math.round(shownLimit)}%</p>
          {charging ? (
            <p data-charge-time={formatChargeTimeRemaining(chargeTimeRemainingMinutes(vehicle)) ?? 'unavailable'}>
              {formatChargeTimeRemaining(chargeTimeRemainingMinutes(vehicle)) ?? '—'}
            </p>
          ) : null}
        </div>
      ) : null}
      <dl className="mt-2 grid grid-cols-2 gap-2">
        <ChargeTile
          vehicle={vehicle}
          busy={chargeBusy}
          onToggle={() => onToggleCharge(vehicle)}
        />
        <ClimateTile
          vehicle={vehicle}
          busy={climateBusy}
          onToggle={() => onToggleClimate(vehicle)}
        />
      </dl>
      <VehicleCommandRow
        vehicle={vehicle}
        busy={commandBusy}
        onOpenFrunk={() => onVehicleCommand(vehicle, () => openTeslaVehicleFrunk(vehicle.id), 'Unable to open frunk')}
        onToggleTrunk={() => onVehicleCommand(vehicle, () => toggleTeslaVehicleTrunk(vehicle.id), 'Unable to change trunk')}
        onToggleLock={() => onVehicleCommand(vehicle, () => toggleTeslaVehicleLock(vehicle.id), 'Unable to change lock')}
        onHomelink={() => onVehicleCommand(vehicle, () => pressTeslaVehicleHomelink(vehicle.id), 'Unable to press Homelink')}
      />
    </article>
  )
}

function commandStateLabel(state: string | null | undefined): string {
  if (!state) return '—'
  return state.replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function VehicleCommandRow({
  vehicle,
  busy,
  onOpenFrunk,
  onToggleTrunk,
  onToggleLock,
  onHomelink,
}: {
  vehicle: TeslaVehicle
  busy: boolean
  onOpenFrunk: () => void
  onToggleTrunk: () => void
  onToggleLock: () => void
  onHomelink: () => void
}) {
  const disabled = busy || vehicle.available === false
  const trunkOpen = (vehicle.trunkState ?? '').toLowerCase() === 'open'
  const locked = (vehicle.lockState ?? '').toLowerCase() === 'locked'
  return (
    <div className="mt-2 grid grid-cols-4 gap-1.5">
      <VehicleCommandButton
        label="Frunk"
        detail={commandStateLabel(vehicle.frunkState)}
        disabled={disabled || !vehicle.canOpenFrunk}
        ariaLabel={`Open ${vehicle.name} frunk`}
        onClick={onOpenFrunk}
      />
      <VehicleCommandButton
        label="Trunk"
        detail={commandStateLabel(vehicle.trunkState)}
        disabled={disabled || !vehicle.canControlTrunk}
        ariaLabel={`${trunkOpen ? 'Close' : 'Open'} ${vehicle.name} trunk`}
        onClick={onToggleTrunk}
      />
      <VehicleCommandButton
        label="Lock"
        detail={commandStateLabel(vehicle.lockState)}
        disabled={disabled || !vehicle.canControlLock}
        ariaLabel={`${locked ? 'Unlock' : 'Lock'} ${vehicle.name}`}
        onClick={onToggleLock}
      />
      <VehicleCommandButton
        label="Homelink"
        detail="Press"
        disabled={disabled || !vehicle.canHomelink}
        ariaLabel={`Press ${vehicle.name} Homelink`}
        onClick={onHomelink}
      />
    </div>
  )
}

function VehicleCommandButton({
  label,
  detail,
  disabled,
  ariaLabel,
  onClick,
}: {
  label: string
  detail: string
  disabled: boolean
  ariaLabel: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      data-vehicle-command={label.toLowerCase()}
      className="rounded-lg border border-white/10 bg-white/5 px-1.5 py-1.5 text-left transition hover:border-cyan-300/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <p className="text-[15px] tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="text-[16px] font-semibold text-slate-100">{detail}</p>
    </button>
  )
}

function ChargeTile({
  vehicle,
  busy,
  onToggle,
}: {
  vehicle: TeslaVehicle
  busy: boolean
  onToggle: () => void
}) {
  const looksTappable = canToggleCharge(vehicle)
  const charging = vehicleIsCharging(vehicle)
  const body = (
    <>
      <p className="flex items-center gap-1 text-[15px] tracking-wide text-slate-500 uppercase">
        <BatteryIcon className="h-3 w-3" />
        Charge
      </p>
      <p className={`mt-0.5 text-[18px] font-semibold tabular-nums ${batteryTone(vehicle.chargePercent)}`}>
        {formatPercent(vehicle.chargePercent)}
      </p>
      {vehicle.rangeMiles === null ? null : <p className="text-[16px] text-slate-400">{`${Math.round(vehicle.rangeMiles)} mi`}</p>}
    </>
  )
  if (!looksTappable) {
    return (
      <div className="dash-tile px-2.5 py-2" data-charge-tile="idle">
        {body}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-label={`${charging ? 'Stop' : 'Start'} charging ${vehicle.name}`}
      data-charge-tile="tappable"
      data-can-toggle-charge="true"
      className="dash-tile px-2.5 py-2 text-left transition hover:border-emerald-300/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {body}
    </button>
  )
}

function ClimateTile({
  vehicle,
  busy,
  onToggle,
}: {
  vehicle: TeslaVehicle
  busy: boolean
  onToggle: () => void
}) {
  const canToggle = Boolean(vehicle.canControlClimate) && vehicle.climateOn !== null
  const value = vehicle.climateOn === null ? '—' : vehicle.climateOn ? 'On' : 'Off'
  const detail = vehicle.insideTempF === null ? undefined : `${Math.round(vehicle.insideTempF)}°F`
  const body = (
    <>
      <p className="flex items-center gap-1 text-[15px] tracking-wide text-slate-500 uppercase">Climate</p>
      <p className={`mt-0.5 text-[18px] font-semibold tabular-nums ${vehicle.climateOn ? 'text-orange-200' : 'text-slate-100'}`}>{value}</p>
      {detail ? <p className="text-[16px] text-slate-400">{detail}</p> : null}
    </>
  )
  if (!canToggle) {
    return <div className="dash-tile px-2.5 py-2">{body}</div>
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-label={`${vehicle.climateOn ? 'Turn off' : 'Turn on'} ${vehicle.name} climate`}
      className="dash-tile px-2.5 py-2 text-left transition hover:border-orange-300/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {body}
    </button>
  )
}

function FlowStat({
  label,
  value,
  detail,
  icon,
  accent,
}: {
  label: string
  value: string
  detail?: string
  icon?: ReactNode
  accent?: string
}) {
  return (
    <div className="dash-tile px-2.5 py-2">
      <p className="flex items-center gap-1 text-[15px] tracking-wide text-slate-500 uppercase">
        {icon}
        {label}
      </p>
      <p className={`mt-0.5 text-[18px] font-semibold tabular-nums ${accent ?? 'text-slate-100'}`}>{value}</p>
      {detail ? <p className="text-[16px] text-slate-400">{detail}</p> : null}
    </div>
  )
}

function wallConnectorVehicleLabel(vehicle: string | null): string {
  if (!vehicle) return 'No vehicle connected'
  if (vehicle === 'Vehicle connected' || vehicle.startsWith('Connected to ')) return vehicle
  return `Connected to ${vehicle}`
}

function isCharging(state: string | null): boolean {
  const key = (state ?? '').toLowerCase()
  return key === 'charging' || key === 'charging_reduced' || key === 'starting'
}

function chargeTone(state: string | null): string {
  const key = (state ?? '').toLowerCase()
  if (isCharging(state) || key === 'complete' || key === 'charging_finished') {
    return 'bg-emerald-400/15 text-emerald-300'
  }
  if (key === 'error' || key === 'no_power') return 'bg-rose-400/15 text-rose-300'
  if (key === 'disconnected' || key === 'not_connected') return 'bg-white/8 text-slate-300'
  return 'bg-amber-400/15 text-amber-300'
}

function clampChargeLimit(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function ChargeLimitBar({
  name,
  charge,
  chargePercent,
  charging,
  shownLimit,
  limitMin,
  limitMax,
  limitStep,
  disabled,
  onDraft,
  onCommit,
}: {
  name: string
  charge: number
  chargePercent: number | null
  charging: boolean
  shownLimit: number | null
  limitMin: number
  limitMax: number
  limitStep: number
  disabled: boolean
  onDraft: (value: number | null) => void
  onCommit: (value: number) => void
}) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)
  const draftRef = useRef<number | null>(null)

  const valueFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return shownLimit ?? limitMin
    const raw = ((clientX - rect.left) / rect.width) * 100
    const stepped = Math.round(raw / limitStep) * limitStep
    return clampChargeLimit(stepped, limitMin, limitMax)
  }

  const commitFromClientX = (clientX: number) => {
    draggingRef.current = false
    onCommit(valueFromClientX(clientX))
  }

  return (
    <div
      ref={trackRef}
      className="relative mt-3 h-4 touch-none"
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        if (disabled || shownLimit === null) return
        event.currentTarget.setPointerCapture(event.pointerId)
        draggingRef.current = true
        onDraft(valueFromClientX(event.clientX))
      }}
      onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
        if (!draggingRef.current || disabled) return
        onDraft(valueFromClientX(event.clientX))
      }}
      onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
        if (!draggingRef.current) return
        commitFromClientX(event.clientX)
      }}
      onPointerCancel={() => {
        draggingRef.current = false
        onDraft(null)
      }}
    >
      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`relative h-full overflow-hidden rounded-full ${batteryBarClass(chargePercent)} ${charging ? 'charge-bar-charging' : ''}`}
          style={{ width: `${Math.max(0, Math.min(100, charge))}%` }}
          data-charging={charging ? 'true' : 'false'}
        />
      </div>
      {shownLimit !== null ? (
        <button
          type="button"
          role="slider"
          disabled={disabled}
          aria-label={`${name} charge limit`}
          aria-valuemin={limitMin}
          aria-valuemax={limitMax}
          aria-valuenow={shownLimit}
          data-charge-limit={shownLimit}
          className="charge-limit-thumb absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${shownLimit}%` }}
          onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
            if (disabled) return
            const current = shownLimit
            let next = current
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - limitStep
            else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + limitStep
            else if (event.key === 'Home') next = limitMin
            else if (event.key === 'End') next = limitMax
            else return
            event.preventDefault()
            const clamped = clampChargeLimit(next, limitMin, limitMax)
            draftRef.current = clamped
            onDraft(clamped)
          }}
          onKeyUp={(event: KeyboardEvent<HTMLButtonElement>) => {
            if (disabled) return
            if (!['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
            const next = draftRef.current ?? shownLimit
            draftRef.current = null
            onCommit(clampChargeLimit(next, limitMin, limitMax))
          }}
        />
      ) : null}
    </div>
  )
}

function vehicleOrder(name: string): number {
  if (name === 'Model 3' || name === 'Blue Moon') return 0
  if (name === 'Model Y' || name === 'SpaceY') return 1
  return 2
}
