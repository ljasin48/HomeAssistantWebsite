import {
  STOCK_RANGES,
  formatStockChange,
  formatStockPrice,
  type StockRange,
  type StocksPayload,
} from '../lib/stocks'
import { ChartIcon, IconChip } from './Icons'
import { MarketRows } from './MarketRows'

const PINNED = new Set(['^DJI', '^GSPC'])

type StocksWidgetProps = {
  data: StocksPayload | null
  error: string | null
  loading: boolean
  range: StockRange
  onRange: (range: StockRange) => void
  onSaveTickers: (tickers: string[]) => Promise<void>
}

export function StocksWidget({ data, error, loading, range, onRange, onSaveTickers }: StocksWidgetProps) {
  const quotes = data?.quotes ?? []
  const rows = (data?.tickers ?? []).map((symbol) => {
    const quote = quotes.find((item) => item.symbol === symbol)
    return {
      symbol,
      label: quote?.label || (symbol === '^DJI' ? 'DOW' : symbol === '^GSPC' ? 'S&P' : symbol),
      price: quote?.price ?? null,
      change: quote?.change ?? null,
      changePct: quote?.changePct ?? null,
      points: quote?.points ?? [],
      error: quote?.error ?? null,
      pinned: PINNED.has(symbol),
    }
  })

  return (
    <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-3" aria-label="Stocks">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IconChip tone="green" size="sm">
            <ChartIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.18em] text-emerald-300 uppercase">Stocks</h3>
        </div>
        <div className="flex rounded-full border border-white/10 bg-black/20 p-0.5">
          {STOCK_RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onRange(item.id)}
              className={`rounded-full px-1.5 py-0.5 text-[16px] font-medium ${
                range === item.id ? 'bg-emerald-400/20 text-emerald-200' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? <p className="mt-2 text-[16px] text-slate-400">Loading stocks…</p> : null}
      {error ? <p className="mt-2 text-[16px] text-rose-300">{error}</p> : null}

      {data && !data.configured ? (
        <div className="mt-2 rounded-xl border border-dashed border-amber-400/25 bg-amber-400/8 px-3 py-3">
          <p className="text-[18px] font-medium text-slate-100">Twelve Data key needed</p>
          <p className="mt-1 text-[16px] leading-4 text-amber-100/80">
            {data.setupHint || 'Add TWELVE_DATA_API_KEY to .env on the Summit Station server, then restart.'}
          </p>
        </div>
      ) : (
        <MarketRows
          rows={rows}
          addPlaceholder="Add ticker"
          formatPrice={formatStockPrice}
          formatChange={formatStockChange}
          onSaveExtras={onSaveTickers}
        />
      )}
    </article>
  )
}
