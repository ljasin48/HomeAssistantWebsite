import {
  CRYPTO_RANGES,
  formatCryptoChange,
  formatCryptoPrice,
  type CryptoPayload,
  type CryptoRange,
} from '../lib/crypto'
import { ChartIcon, IconChip } from './Icons'
import { MarketRows } from './MarketRows'

const PINNED = new Set(['BTC', 'ETH'])

type CryptoWidgetProps = {
  data: CryptoPayload | null
  error: string | null
  loading: boolean
  range: CryptoRange
  onRange: (range: CryptoRange) => void
  onSaveCoins: (coins: string[]) => Promise<void>
}

export function CryptoWidget({ data, error, loading, range, onRange, onSaveCoins }: CryptoWidgetProps) {
  const quotes = data?.quotes ?? []
  const rows = (data?.coins ?? []).map((symbol) => {
    const quote = quotes.find((item) => item.symbol === symbol)
    return {
      symbol,
      label: quote?.label || symbol,
      price: quote?.price ?? null,
      change: quote?.change ?? null,
      changePct: quote?.changePct ?? null,
      points: quote?.points ?? [],
      error: quote?.error ?? null,
      pinned: PINNED.has(symbol),
    }
  })

  return (
    <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-2.5" aria-label="Crypto">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <IconChip tone="amber" size="sm">
            <ChartIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.08em] text-amber-300 uppercase">Crypto</h3>
        </div>
        <div className="ml-auto flex shrink-0 rounded-full border border-white/10 bg-black/20 p-0.5">
          {CRYPTO_RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onRange(item.id)}
              className={`rounded-full px-1.5 py-0.5 text-[15px] font-medium ${
                range === item.id ? 'bg-amber-400/20 text-amber-200' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? <p className="mt-2 text-[16px] text-slate-400">Loading crypto…</p> : null}
      {error ? <p className="mt-2 text-[16px] text-rose-300">{error}</p> : null}

      <MarketRows
        rows={rows}
        addPlaceholder="Add coin"
        formatPrice={formatCryptoPrice}
        formatChange={formatCryptoChange}
        onSaveExtras={onSaveCoins}
      />
    </article>
  )
}
