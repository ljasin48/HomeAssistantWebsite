import { useCrypto } from '../hooks/useCrypto'
import { useStocks } from '../hooks/useStocks'
import { CryptoWidget } from './CryptoWidget'
import { StocksWidget } from './StocksWidget'

export function MarketsSection() {
  const stocks = useStocks()
  const crypto = useCrypto()

  return (
    <section className="grid h-full min-h-0 min-w-0 flex-1 grid-cols-2 gap-2 overflow-hidden" aria-label="Markets">
      <StocksWidget
        data={stocks.data}
        error={stocks.error}
        loading={stocks.loading}
        range={stocks.range}
        onRange={stocks.setRange}
        onSaveTickers={stocks.saveTickers}
      />
      <CryptoWidget
        data={crypto.data}
        error={crypto.error}
        loading={crypto.loading}
        range={crypto.range}
        onRange={crypto.setRange}
        onSaveCoins={crypto.saveCoins}
      />
    </section>
  )
}
