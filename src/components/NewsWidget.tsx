import type { NewsFeed, NewsPayload, NewsTab } from '../lib/news'
import { IconChip, NewsIcon } from './Icons'

type NewsWidgetProps = {
  data: NewsPayload | null
  error: string | null
  loading: boolean
  tab: NewsTab
  onTab: (tab: NewsTab) => void
}

const TABS: { id: NewsTab; label: string }[] = [
  { id: 'local', label: 'Local' },
  { id: 'national', label: 'National' },
  { id: 'global', label: 'Global' },
]

export function NewsWidget({ data, error, loading, tab, onTab }: NewsWidgetProps) {
  const feed = data ? data[tab] : null

  return (
    <article className="dash-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden p-2.5" aria-label="News">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <IconChip tone="cyan" size="sm">
            <NewsIcon className="h-5 w-5" />
          </IconChip>
          <h3 className="text-[16px] font-semibold tracking-[0.08em] text-sky-300 uppercase">News</h3>
        </div>
        <div className="ml-auto flex shrink-0 rounded-full border border-white/10 bg-black/20 p-0.5">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onTab(item.id)}
              className={`rounded-full px-1 py-0.5 text-[15px] font-medium ${
                tab === item.id ? 'bg-sky-400/20 text-sky-100' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? <p className="mt-2 text-[16px] text-slate-400">Loading headlines…</p> : null}
      {error ? <p className="mt-2 text-[16px] text-rose-300">{error}</p> : null}
      <FeedList feed={feed} />
    </article>
  )
}

function FeedList({ feed }: { feed: NewsFeed | null }) {
  return (
    <section className="mt-2 min-h-0 flex-1 overflow-hidden">
      {feed?.error ? <p className="text-[16px] text-rose-300">{feed.error}</p> : null}
      <ul className="space-y-1 overflow-hidden">
        {(feed?.items ?? []).slice(0, 12).map((item) => (
          <li key={`${item.credit || feed?.credit}-${item.url}`} className="min-w-0">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="block whitespace-normal break-words text-[16px] leading-5 text-slate-100 hover:text-sky-200"
            >
              {item.title}
            </a>
            <p className="text-[15px] text-slate-500">{item.credit || feed?.credit}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
