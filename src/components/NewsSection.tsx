import { NEWS_TOPICS, type NewsTab } from '../lib/news'
import { useNews } from '../hooks/useNews'
import { NewsWidget } from './NewsWidget'

const NEWS_TABS: { id: NewsTab; label: string }[] = [
  { id: 'local', label: 'Local' },
  { id: 'national', label: 'National' },
  { id: 'global', label: 'Global' },
]

export function NewsSection() {
  const news = useNews()
  const current = news.data ? news.data[news.tab] : null
  const topicFeed = news.data ? news.data.topics[news.topic] : null

  return (
    <section className="grid h-full min-h-0 min-w-0 flex-1 grid-cols-2 gap-2 overflow-hidden" aria-label="News">
      <NewsWidget
        title="News"
        ariaLabel="Headlines"
        data={current}
        error={news.error}
        loading={news.loading}
        tab={news.tab}
        tabs={NEWS_TABS}
        onTab={news.setTab}
      />
      <NewsWidget
        title="Topics"
        ariaLabel="Topic news"
        data={topicFeed}
        error={news.error}
        loading={news.loading}
        tab={news.topic}
        tabs={NEWS_TOPICS}
        onTab={news.setTopic}
      />
    </section>
  )
}
