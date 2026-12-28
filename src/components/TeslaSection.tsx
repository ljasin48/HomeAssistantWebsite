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
        <h2 className="text-base font-semibold text-slate-100 lg:text-lg">
          <span className="mr-2 text-[11px] font-semibold tracking-[0.22em] text-[#38bdf8] uppercase">Energy</span>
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(56,189,248,0.28)] bg-black/25 text-[#38bdf8] transition hover:border-[#38bdf8]/60 hover:bg-[#38bdf8]/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? <p className="text-sm text-slate-400">Loading Tesla data…</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      {data && !data.connected ? (
        <article className="rounded-2xl border border-dashed border-white/10 bg-[#0b1219] px-4 py-6">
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
  const gridDirection = solar.gridState
    ? `${solar.gridState[0].toUpperCase()}${solar.gridState.slice(1)}`
    : 'Flow'

  return (
    <article className="rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-3">
      <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Solar inverter</h3>
      <div className="mt-2 grid gap-2">
        <EnergyGroup title="Solar">
          <GroupMetric label="Producing" value={formatKw(solar.productionKw)} />
          <GroupMetric label="Produced" value={formatKwh(summary?.producedKwh ?? null)} />
        </EnergyGroup>
        <EnergyGroup title="Home">
          <GroupMetric label="Using" value={formatKw(solar.homeUsageKw)} />
          <GroupMetric label="Used" value={formatKwh(summary?.usedKwh ?? null)} />
        </EnergyGroup>
        <EnergyGroup title="Grid">
          <GroupMetric
            className="col-span-2"
            label={gridDirection}
            value={formatKw(solar.gridFlowKw === null ? null : Math.abs(solar.gridFlowKw))}
          />
          <GroupMetric label="Exported" value={formatKwh(summary?.exportedKwh ?? null)} />
          <GroupMetric label="Imported" value={formatKwh(summary?.importedKwh ?? null)} />
        </EnergyGroup>
      </div>
    </article>
  )
}

function EnergyGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/5 bg-black/20 px-2.5 py-2">
      <h4 className="text-[10px] font-semibold tracking-[0.16em] text-[#38bdf8] uppercase">{title}</h4>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">{children}</dl>
    </section>
  )
}

function GroupMetric({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className ?? ''}`}>
      <dt className="truncate text-[10px] tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="text-sm font-semibold text-slate-100 tabular-nums">{value}</dd>
    </div>
  )
}

function WallConnectorCard({ wallConnector }: { wallConnector: TeslaWallConnector }) {
  return (
    <article className="rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">Wall connector</h3>
        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
          {chargingLabel(wallConnector.state)}
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-100">{wallConnector.name}</p>
      <p className="text-xs text-slate-500">{wallConnector.vehicle ?? 'No vehicle connected'}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <FlowStat label="Power" value={formatKw(wallConnector.powerKw)} />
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
    <article className="rounded-2xl border border-dashed border-white/10 bg-[#0b1219] p-3">
      <h3 className="text-[11px] font-semibold tracking-[0.18em] text-[#38bdf8] uppercase">{title}</h3>
      <p className="mt-3 text-sm font-medium text-slate-100">Unavailable</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </article>
  )
}

function VehicleCard({ vehicle }: { vehicle: TeslaVehicle }) {
  const unavailable = vehicle.available === false
  return (
    <article className="rounded-2xl border border-[rgba(56,189,248,0.16)] bg-[#0b1219] p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{vehicle.name}</h3>
          <p className="text-xs text-slate-500">
            {[vehicle.model, vehicle.location ?? (unavailable ? 'Asleep or unavailable' : 'Location unavailable')]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
          {chargingLabel(vehicle.chargingState)}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-[#f5a623]"
          style={{ width: `${Math.max(0, Math.min(100, vehicle.chargePercent ?? 0))}%` }}
        />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        <FlowStat label="Charge" value={formatPercent(vehicle.chargePercent)} />
        <FlowStat label="Range" value={vehicle.rangeMiles === null ? '—' : `${Math.round(vehicle.rangeMiles)} mi`} />
        <FlowStat
          label="Climate"
          value={vehicle.climateOn === null ? '—' : vehicle.climateOn ? 'On' : 'Off'}
          detail={vehicle.insideTempF === null ? undefined : `${Math.round(vehicle.insideTempF)}°F`}
        />
      </dl>
    </article>
  )
}

function FlowStat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-black/20 px-2.5 py-2">
      <p className="text-[10px] tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-100 tabular-nums">{value}</p>
      {detail ? <p className="text-[11px] text-slate-400">{detail}</p> : null}
    </div>
  )
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.2-5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M20 4.5V9h-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function vehicleOrder(name: string): number {
  if (name === 'Model 3' || name === 'Blue Moon') return 0
  if (name === 'Model Y' || name === 'SpaceY') return 1
  return 2
}
