import { useEffect, useRef, useState } from 'react'
import {
  fetchNews,
  fetchNewsSettings,
  saveNewsSettings,
  type NewsPayload,
  type NewsTab,
  type NewsTopic,
} from '../lib/news'

const POLL_MS = 5 * 60 * 1000
const SETTINGS_POLL_MS = 2000

export function useNews(): {
  data: NewsPayload | null
  error: string | null
  loading: boolean
  tab: NewsTab
  topic: NewsTopic
  setTab: (tab: NewsTab) => void
  setTopic: (topic: NewsTopic) => void
} {
  const [data, setData] = useState<NewsPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTabState] = useState<NewsTab>('local')
  const [topic, setTopicState] = useState<NewsTopic>('science')
  const savingRef = useRef(false)
  const tabRef = useRef(tab)
  const topicRef = useRef(topic)
  tabRef.current = tab
  topicRef.current = topic

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const payload = await fetchNews()
        if (!cancelled) {
          setData(payload)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('News is unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    const id = window.setInterval(() => {
      void load()
    }, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadSettings = async () => {
      try {
        const settings = await fetchNewsSettings()
        if (cancelled || savingRef.current) return
        if (settings.tab !== tabRef.current) setTabState(settings.tab)
        if (settings.topic !== topicRef.current) setTopicState(settings.topic)
      } catch {
        // Keep the current tab if the server setting cannot be read.
      }
    }

    void loadSettings()
    const id = window.setInterval(() => {
      void loadSettings()
    }, SETTINGS_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  const setTab = (next: NewsTab) => {
    setTabState(next)
    savingRef.current = true
    void saveNewsSettings({ tab: next })
      .catch(() => undefined)
      .finally(() => {
        savingRef.current = false
      })
  }

  const setTopic = (next: NewsTopic) => {
    setTopicState(next)
    savingRef.current = true
    void saveNewsSettings({ topic: next })
      .catch(() => undefined)
      .finally(() => {
        savingRef.current = false
      })
  }

  return { data, error, loading, tab, topic, setTab, setTopic }
}
