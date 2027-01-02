import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'data')
const STOCKS_FILE = join(DATA_DIR, 'stocks.json')
const CRYPTO_FILE = join(DATA_DIR, 'crypto.json')
const NEWS_FILE = join(DATA_DIR, 'news.json')

const PINNED_TICKERS = [
  { symbol: '^DJI', label: 'DOW' },
  { symbol: '^GSPC', label: 'S&P' },
]
const PINNED_SYMBOLS = new Set(PINNED_TICKERS.map((item) => item.symbol))
const DEFAULT_TICKERS = ['QQQ', 'AAPL']
const TICKER_RE = /^[A-Z][A-Z0-9.]{0,9}$/
const STOCK_RANGES = new Set(['day', 'month', 'year', 'ytd'])
const NEWS_TABS = new Set(['local', 'national', 'global'])
const NEWS_TOPICS = new Set(['science', 'technology', 'health', 'business'])
const DEFAULT_RANGE = 'day'
const DEFAULT_NEWS_TAB = 'local'
const DEFAULT_NEWS_TOPIC = 'science'
const MAX_TICKERS = 6
const PINNED_COINS = ['BTC', 'ETH']
const PINNED_COIN_SET = new Set(PINNED_COINS)
const DEFAULT_COINS = ['SOL']
const COIN_RE = /^[A-Z0-9]{2,10}$/
const MAX_COINS = 6
const NEWS_CACHE_MS = 10 * 60 * 1000
const STOCK_CACHE_MS = 5 * 60 * 1000
const CRYPTO_CACHE_MS = 60 * 1000
const FETCH_TIMEOUT_MS = 10000
const BINANCE_BASE = 'https://data-api.binance.vision'

const NEWS_FEEDS = {
  npr: {
    id: 'npr',
    credit: 'NPR',
    url: 'https://feeds.npr.org/1001/rss.xml',
  },
  kdka: {
    id: 'kdka',
    credit: 'KDKA',
    url: 'https://www.cbsnews.com/pittsburgh/latest/rss/local-news',
  },
  wtae: {
    id: 'wtae',
    credit: 'WTAE',
    url: 'https://www.wtae.com/topstories-rss',
  },
  bbc: {
    id: 'bbc',
    credit: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/rss.xml',
  },
  science: {
    id: 'science',
    credit: 'BBC Science',
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  },
  technology: {
    id: 'technology',
    credit: 'BBC Technology',
    url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
  },
  health: {
    id: 'health',
    credit: 'BBC Health',
    url: 'https://feeds.bbci.co.uk/news/health/rss.xml',
  },
  business: {
    id: 'business',
    credit: 'BBC Business',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  },
}

const newsCache = new Map()
const stockCache = new Map()
const cryptoCache = new Map()

export function registerTodayRoutes(app) {
  app.get('/api/crypto/settings', (_req, res) => {
    res.json(readCryptoSettings())
  })

  app.put('/api/crypto/settings', (req, res) => {
    const current = readCryptoSettings()
    const settings = mergeCryptoSettings(current, req.body)
    if (!settings) {
      res.status(400).json({ error: 'Invalid coins' })
      return
    }
    writeCryptoSettings(settings)
    cryptoCache.clear()
    res.json({ saved: true, coins: settings.coins, range: settings.range })
  })

  app.get('/api/crypto', async (req, res) => {
    const range = STOCK_RANGES.has(String(req.query.range || '')) ? String(req.query.range) : 'day'
    try {
      res.json(await loadCryptoPayload(range))
    } catch {
      res.status(502).json({ error: 'Unable to load crypto' })
    }
  })

  app.get('/api/stocks/settings', (_req, res) => {
    res.json(readStockSettings())
  })

  app.put('/api/stocks/settings', (req, res) => {
    const current = readStockSettings()
    const settings = mergeStockSettings(current, req.body)
    if (!settings) {
      res.status(400).json({ error: 'Invalid tickers' })
      return
    }
    writeStockSettings(settings)
    stockCache.clear()
    res.json({ saved: true, tickers: settings.tickers, range: settings.range })
  })

  app.get('/api/stocks', async (req, res) => {
    const range = STOCK_RANGES.has(String(req.query.range || '')) ? String(req.query.range) : 'day'
    try {
      res.json(await loadStocksPayload(range))
    } catch {
      res.status(502).json({ error: 'Unable to load stocks' })
    }
  })

  app.get('/api/news', async (_req, res) => {
    try {
      res.json(await loadNewsPayload())
    } catch {
      res.status(502).json({ error: 'Unable to load news' })
    }
  })

  app.get('/api/news/settings', (_req, res) => {
    res.json(readNewsSettings())
  })

  app.put('/api/news/settings', (req, res) => {
    const settings = normalizeNewsSettings(req.body)
    if (!settings) {
      res.status(400).json({ error: 'Invalid news tab' })
      return
    }
    writeNewsSettings(settings)
    res.json({ saved: true, tab: settings.tab, topic: settings.topic })
  })
}

function twelveDataKey() {
  return String(process.env.TWELVE_DATA_API_KEY || '').trim()
}

async function loadStocksPayload(range) {
  const settings = readStockSettings()
  const tickers = displayTickers(settings.tickers)
  if (!twelveDataKey()) {
    return {
      configured: false,
      setupHint: 'Add TWELVE_DATA_API_KEY to .env on the Summit Station server, then restart.',
      range,
      tickers,
      quotes: [],
    }
  }

  const cacheKey = `${range}:${tickers.join(',')}`
  const cached = stockCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.payload

  const quotes = []
  for (const symbol of tickers) {
    quotes.push(await loadTickerSeries(symbol, range))
  }

  const payload = {
    configured: true,
    setupHint: null,
    range,
    tickers,
    quotes,
  }
  if (quotes.every((quote) => quote.price !== null)) {
    stockCache.set(cacheKey, { expiresAt: Date.now() + STOCK_CACHE_MS, payload })
  }
  return payload
}

async function loadTickerSeries(symbol, range) {
  if (PINNED_SYMBOLS.has(symbol)) return loadIndexSeries(symbol, range)
  const query = seriesQuery(range)
  const url = new URL('https://api.twelvedata.com/time_series')
  url.searchParams.set('symbol', symbol)
  url.searchParams.set('interval', query.interval)
  url.searchParams.set('outputsize', String(query.outputsize))
  url.searchParams.set('timezone', 'America/New_York')
  if (query.startDate) url.searchParams.set('start_date', query.startDate)
  url.searchParams.set('apikey', twelveDataKey())

  try {
    const data = await fetchJson(url)
    if (!data || data.status === 'error' || !Array.isArray(data.values)) {
      return emptyQuote(symbol, data?.message || 'No chart data')
    }
    const points = data.values
      .map((row) => ({
        t: typeof row.datetime === 'string' ? row.datetime : '',
        c: Number(row.close),
      }))
      .filter((point) => point.t && Number.isFinite(point.c))
      .reverse()
    if (points.length === 0) return emptyQuote(symbol, 'No chart data')
    const first = points[0].c
    const last = points[points.length - 1].c
    const change = last - first
    const changePct = first === 0 ? null : (change / first) * 100
    return {
      symbol,
      label: tickerLabel(symbol),
      name: typeof data.meta?.name === 'string' ? data.meta.name : symbol,
      price: last,
      change,
      changePct,
      points,
      error: null,
    }
  } catch {
    return emptyQuote(symbol, 'Quote unavailable')
  }
}

async function loadIndexSeries(symbol, range) {
  const query = yahooSeriesQuery(range)
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`)
  url.searchParams.set('interval', query.interval)
  url.searchParams.set('range', query.range)

  try {
    const data = await fetchJson(url, {
      Accept: 'application/json',
      'User-Agent': 'SummitStation/0.1 (personal home dashboard)',
    })
    const result = data?.chart?.result?.[0]
    const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : []
    const closes = Array.isArray(result?.indicators?.quote?.[0]?.close) ? result.indicators.quote[0].close : []
    const points = timestamps
      .map((stamp, index) => ({
        t: Number.isFinite(Number(stamp)) ? new Date(Number(stamp) * 1000).toISOString() : '',
        c: Number(closes[index]),
      }))
      .filter((point) => point.t && Number.isFinite(point.c))
    if (points.length === 0) return emptyQuote(symbol, 'No chart data')
    const first = points[0].c
    const last = points[points.length - 1].c
    const change = last - first
    const changePct = first === 0 ? null : (change / first) * 100
    const marketPrice = Number(result?.meta?.regularMarketPrice)
    return {
      symbol,
      label: tickerLabel(symbol),
      name: typeof result?.meta?.longName === 'string' ? result.meta.longName : tickerLabel(symbol),
      price: Number.isFinite(marketPrice) ? marketPrice : last,
      change,
      changePct,
      points,
      error: null,
    }
  } catch {
    return emptyQuote(symbol, 'Quote unavailable')
  }
}

function yahooSeriesQuery(range) {
  if (range === 'month') return { interval: '1d', range: '1mo' }
  if (range === 'year') return { interval: '1d', range: '1y' }
  if (range === 'ytd') return { interval: '1d', range: 'ytd' }
  return { interval: '15m', range: '1d' }
}

function seriesQuery(range) {
  if (range === 'month') return { interval: '1day', outputsize: 23 }
  if (range === 'year') return { interval: '1day', outputsize: 252 }
  if (range === 'ytd') {
    const year = new Date().getFullYear()
    return { interval: '1day', outputsize: 260, startDate: `${year}-01-01` }
  }
  return { interval: '15min', outputsize: 32 }
}

function emptyQuote(symbol, error) {
  return {
    symbol,
    label: tickerLabel(symbol),
    name: symbol,
    price: null,
    change: null,
    changePct: null,
    points: [],
    error,
  }
}

function tickerLabel(symbol) {
  return PINNED_TICKERS.find((item) => item.symbol === symbol)?.label || symbol
}

function displayTickers(extra) {
  const extras = extra.filter((symbol) => !PINNED_SYMBOLS.has(symbol) && symbol !== 'DIA' && symbol !== 'SPY')
  return [...PINNED_TICKERS.map((item) => item.symbol), ...extras]
}

async function loadNewsPayload() {
  const [kdka, wtae, national, global, science, technology, health, business] = await Promise.all([
    loadFeed('kdka'),
    loadFeed('wtae'),
    loadFeed('npr'),
    loadFeed('bbc'),
    loadFeed('science', 12),
    loadFeed('technology', 12),
    loadFeed('health', 12),
    loadFeed('business', 12),
  ])
  return {
    local: mergeLocalFeeds(kdka, wtae),
    national,
    global,
    topics: {
      science,
      technology,
      health,
      business,
    },
  }
}

function mergeLocalFeeds(kdka, wtae) {
  const items = [...kdka.items, ...wtae.items].sort((left, right) => publishedMs(right.published) - publishedMs(left.published))
  return {
    id: 'local',
    credit: 'KDKA · WTAE',
    items: items.slice(0, 12),
    error: items.length === 0 ? kdka.error || wtae.error || 'No headlines' : null,
  }
}

function publishedMs(value) {
  const time = Date.parse(value || '')
  return Number.isFinite(time) ? time : 0
}

async function loadFeed(feedId, limit = 8) {
  const feed = NEWS_FEEDS[feedId]
  const cached = newsCache.get(feed.id)
  if (cached && cached.expiresAt > Date.now()) return cached.payload

  try {
    const xml = await fetchText(feed.url)
    const items = parseRssItems(xml, feed.credit).slice(0, limit)
    const payload = {
      id: feed.id,
      credit: feed.credit,
      items,
      error: items.length === 0 ? 'No headlines' : null,
    }
    newsCache.set(feed.id, { expiresAt: Date.now() + NEWS_CACHE_MS, payload })
    return payload
  } catch {
    if (cached) return cached.payload
    return { id: feed.id, credit: feed.credit, items: [], error: 'Headlines unavailable' }
  }
}

function parseRssItems(xml, credit) {
  const items = []
  const blocks = String(xml).split(/<item[\s>]/i).slice(1)
  for (const block of blocks) {
    const title = decodeXml(innerTag(block, 'title'))
    const link = decodeXml(innerTag(block, 'link') || enclosureLink(block))
    if (!title || !isHttpUrl(link)) continue
    items.push({
      title,
      url: link,
      published: decodeXml(innerTag(block, 'pubDate')) || null,
      credit,
    })
  }
  return items
}

function innerTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))
  if (!match) return ''
  return stripCdata(match[1]).trim()
}

function enclosureLink(block) {
  const match = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i)
  return match ? match[1] : ''
}

function stripCdata(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
}

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .trim()
}

function isHttpUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

async function fetchJson(url, headers = { Accept: 'application/json' }) {
  const response = await fetchWithTimeout(url, headers)
  if (!response.ok) throw new Error('request failed')
  return response.json()
}

async function fetchText(url) {
  const response = await fetchWithTimeout(url, {
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
    'User-Agent': 'SummitStation/0.1 (personal home dashboard)',
  })
  if (!response.ok) throw new Error('request failed')
  return response.text()
}

async function fetchWithTimeout(url, headers) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { headers, signal: controller.signal, redirect: 'follow' })
  } finally {
    clearTimeout(timer)
  }
}

async function loadCryptoPayload(range) {
  const settings = readCryptoSettings()
  const coins = displayCoins(settings.coins)
  const cacheKey = `${range}:${coins.join(',')}`
  const cached = cryptoCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.payload

  const quotes = []
  for (const symbol of coins) {
    quotes.push(await loadCoinSeries(symbol, range))
  }
  const payload = { range, coins, quotes, source: 'Binance public market data' }
  if (quotes.some((quote) => quote.price !== null)) {
    cryptoCache.set(cacheKey, { expiresAt: Date.now() + CRYPTO_CACHE_MS, payload })
  }
  return payload
}

async function loadCoinSeries(symbol, range) {
  const query = cryptoSeriesQuery(range)
  const url = new URL('/api/v3/klines', BINANCE_BASE)
  url.searchParams.set('symbol', `${symbol}USDT`)
  url.searchParams.set('interval', query.interval)
  url.searchParams.set('limit', String(query.limit))
  if (query.startTime) url.searchParams.set('startTime', String(query.startTime))

  try {
    const rows = await fetchJson(url)
    if (!Array.isArray(rows) || rows.length === 0) return emptyCoin(symbol, 'No chart data')
    const points = rows
      .map((row) => ({
        t: Number.isFinite(Number(row?.[0])) ? new Date(Number(row[0])).toISOString() : '',
        c: Number(row?.[4]),
      }))
      .filter((point) => point.t && Number.isFinite(point.c))
    if (points.length === 0) return emptyCoin(symbol, 'No chart data')
    const first = points[0].c
    const last = points[points.length - 1].c
    const change = last - first
    const changePct = first === 0 ? null : (change / first) * 100
    return {
      symbol,
      label: symbol,
      name: symbol,
      price: last,
      change,
      changePct,
      points,
      error: null,
    }
  } catch {
    return emptyCoin(symbol, 'Quote unavailable')
  }
}

function cryptoSeriesQuery(range) {
  if (range === 'month') return { interval: '1d', limit: 30 }
  if (range === 'year') return { interval: '1d', limit: 365 }
  if (range === 'ytd') {
    const start = Date.UTC(new Date().getUTCFullYear(), 0, 1)
    return { interval: '1d', limit: 366, startTime: start }
  }
  return { interval: '15m', limit: 96 }
}

function emptyCoin(symbol, error) {
  return {
    symbol,
    label: symbol,
    name: symbol,
    price: null,
    change: null,
    changePct: null,
    points: [],
    error,
  }
}

function displayCoins(extra) {
  const extras = extra.filter((symbol) => !PINNED_COIN_SET.has(symbol))
  return [...PINNED_COINS, ...extras]
}

function readCryptoSettings() {
  try {
    if (!existsSync(CRYPTO_FILE)) return { saved: false, coins: [...DEFAULT_COINS], range: DEFAULT_RANGE }
    const raw = JSON.parse(readFileSync(CRYPTO_FILE, 'utf8'))
    const coins = normalizeCoinList(raw?.coins)
    if (!coins) return { saved: false, coins: [...DEFAULT_COINS], range: DEFAULT_RANGE }
    return {
      saved: true,
      coins: coins.filter((symbol) => !PINNED_COIN_SET.has(symbol)),
      range: normalizeRange(raw?.range),
    }
  } catch {
    return { saved: false, coins: [...DEFAULT_COINS], range: DEFAULT_RANGE }
  }
}

function writeCryptoSettings(settings) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(CRYPTO_FILE, `${JSON.stringify({ coins: settings.coins, range: settings.range }, null, 2)}\n`)
}

function mergeCryptoSettings(current, input) {
  if (!input || typeof input !== 'object') return null
  const hasCoins = Array.isArray(input.coins)
  const hasRange = input.range !== undefined
  if (!hasCoins && !hasRange) return null
  const coins = hasCoins ? normalizeCoinList(input.coins) : current.coins
  if (!coins) return null
  const range = hasRange ? normalizeRange(input.range, true) : current.range
  if (!range) return null
  return { coins, range }
}

function normalizeCoinList(value) {
  if (!Array.isArray(value) || value.length > MAX_COINS) return null
  const coins = []
  const seen = new Set()
  for (const item of value) {
    if (typeof item !== 'string') return null
    let coin = item.trim().toUpperCase()
    if (coin.endsWith('USDT')) coin = coin.slice(0, -4)
    if (!COIN_RE.test(coin) || seen.has(coin) || PINNED_COIN_SET.has(coin)) continue
    seen.add(coin)
    coins.push(coin)
  }
  return coins
}

function readStockSettings() {
  try {
    if (!existsSync(STOCKS_FILE)) return { saved: false, tickers: [...DEFAULT_TICKERS], range: DEFAULT_RANGE }
    const raw = JSON.parse(readFileSync(STOCKS_FILE, 'utf8'))
    const tickers = normalizeTickerList(raw?.tickers)
    if (!tickers) return { saved: false, tickers: [...DEFAULT_TICKERS], range: DEFAULT_RANGE }
    return {
      saved: true,
      tickers: tickers.filter((symbol) => !PINNED_SYMBOLS.has(symbol)),
      range: normalizeRange(raw?.range),
    }
  } catch {
    return { saved: false, tickers: [...DEFAULT_TICKERS], range: DEFAULT_RANGE }
  }
}

function writeStockSettings(settings) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(STOCKS_FILE, `${JSON.stringify({ tickers: settings.tickers, range: settings.range }, null, 2)}\n`)
}

function mergeStockSettings(current, input) {
  if (!input || typeof input !== 'object') return null
  const hasTickers = Array.isArray(input.tickers)
  const hasRange = input.range !== undefined
  if (!hasTickers && !hasRange) return null
  const tickers = hasTickers ? normalizeTickerList(input.tickers) : current.tickers
  if (!tickers) return null
  const range = hasRange ? normalizeRange(input.range, true) : current.range
  if (!range) return null
  return { tickers, range }
}

function normalizeTickerList(value) {
  if (!Array.isArray(value) || value.length > MAX_TICKERS) return null
  const tickers = []
  const seen = new Set()
  for (const item of value) {
    if (typeof item !== 'string') return null
    const ticker = item.trim().toUpperCase()
    if (!TICKER_RE.test(ticker) || seen.has(ticker) || PINNED_SYMBOLS.has(ticker)) continue
    seen.add(ticker)
    tickers.push(ticker)
  }
  return tickers
}

function readNewsSettings() {
  try {
    if (!existsSync(NEWS_FILE)) return { saved: false, tab: DEFAULT_NEWS_TAB, topic: DEFAULT_NEWS_TOPIC }
    const raw = JSON.parse(readFileSync(NEWS_FILE, 'utf8'))
    return {
      saved: true,
      tab: NEWS_TABS.has(raw?.tab) ? raw.tab : DEFAULT_NEWS_TAB,
      topic: NEWS_TOPICS.has(raw?.topic) ? raw.topic : DEFAULT_NEWS_TOPIC,
    }
  } catch {
    return { saved: false, tab: DEFAULT_NEWS_TAB, topic: DEFAULT_NEWS_TOPIC }
  }
}

function writeNewsSettings(settings) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(NEWS_FILE, `${JSON.stringify({ tab: settings.tab, topic: settings.topic }, null, 2)}\n`)
}

function normalizeNewsSettings(input) {
  if (!input || typeof input !== 'object') return null
  const current = readNewsSettings()
  const hasTab = input.tab !== undefined
  const hasTopic = input.topic !== undefined
  if (!hasTab && !hasTopic) return null
  if (hasTab && !NEWS_TABS.has(input.tab)) return null
  if (hasTopic && !NEWS_TOPICS.has(input.topic)) return null
  return {
    tab: hasTab ? input.tab : current.tab,
    topic: hasTopic ? input.topic : current.topic,
  }
}

function normalizeRange(value, strict = false) {
  if (STOCK_RANGES.has(value)) return value
  return strict ? null : DEFAULT_RANGE
}
