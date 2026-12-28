import type { ReactNode } from 'react'
import {
  chargingLabel,
  formatKw,
  formatKwh,
  formatPercent,
  type TeslaPayload,
  type TeslaVehicle,
  type TeslaWallConnector,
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
  const vehicles = [...(data?.vehicles ?? [])].sort(
    (a, b) => vehicleOrder(a.model || a.name) - vehicleOrder(b.model || b.name),
  )

  return (
    <section className="flex min-w-0 flex-col gap-2 px-0 pb-1" aria-label="Energy Tesla">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100 lg:text-lg">
          <IconChip tone="green" size="sm">
            <BoltIcon className="h-3.5 w-3.5" />
          </IconChip>
          <span className="text-[11px] font-semibold tracking-[0.22em] text-emerald-300 uppercase">Energy</span>
          Tesla
        </h2>
        <div className="flex items-center gap-2">
          {data?.demo ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-amber-300">
              Demo Tesla
            </span>
          ) : null}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || refreshing}
            aria-label="Refresh Tesla energy data"
            aria-busy={refreshing}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 transition hover:border-emerald-300/70 hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? <p className="text-sm text-slate-400">Loading Tesla data…</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      {data && !data.connected ? (
        <article className="dash-card border-dashed px-4 py-6">
          <p className="text-sm font-medium text-slate-100">Tesla data is disconnected</p>
          <p className="mt-1 text-sm text-slate-400">
            Solar inverter, wall connector, and vehicle status will show here when Tesla is connected.
          </p>
          {data.setupHint ? <p className="mt-3 text-xs leading-5 text-slate-500">{data.setupHint}</p> : null}
        </article>
      ) : null}

      {data?.connected ? (
        <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {data.solar ? (
            <SolarInverterCard solar={data.solar} summary={data.summary} />
          ) : (
            <MissingCard title="Solar inverter" detail="No solar inverter entities were found in Home Assistant." />
          )}
          {data.wallConnector ? (
            <WallConnectorCard wallConnector={data.wallConnector} />
          ) : (
            <MissingCard title="Wall connector" detail="No wall connector entities were found in Home Assistant." />
          )}
          {renderVehicleSlot(vehicles, 'Model 3', data.missing?.model3)}
          {renderVehicleSlot(vehicles, 'Model Y', data.missing?.modelY)}
          {vehicles
            .filter((vehicle) => vehicle.model !== 'Model 3' && vehicle.model !== 'Model Y' && vehicle.name !== 'Model 3' && vehicle.name !== 'Model Y')
            .map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
        </div>
      ) : null}
      {data?.connected && data.setupHint ? <p className="text-xs leading-5 text-slate-500">{data.setupHint}</p> : null}
    </section>
  )
}

function SolarInverterCard({
  solar,
  summary,
}: {
  solar: NonNullable<TeslaPayload['solar']>
  summary: TeslaPayload['summary']
}) {
  const gridState = (solar.gridState ?? '').toLowerCase()
  const exporting = gridState.includes('export')
  const importing = gridState.includes('import')
  const gridDirection = solar.gridState
    ? `${solar.gridState[0].toUpperCase()}${solar.gridState.slice(1)}`
    : 'Flow'
  const producing = (solar.productionKw ?? 0) > 0.05

  return (
    <article className="dash-card p-3">
      <div className="flex items-center gap-2">
        <IconChip tone={producing ? 'yellow' : 'slate'} size="sm">
          <SolarIcon className="h-3.5 w-3.5" />
        </IconChip>
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-yellow-300 uppercase">Solar inverter</h3>
      </div>
      <div className="mt-2 grid gap-2">
        <EnergyGroup title="Solar" icon={<SolarIcon className="h-3.5 w-3.5" />} tone="yellow">
          <GroupMetric label="Producing" value={formatKw(solar.productionKw)} accent={producing ? 'text-yellow-200' : undefined} />
          <GroupMetric label="Produced" value={formatKwh(summary?.producedKwh ?? null)} />
        </EnergyGroup>
        <EnergyGroup title="Home" icon={<HomeIcon className="h-3.5 w-3.5" />} tone="orange">
          <GroupMetric label="Using" value={formatKw(solar.homeUsageKw)} accent="text-orange-200" />
          <GroupMetric label="Used" value={formatKwh(summary?.usedKwh ?? null)} />
        </EnergyGroup>
        <EnergyGroup
          title="Grid"
          icon={<GridIcon className="h-3.5 w-3.5" />}
          tone={exporting ? 'green' : importing ? 'rose' : 'cyan'}
        >
          <GroupMetric
            className="col-span-2"
            label={gridDirection}
            value={formatKw(solar.gridFlowKw === null ? null : Math.abs(solar.gridFlowKw))}
            accent={exporting ? 'text-emerald-200' : importing ? 'text-rose-200' : undefined}
          />
          <GroupMetric label="Exported" value={formatKwh(summary?.exportedKwh ?? null)} accent="text-emerald-200" />
          <GroupMetric label="Imported" value={formatKwh(summary?.importedKwh ?? null)} accent="text-rose-200" />
        </EnergyGroup>
      </div>
    </article>
  )
}

function EnergyGroup({
  title,
  icon,
  tone,
  children,
}: {
  title: string
  icon: ReactNode
  tone: 'yellow' | 'orange' | 'green' | 'rose' | 'cyan'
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
    <section className="dash-tile px-2.5 py-2">
      <h4 className={`flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase ${titles[tone]}`}>
        {icon}
        {title}
      </h4>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">{children}</dl>
    </section>
  )
}

function GroupMetric({
  label,
  value,
  className,
  accent,
}: {
  label: string
  value: string
  className?: string
  accent?: string
}) {
  return (
    <div className={`min-w-0 ${className ?? ''}`}>
      <dt className="truncate text-[10px] tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className={`text-sm font-semibold tabular-nums ${accent ?? 'text-slate-100'}`}>{value}</dd>
    </div>
  )
}

function WallConnectorCard({ wallConnector }: { wallConnector: TeslaWallConnector }) {
  const charging = isCharging(wallConnector.state)
  return (
    <article className="dash-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconChip tone={charging ? 'green' : 'slate'} size="sm">
            <WallConnectorIcon className="h-3.5 w-3.5" />
          </IconChip>
          <h3 className="text-[11px] font-semibold tracking-[0.18em] text-emerald-300 uppercase">Wall connector</h3>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${chargeTone(wallConnector.state)}`}>
          {chargingLabel(wallConnector.state)}
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-100">{wallConnector.name}</p>
      <p className="text-xs text-slate-500">{wallConnector.vehicle ?? 'No vehicle connected'}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <FlowStat label="Power" value={formatKw(wallConnector.powerKw)} icon={<BoltIcon className="h-3 w-3" />} accent={charging ? 'text-emerald-200' : undefined} />
        <FlowStat label="Session" value={formatKwh(wallConnector.sessionKwh)} />
        <FlowStat label="Daily" value={formatKwh(wallConnector.dailyKwh)} />
        <FlowStat label="Lifetime" value={formatKwh(wallConnector.lifetimeKwh)} />
      </dl>
    </article>
  )
}

function renderVehicleSlot(vehicles: TeslaVehicle[], model: string, missing?: boolean) {
  const vehicle = vehicles.find((entry) => entry.model === model || entry.name === model)
  if (vehicle) return <VehicleCard key={vehicle.id} vehicle={vehicle} />
  if (missing === false) return null
  return <MissingCard key={model} title={model} detail={`No ${model} entities were found in Home Assistant.`} />
}

function MissingCard({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="dash-card border-dashed p-3">
      <h3 className="text-[11px] font-semibold tracking-[0.18em] text-slate-400 uppercase">{title}</h3>
      <p className="mt-3 text-sm font-medium text-slate-100">Unavailable</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </article>
  )
}

function VehicleCard({ vehicle }: { vehicle: TeslaVehicle }) {
  const unavailable = vehicle.available === false
  const charging = isCharging(vehicle.chargingState)
  const charge = vehicle.chargePercent ?? 0
  return (
    <article className="dash-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <IconChip tone={charging ? 'green' : 'cyan'} size="sm">
            <CarIcon className="h-3.5 w-3.5" />
          </IconChip>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100">{vehicle.name}</h3>
            <p className="text-xs text-slate-500">
              {[vehicle.model, vehicle.location ?? (unavailable ? 'Asleep or unavailable' : 'Location unavailable')]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${chargeTone(vehicle.chargingState)}`}>
          {chargingLabel(vehicle.chargingState)}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full ${batteryBar(charge, charging)}`}
          style={{ width: `${Math.max(0, Math.min(100, charge))}%` }}
        />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        <FlowStat
          label="Charge"
          value={formatPercent(vehicle.chargePercent)}
          icon={<BatteryIcon className="h-3 w-3" />}
          accent={charge >= 50 ? 'text-emerald-200' : charge >= 20 ? 'text-amber-200' : 'text-rose-200'}
        />
        <FlowStat label="Range" value={vehicle.rangeMiles === null ? '—' : `${Math.round(vehicle.rangeMiles)} mi`} />
        <FlowStat
          label="Climate"
          value={vehicle.climateOn === null ? '—' : vehicle.climateOn ? 'On' : 'Off'}
          detail={vehicle.insideTempF === null ? undefined : `${Math.round(vehicle.insideTempF)}°F`}
          accent={vehicle.climateOn ? 'text-orange-200' : undefined}
        />
      </dl>
    </article>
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
      <p className="flex items-center gap-1 text-[10px] tracking-wide text-slate-500 uppercase">
        {icon}
        {label}
      </p>
      <p className={`mt-0.5 text-sm font-semibold tabular-nums ${accent ?? 'text-slate-100'}`}>{value}</p>
      {detail ? <p className="text-[11px] text-slate-400">{detail}</p> : null}
    </div>
  )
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

function batteryBar(charge: number, charging: boolean): string {
  if (charging) return 'bg-emerald-400'
  if (charge >= 50) return 'bg-emerald-400'
  if (charge >= 20) return 'bg-amber-400'
  return 'bg-rose-400'
}

function vehicleOrder(name: string): number {
  if (name === 'Model 3' || name === 'Blue Moon') return 0
  if (name === 'Model Y' || name === 'SpaceY') return 1
  return 2
}
