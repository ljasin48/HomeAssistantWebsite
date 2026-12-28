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
const PREFERRED_WEATHER_ENTITY = 'weather.forecast_home'
const CONFIGURED_CALENDARS = parseEntityList(process.env.HA_CALENDAR_ENTITIES)
const ICLOUD_SETUP_HINT =
  'Add iCloud calendars in Home Assistant with the Apple iCloud integration, or CalDAV at https://caldav.icloud.com/. Calendar entities then appear automatically. Optional: set HA_CALENDAR_ENTITIES to pin specific calendar.* ids.'

const DEMO_WEATHER = {
  entity_id: PREFERRED_WEATHER_ENTITY,
  state: 'partlycloudy',
  attributes: {
    temperature: 72,
    temperature_unit: '°F',
    humidity: 48,
    wind_speed: 8,
    wind_speed_unit: 'mph',
    pressure: 30.12,
    pressure_unit: 'inHg',
    friendly_name: 'Forecast Home',
  },
  last_changed: new Date().toISOString(),
  last_updated: new Date().toISOString(),
}

const DEMO_ROOMS = [
  { id: 'living', name: 'Living Room', x: 4, y: 6, w: 46, h: 42 },
  { id: 'kitchen', name: 'Kitchen', x: 52, y: 6, w: 44, h: 42 },
  { id: 'office', name: 'Office', x: 4, y: 50, w: 28, h: 30 },
  { id: 'bedroom', name: 'Bedroom', x: 34, y: 50, w: 34, h: 30 },
  { id: 'garage', name: 'Garage', x: 70, y: 50, w: 26, h: 30 },
  { id: 'porch', name: 'Porch', x: 4, y: 82, w: 92, h: 14 },
]

const DEMO_DEVICES = [
  { id: 'light.living_room', name: 'Living Room Lights', kind: 'light', room: 'living', state: 'on', brightness: 80, supportsBrightness: true, x: 22, y: 24 },
  { id: 'light.kitchen', name: 'Kitchen Lights', kind: 'light', room: 'kitchen', state: 'off', brightness: 70, supportsBrightness: true, x: 74, y: 22 },
  { id: 'switch.kitchen_plug', name: 'Coffee Plug', kind: 'plug', room: 'kitchen', state: 'on', brightness: null, supportsBrightness: false, x: 86, y: 36 },
  { id: 'switch.office', name: 'Office Switch', kind: 'switch', room: 'office', state: 'off', brightness: null, supportsBrightness: false, x: 18, y: 64 },
  { id: 'light.bedroom', name: 'Bedroom Lamp', kind: 'light', room: 'bedroom', state: 'on', brightness: 55, supportsBrightness: true, x: 51, y: 64 },
  { id: 'switch.garage_plug', name: 'Garage Plug', kind: 'plug', room: 'garage', state: 'off', brightness: null, supportsBrightness: false, x: 83, y: 64 },
  { id: 'light.porch', name: 'Porch Light', kind: 'light', room: 'porch', state: 'off', brightness: null, supportsBrightness: false, x: 50, y: 89 },
]

const app = express()
app.disable('x-powered-by')
app.use(express.json())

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
      res.json(withFreshTimestamps(DEMO_WEATHER))
      return
    }
    res.status(404).json({ error: 'Entity not available in Demo Mode' })
    return
  }

  try {
    const data = await haGetJson(`/api/states/${encodeURIComponent(entityId)}`)
    if (data === null) {
      res.status(404).json({ error: 'Entity not found' })
      return
    }
    res.json(data)
  } catch {
    res.status(502).json({ error: 'Home Assistant unreachable' })
  }
})

app.get('/api/weather', async (_req, res) => {
  try {
    res.json(await loadWeatherPayload())
  } catch {
    res.status(502).json({ error: 'Unable to load weather' })
  }
})

app.get('/api/daily', async (req, res) => {
  const emptyCalendar = String(req.query.calendar || '') === 'empty'
  try {
    res.json(await loadDailyPayload({ emptyCalendar }))
  } catch {
    res.status(502).json({ error: 'Unable to load daily dashboard data' })
  }
})

app.get('/api/devices', (_req, res) => {
  res.json(loadDevicesPayload())
})

app.post('/api/devices/:deviceId/toggle', (req, res) => {
  const deviceId = String(req.params.deviceId || '')
  const device = toggleDemoDevice(deviceId)
  if (!device) {
    res.status(404).json({ error: 'Device not found' })
    return
  }
  res.json({ device, devices: loadDevicesPayload().devices })
})

app.post('/api/devices/:deviceId/brightness', (req, res) => {
  const deviceId = String(req.params.deviceId || '')
  const brightness = Number(req.body?.brightness)
  const device = setDemoBrightness(deviceId, brightness)
  if (!device) {
    res.status(404).json({ error: 'Device not found or brightness is not supported' })
    return
  }
  res.json({ device, devices: loadDevicesPayload().devices })
})

app.get('/api/tesla', (req, res) => {
  const missing = String(req.query.missing || '') === '1'
  res.json(loadTeslaPayload({ missing }))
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

function loadDevicesPayload() {
  return {
    demo: true,
    rooms: DEMO_ROOMS,
    devices: DEMO_DEVICES.map((device) => ({ ...device })),
  }
}

function toggleDemoDevice(deviceId) {
  const device = DEMO_DEVICES.find((entry) => entry.id === deviceId)
  if (!device) return null
  device.state = device.state === 'on' ? 'off' : 'on'
  if (device.supportsBrightness) {
    if (device.state === 'on' && (!device.brightness || device.brightness <= 0)) {
      device.brightness = 100
    }
  }
  return { ...device }
}

function loadTeslaPayload({ missing }) {
  if (missing) {
    return {
      demo: true,
      connected: false,
      reason: 'missing',
      setupHint:
        'Energy Tesla stays in Demo Mode for now. Live Tesla data will come from Home Assistant when that integration is connected.',
      solar: null,
      wallConnector: null,
      vehicles: [],
      summary: null,
    }
  }

  return {
    demo: true,
    connected: true,
    reason: 'demo',
    setupHint: null,
    solar: {
      productionKw: 4.8,
      homeUsageKw: 2.1,
      gridFlowKw: -1.3,
      gridState: 'exporting',
    },
    wallConnector: {
      name: 'Garage Wall Connector',
      state: 'charging',
      powerKw: 7.2,
      vehicle: 'Model Y',
      sessionKwh: 12.4,
      dailyKwh: 18.6,
      lifetimeKwh: 4821.6,
    },
    vehicles: [
      {
        id: 'vehicle.model_3',
        name: 'Model 3',
        chargePercent: 54,
        rangeMiles: 148,
        chargingState: 'idle',
        chargeLimitPercent: 80,
        location: 'Office',
        climateOn: true,
        insideTempF: 71,
      },
      {
        id: 'vehicle.model_y',
        name: 'Model Y',
        chargePercent: 82,
        rangeMiles: 246,
        chargingState: 'charging',
        chargeLimitPercent: 90,
        location: 'Home',
        climateOn: false,
        insideTempF: 68,
      },
    ],
    summary: {
      producedKwh: 28.4,
      usedKwh: 19.7,
      exportedKwh: 8.1,
      importedKwh: 1.2,
    },
  }
}

function setDemoBrightness(deviceId, brightness) {
  const device = DEMO_DEVICES.find((entry) => entry.id === deviceId)
  if (!device || !device.supportsBrightness || !Number.isFinite(brightness)) return null
  const next = Math.max(0, Math.min(100, Math.round(brightness)))
  device.brightness = next
  device.state = next > 0 ? 'on' : 'off'
  return { ...device }
}

async function loadDailyPayload({ emptyCalendar }) {
  const weather = await loadWeatherPayload()
  const sun = await loadSunPayload()
  const calendar = await loadCalendarPayload({ emptyCalendar })
  return {
    mode: DEMO_MODE ? 'demo' : 'live',
    weather,
    sun,
    calendar,
  }
}

async function loadWeatherPayload() {
  if (DEMO_MODE) {
    return demoWeatherPayload()
  }

  try {
    const discovered = await discoverWeatherEntity()
    if (!discovered) {
      return {
        ...demoWeatherPayload(),
        demo: true,
        available: false,
        entityId: null,
        source: 'demo',
      }
    }

    const unit = String(discovered.attributes?.temperature_unit ?? '°F')
    const hourly = await loadForecast(discovered.entity_id, 'hourly', discovered)
    const daily = await loadForecast(discovered.entity_id, 'daily', discovered)

    return {
      demo: false,
      available: true,
      source: 'home-assistant',
      entityId: discovered.entity_id,
      entity: discovered,
      temperatureUnit: unit,
      current: currentFromEntity(discovered),
      hourly,
      daily,
    }
  } catch {
    return {
      ...demoWeatherPayload(),
      demo: true,
      available: false,
      source: 'demo',
    }
  }
}

async function loadSunPayload() {
  if (DEMO_MODE) {
    return demoSunPayload()
  }

  try {
    const sun = await haGetJson('/api/states/sun.sun')
    if (!sun) return { ...demoSunPayload(), demo: true, available: false }
    return {
      demo: false,
      available: true,
      sunrise: stringOrNull(sun.attributes?.next_rising),
      sunset: stringOrNull(sun.attributes?.next_setting),
      state: sun.state || null,
    }
  } catch {
    return { ...demoSunPayload(), demo: true, available: false }
  }
}

async function loadCalendarPayload({ emptyCalendar }) {
  if (DEMO_MODE) {
    return demoCalendarPayload({ empty: emptyCalendar, reason: 'demo-mode' })
  }

  try {
    const calendars = await haGetJson('/api/calendars')
    if (!Array.isArray(calendars) || calendars.length === 0) {
      return demoCalendarPayload({
        empty: false,
        reason: 'no-calendar-entities',
        connected: false,
      })
    }

    const selected = selectCalendars(calendars)
    const { start, end } = todayRange()
    const events = []

    for (const calendar of selected.entities) {
      const entityId = String(calendar.entity_id || '')
      if (!ENTITY_ID_RE.test(entityId)) continue
      const path = `/api/calendars/${encodeURIComponent(entityId)}?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
      const rawEvents = await haGetJson(path)
      if (!Array.isArray(rawEvents)) continue
      for (const event of rawEvents) {
        const normalized = normalizeCalendarEvent(event, calendar)
        if (normalized) events.push(normalized)
      }
    }

    events.sort((a, b) => a.start.localeCompare(b.start) || a.summary.localeCompare(b.summary))

    return {
      demo: false,
      connected: true,
      source: selected.source,
      reason: selected.source === 'icloud' ? 'icloud' : 'home-assistant',
      entities: selected.entities.map((calendar) => ({
        entityId: calendar.entity_id,
        name: calendar.name || calendar.entity_id,
      })),
      events,
      setupHint: selected.source === 'icloud' ? null : ICLOUD_SETUP_HINT,
    }
  } catch {
    return demoCalendarPayload({
      empty: false,
      reason: 'calendar-unreachable',
      connected: false,
    })
  }
}

async function discoverWeatherEntity() {
  const preferred = await haGetJson(`/api/states/${encodeURIComponent(PREFERRED_WEATHER_ENTITY)}`)
  if (preferred?.entity_id) return preferred

  const states = await haGetJson('/api/states')
  if (!Array.isArray(states)) return null
  return states.find((entity) => String(entity.entity_id || '').startsWith('weather.')) || null
}

async function loadForecast(entityId, type, entity) {
  try {
    const response = await fetch(`${HA_URL}/api/services/weather/get_forecasts?return_response`, {
      method: 'POST',
      headers: haHeaders(),
      body: JSON.stringify({ entity_id: entityId, type }),
      signal: AbortSignal.timeout(8000),
    })
    if (response.ok) {
      const payload = await response.json()
      const forecast = payload?.service_response?.[entityId]?.forecast
      if (Array.isArray(forecast) && forecast.length > 0) {
        return forecast.map((entry) => normalizeForecast(entry, entity, type))
      }
    }
  } catch {
    // Fall through to entity attributes when the service is unavailable.
  }

  const attributeForecast = entity?.attributes?.forecast
  if (Array.isArray(attributeForecast)) {
    return attributeForecast.map((entry) => normalizeForecast(entry, entity, type))
  }
  return []
}

function selectCalendars(calendars) {
  const normalized = calendars
    .map((calendar) => ({
      entity_id: String(calendar.entity_id || ''),
      name: String(calendar.name || calendar.entity_id || ''),
    }))
    .filter((calendar) => ENTITY_ID_RE.test(calendar.entity_id))

  if (CONFIGURED_CALENDARS.length > 0) {
    const pinned = normalized.filter((calendar) => CONFIGURED_CALENDARS.includes(calendar.entity_id))
    if (pinned.length > 0) {
      return {
        source: pinned.some(isIcloudCalendar) ? 'icloud' : 'home-assistant',
        entities: pinned,
      }
    }
  }

  const icloud = normalized.filter(isIcloudCalendar)
  if (icloud.length > 0) {
    return { source: 'icloud', entities: icloud }
  }

  return { source: 'home-assistant', entities: normalized }
}

function isIcloudCalendar(calendar) {
  const haystack = `${calendar.entity_id} ${calendar.name}`.toLowerCase()
  return haystack.includes('icloud') || haystack.includes('apple') || haystack.includes('caldav')
}

function normalizeCalendarEvent(event, calendar) {
  if (!event || typeof event !== 'object') return null
  const start = readEventStamp(event.start)
  const end = readEventStamp(event.end)
  if (!start) return null

  return {
    id: `${calendar.entity_id}:${start.iso}:${event.summary || 'event'}`,
    summary: String(event.summary || 'Untitled event'),
    start: start.iso,
    end: end?.iso || start.iso,
    allDay: start.allDay,
    location: event.location ? String(event.location) : null,
    calendar: calendar.name || calendar.entity_id,
    entityId: calendar.entity_id,
  }
}

function readEventStamp(value) {
  if (!value) return null
  if (typeof value === 'string') {
    return { iso: value, allDay: /^\d{4}-\d{2}-\d{2}$/.test(value) }
  }
  if (value.dateTime) return { iso: String(value.dateTime), allDay: false }
  if (value.date) return { iso: String(value.date), allDay: true }
  return null
}

function normalizeForecast(entry, entity, type) {
  const unit = String(entity?.attributes?.temperature_unit ?? '')
  return {
    datetime: entry.datetime || null,
    condition: entry.condition || entity?.state || 'unknown',
    temperatureF: toFahrenheitOrNull(entry.temperature, unit),
    templowF: toFahrenheitOrNull(entry.templow, unit),
    precipitationProbability:
      typeof entry.precipitation_probability === 'number' ? entry.precipitation_probability : null,
    humidity: typeof entry.humidity === 'number' ? entry.humidity : null,
    windSpeed: typeof entry.wind_speed === 'number' ? entry.wind_speed : null,
    type,
  }
}

function currentFromEntity(entity) {
  const unit = String(entity.attributes?.temperature_unit ?? '')
  const windUnit = String(entity.attributes?.wind_speed_unit ?? '')
  return {
    condition: entity.state || 'unknown',
    temperatureF: toFahrenheitOrNull(entity.attributes?.temperature, unit),
    humidity: numberOrNull(entity.attributes?.humidity),
    windSpeedMph: toMphOrNull(entity.attributes?.wind_speed, windUnit),
    friendlyName: entity.attributes?.friendly_name || entity.entity_id,
  }
}

function demoWeatherPayload() {
  const entity = withFreshTimestamps(DEMO_WEATHER)
  return {
    demo: true,
    available: true,
    source: 'demo',
    entityId: entity.entity_id,
    entity,
    temperatureUnit: '°F',
    current: currentFromEntity(entity),
    hourly: demoHourlyForecast(),
    daily: demoDailyForecast(),
  }
}

function demoSunPayload() {
  const sunrise = new Date()
  sunrise.setHours(7, 18, 0, 0)
  const sunset = new Date()
  sunset.setHours(16, 42, 0, 0)
  return {
    demo: true,
    available: true,
    sunrise: sunrise.toISOString(),
    sunset: sunset.toISOString(),
    state: new Date() < sunset && new Date() > sunrise ? 'above_horizon' : 'below_horizon',
  }
}

function demoCalendarPayload({ empty, reason, connected = false }) {
  return {
    demo: true,
    connected,
    source: 'demo',
    reason,
    entities: [{ entityId: 'calendar.demo', name: 'Demo Calendar' }],
    events: empty ? [] : demoCalendarEvents(),
    setupHint: ICLOUD_SETUP_HINT,
  }
}

function demoHourlyForecast() {
  const conditions = ['partlycloudy', 'cloudy', 'sunny', 'partlycloudy', 'rainy', 'cloudy']
  const start = new Date()
  start.setMinutes(0, 0, 0)
  return Array.from({ length: 12 }, (_, index) => {
    const when = new Date(start.getTime() + index * 60 * 60 * 1000)
    const hour = when.getHours()
    const night = hour < 7 || hour >= 17
    return {
      datetime: when.toISOString(),
      condition: night && conditions[index % conditions.length] === 'sunny' ? 'clear-night' : conditions[index % conditions.length],
      temperatureF: 68 + Math.round(Math.sin(index / 2) * 4) - (night ? 3 : 0),
      templowF: null,
      precipitationProbability: index % 5 === 4 ? 40 : 10,
      humidity: 46 + (index % 4),
      windSpeed: 6 + (index % 3),
      type: 'hourly',
    }
  })
}

function demoDailyForecast() {
  const conditions = ['partlycloudy', 'sunny', 'rainy', 'cloudy', 'snowy', 'partlycloudy', 'sunny']
  const start = new Date()
  start.setHours(12, 0, 0, 0)
  return Array.from({ length: 7 }, (_, index) => {
    const when = new Date(start.getTime() + index * 24 * 60 * 60 * 1000)
    return {
      datetime: when.toISOString(),
      condition: conditions[index],
      temperatureF: 74 - index,
      templowF: 61 - Math.floor(index / 2),
      precipitationProbability: conditions[index] === 'rainy' || conditions[index] === 'snowy' ? 60 : 15,
      humidity: 50,
      windSpeed: 9,
      type: 'daily',
    }
  })
}

function demoCalendarEvents() {
  const now = new Date()
  const events = [
    demoEvent('all-day', 'House systems check', startOfDay(now), endOfDay(now), true, 'Summit Station'),
    demoEvent('standup', 'Site standup', addMinutes(now, 75), addMinutes(now, 105), false, 'Office'),
    demoEvent('pickup', 'School pickup', addMinutes(now, 195), addMinutes(now, 225), false, 'North gate'),
    demoEvent('dinner', 'Family dinner', addMinutes(now, 330), addMinutes(now, 390), false, 'Home'),
  ]
  return events.filter((event) => new Date(event.end).getTime() > now.getTime() || event.allDay)
}

function demoEvent(id, summary, start, end, allDay, location) {
  return {
    id: `calendar.demo:${id}`,
    summary,
    start: allDay ? toDateStamp(start) : start.toISOString(),
    end: allDay ? toDateStamp(end) : end.toISOString(),
    allDay,
    location,
    calendar: 'Demo Calendar',
    entityId: 'calendar.demo',
  }
}

function todayRange() {
  const start = startOfDay(new Date())
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start: start.toISOString(), end: end.toISOString() }
}

function startOfDay(date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function endOfDay(date) {
  const next = startOfDay(date)
  next.setDate(next.getDate() + 1)
  return next
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000)
}

function toDateStamp(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function withFreshTimestamps(entity) {
  const now = new Date().toISOString()
  return { ...entity, last_changed: now, last_updated: now }
}

function toFahrenheitOrNull(value, unit) {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return null
  const normalized = String(unit || '').trim().toLowerCase()
  if (normalized.includes('f')) return numeric
  if (!normalized) return numeric
  return (numeric * 9) / 5 + 32
}

function toMphOrNull(value, unit) {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return null
  const normalized = String(unit || '').trim().toLowerCase()
  if (!normalized || normalized.includes('mph')) return numeric
  if (normalized.includes('km')) return numeric * 0.621371
  if (normalized.includes('m/s')) return numeric * 2.23694
  return numeric
}

function numberOrNull(value) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function stringOrNull(value) {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function parseEntityList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => ENTITY_ID_RE.test(item))
}

async function haGetJson(path) {
  const response = await fetch(`${HA_URL}${path}`, {
    headers: haHeaders(),
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error('Home Assistant request failed')
  }
  return response.json()
}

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
        result: [withFreshTimestamps(DEMO_WEATHER)],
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
