export type NewsTab = 'local' | 'national' | 'global'
export type NewsTopic = 'science' | 'technology' | 'health' | 'business'

export type NewsItem = {
  title: string
  url: string
  published: string | null
  credit: string
}

export type NewsFeed = {
  id: string
  credit: string
  items: NewsItem[]
  error: string | null
}

export type NewsPayload = {
  local: NewsFeed
  national: NewsFeed
  global: NewsFeed
  topics: Record<NewsTopic, NewsFeed>
}

export type NewsSettings = {
  saved: boolean
  tab: NewsTab
  topic: NewsTopic
}

export const NEWS_TOPICS: { id: NewsTopic; label: string }[] = [
  { id: 'science', label: 'Science' },
  { id: 'technology', label: 'Technology' },
  { id: 'health', label: 'Health' },
  { id: 'business', label: 'Business' },
]

export async function fetchNews(): Promise<NewsPayload> {
  const response = await fetch('/api/news')
  if (!response.ok) throw new Error('Unable to load news')
  return parseNewsPayload(await response.json())
}

export async function fetchNewsSettings(): Promise<NewsSettings> {
  const response = await fetch('/api/news/settings')
  if (!response.ok) throw new Error('Unable to load news tab')
  return parseNewsSettings(await response.json())
}

export async function saveNewsSettings(settings: { tab?: NewsTab; topic?: NewsTopic }): Promise<NewsSettings> {
  const response = await fetch('/api/news/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })
  if (!response.ok) throw new Error('Unable to save news settings')
  return parseNewsSettings(await response.json())
}

function parseNewsSettings(payload: unknown): NewsSettings {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  return {
    saved: record.saved === true,
    tab: isNewsTab(record.tab) ? record.tab : 'local',
    topic: isNewsTopic(record.topic) ? record.topic : 'science',
  }
}

function isNewsTab(value: unknown): value is NewsTab {
  return value === 'local' || value === 'national' || value === 'global'
}

function isNewsTopic(value: unknown): value is NewsTopic {
  return value === 'science' || value === 'technology' || value === 'health' || value === 'business'
}

function parseNewsPayload(payload: unknown): NewsPayload {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const topics = record.topics && typeof record.topics === 'object' ? (record.topics as Record<string, unknown>) : {}
  return {
    local: parseFeed(record.local, 'KDKA · WTAE'),
    national: parseFeed(record.national, 'NPR'),
    global: parseFeed(record.global, 'BBC News'),
    topics: {
      science: parseFeed(topics.science, 'BBC Science'),
      technology: parseFeed(topics.technology, 'BBC Technology'),
      health: parseFeed(topics.health, 'BBC Health'),
      business: parseFeed(topics.business, 'BBC Business'),
    },
  }
}

function parseFeed(value: unknown, fallbackCredit: string): NewsFeed {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const items = Array.isArray(record.items)
    ? record.items
        .map((item) => {
          if (!item || typeof item !== 'object') return null
          const row = item as Record<string, unknown>
          if (typeof row.title !== 'string' || typeof row.url !== 'string') return null
          return {
            title: row.title,
            url: row.url,
            published: typeof row.published === 'string' ? row.published : null,
            credit: typeof row.credit === 'string' ? row.credit : fallbackCredit,
          }
        })
        .filter((item): item is NewsItem => item !== null)
    : []
  return {
    id: typeof record.id === 'string' ? record.id : fallbackCredit.toLowerCase(),
    credit: typeof record.credit === 'string' ? record.credit : fallbackCredit,
    items,
    error: typeof record.error === 'string' ? record.error : null,
  }
}
