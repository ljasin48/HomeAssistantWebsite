import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { WebSocketServer, WebSocket } from 'ws'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DIST = join(ROOT, 'dist')

loadEnvFile(join(ROOT, '.env'))

const HA_URL = stripTrailingSlash(process.env.HA_URL || 'http://10.0.4.70:8123')
const HA_TOKEN = (process.env.HA_TOKEN || '').trim()
const PORT = Number(process.env.PORT || 3000)
const DEMO_MODE = HA_TOKEN.length === 0
const ENTITY_ID_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/i

const DEMO_WEATHER = {
  entity_id: 'weather.forecast_home',
  state: 'partlycloudy',
  attributes: {
    temperature: 72,
    temperature_unit: '°F',
    friendly_name: 'Forecast Home',
  },
  last_changed: new Date().toISOString(),
  last_updated: new Date().toISOString(),
}

const app = express()
app.disable('x-powered-by')

app.get('/api/health', async (_req, res) => {
  if (DEMO_MODE) {
    res.json({
      ok: true,
      mode: 'demo',
      haConfigured: false,
      haReachable: false,
    })
    return
  }

  const reachable = await pingHomeAssistant()
  res.json({
    ok: true,
    mode: 'live',
    haConfigured: true,
    haReachable: reachable,
  })
})

app.get('/api/state/:entityId', async (req, res) => {
  const entityId = String(req.params.entityId || '')
  if (!ENTITY_ID_RE.test(entityId)) {
    res.status(400).json({ error: 'Invalid entity id' })
    return
  }

  if (DEMO_MODE) {
    if (entityId === DEMO_WEATHER.entity_id) {
      res.json(DEMO_WEATHER)
      return
    }
    res.status(404).json({ error: 'Entity not available in Demo Mode' })
    return
  }

  try {
    const response = await fetch(`${HA_URL}/api/states/${encodeURIComponent(entityId)}`, {
      headers: haHeaders(),
      signal: AbortSignal.timeout(8000),
    })

    if (response.status === 404) {
      res.status(404).json({ error: 'Entity not found' })
      return
    }

    if (!response.ok) {
      res.status(502).json({ error: 'Home Assistant request failed' })
      return
    }

    const data = await response.json()
    res.json(data)
  } catch {
    res.status(502).json({ error: 'Home Assistant unreachable' })
  }
})

if (existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: '1h' }))
  app.get(/^(?!\/api\/|\/ws\/).*/, (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    const indexFile = join(DIST, 'index.html')
    if (!existsSync(indexFile)) {
      next()
      return
    }
    res.sendFile(indexFile)
  })
}

const server = createServer(app)
const wss = new WebSocketServer({ noServer: true })

server.on('upgrade', (req, socket, head) => {
  const pathname = requestPath(req.url)
  if (pathname !== '/ws/ha') {
    socket.destroy()
    return
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req)
  })
})

wss.on('connection', (browserWs) => {
  if (DEMO_MODE) {
    attachDemoSocket(browserWs)
    return
  }
  attachLiveSocket(browserWs)
})

server.listen(PORT, '0.0.0.0', () => {
  const mode = DEMO_MODE ? 'Demo Mode (no HA_TOKEN)' : `Live → ${HA_URL}`
  const serving = existsSync(DIST) ? 'serving built frontend' : 'API/WebSocket only (use Vite on :5173)'
  console.log(`Summit Station listening on http://0.0.0.0:${PORT} · ${mode} · ${serving}`)
})

function attachDemoSocket(browserWs) {
  sendJson(browserWs, { type: 'proxy_status', status: 'demo' })

  browserWs.on('message', (raw) => {
    const message = parseJson(raw)
    if (!message || typeof message !== 'object') return

    if (message.type === 'get_states') {
      sendJson(browserWs, {
        id: message.id,
        type: 'result',
        success: true,
        result: [DEMO_WEATHER],
      })
      return
    }

    if (message.type === 'subscribe_events' || message.type === 'unsubscribe_events' || message.type === 'ping') {
      sendJson(browserWs, {
        id: message.id,
        type: 'result',
        success: true,
        result: message.type === 'ping' ? undefined : null,
      })
      if (message.type === 'ping') {
        sendJson(browserWs, { id: message.id, type: 'pong' })
      }
    }
  })
}

function attachLiveSocket(browserWs) {
  let haWs = null
  let authenticated = false
  let closed = false
  let retryMs = 1000
  let retryTimer = null
  const pending = []

  sendJson(browserWs, { type: 'proxy_status', status: 'reconnecting' })
  connectHa()

  browserWs.on('message', (raw) => {
    const message = parseJson(raw)
    if (!message || typeof message !== 'object') return
    if (message.type === 'auth') return

    if (!authenticated || !haWs || haWs.readyState !== WebSocket.OPEN) {
      pending.push(message)
      return
    }

    haWs.send(JSON.stringify(message))
  })

  browserWs.on('close', () => {
    closed = true
    clearTimeout(retryTimer)
    closeHa()
  })

  browserWs.on('error', () => {
    closed = true
    clearTimeout(retryTimer)
    closeHa()
  })

  function connectHa() {
    if (closed) return

    closeHa()
    authenticated = false

    let socket
    try {
      socket = new WebSocket(haWebSocketUrl())
    } catch {
      scheduleReconnect()
      return
    }

    haWs = socket

    socket.on('message', (raw) => {
      const message = parseJson(raw)
      if (!message || typeof message !== 'object') return

      if (message.type === 'auth_required') {
        socket.send(JSON.stringify({ type: 'auth', access_token: HA_TOKEN }))
        return
      }

      if (message.type === 'auth_invalid') {
        sendJson(browserWs, { type: 'proxy_status', status: 'disconnected' })
        closed = true
        closeHa()
        browserWs.close()
        return
      }

      if (message.type === 'auth_ok') {
        authenticated = true
        retryMs = 1000
        sendJson(browserWs, { type: 'proxy_status', status: 'connected' })
        flushPending()
        return
      }

      if (browserWs.readyState === WebSocket.OPEN) {
        browserWs.send(typeof raw === 'string' ? raw : raw.toString())
      }
    })

    socket.on('close', () => {
      if (closed) return
      authenticated = false
      sendJson(browserWs, { type: 'proxy_status', status: 'reconnecting' })
      scheduleReconnect()
    })

    socket.on('error', () => {
      socket.close()
    })
  }

  function flushPending() {
    if (!haWs || haWs.readyState !== WebSocket.OPEN) return
    while (pending.length > 0) {
      const message = pending.shift()
      haWs.send(JSON.stringify(message))
    }
  }

  function scheduleReconnect() {
    if (closed) return
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      retryMs = Math.min(retryMs * 2, 15000)
      connectHa()
    }, retryMs)
  }

  function closeHa() {
    if (!haWs) return
    haWs.removeAllListeners()
    if (haWs.readyState === WebSocket.OPEN || haWs.readyState === WebSocket.CONNECTING) {
      haWs.close()
    }
    haWs = null
  }
}

async function pingHomeAssistant() {
  try {
    const response = await fetch(`${HA_URL}/api/`, {
      headers: haHeaders(),
      signal: AbortSignal.timeout(4000),
    })
    return response.ok
  } catch {
    return false
  }
}

function haHeaders() {
  return {
    Authorization: `Bearer ${HA_TOKEN}`,
    'Content-Type': 'application/json',
  }
}

function haWebSocketUrl() {
  const url = new URL(HA_URL)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/api/websocket'
  url.search = ''
  url.hash = ''
  return url.toString()
}

function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload))
  }
}

function parseJson(raw) {
  try {
    return JSON.parse(typeof raw === 'string' ? raw : raw.toString())
  } catch {
    return null
  }
}

function requestPath(url) {
  try {
    return new URL(url || '/', 'http://localhost').pathname
  } catch {
    return ''
  }
}

function stripTrailingSlash(value) {
  return value.replace(/\/+$/, '')
}

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return

  const text = readFileSync(filePath, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) {
      process.env[key] = value
    }
  }
}
