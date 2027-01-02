import { useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { PlusIcon } from './Icons'

export type MarketPoint = {
  t: string
  c: number
}

export type MarketRowData = {
  symbol: string
  label: string
  price: number | null
  change: number | null
  changePct: number | null
  points: MarketPoint[]
  error: string | null
  pinned?: boolean
}

type MarketRowsProps = {
  rows: MarketRowData[]
  addPlaceholder: string
  formatPrice: (value: number | null) => string
  formatChange: (change: number | null, changePct: number | null) => string
  onSaveExtras: (symbols: string[]) => Promise<void>
}

export function MarketRows({ rows, addPlaceholder, formatPrice, formatChange, onSaveExtras }: MarketRowsProps) {
  const [draft, setDraft] = useState('')
  const [menuSymbol, setMenuSymbol] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)
  const extras = rows.filter((row) => !row.pinned).map((row) => row.symbol)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return

    const fitCompleteRows = () => {
      list.style.height = ''
      list.style.maxHeight = ''
      list.style.flex = ''
      const items = [...list.children] as HTMLElement[]
      if (items.length === 0) return
      const available = list.clientHeight
      const listTop = list.getBoundingClientRect().top
      let used = 0
      let fitted = 0
      for (const item of items) {
        const bottom = item.getBoundingClientRect().bottom - listTop + list.scrollTop
        if (bottom <= available + 0.5) {
          used = bottom
          fitted += 1
        } else {
          break
        }
      }
      if (fitted > 0 && used < list.scrollHeight - 0.5) {
        const height = `${Math.floor(used)}px`
        list.style.height = height
        list.style.maxHeight = height
        list.style.flex = '0 0 auto'
      }
    }

    fitCompleteRows()
    const observer = new ResizeObserver(() => {
      fitCompleteRows()
    })
    if (list.parentElement) observer.observe(list.parentElement)
    window.addEventListener('resize', fitCompleteRows)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fitCompleteRows)
    }
  }, [rows])

  const addItem = async (event: FormEvent) => {
    event.preventDefault()
    const symbol = draft.trim().toUpperCase()
    if (!symbol || rows.some((row) => row.symbol === symbol || row.label === symbol) || extras.length >= 6) return
    await onSaveExtras([...extras, symbol])
    setDraft('')
  }

  const moveExtra = async (symbol: string, delta: number) => {
    const index = extras.indexOf(symbol)
    const nextIndex = index + delta
    if (index < 0 || nextIndex < 0 || nextIndex >= extras.length) return
    const next = [...extras]
    const [moved] = next.splice(index, 1)
    next.splice(nextIndex, 0, moved)
    await onSaveExtras(next)
    setMenuSymbol(null)
  }

  const removeExtra = async (symbol: string) => {
    await onSaveExtras(extras.filter((item) => item !== symbol))
    setMenuSymbol(null)
  }

  return (
    <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-hidden">
      <ul ref={listRef} className="market-scroll relative flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto">
        {rows.map((row) => (
          <MarketRow
            key={row.symbol}
            row={row}
            menuOpen={menuSymbol === row.symbol}
            formatPrice={formatPrice}
            formatChange={formatChange}
            onLongPress={() => {
              if (!row.pinned) setMenuSymbol(row.symbol)
            }}
            onMove={(delta) => void moveExtra(row.symbol, delta)}
            onRemove={() => void removeExtra(row.symbol)}
            onCloseMenu={() => setMenuSymbol(null)}
          />
        ))}
      </ul>
      <form className="mt-auto flex shrink-0 gap-1 pt-1.5" onSubmit={(event) => void addItem(event)}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value.toUpperCase())}
          maxLength={10}
          placeholder={addPlaceholder}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-[16px] text-slate-100 outline-none"
        />
        <button type="submit" className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[16px] text-slate-200" aria-label={addPlaceholder}>
          <PlusIcon className="h-5 w-5" />
          Add
        </button>
      </form>
    </div>
  )
}

function MarketRow({
  row,
  menuOpen,
  formatPrice,
  formatChange,
  onLongPress,
  onMove,
  onRemove,
  onCloseMenu,
}: {
  row: MarketRowData
  menuOpen: boolean
  formatPrice: (value: number | null) => string
  formatChange: (change: number | null, changePct: number | null) => string
  onLongPress: () => void
  onMove: (delta: number) => void
  onRemove: () => void
  onCloseMenu: () => void
}) {
  const timer = useRef<number | null>(null)
  const up = (row.change ?? 0) >= 0

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  const startPress = (event: PointerEvent<HTMLLIElement>) => {
    if (row.pinned) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    clearTimer()
    timer.current = window.setTimeout(() => {
      onLongPress()
      timer.current = null
    }, 500)
  }

  return (
    <li
      className="dash-tile relative grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-1.5 px-2 py-1"
      onPointerDown={startPress}
      onPointerUp={clearTimer}
      onPointerLeave={clearTimer}
      onPointerCancel={clearTimer}
      onContextMenu={(event) => {
        event.preventDefault()
        if (!row.pinned) onLongPress()
      }}
    >
      <span className="truncate text-[16px] font-semibold tracking-wide text-slate-100">{row.label}</span>
      <Sparkline points={row.points} up={up} />
      <div className="min-w-[6.4rem] text-right">
        <p className="text-[16px] font-semibold tabular-nums text-slate-50">{formatPrice(row.price)}</p>
        <p className={`text-[15px] tabular-nums ${up ? 'text-emerald-300' : 'text-rose-300'}`}>
          {row.error && row.price === null ? '—' : formatChange(row.change, row.changePct)}
        </p>
      </div>
      {menuOpen ? (
        <div className="absolute inset-x-1 top-1 z-10 flex items-center justify-end gap-1 rounded-lg border border-white/10 bg-[#0b1219]/95 px-1.5 py-1">
          <button type="button" className="rounded px-1.5 py-0.5 text-[15px] text-slate-200" onClick={() => onMove(-1)}>
            Up
          </button>
          <button type="button" className="rounded px-1.5 py-0.5 text-[15px] text-slate-200" onClick={() => onMove(1)}>
            Down
          </button>
          <button type="button" className="rounded px-1.5 py-0.5 text-[15px] text-rose-300" onClick={onRemove}>
            Remove
          </button>
          <button type="button" className="rounded px-1.5 py-0.5 text-[15px] text-slate-400" onClick={onCloseMenu}>
            Close
          </button>
        </div>
      ) : null}
    </li>
  )
}

function Sparkline({ points, up }: { points: MarketPoint[]; up: boolean }) {
  if (points.length < 2) {
    return <span className="h-7 text-[15px] leading-7 text-slate-500">—</span>
  }
  const width = 88
  const height = 26
  const values = points.map((point) => point.c)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const path = points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * width
      const y = height - ((point.c - min) / span) * (height - 4) - 2
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg className="h-7 w-full" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={path} fill="none" stroke={up ? '#6ee7b7' : '#fda4af'} strokeWidth="1.8" />
    </svg>
  )
}
