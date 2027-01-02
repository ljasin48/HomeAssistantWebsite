import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { WebSocketServer, WebSocket } from 'ws'
import { registerTodayRoutes } from './today.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DIST = join(ROOT, 'dist')

loadEnvFile(join(ROOT, '.env'))

const HA_URL = stripTrailingSlash(process.env.HA_URL || 'http://10.0.4.70:8123')
const HA_TOKEN = (process.env.HA_TOKEN || '').trim()
const PORT = Number(process.env.PORT || 3000)
const DEMO_MODE = HA_TOKEN.length === 0
const ASSIST_SAMPLE_RATE = 16000
const TTS_CLIP_TTL_MS = 60_000
const TTS_MAX_BYTES = 5 * 1024 * 1024
const ENTITY_ID_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/i
const SERVICE_RE = /^[a-z0-9_]+$/i
const FLOOR_IDS = new Set(['main', 'upper', 'basement'])
const DATA_DIR = join(ROOT, 'data')
const LAYOUT_FILE = join(DATA_DIR, 'layout.json')
const QUICK_CONTROLS_FILE = join(DATA_DIR, 'quick-controls.json')
const ttsClips = new Map()
const PREFERRED_WEATHER_ENTITY = 'weather.forecast_home'
const PREFERRED_CLIMATE_ENTITY = 'climate.living_room_thermostat'
const CLIMATE_TEMP_SENSOR = 'sensor.living_room_thermostat_temperature'
const CLIMATE_HUMIDITY_SENSOR = 'sensor.living_room_thermostat_humidity'
const CLIMATE_OCCUPANCY_SENSOR = 'binary_sensor.living_room_thermostat_occupancy'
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

const DEMO_CLIMATE = {
  entityId: 'climate.living_room_thermostat',
  name: 'Thermostat',
  hvacMode: 'heat',
  hvacAction: 'idle',
  currentTemperatureF: 68.5,
  targetTemperatureF: 70,
  targetTempLowF: null,
  targetTempHighF: null,
  humidity: 48,
  presetMode: 'home',
  presetModes: ['away', 'Work', 'sleep', 'Efficient', 'home', 'away_indefinitely'],
  hvacModes: ['heat_cool', 'heat', 'cool', 'off'],
  fanMode: 'auto',
  fanModes: ['auto', 'on'],
  fanRunning: false,
  equipmentRunning: '',
  climateMode: 'Home',
  occupied: true,
  minTemp: 45,
  maxTemp: 95,
  step: 1,
  scheduleAvailable: true,
  scheduleNote: null,
  schedule: [
    { start: '12:00 AM', climate: 'Sleep', heatF: 65 },
    { start: '7:00 AM', climate: 'Efficient', heatF: 68 },
    { start: '8:00 AM', climate: 'Home', heatF: 70 },
    { start: '10:30 PM', climate: 'Sleep', heatF: 65 },
  ],
}

const DEMO_DEVICES = [
  { id: 'light.living_room', name: 'Living Room Lights', kind: 'light', room: 'living', state: 'on', brightness: 80, supportsBrightness: true, x: 22, y: 24 },
  { id: 'light.kitchen', name: 'Kitchen Lights', kind: 'light', room: 'kitchen', state: 'off', brightness: 70, supportsBrightness: true, x: 74, y: 22 },
  { id: 'switch.kitchen_plug', name: 'Coffee Plug', kind: 'plug', room: 'kitchen', state: 'on', brightness: null, supportsBrightness: false, x: 86, y: 36 },
  { id: 'switch.office', name: 'Office Switch', kind: 'switch', room: 'office', state: 'off', brightness: null, supportsBrightness: false, x: 18, y: 64 },
  { id: 'light.bedroom', name: 'Bedroom Lamp', kind: 'light', room: 'bedroom', state: 'on', brightness: 55, supportsBrightness: true, x: 51, y: 64 },
  { id: 'switch.garage_plug', name: 'Garage Plug', kind: 'plug', room: 'garage', state: 'off', brightness: null, supportsBrightness: false, x: 83, y: 64 },
  { id: 'light.porch', name: 'Porch Light', kind: 'light', room: 'porch', state: 'off', brightness: null, supportsBrightness: false, x: 50, y: 89 },
]

const DEMO_MAP_ENTITIES = new Map(
  [
    demoMapEntity('fan.master_bedroom_ceiling_fan', 'off', 'Master Bedroom Fan'),
    demoMapEntity('climate.living_room_thermostat', 'heat', 'Living Room Thermostat'),
    demoMapEntity('media_player.living_room_tv', 'idle', 'Living Room TV'),
    demoMapEntity('sensor.garage_temperature', '64', 'Garage Temperature', { unit_of_measurement: '°F' }),
    demoMapEntity('lock.front_door', 'locked', 'Front Door'),
    demoMapEntity('cover.garage_door', 'closed', 'Garage Door'),
  ].map((entity) => [entity.entity_id, entity]),
)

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
    const entity = demoStateFor(entityId)
    if (entity) {
      res.json(entity)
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

app.get('/api/states', async (_req, res) => {
  if (DEMO_MODE) {
    res.json(demoStatesList())
    return
  }

  try {
    const states = await haGetJson('/api/states')
    res.json(Array.isArray(states) ? states : [])
  } catch {
    res.status(502).json({ error: 'Home Assistant unreachable' })
  }
})

app.post('/api/services/:domain/:service', async (req, res) => {
  const domain = String(req.params.domain || '')
  const service = String(req.params.service || '')
  if (!SERVICE_RE.test(domain) || !SERVICE_RE.test(service)) {
    res.status(400).json({ error: 'Invalid service' })
    return
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const entityId = typeof body.entity_id === 'string' ? body.entity_id : ''
  if (entityId && !ENTITY_ID_RE.test(entityId)) {
    res.status(400).json({ error: 'Invalid entity id' })
    return
  }

  if (DEMO_MODE) {
    const updated = applyDemoService(domain, service, entityId)
    if (!updated) {
      res.status(404).json({ error: 'Entity not available in Demo Mode' })
      return
    }
    res.json([updated])
    return
  }

  try {
    const result = await haCallService(domain, service, body)
    res.json(result)
  } catch {
    res.status(502).json({ error: 'Home Assistant service call failed' })
  }
})

app.get('/api/layout', (_req, res) => {
  res.json(readLayout())
})

app.put('/api/layout', (req, res) => {
  const layout = normalizeLayout(req.body)
  if (!layout) {
    res.status(400).json({ error: 'Invalid layout' })
    return
  }
  writeLayout(layout)
  res.json(layout)
})

app.get('/api/quick-controls', (_req, res) => {
  res.json(readQuickControls())
})

app.put('/api/quick-controls', (req, res) => {
  const prefs = normalizeQuickControls(req.body)
  if (!prefs) {
    res.status(400).json({ error: 'Invalid quick controls' })
    return
  }
  writeQuickControls(prefs)
  res.json({ saved: true, ids: prefs.ids })
})

app.get('/api/weather', async (_req, res) => {
  try {
    res.json(await loadWeatherPayload())
  } catch {
    res.status(502).json({ error: 'Unable to load weather' })
  }
})

registerTodayRoutes(app)

app.get('/api/daily', async (req, res) => {
  const emptyCalendar = String(req.query.calendar || '') === 'empty'
  try {
    res.json(await loadDailyPayload({ emptyCalendar }))
  } catch {
    res.status(502).json({ error: 'Unable to load daily dashboard data' })
  }
})

app.get('/api/calendar', async (req, res) => {
  const emptyCalendar = String(req.query.calendar || '') === 'empty'
  const start = parseCalendarBound(req.query.start)
  const end = parseCalendarBound(req.query.end)
  if ((req.query.start && !start) || (req.query.end && !end) || (start && end && end.getTime() <= start.getTime())) {
    res.status(400).json({ error: 'Calendar start and end must be valid dates, and end must be after start' })
    return
  }
  try {
    res.json(await loadCalendarPayload({ emptyCalendar, start, end }))
  } catch {
    res.status(502).json({ error: 'Unable to load calendar data' })
  }
})

app.get('/api/devices', async (_req, res) => {
  try {
    res.json(await loadDevicesPayload())
  } catch {
    res.status(502).json({ error: 'Unable to load devices' })
  }
})

app.post('/api/devices/:deviceId/toggle', async (req, res) => {
  const deviceId = String(req.params.deviceId || '')
  try {
    const payload = await toggleDevice(deviceId)
    if (!payload) {
      res.status(404).json({ error: 'Device not found' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to toggle device' })
  }
})

app.post('/api/devices/:deviceId/brightness', async (req, res) => {
  const deviceId = String(req.params.deviceId || '')
  const brightness = Number(req.body?.brightness)
  try {
    const payload = await setDeviceBrightness(deviceId, brightness)
    if (!payload) {
      res.status(404).json({ error: 'Device not found or brightness is not supported' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to set brightness' })
  }
})

app.get('/api/climate', async (_req, res) => {
  try {
    res.json(await loadClimatePayload())
  } catch {
    res.status(502).json({ error: 'Unable to load thermostat' })
  }
})

app.post('/api/climate/temperature', async (req, res) => {
  const temperature = Number(req.body?.temperature)
  try {
    const payload = await setClimateTemperature(temperature)
    if (!payload) {
      res.status(400).json({ error: 'Invalid thermostat temperature' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to set thermostat temperature' })
  }
})

app.post('/api/climate/preset', async (req, res) => {
  const preset = String(req.body?.preset || req.body?.preset_mode || '')
  try {
    const payload = await setClimatePreset(preset)
    if (!payload) {
      res.status(400).json({ error: 'Invalid thermostat comfort setting' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to set thermostat comfort setting' })
  }
})

app.post('/api/climate/hvac', async (req, res) => {
  const hvacMode = String(req.body?.hvac_mode || req.body?.mode || '')
  try {
    const payload = await setClimateHvacMode(hvacMode)
    if (!payload) {
      res.status(400).json({ error: 'Invalid thermostat mode' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to set thermostat mode' })
  }
})

app.post('/api/climate/fan', async (req, res) => {
  const fanMode = String(req.body?.fan_mode || req.body?.fan || '')
  try {
    const payload = await setClimateFanMode(fanMode)
    if (!payload) {
      res.status(400).json({ error: 'Invalid thermostat fan mode' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to set thermostat fan mode' })
  }
})

app.get('/api/tesla', async (req, res) => {
  const missing = String(req.query.missing || '') === '1'
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
  res.setHeader('Pragma', 'no-cache')
  try {
    const payload = await loadTeslaPayload({ missing })
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
  } catch {
    res.status(502).json({ error: 'Unable to load Tesla data' })
  }
})

app.post('/api/tesla/vehicles/:vehicleId/wake', async (req, res) => {
  const vehicleId = String(req.params.vehicleId || '')
  try {
    const payload = await wakeTeslaVehicle(vehicleId)
    if (!payload) {
      res.status(404).json({ error: 'Wake is not available for that vehicle' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to wake vehicle' })
  }
})

app.post('/api/tesla/vehicles/:vehicleId/climate', async (req, res) => {
  const vehicleId = String(req.params.vehicleId || '')
  const on = Boolean(req.body?.on)
  try {
    const payload = await setTeslaVehicleClimate(vehicleId, on)
    if (!payload) {
      res.status(404).json({ error: 'Climate control is not available for that vehicle' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to change vehicle climate' })
  }
})

app.post('/api/tesla/vehicles/:vehicleId/charge', async (req, res) => {
  const vehicleId = String(req.params.vehicleId || '')
  try {
    const payload = await toggleTeslaVehicleCharge(vehicleId)
    if (!payload) {
      res.status(404).json({ error: 'Charge control is not available for that vehicle' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to change charging' })
  }
})

app.post('/api/tesla/vehicles/:vehicleId/frunk', async (req, res) => {
  await handleVehicleCommand(req, res, openTeslaVehicleFrunk, 'Frunk control is not available for that vehicle', 'Unable to open frunk')
})

app.post('/api/tesla/vehicles/:vehicleId/trunk', async (req, res) => {
  await handleVehicleCommand(req, res, toggleTeslaVehicleTrunk, 'Trunk control is not available for that vehicle', 'Unable to change trunk')
})

app.post('/api/tesla/vehicles/:vehicleId/lock', async (req, res) => {
  await handleVehicleCommand(req, res, toggleTeslaVehicleLock, 'Lock control is not available for that vehicle', 'Unable to change lock')
})

app.post('/api/tesla/vehicles/:vehicleId/homelink', async (req, res) => {
  await handleVehicleCommand(req, res, pressTeslaVehicleHomelink, 'Homelink is not available for that vehicle', 'Unable to press Homelink')
})

app.post('/api/tesla/vehicles/:vehicleId/charge-limit', async (req, res) => {
  const vehicleId = String(req.params.vehicleId || '')
  const limit = Number(req.body?.limit)
  try {
    const payload = await setTeslaVehicleChargeLimit(vehicleId, limit)
    if (!payload) {
      res.status(404).json({ error: 'Charge limit is not available for that vehicle' })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: 'Unable to change charge limit' })
  }
})

app.get('/api/voice/status', async (_req, res) => {
  if (DEMO_MODE) {
    res.json({
      mode: 'demo',
      haConfigured: false,
      haReachable: false,
    })
    return
  }

  const reachable = await pingHomeAssistant()
  res.json({
    mode: 'live',
    haConfigured: true,
    haReachable: reachable,
  })
})

app.get('/api/voice/tts/:clipId', (req, res) => {
  const clipId = String(req.params.clipId || '')
  const clip = ttsClips.get(clipId)
  if (!clip || clip.expiresAt < Date.now()) {
    if (clip) ttsClips.delete(clipId)
    res.status(404).json({ error: 'Spoken reply is no longer available' })
    return
  }

  res.setHeader('Content-Type', clip.mimeType)
  res.setHeader('Cache-Control', 'no-store')
  res.send(clip.buffer)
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
const voiceWss = new WebSocketServer({ noServer: true })

server.on('upgrade', (req, socket, head) => {
  const pathname = requestPath(req.url)
  if (pathname === '/ws/ha') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
    })
    return
  }

  if (pathname === '/ws/voice') {
    voiceWss.handleUpgrade(req, socket, head, (ws) => {
      voiceWss.emit('connection', ws, req)
    })
    return
  }

  socket.destroy()
})

wss.on('connection', (browserWs) => {
  if (DEMO_MODE) {
    attachDemoSocket(browserWs)
    return
  }
  attachLiveSocket(browserWs)
})

voiceWss.on('connection', (browserWs) => {
  attachAssistVoiceSocket(browserWs)
})

server.listen(PORT, '0.0.0.0', () => {
  const mode = DEMO_MODE ? 'Demo Mode (no HA_TOKEN)' : `Live → ${HA_URL}`
  const voice = DEMO_MODE ? 'Assist voice needs Home Assistant' : 'Assist voice proxy ready'
  const serving = existsSync(DIST) ? 'serving built frontend' : 'API/WebSocket only (use Vite on :5173)'
  console.log(`Summit Station listening on http://0.0.0.0:${PORT} · ${mode} · ${voice} · ${serving}`)
})

const REGISTRY_TTL_MS = 60_000
let registryCache = { at: 0, areas: [], devices: [], entities: [] }

async function loadDevicesPayload() {
  if (DEMO_MODE) return demoDevicesPayload()

  const snapshot = await loadHaSnapshot()
  const discovered = discoverLiveDevices(snapshot)
  const rooms = layoutRooms(discovered, snapshot.areas)
  return {
    demo: false,
    available: true,
    rooms,
    devices: placeDevices(discovered, rooms),
  }
}

async function toggleDevice(deviceId) {
  if (DEMO_MODE) {
    const device = toggleDemoDevice(deviceId)
    if (!device) return null
    const payload = demoDevicesPayload()
    return { device, devices: payload.devices, rooms: payload.rooms, demo: true }
  }

  if (!ENTITY_ID_RE.test(deviceId)) return null
  const payload = await loadDevicesPayload()
  const device = payload.devices.find((entry) => entry.id === deviceId)
  if (!device) return null

  const domain = deviceId.split('.')[0]
  const service = device.state === 'on' ? 'turn_off' : 'turn_on'
  await haCallService(domain, service, { entity_id: deviceId })
  await waitForDeviceState(deviceId, device.state === 'on' ? 'off' : 'on')
  const next = await loadDevicesPayload()
  return {
    device: next.devices.find((entry) => entry.id === deviceId) || device,
    devices: next.devices,
    rooms: next.rooms,
    demo: false,
  }
}

async function setDeviceBrightness(deviceId, brightness) {
  if (DEMO_MODE) {
    const device = setDemoBrightness(deviceId, brightness)
    if (!device) return null
    const payload = demoDevicesPayload()
    return { device, devices: payload.devices, rooms: payload.rooms, demo: true }
  }

  if (!ENTITY_ID_RE.test(deviceId) || !Number.isFinite(brightness)) return null
  const payload = await loadDevicesPayload()
  const device = payload.devices.find((entry) => entry.id === deviceId)
  if (!device || !device.supportsBrightness) return null

  const nextBrightness = Math.max(0, Math.min(100, Math.round(brightness)))
  if (nextBrightness <= 0) {
    await haCallService('light', 'turn_off', { entity_id: deviceId })
    await waitForDeviceState(deviceId, 'off')
  } else {
    await haCallService('light', 'turn_on', { entity_id: deviceId, brightness_pct: nextBrightness })
    await waitForDeviceState(deviceId, 'on')
  }
  const next = await loadDevicesPayload()
  return {
    device: next.devices.find((entry) => entry.id === deviceId) || device,
    devices: next.devices,
    rooms: next.rooms,
    demo: false,
  }
}

function demoDevicesPayload() {
  return {
    demo: true,
    available: true,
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

function setDemoBrightness(deviceId, brightness) {
  const device = DEMO_DEVICES.find((entry) => entry.id === deviceId)
  if (!device || !device.supportsBrightness || !Number.isFinite(brightness)) return null
  const next = Math.max(0, Math.min(100, Math.round(brightness)))
  device.brightness = next
  device.state = next > 0 ? 'on' : 'off'
  return { ...device }
}

async function loadTeslaPayload({ missing }) {
  if (missing) {
    return {
      demo: DEMO_MODE,
      connected: false,
      reason: 'missing',
      setupHint: DEMO_MODE
        ? 'Energy Tesla stays in Demo Mode until Home Assistant is connected.'
        : 'Preview of the disconnected Tesla state. Remove ?tesla=missing to load live Home Assistant entities.',
      solar: null,
      wallConnector: null,
      vehicles: [],
      summary: null,
      periods: null,
      missing: { solar: true, wallConnector: true, model3: true, modelY: true },
    }
  }

  if (DEMO_MODE) return demoTeslaPayload()
  return loadLiveTeslaPayload()
}

async function wakeTeslaVehicle(vehicleId) {
  if (DEMO_MODE) return null
  if (!/^vehicle\.[a-z0-9_]+$/i.test(vehicleId)) return null

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canWake) return null

  const prefix = vehicleId.replace(/^vehicle\./, '')
  const entityId = `button.${prefix}_wake`
  if (!snapshot.byId[entityId] || snapshot.byId[entityId].state === 'unavailable') return null

  await haCallService('button', 'press', { entity_id: entityId })
  return loadLiveTeslaPayload()
}

async function setTeslaVehicleClimate(vehicleId, on) {
  if (!/^vehicle\.[a-z0-9_]+$/i.test(vehicleId)) return null
  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle?.canControlClimate) return null
    vehicle.climateOn = on
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canControlClimate) return null

  const prefix = vehicleId.replace(/^vehicle\./, '')
  const entityId = `climate.${prefix}_climate`
  if (!snapshot.byId[entityId] || snapshot.byId[entityId].state === 'unavailable') return null

  await haCallService('climate', 'set_hvac_mode', {
    entity_id: entityId,
    hvac_mode: on ? 'heat_cool' : 'off',
  })
  return loadLiveTeslaPayload()
}

function chargingStateKey(state) {
  return String(state || '').toLowerCase()
}

function isUnpluggedChargingState(state) {
  const key = chargingStateKey(state)
  return key === 'disconnected' || key === 'not_connected'
}

function isActiveChargingState(state) {
  const key = chargingStateKey(state)
  return key === 'charging' || key === 'charging_reduced' || key === 'starting'
}

function vehiclePluggedIn(vehicle, chargeCable) {
  if (chargeCable && chargeCable.state === 'off') return false
  if (chargeCable && chargeCable.state === 'on') return true
  if (vehicle?.pluggedIn === false) return false
  if (vehicle?.pluggedIn === true) return true
  return !isUnpluggedChargingState(vehicle?.chargingState)
}

function vehicleCanToggleCharge(vehicle, chargeSwitch, chargeCable) {
  if (!vehicle || vehicle.available === false) return false
  if (!chargeSwitch || chargeSwitch.state === 'unavailable') return false
  if (!vehiclePluggedIn(vehicle, chargeCable)) return false
  if (vehicle.chargePercent === null || vehicle.chargeLimitPercent === null) return false
  return vehicle.chargePercent < vehicle.chargeLimitPercent
}

async function toggleTeslaVehicleCharge(vehicleId) {
  if (!/^vehicle\.[a-z0-9_]+$/i.test(vehicleId)) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicleCanToggleCharge(vehicle, { state: 'off' }, vehicle?.pluggedIn ? { state: 'on' } : { state: 'off' })) {
      return null
    }
    vehicle.chargingState = isActiveChargingState(vehicle.chargingState) ? 'stopped' : 'charging'
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const wallConnector = await readWallConnectorPayload(snapshot)
  const vehicle = applyWallConnectorCharging(readVehiclePayloads(snapshot), wallConnector).find((entry) => entry.id === vehicleId)
  if (!vehicle) return null

  const prefix = vehicleId.replace(/^vehicle\./, '')
  const chargeSwitch = snapshot.byId[`switch.${prefix}_charge`]
  const chargeCable = snapshot.byId[`binary_sensor.${prefix}_charge_cable`]
  if (!vehicleCanToggleCharge(vehicle, chargeSwitch, chargeCable)) return null

  const charging = isActiveChargingState(vehicle.chargingState) || chargeSwitch.state === 'on'
  await haCallService('switch', charging ? 'turn_off' : 'turn_on', { entity_id: chargeSwitch.entity_id })
  return loadLiveTeslaPayload()
}

async function handleVehicleCommand(req, res, action, missingMessage, failMessage) {
  const vehicleId = String(req.params.vehicleId || '')
  try {
    const payload = await action(vehicleId)
    if (!payload) {
      res.status(404).json({ error: missingMessage })
      return
    }
    res.json(payload)
  } catch {
    res.status(502).json({ error: failMessage })
  }
}

function vehicleCommandPrefix(vehicleId) {
  if (!/^vehicle\.[a-z0-9_]+$/i.test(vehicleId)) return null
  return vehicleId.replace(/^vehicle\./, '')
}

async function openTeslaVehicleFrunk(vehicleId) {
  const prefix = vehicleCommandPrefix(vehicleId)
  if (!prefix) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle?.canOpenFrunk) return null
    vehicle.frunkState = 'open'
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canOpenFrunk || vehicle.available === false) return null
  const entityId = `cover.${prefix}_frunk`
  const entity = snapshot.byId[entityId]
  if (!entity || entity.state === 'unavailable') return null
  await haCallService('cover', 'open_cover', { entity_id: entityId })
  return loadLiveTeslaPayload()
}

async function toggleTeslaVehicleTrunk(vehicleId) {
  const prefix = vehicleCommandPrefix(vehicleId)
  if (!prefix) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle?.canControlTrunk) return null
    vehicle.trunkState = vehicle.trunkState === 'open' ? 'closed' : 'open'
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canControlTrunk || vehicle.available === false) return null
  const entityId = `cover.${prefix}_trunk`
  const entity = snapshot.byId[entityId]
  if (!entity || entity.state === 'unavailable') return null
  const open = String(entity.state || '').toLowerCase() === 'open'
  await haCallService('cover', open ? 'close_cover' : 'open_cover', { entity_id: entityId })
  return loadLiveTeslaPayload()
}

async function toggleTeslaVehicleLock(vehicleId) {
  const prefix = vehicleCommandPrefix(vehicleId)
  if (!prefix) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle?.canControlLock) return null
    vehicle.lockState = vehicle.lockState === 'locked' ? 'unlocked' : 'locked'
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canControlLock || vehicle.available === false) return null
  const entityId = `lock.${prefix}_lock`
  const entity = snapshot.byId[entityId]
  if (!entity || entity.state === 'unavailable') return null
  const locked = String(entity.state || '').toLowerCase() === 'locked'
  await haCallService('lock', locked ? 'unlock' : 'lock', { entity_id: entityId })
  return loadLiveTeslaPayload()
}

async function pressTeslaVehicleHomelink(vehicleId) {
  const prefix = vehicleCommandPrefix(vehicleId)
  if (!prefix) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle?.canHomelink) return null
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle?.canHomelink || vehicle.available === false) return null
  const entityId = `button.${prefix}_homelink`
  const entity = snapshot.byId[entityId]
  if (!entity || entity.state === 'unavailable') return null
  await haCallService('button', 'press', { entity_id: entityId })
  return loadLiveTeslaPayload()
}

async function setTeslaVehicleChargeLimit(vehicleId, limit) {
  if (!/^vehicle\.[a-z0-9_]+$/i.test(vehicleId)) return null
  if (!Number.isFinite(limit)) return null

  if (DEMO_MODE) {
    const vehicle = demoVehicles.find((entry) => entry.id === vehicleId)
    if (!vehicle || vehicle.chargeLimitPercent === null) return null
    const min = vehicle.chargeLimitMin ?? 50
    const max = vehicle.chargeLimitMax ?? 100
    vehicle.chargeLimitPercent = Math.min(max, Math.max(min, Math.round(limit)))
    return demoTeslaPayload()
  }

  const snapshot = await loadHaSnapshot()
  const vehicle = readVehiclePayloads(snapshot).find((entry) => entry.id === vehicleId)
  if (!vehicle || vehicle.chargeLimitPercent === null) return null

  const prefix = vehicleId.replace(/^vehicle\./, '')
  const entityId = `number.${prefix}_charge_limit`
  const entity = snapshot.byId[entityId]
  if (!entity || entity.state === 'unavailable') return null

  const min = Number(entity.attributes?.min ?? 50)
  const max = Number(entity.attributes?.max ?? 100)
  const value = Math.min(max, Math.max(min, Math.round(limit)))
  await haCallService('number', 'set_value', { entity_id: entityId, value })
  return loadLiveTeslaPayload()
}

const demoVehicles = [
  {
    id: 'vehicle.model_3',
    name: 'Model 3',
    model: 'Model 3',
    chargePercent: 54,
    rangeMiles: 148,
    chargingState: 'idle',
    chargeLimitPercent: 80,
    chargeLimitMin: 50,
    chargeLimitMax: 100,
    chargeLimitStep: 1,
    location: 'Office',
    climateOn: true,
    insideTempF: 71,
    available: true,
    canWake: false,
    canControlClimate: true,
    pluggedIn: true,
    frunkState: 'closed',
    trunkState: 'closed',
    lockState: 'locked',
    canOpenFrunk: true,
    canControlTrunk: true,
    canControlLock: true,
    canHomelink: true,
  },
  {
    id: 'vehicle.model_y',
    name: 'Model Y',
    model: 'Model Y',
    chargePercent: 82,
    rangeMiles: 246,
    chargingState: 'charging',
    chargeLimitPercent: 90,
    chargeLimitMin: 50,
    chargeLimitMax: 100,
    chargeLimitStep: 1,
    location: 'Home',
    climateOn: false,
    insideTempF: 68,
    available: true,
    canWake: false,
    canControlClimate: true,
    pluggedIn: true,
    frunkState: 'closed',
    trunkState: 'closed',
    lockState: 'unlocked',
    canOpenFrunk: true,
    canControlTrunk: true,
    canControlLock: true,
    canHomelink: true,
  },
]

function demoTeslaPayload() {
  const periods = demoEnergyPeriods()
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
      panelCount: 20,
      capacityKw: 8.6,
    },
    wallConnector: {
      name: 'Garage Wall Connector',
      state: 'charging',
      powerKw: 7.2,
      vehicle: 'SpaceY',
      connected: true,
      sessionKwh: 12.4,
      dailyKwh: 18.6,
      lifetimeKwh: 4821.6,
      voltageV: 240,
      currentA: 30,
    },
    vehicles: demoVehicles.map((vehicle) => {
      const charging = String(vehicle.chargingState || '').toLowerCase() === 'charging'
      const remainingMinutes = charging ? 48 : null
      const at = remainingMinutes ? new Date(Date.now() + remainingMinutes * 60_000).toISOString() : null
      return {
        ...vehicle,
        canToggleCharge: vehicleCanToggleCharge(
          vehicle,
          { state: 'off' },
          vehicle.pluggedIn ? { state: 'on' } : { state: 'off' },
        ),
        chargeTimeToFullAt: at,
        chargeTimeRemainingMinutes: remainingMinutes,
      }
    }),
    summary: {
      producedKwh: periods.day.producedKwh,
      usedKwh: periods.day.usedKwh,
      exportedKwh: periods.day.exportedKwh,
      importedKwh: periods.day.importedKwh,
      energyOffsetPercent: periods.day.energyOffsetPercent,
    },
    periods,
    missing: { solar: false, wallConnector: false, model3: false, modelY: false },
  }
}

function demoEnergyPeriods() {
  return {
    day: demoPeriodTotals(28.4, 19.7, 8.1, 1.2, 18.6, false, 1, 1, null),
    month: demoPeriodTotals(812.4, 640.2, 210.5, 88.3, 412.8, false, 28, 28, null),
    year: demoPeriodTotals(9840.2, 11220.6, 3011.4, 4390.8, 3910.2, false, 362, 362, null),
    total: demoPeriodTotals(18420.6, 22108.4, 6122.3, 9810.1, 4821.6, false, 740, null, null),
  }
}

function demoPeriodTotals(producedKwh, usedKwh, exportedKwh, importedKwh, wallKwh, partial, daysAvailable, daysExpected, note) {
  return {
    producedKwh,
    usedKwh,
    exportedKwh,
    importedKwh,
    wallKwh,
    energyOffsetPercent: energyOffsetPercent(producedKwh, usedKwh),
    coverage: {
      partial,
      daysAvailable,
      daysExpected,
      from: null,
      to: null,
      note,
    },
  }
}

async function loadLiveTeslaPayload() {
  const snapshot = await loadHaSnapshot()
  const byId = snapshot.byId
  const solar = readSolarPayload(byId)
  const wallConnector = await readWallConnectorPayload(snapshot)
  const periods = await loadEnergyPeriods(byId, solar?.summary ?? null, wallConnector)
  const vehicles = applyWallConnectorCharging(readVehiclePayloads(snapshot), wallConnector)
  const model3 = vehicles.find((vehicle) => vehicle.model === 'Model 3') || null
  const modelY = vehicles.find((vehicle) => vehicle.model === 'Model Y') || null
  const missing = {
    solar: !solar,
    wallConnector: !wallConnector,
    model3: !model3,
    modelY: !modelY,
  }
  const anyLive = Boolean(solar || wallConnector || vehicles.length)
  const missingNames = [
    missing.solar ? 'solar inverter' : null,
    missing.wallConnector ? 'wall connector' : null,
    missing.model3 ? 'Model 3' : null,
    missing.modelY ? 'Model Y' : null,
  ].filter(Boolean)

  return {
    demo: false,
    connected: anyLive,
    reason: anyLive ? (missingNames.length ? 'partial' : 'live') : 'missing',
    setupHint: anyLive
      ? missingNames.length
        ? `Some Tesla entities are missing in Home Assistant: ${missingNames.join(', ')}.`
        : null
      : 'No Tesla solar, wall connector, or vehicle entities were found in Home Assistant.',
    solar: solar?.solar ?? null,
    wallConnector,
    vehicles,
    summary: solar?.summary ?? null,
    periods,
    missing,
  }
}

function readSolarPayload(byId) {
  const production = firstState(byId, [
    'sensor.summit_station_solar_power',
    findEntityId(byId, (id, entity) => id.startsWith('sensor.') && /solar_power$/.test(id) && !/wall_connector/.test(id)),
  ])
  const load = firstState(byId, [
    'sensor.summit_station_load_power',
    findEntityId(byId, (id) => id.startsWith('sensor.') && /load_power$/.test(id)),
  ])
  const grid = firstState(byId, [
    'sensor.summit_station_grid_power',
    findEntityId(byId, (id) => id.startsWith('sensor.') && /grid_power$/.test(id) && !/wall_connector/.test(id)),
  ])
  const produced = firstState(byId, [
    'sensor.summit_station_solar_generated',
    findEntityId(byId, (id) => /solar_generated$/.test(id)),
  ])
  const used = firstState(byId, [
    'sensor.summit_station_home_usage',
    findEntityId(byId, (id) => /home_usage$/.test(id) || /load_energy$/.test(id)),
  ])
  const exported = firstState(byId, [
    'sensor.summit_station_grid_exported',
    findEntityId(byId, (id) => /grid_exported$/.test(id)),
  ])
  const imported = firstState(byId, [
    'sensor.summit_station_grid_imported',
    findEntityId(byId, (id) => /grid_imported$/.test(id)),
  ])

  if (![production, load, grid, produced, used, exported, imported].some(Boolean)) return null

  const productionKw = powerKw(production)
  const homeUsageKw = powerKw(load)
  const gridFlowKw = powerKw(grid)
  let gridState = null
  if (gridFlowKw !== null) {
    if (gridFlowKw > 0.05) gridState = 'importing'
    else if (gridFlowKw < -0.05) gridState = 'exporting'
    else gridState = 'idle'
  }

  const producedKwh = energyKwh(produced)
  const usedKwh = energyKwh(used)

  return {
    solar: {
      productionKw,
      homeUsageKw,
      gridFlowKw,
      gridState,
      panelCount: 20,
      capacityKw: 8.6,
    },
    summary: {
      producedKwh,
      usedKwh,
      exportedKwh: energyKwh(exported),
      importedKwh: energyKwh(imported),
      energyOffsetPercent: energyOffsetPercent(producedKwh, usedKwh),
    },
  }
}

function energyOffsetPercent(producedKwh, usedKwh) {
  if (producedKwh === null || usedKwh === null) return null
  if (!Number.isFinite(producedKwh) || !Number.isFinite(usedKwh) || usedKwh === 0) return null
  return (producedKwh / usedKwh) * 100
}

async function readWallConnectorPayload(snapshot) {
  const byId = snapshot.byId
  const status = firstState(byId, [
    'sensor.garage_tesla_wall_connector_status',
    findEntityId(byId, (id, entity) => /wall_connector_status$/.test(id) || /wall connector status/i.test(friendlyName(entity))),
  ])
  const power = firstState(byId, [
    'sensor.garage_tesla_wall_connector_total_power',
    'sensor.garage_wall_connector_power',
    findEntityId(byId, (id, entity) => /wall_connector/.test(id) && entity.attributes?.device_class === 'power'),
  ])
  const session = firstState(byId, [
    'sensor.garage_tesla_wall_connector_session_energy',
    findEntityId(byId, (id) => /wall_connector_session_energy$/.test(id)),
  ])
  const lifetime = firstState(byId, [
    'sensor.garage_tesla_wall_connector_energy',
    findEntityId(byId, (id, entity) => /wall_connector_energy$/.test(id) && /lifetime/i.test(friendlyName(entity))),
  ])
  const vehicle = firstState(byId, [
    'sensor.garage_wall_connector_vehicle',
    findEntityId(byId, (id, entity) => /wall_connector_vehicle/.test(id) && !/_2$/.test(id)),
  ])
  const connected = firstState(byId, ['binary_sensor.garage_tesla_wall_connector_vehicle_connected'])

  if (![status, power, session, lifetime].some(Boolean)) return null

  const lifetimeKwh = energyKwh(lifetime)
  const dailyKwh = lifetime ? await deriveDailyFromLifetime(lifetime.entity_id, lifetimeKwh) : null
  const connectedOn = connected?.state === 'on'
  const deliveredKw = powerKw(power)
  const phase = wallConnectorPhaseReading(byId, deliveredKw)

  return {
    name: 'Garage Wall Connector',
    state: usableState(status) || (connectedOn ? 'connected' : connected ? 'not_connected' : null),
    powerKw: deliveredKw,
    vehicle: resolveWallConnectorVehicleName(usableState(vehicle), snapshot.devices, connectedOn),
    connected: connectedOn,
    sessionKwh: energyKwh(session),
    dailyKwh,
    lifetimeKwh,
    voltageV: phase.voltageV,
    currentA: phase.currentA,
  }
}

function wallConnectorPhaseReading(byId, powerKw) {
  const phases = ['a', 'b', 'c']
    .map((phase) => ({
      voltageV: numericState(byId[`sensor.garage_tesla_wall_connector_phase_${phase}_voltage`]),
      currentA: numericState(byId[`sensor.garage_tesla_wall_connector_phase_${phase}_current`]),
    }))
    .filter((phase) => phase.voltageV !== null || phase.currentA !== null)

  const carrying = phases.filter((phase) => typeof phase.currentA === 'number' && phase.currentA > 0.05)
  let chosen = null
  if (carrying.length === 1) {
    chosen = carrying[0]
  } else if (carrying.length > 1) {
    chosen = carrying.reduce((best, phase) => {
      const phaseKw = ((phase.voltageV ?? 0) * (phase.currentA ?? 0)) / 1000
      const bestKw = ((best.voltageV ?? 0) * (best.currentA ?? 0)) / 1000
      if (typeof powerKw !== 'number') return phaseKw > bestKw ? phase : best
      return Math.abs(phaseKw - powerKw) < Math.abs(bestKw - powerKw) ? phase : best
    })
  } else if (phases.length > 0) {
    chosen = phases.reduce((best, phase) => ((phase.voltageV ?? 0) > (best.voltageV ?? 0) ? phase : best))
  }

  return {
    voltageV: chosen?.voltageV ?? numericState(byId['sensor.garage_tesla_wall_connector_grid_voltage']),
    currentA: chosen?.currentA ?? numericState(byId['sensor.garage_tesla_wall_connector_vehicle_current']),
  }
}

function resolveWallConnectorVehicleName(rawVehicle, devices, connectedOn) {
  if (!rawVehicle || rawVehicle === 'unknown') return connectedOn ? 'Vehicle connected' : null
  if (!looksLikeVin(rawVehicle)) return rawVehicle

  const vin = rawVehicle.toUpperCase()
  const match = (devices || []).find((device) => {
    const serial = String(device.serial_number || '').toUpperCase()
    const model = String(device.model || '')
    return serial === vin && (model === 'Model 3' || model === 'Model Y')
  })
  const name = match ? String(match.name_by_user || match.name || '').trim() : ''
  if (name) return name
  return connectedOn ? 'Vehicle connected' : null
}

function looksLikeVin(value) {
  return /^[A-HJ-NPR-Z0-9]{17}$/i.test(String(value || ''))
}

function wallConnectorIsCharging(wallConnector) {
  if (!wallConnector) return false
  const state = String(wallConnector.state || '').toLowerCase()
  return state === 'charging' || (typeof wallConnector.powerKw === 'number' && wallConnector.powerKw > 0.05)
}

function applyWallConnectorCharging(vehicles, wallConnector) {
  if (!wallConnectorIsCharging(wallConnector)) return vehicles
  const connectedName = String(wallConnector.vehicle || '').trim()
  if (!connectedName || connectedName === 'Vehicle connected' || looksLikeVin(connectedName)) return vehicles
  return vehicles.map((vehicle) => {
    if (vehicle.name !== connectedName) return vehicle
    return {
      ...vehicle,
      chargingState: 'charging',
      pluggedIn: true,
      canToggleCharge:
        vehicle.available !== false &&
        vehicle.chargePercent !== null &&
        vehicle.chargeLimitPercent !== null &&
        vehicle.chargePercent < vehicle.chargeLimitPercent,
    }
  })
}

function readVehiclePayloads(snapshot) {
  const teslaDevices = snapshot.devices.filter((device) => String(device.manufacturer || '').toLowerCase() === 'tesla')
  const vehicles = []

  for (const device of teslaDevices) {
    const model = String(device.model || '')
    if (model !== 'Model 3' && model !== 'Model Y') continue
    const prefix = vehiclePrefix(snapshot, device)
    if (!prefix) continue
    vehicles.push(readVehicle(snapshot.byId, device, prefix, model))
  }

  if (vehicles.length === 0) {
    for (const [model, hint] of [
      ['Model 3', 'blue_moon'],
      ['Model Y', 'spacey'],
    ]) {
      const battery = findEntityId(snapshot.byId, (id) => id.includes(hint) && id.endsWith('_battery_level'))
      if (!battery) continue
      const prefix = battery.replace(/^sensor\./, '').replace(/_battery_level$/, '')
      vehicles.push(
        readVehicle(
          snapshot.byId,
          { name_by_user: null, name: hint === 'blue_moon' ? 'Blue Moon' : 'SpaceY' },
          prefix,
          model,
        ),
      )
    }
  }

  return vehicles.sort((a, b) => vehicleSort(a.model) - vehicleSort(b.model))
}

function vehiclePrefix(snapshot, device) {
  const registryMatch = snapshot.entities.find((entry) => {
    const entityId = String(entry.entity_id || '')
    return (
      entry.device_id === device.id &&
      entityId.endsWith('_battery_level') &&
      !entityId.includes('usable_battery_level') &&
      !entry.disabled_by &&
      snapshot.byId[entityId]
    )
  })
  if (registryMatch?.entity_id) {
    return String(registryMatch.entity_id).replace(/^sensor\./, '').replace(/_battery_level$/, '')
  }
  const slug = slugify(device.name_by_user || device.name || '')
  if (!slug) return null
  const match = Object.keys(snapshot.byId).find(
    (id) => id.includes(slug) && id.endsWith('_battery_level') && !id.includes('usable_battery_level'),
  )
  return match ? match.replace(/^sensor\./, '').replace(/_battery_level$/, '') : null
}

function readVehicle(byId, device, prefix, model) {
  const battery = byId[`sensor.${prefix}_battery_level`]
  const range = byId[`sensor.${prefix}_battery_range`]
  const charging = byId[`sensor.${prefix}_charging`]
  const chargeLimit = byId[`number.${prefix}_charge_limit`]
  const location = byId[`device_tracker.${prefix}_location`]
  const climate = byId[`climate.${prefix}_climate`]
  const inside = byId[`sensor.${prefix}_inside_temperature`]
  const wake = byId[`button.${prefix}_wake`]
  const chargeSwitch = byId[`switch.${prefix}_charge`]
  const chargeCable = byId[`binary_sensor.${prefix}_charge_cable`]
  const frunk = byId[`cover.${prefix}_frunk`]
  const trunk = byId[`cover.${prefix}_trunk`]
  const lock = byId[`lock.${prefix}_lock`]
  const homelink = byId[`button.${prefix}_homelink`]
  const timeToFull = byId[`sensor.${prefix}_time_to_full_charge`]
  const chargeTime = readChargeTime(timeToFull)
  const available = [battery, range, charging, location].some((entity) => usableState(entity))
  const canWake = Boolean(wake) && wake.state !== 'unavailable'
  const climateState = usableState(climate)
  const climateOn = climateState === null ? null : climateState !== 'off'
  const canControlClimate = Boolean(climate) && climate.state !== 'unavailable'
  const chargeLimitMin = Number(chargeLimit?.attributes?.min)
  const chargeLimitMax = Number(chargeLimit?.attributes?.max)
  const chargeLimitStep = Number(chargeLimit?.attributes?.step)
  const insideTempF =
    temperatureF(inside) ??
    (typeof climate?.attributes?.current_temperature === 'number'
      ? toFahrenheitOrNull(climate.attributes.current_temperature, climate.attributes.temperature_unit || '°F')
      : null)

  return {
    id: `vehicle.${prefix}`,
    name: device.name_by_user || device.name || model,
    model,
    chargePercent: percentOrNull(battery),
    rangeMiles: distanceMiles(range),
    chargingState: usableState(charging),
    chargeLimitPercent: percentOrNull(chargeLimit),
    chargeLimitMin: Number.isFinite(chargeLimitMin) ? chargeLimitMin : 50,
    chargeLimitMax: Number.isFinite(chargeLimitMax) ? chargeLimitMax : 100,
    chargeLimitStep: Number.isFinite(chargeLimitStep) ? chargeLimitStep : 1,
    location: formatLocation(usableState(location)),
    climateOn,
    insideTempF,
    available,
    canWake,
    canControlClimate,
    pluggedIn: vehiclePluggedIn({ chargingState: usableState(charging) }, chargeCable),
    canToggleCharge: vehicleCanToggleCharge(
      {
        available,
        chargingState: usableState(charging),
        chargePercent: percentOrNull(battery),
        chargeLimitPercent: percentOrNull(chargeLimit),
      },
      chargeSwitch,
      chargeCable,
    ),
    frunkState: usableState(frunk),
    trunkState: usableState(trunk),
    lockState: usableState(lock),
    canOpenFrunk: Boolean(frunk) && frunk.state !== 'unavailable',
    canControlTrunk: Boolean(trunk) && trunk.state !== 'unavailable',
    canControlLock: Boolean(lock) && lock.state !== 'unavailable',
    canHomelink: Boolean(homelink) && homelink.state !== 'unavailable',
    chargeTimeToFullAt: chargeTime.at,
    chargeTimeRemainingMinutes: chargeTime.remainingMinutes,
  }
}

function readChargeTime(entity) {
  const state = usableState(entity)
  if (!state) return { at: null, remainingMinutes: null }
  const at = Date.parse(state)
  if (!Number.isFinite(at) || at <= Date.now()) return { at: null, remainingMinutes: null }
  return {
    at: new Date(at).toISOString(),
    remainingMinutes: Math.max(1, Math.round((at - Date.now()) / 60_000)),
  }
}

const ENERGY_TIME_ZONE = 'America/Los_Angeles'
const ENERGY_HISTORY_TTL_MS = 60_000
const ENERGY_HISTORY_LOOKBACK_DAYS = [5, 4, 3, 2, 1]
let energyHistoryCache = { at: 0, key: '', history: [] }

async function loadEnergyPeriods(byId, daySummary, wallConnector) {
  const produced = firstState(byId, [
    'sensor.summit_station_solar_generated',
    findEntityId(byId, (id) => /solar_generated$/.test(id)),
  ])
  const used = firstState(byId, [
    'sensor.summit_station_home_usage',
    findEntityId(byId, (id) => /home_usage$/.test(id) || /load_energy$/.test(id)),
  ])
  const exported = firstState(byId, [
    'sensor.summit_station_grid_exported',
    findEntityId(byId, (id) => /grid_exported$/.test(id)),
  ])
  const imported = firstState(byId, [
    'sensor.summit_station_grid_imported',
    findEntityId(byId, (id) => /grid_imported$/.test(id)),
  ])
  const wall = firstState(byId, [
    'sensor.garage_tesla_wall_connector_energy',
    findEntityId(byId, (id, entity) => /wall_connector_energy$/.test(id) && /lifetime/i.test(friendlyName(entity))),
  ])

  const entityIds = [produced, used, exported, imported, wall]
    .map((entity) => entity?.entity_id)
    .filter(Boolean)
  const history = entityIds.length ? await loadEnergyHistory(entityIds) : []
  const seriesById = historySeriesById(history)
  const todayStamp = zonedDateStamp(new Date(), ENERGY_TIME_ZONE)
  const producedDays = dailyResetTotals(seriesById[produced?.entity_id] || [], todayStamp, energyKwh(produced))
  const usedDays = dailyResetTotals(seriesById[used?.entity_id] || [], todayStamp, energyKwh(used))
  const exportedDays = dailyResetTotals(seriesById[exported?.entity_id] || [], todayStamp, energyKwh(exported))
  const importedDays = dailyResetTotals(seriesById[imported?.entity_id] || [], todayStamp, energyKwh(imported))
  const wallPoints = seriesById[wall?.entity_id] || []
  const recordedDays = uniqueSortedDays([
    ...producedDays.days,
    ...usedDays.days,
    ...exportedDays.days,
    ...importedDays.days,
  ])

  return {
    day: buildPeriodTotals({
      period: 'day',
      todayStamp,
      recordedDays,
      producedDays,
      usedDays,
      exportedDays,
      importedDays,
      wallKwh: wallConnector?.dailyKwh ?? null,
      daySummary,
    }),
    month: buildPeriodTotals({
      period: 'month',
      todayStamp,
      recordedDays,
      producedDays,
      usedDays,
      exportedDays,
      importedDays,
      wallKwh: wallPeriodKwh(wallPoints, wallConnector?.lifetimeKwh ?? null, monthStartStamp(todayStamp), false),
    }),
    year: buildPeriodTotals({
      period: 'year',
      todayStamp,
      recordedDays,
      producedDays,
      usedDays,
      exportedDays,
      importedDays,
      wallKwh: wallPeriodKwh(wallPoints, wallConnector?.lifetimeKwh ?? null, yearStartStamp(todayStamp), false),
    }),
    total: buildPeriodTotals({
      period: 'total',
      todayStamp,
      recordedDays,
      producedDays,
      usedDays,
      exportedDays,
      importedDays,
      wallKwh: wallConnector?.lifetimeKwh ?? null,
    }),
  }
}

function buildPeriodTotals({
  period,
  todayStamp,
  recordedDays,
  producedDays,
  usedDays,
  exportedDays,
  importedDays,
  wallKwh,
  daySummary,
}) {
  const producedKwh = period === 'day' ? (daySummary?.producedKwh ?? producedDays.today) : sumPeriodDays(producedDays.byDay, period, todayStamp)
  const usedKwh = period === 'day' ? (daySummary?.usedKwh ?? usedDays.today) : sumPeriodDays(usedDays.byDay, period, todayStamp)
  const exportedKwh = period === 'day' ? (daySummary?.exportedKwh ?? exportedDays.today) : sumPeriodDays(exportedDays.byDay, period, todayStamp)
  const importedKwh = period === 'day' ? (daySummary?.importedKwh ?? importedDays.today) : sumPeriodDays(importedDays.byDay, period, todayStamp)
  const coverage = periodCoverage(period, recordedDays, todayStamp, wallKwh)
  return {
    producedKwh,
    usedKwh,
    exportedKwh,
    importedKwh,
    wallKwh,
    energyOffsetPercent: energyOffsetPercent(producedKwh, usedKwh),
    coverage,
  }
}

function periodCoverage(period, recordedDays, todayStamp, wallKwh) {
  const days = recordedDays.filter((day) => dayInPeriod(day, period, todayStamp))
  const daysAvailable = days.length
  const daysExpected = expectedPeriodDays(period, todayStamp)
  const from = days[0] || null
  const to = days.at(-1) || null
  const partial =
    period === 'day'
      ? daysAvailable === 0 && wallKwh === null
      : period === 'total'
        ? daysAvailable > 0
        : daysExpected === null
          ? daysAvailable === 0
          : daysAvailable < daysExpected
  let note = null
  if (period === 'total' && from && to) {
    note = `Inverter totals use recorded history from ${from} to ${to} (${daysAvailable} day${daysAvailable === 1 ? '' : 's'}). Wall connector total uses the lifetime energy sensor.`
  } else if (partial && from && to) {
    const expectedText = daysExpected === null ? 'the full recorded lifetime' : `${daysExpected} days`
    note = `History is limited: showing ${daysAvailable} recorded day${daysAvailable === 1 ? '' : 's'} (${from} to ${to}) of ${expectedText}.`
  } else if (partial) {
    note = 'History is limited: no recorded daily totals are available for this period.'
  }
  return { partial, daysAvailable, daysExpected, from, to, note }
}

function expectedPeriodDays(period, todayStamp) {
  if (period === 'day') return 1
  if (period === 'month') return Number(todayStamp.slice(8, 10))
  if (period === 'year') return dayOfYear(todayStamp)
  return null
}

function dailyResetTotals(points, todayStamp, currentValue) {
  const byDay = {}
  for (const point of points) {
    if (point.value === null) continue
    byDay[point.day] = point.value
  }
  if (currentValue !== null) byDay[todayStamp] = currentValue
  return {
    byDay,
    days: Object.keys(byDay).sort(),
    today: byDay[todayStamp] ?? null,
  }
}

function sumPeriodDays(byDay, period, todayStamp) {
  let sum = 0
  let count = 0
  for (const [day, value] of Object.entries(byDay)) {
    if (!dayInPeriod(day, period, todayStamp) || !Number.isFinite(value)) continue
    sum += value
    count += 1
  }
  return count > 0 ? sum : null
}

function dayInPeriod(day, period, todayStamp) {
  if (period === 'day') return day === todayStamp
  if (period === 'month') return day.slice(0, 7) === todayStamp.slice(0, 7)
  if (period === 'year') return day.slice(0, 4) === todayStamp.slice(0, 4)
  return true
}

function wallPeriodKwh(points, lifetimeKwh, startStamp, completeIfLifetime) {
  if (completeIfLifetime && lifetimeKwh !== null) return lifetimeKwh
  if (lifetimeKwh === null) return null
  const startMs = zonedStartMs(startStamp, ENERGY_TIME_ZONE)
  let baseline = null
  let firstAfter = null
  for (const point of points) {
    if (point.value === null) continue
    if (point.t <= startMs) baseline = point.value
    else if (firstAfter === null) firstAfter = point.value
  }
  const startValue = baseline ?? firstAfter
  if (startValue === null) return null
  const delta = lifetimeKwh - startValue
  return delta >= 0 ? delta : null
}

async function loadEnergyHistory(entityIds) {
  const key = entityIds.slice().sort().join(',')
  if (energyHistoryCache.key === key && Date.now() - energyHistoryCache.at < ENERGY_HISTORY_TTL_MS) {
    return energyHistoryCache.history
  }

  const end = new Date()
  for (const days of ENERGY_HISTORY_LOOKBACK_DAYS) {
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000)
    const path =
      `/api/history/period/${encodeURIComponent(start.toISOString())}` +
      `?filter_entity_id=${entityIds.map((entityId) => encodeURIComponent(entityId)).join(',')}` +
      `&end_time=${encodeURIComponent(end.toISOString())}` +
      `&minimal_response&no_attributes`
    try {
      const history = await haGetJson(path, 20000)
      if (Array.isArray(history) && history.some((series) => Array.isArray(series) && series.length > 0)) {
        energyHistoryCache = { at: Date.now(), key, history }
        return history
      }
    } catch {
      // Try a shorter window when Home Assistant rejects or times out a lookback.
    }
  }

  energyHistoryCache = { at: Date.now(), key, history: [] }
  return []
}

function historySeriesById(history) {
  const byId = {}
  if (!Array.isArray(history)) return byId
  for (const series of history) {
    if (!Array.isArray(series) || series.length === 0) continue
    const entityId = series.find((point) => point?.entity_id)?.entity_id
    if (!entityId) continue
    byId[entityId] = series
      .map((point) => {
        const stamp = Date.parse(point.last_changed || point.last_updated || '')
        return {
          t: stamp,
          day: Number.isFinite(stamp) ? zonedDateStamp(new Date(stamp), ENERGY_TIME_ZONE) : null,
          value: energyKwh(point),
        }
      })
      .filter((point) => point.day && Number.isFinite(point.t))
  }
  return byId
}

function uniqueSortedDays(days) {
  return [...new Set(days.filter(Boolean))].sort()
}

function monthStartStamp(todayStamp) {
  return `${todayStamp.slice(0, 7)}-01`
}

function yearStartStamp(todayStamp) {
  return `${todayStamp.slice(0, 4)}-01-01`
}

function dayOfYear(stamp) {
  const [year, month, day] = stamp.split('-').map(Number)
  const start = Date.UTC(year, 0, 1)
  const current = Date.UTC(year, month - 1, day)
  return Math.round((current - start) / 86_400_000) + 1
}

function zonedDateStamp(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function zonedStartMs(stamp, timeZone) {
  const utcGuess = Date.parse(`${stamp}T00:00:00Z`)
  const shown = zonedDateStamp(new Date(utcGuess), timeZone)
  const shownHour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(utcGuess)),
  )
  const dayDelta = shown === stamp ? 0 : shown > stamp ? -1 : 1
  return utcGuess + dayDelta * 86_400_000 - shownHour * 3_600_000
}

async function deriveDailyFromLifetime(entityId, lifetimeKwh) {
  if (lifetimeKwh === null) return null
  try {
    const midnight = startOfDay(new Date())
    const lookback = new Date(midnight.getTime() - 6 * 60 * 60 * 1000)
    const path = `/api/history/period/${encodeURIComponent(lookback.toISOString())}?filter_entity_id=${encodeURIComponent(entityId)}&end_time=${encodeURIComponent(midnight.toISOString())}&minimal_response&no_attributes`
    const history = await haGetJson(path)
    const series = Array.isArray(history) ? history[0] : null
    if (!Array.isArray(series) || series.length === 0) return null
    let midnightValue = null
    for (const point of series) {
      const value = energyKwh(point)
      if (value !== null) midnightValue = value
    }
    if (midnightValue === null) return null
    const daily = lifetimeKwh - midnightValue
    return daily >= 0 ? daily : lifetimeKwh
  } catch {
    return null
  }
}

async function loadHaSnapshot() {
  const [states, registries] = await Promise.all([haGetJson('/api/states'), loadHaRegistries()])
  if (!Array.isArray(states)) {
    throw new Error('Home Assistant states unavailable')
  }
  const byId = {}
  for (const state of states) {
    if (state?.entity_id) byId[state.entity_id] = state
  }
  return { states, byId, ...registries }
}

async function loadHaRegistries() {
  if (Date.now() - registryCache.at < REGISTRY_TTL_MS && registryCache.entities.length > 0) {
    return registryCache
  }

  try {
    const socket = await openAuthenticatedHaSocket()
    try {
      const [areas, devices, entities] = await Promise.all([
        haWsCommand(socket, 1, 'config/area_registry/list'),
        haWsCommand(socket, 2, 'config/device_registry/list'),
        haWsCommand(socket, 3, 'config/entity_registry/list'),
      ])
      registryCache = {
        at: Date.now(),
        areas: Array.isArray(areas) ? areas : [],
        devices: Array.isArray(devices) ? devices : [],
        entities: Array.isArray(entities) ? entities : [],
      }
    } finally {
      socket.removeAllListeners()
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close()
    }
  } catch {
    if (registryCache.entities.length === 0) {
      registryCache = { at: Date.now(), areas: [], devices: [], entities: [] }
    }
  }

  return registryCache
}

function haWsCommand(socket, id, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.removeListener('message', onMessage)
      reject(new Error('Home Assistant websocket timed out'))
    }, 8000)

    function onMessage(raw) {
      const message = parseJson(raw)
      if (!message || message.id !== id || message.type !== 'result') return
      clearTimeout(timer)
      socket.removeListener('message', onMessage)
      if (message.success) resolve(message.result)
      else reject(new Error(message.error?.message || 'Home Assistant websocket request failed'))
    }

    socket.on('message', onMessage)
    socket.send(JSON.stringify({ id, type }))
  })
}

function discoverLiveDevices(snapshot) {
  const registryById = new Map(snapshot.entities.map((entry) => [entry.entity_id, entry]))
  const deviceById = new Map(snapshot.devices.map((entry) => [entry.id, entry]))
  const areaById = new Map(snapshot.areas.map((entry) => [entry.area_id, entry]))
  const switchIds = snapshot.states
    .map((state) => String(state.entity_id || ''))
    .filter((entityId) => entityId.startsWith('switch.'))

  const devices = []
  for (const state of snapshot.states) {
    const entityId = String(state.entity_id || '')
    const domain = entityId.split('.')[0]
    if (domain !== 'light' && domain !== 'switch') continue
    if (!ENTITY_ID_RE.test(entityId)) continue

    const registry = registryById.get(entityId)
    if (registry?.disabled_by || registry?.hidden_by) continue
    if (registry?.entity_category === 'config' || registry?.entity_category === 'diagnostic') continue
    if (String(registry?.platform || '') === 'tesla_fleet') continue
    if (isIgnoredControl(entityId, friendlyName(state))) continue
    if (domain === 'switch' && isParentOutlet(entityId, switchIds, registryById)) continue

    const device = registry?.device_id ? deviceById.get(registry.device_id) : null
    const areaId = registry?.area_id || device?.area_id || inferAreaId(entityId, areaById)
    const area = areaId ? areaById.get(areaId) : null
    const name = friendlyName(state) || entityId
    const supportsBrightness = domain === 'light' && lightSupportsBrightness(state)
    devices.push({
      id: entityId,
      name,
      kind: deviceKind(domain, entityId, name),
      room: areaId || 'home',
      roomName: area?.name || titleCase(areaId || 'Home'),
      state: state.state === 'on' ? 'on' : 'off',
      brightness: supportsBrightness ? brightnessPercent(state) : null,
      supportsBrightness,
    })
  }

  devices.sort(
    (a, b) => roomOrder(a.room) - roomOrder(b.room) || a.roomName.localeCompare(b.roomName) || a.name.localeCompare(b.name),
  )
  return devices
}

function isIgnoredControl(entityId, name) {
  const haystack = `${entityId} ${name}`.toLowerCase()
  return (
    haystack.includes('_led') ||
    haystack.endsWith(' led') ||
    haystack.includes('motion sensor') ||
    haystack.includes('sentry') ||
    haystack.includes('defrost')
  )
}

function isParentOutlet(entityId, switchIds, registryById) {
  const registry = registryById.get(entityId)
  return switchIds.some((otherId) => {
    if (otherId === entityId || !otherId.startsWith(`${entityId}_`)) return false
    const other = registryById.get(otherId)
    if (other?.entity_category === 'config' || other?.entity_category === 'diagnostic') return false
    if (registry?.device_id && other?.device_id && registry.device_id !== other.device_id) return false
    return true
  })
}

function inferAreaId(entityId, areaById) {
  const objectId = entityId.split('.')[1] || ''
  for (const areaId of areaById.keys()) {
    if (objectId === areaId || objectId.startsWith(`${areaId}_`)) return areaId
  }
  return null
}

function deviceKind(domain, entityId, name) {
  if (domain === 'light') return 'light'
  const haystack = `${entityId} ${name}`.toLowerCase()
  if (/plug|outlet|strip|socket|lamp|dewalt|ego|charging wall/.test(haystack)) return 'plug'
  if (/\blight/.test(haystack)) return 'light'
  return 'switch'
}

function lightSupportsBrightness(state) {
  const modes = state.attributes?.supported_color_modes
  if (Array.isArray(modes) && modes.some((mode) => mode && mode !== 'onoff')) return true
  return typeof state.attributes?.brightness === 'number'
}

function brightnessPercent(state) {
  const brightness = Number(state.attributes?.brightness)
  if (!Number.isFinite(brightness)) return state.state === 'on' ? 100 : 0
  return Math.max(0, Math.min(100, Math.round((brightness / 255) * 100)))
}

const ROOM_ORDER = [
  'living_room',
  'dining_room',
  'kitchen',
  'office',
  'hallway',
  'garage',
  'bedroom',
  'stairway',
  'patio',
  'laundry_room',
  'basement',
]

function layoutRooms(devices, areas) {
  const used = []
  const seen = new Set()
  for (const device of devices) {
    if (seen.has(device.room)) continue
    seen.add(device.room)
    const area = areas.find((entry) => entry.area_id === device.room)
    used.push({ id: device.room, name: device.roomName || area?.name || titleCase(device.room) })
  }
  used.sort((a, b) => roomOrder(a.id) - roomOrder(b.id) || a.name.localeCompare(b.name))
  if (used.length === 0) return []

  const columns = used.length <= 2 ? used.length : used.length <= 6 ? 3 : 4
  const rows = Math.ceil(used.length / columns)
  const gap = 2
  const width = (96 - gap * (columns - 1)) / columns
  const height = (92 - gap * (rows - 1)) / rows

  return used.map((room, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    return {
      id: room.id,
      name: room.name,
      x: 2 + col * (width + gap),
      y: 4 + row * (height + gap),
      w: width,
      h: height,
    }
  })
}

function placeDevices(devices, rooms) {
  const roomById = new Map(rooms.map((room) => [room.id, room]))
  const grouped = new Map()
  for (const device of devices) {
    const list = grouped.get(device.room) || []
    list.push(device)
    grouped.set(device.room, list)
  }

  return devices.map((device) => {
    const room = roomById.get(device.room)
    const roomDevices = grouped.get(device.room) || [device]
    const index = roomDevices.findIndex((entry) => entry.id === device.id)
    const count = roomDevices.length
    const cols = Math.min(3, Math.max(1, count))
    const col = index % cols
    const row = Math.floor(index / cols)
    const rows = Math.ceil(count / cols)
    const x = room ? room.x + ((col + 1) * room.w) / (cols + 1) : 50
    const y = room ? room.y + 8 + ((row + 1) * Math.max(8, room.h - 10)) / (rows + 1) : 50
    const { roomName, ...rest } = device
    return { ...rest, x, y }
  })
}

function firstState(byId, candidates) {
  for (const candidate of candidates) {
    if (!candidate) continue
    const state = byId[candidate]
    if (state) return state
  }
  return null
}

function findEntityId(byId, predicate) {
  return Object.keys(byId).find((id) => predicate(id, byId[id])) || null
}

function friendlyName(entity) {
  return String(entity?.attributes?.friendly_name || entity?.entity_id || '')
}

function usableState(entity) {
  const state = entity?.state
  if (typeof state !== 'string' || state.length === 0) return null
  if (state === 'unknown' || state === 'unavailable') return null
  return state
}

function numericState(entity) {
  if (!entity) return null
  return numberOrNull(entity.state)
}

function powerKw(entity) {
  const value = numericState(entity)
  if (value === null) return null
  const unit = String(entity.attributes?.unit_of_measurement || 'kW').toLowerCase()
  if (unit === 'w') return value / 1000
  return value
}

function energyKwh(entity) {
  const value = numericState(entity)
  if (value === null) return null
  const unit = String(entity.attributes?.unit_of_measurement || 'kWh').toLowerCase()
  if (unit === 'wh') return value / 1000
  if (unit === 'mwh') return value * 1000
  return value
}

function percentOrNull(entity) {
  return numericState(entity)
}

function distanceMiles(entity) {
  const value = numericState(entity)
  if (value === null) return null
  const unit = String(entity.attributes?.unit_of_measurement || 'mi').toLowerCase()
  if (unit.includes('km')) return value * 0.621371
  return value
}

function temperatureF(entity) {
  const value = numericState(entity)
  if (value === null) return null
  return toFahrenheitOrNull(value, entity.attributes?.unit_of_measurement || '°F')
}

function formatLocation(state) {
  if (!state) return null
  if (state === 'home') return 'Home'
  if (state === 'not_home') return 'Away'
  return titleCase(state.replace(/_/g, ' '))
}

function vehicleSort(model) {
  if (model === 'Model 3') return 0
  if (model === 'Model Y') return 1
  return 2
}

function roomOrder(roomId) {
  const index = ROOM_ORDER.indexOf(roomId)
  return index === -1 ? ROOM_ORDER.length : index
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

function titleCase(value) {
  return String(value || '')
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ')
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForDeviceState(deviceId, expectedState) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await wait(250)
    try {
      const state = await haGetJson(`/api/states/${encodeURIComponent(deviceId)}`)
      if (state?.state === expectedState) return
    } catch {
      // Keep polling briefly; the follow-up payload load still reports the latest state.
    }
  }
}

async function loadClimatePayload() {
  if (DEMO_MODE) return demoClimatePayload()

  const entity = await discoverClimateEntity()
  if (!entity) {
    return {
      ...demoClimatePayload(),
      demo: false,
      available: false,
      entityId: null,
    }
  }

  const [temperature, humidity, occupancy, schedule] = await Promise.all([
    haGetJson(`/api/states/${encodeURIComponent(CLIMATE_TEMP_SENSOR)}`).catch(() => null),
    haGetJson(`/api/states/${encodeURIComponent(CLIMATE_HUMIDITY_SENSOR)}`).catch(() => null),
    haGetJson(`/api/states/${encodeURIComponent(CLIMATE_OCCUPANCY_SENSOR)}`).catch(() => null),
    loadClimateSchedule(entity),
  ])

  return climateFromEntity(entity, { temperature, humidity, occupancy, schedule, demo: false })
}

async function discoverClimateEntity() {
  const preferred = await haGetJson(`/api/states/${encodeURIComponent(PREFERRED_CLIMATE_ENTITY)}`)
  if (preferred?.entity_id && isHomeThermostat(preferred)) return preferred

  const states = await haGetJson('/api/states')
  if (!Array.isArray(states)) return null
  return states.find((entity) => isHomeThermostat(entity)) || null
}

function isHomeThermostat(entity) {
  const entityId = String(entity?.entity_id || '')
  if (!entityId.startsWith('climate.') || !ENTITY_ID_RE.test(entityId)) return false
  const haystack = `${entityId} ${friendlyName(entity)}`.toLowerCase()
  if (haystack.includes('fireplace') || haystack.includes('tesla') || haystack.includes('model_3') || haystack.includes('model_y')) {
    return false
  }
  return entityId === PREFERRED_CLIMATE_ENTITY || haystack.includes('thermostat') || haystack.includes('ecobee')
}

function climateFromEntity(entity, extras) {
  const unit = String(entity.attributes?.temperature_unit || '°F')
  const currentFromClimate = toFahrenheitOrNull(entity.attributes?.current_temperature, unit)
  const currentFromSensor = extras.temperature ? temperatureF(extras.temperature) : null
  const humidityFromClimate = numberOrNull(entity.attributes?.current_humidity)
  const humidityFromSensor = extras.humidity ? numericState(extras.humidity) : null
  const occupied =
    extras.occupancy && usableState(extras.occupancy) !== null ? extras.occupancy.state === 'on' : null

  return {
    demo: Boolean(extras.demo),
    available: true,
    entityId: entity.entity_id,
    name: friendlyName(entity) || 'Thermostat',
    hvacMode: entity.state || null,
    hvacAction: stringOrNull(entity.attributes?.hvac_action),
    currentTemperatureF: currentFromClimate ?? currentFromSensor,
    targetTemperatureF: toFahrenheitOrNull(entity.attributes?.temperature, unit),
    targetTempLowF: climateRangeTemp(entity.attributes?.target_temp_low, unit),
    targetTempHighF: climateRangeTemp(entity.attributes?.target_temp_high, unit),
    humidity: humidityFromClimate ?? humidityFromSensor,
    presetMode: stringOrNull(entity.attributes?.preset_mode),
    presetModes: Array.isArray(entity.attributes?.preset_modes)
      ? entity.attributes.preset_modes.map((mode) => String(mode))
      : [],
    hvacModes: Array.isArray(entity.attributes?.hvac_modes)
      ? entity.attributes.hvac_modes.map((mode) => String(mode))
      : [],
    fanMode: stringOrNull(entity.attributes?.fan_mode),
    fanModes: Array.isArray(entity.attributes?.fan_modes)
      ? entity.attributes.fan_modes.map((mode) => String(mode))
      : [],
    fanRunning: String(entity.attributes?.fan || '').toLowerCase() === 'on',
    equipmentRunning: String(entity.attributes?.equipment_running || ''),
    climateMode: stringOrNull(entity.attributes?.climate_mode),
    occupied,
    minTemp: Math.ceil(toFahrenheitOrNull(entity.attributes?.min_temp, unit) ?? 45),
    maxTemp: Math.floor(toFahrenheitOrNull(entity.attributes?.max_temp, unit) ?? 95),
    step: 1,
    scheduleAvailable: Boolean(extras.schedule?.available),
    scheduleNote: extras.schedule?.note ?? null,
    schedule: Array.isArray(extras.schedule?.periods) ? extras.schedule.periods : [],
  }
}

async function loadClimateSchedule(entity) {
  const fromClimate = scheduleFromUnknown(entity?.attributes)
  if (fromClimate.length > 0) {
    return { available: true, note: null, periods: fromClimate, source: 'climate-attributes' }
  }

  try {
    const states = await haGetJson('/api/states')
    if (Array.isArray(states)) {
      for (const state of states) {
        const entityId = String(state?.entity_id || '')
        const haystack = `${entityId} ${friendlyName(state)}`.toLowerCase()
        if (!haystack.includes('thermostat') && !haystack.includes('ecobee')) continue
        if (entityId === entity?.entity_id) continue
        const periods = scheduleFromUnknown(state?.attributes)
        if (periods.length > 0) {
          return { available: true, note: null, periods, source: entityId }
        }
      }

      const scheduleEntities = states.filter((state) => String(state?.entity_id || '').startsWith('schedule.'))
      for (const scheduleEntity of scheduleEntities) {
        const haystack = `${scheduleEntity.entity_id} ${friendlyName(scheduleEntity)}`.toLowerCase()
        if (!haystack.includes('thermostat') && !haystack.includes('ecobee') && !haystack.includes('climate')) continue
        const fetched = await fetchHaSchedule(scheduleEntity.entity_id)
        if (fetched.length > 0) {
          return { available: true, note: null, periods: fetched, source: scheduleEntity.entity_id }
        }
      }
    }
  } catch {
    // Fall through to the unavailable note when related entities cannot be read.
  }

  return {
    available: false,
    note: "Today's schedule is not exposed by Home Assistant.",
    periods: [],
    source: null,
  }
}

function scheduleFromUnknown(value) {
  if (!value || typeof value !== 'object') return []
  const candidates = [value.schedule, value.program, value.today, value.climates, value.events]
  for (const candidate of candidates) {
    const periods = normalizeSchedulePeriods(candidate)
    if (periods.length > 0) return periods
  }
  return []
}

function normalizeSchedulePeriods(candidate) {
  if (!candidate) return []
  if (Array.isArray(candidate)) {
    return candidate
      .map((entry) => normalizeSchedulePeriod(entry))
      .filter(Boolean)
  }
  if (typeof candidate === 'object') {
    const weekday = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()]
    return normalizeSchedulePeriods(candidate[weekday] || candidate.today || candidate.schedule)
  }
  return []
}

function normalizeSchedulePeriod(entry) {
  if (!entry || typeof entry !== 'object') return null
  const start = entry.start || entry.time || entry.start_time || entry.from
  const climate = entry.climate || entry.name || entry.preset || entry.climate_mode
  const heat = entry.heatF ?? entry.heat ?? entry.temperature ?? entry.heat_temp
  if (!start && !climate) return null
  return {
    start: start ? String(start) : null,
    climate: climate ? String(climate) : null,
    heatF: numberOrNull(heat),
  }
}

async function fetchHaSchedule(entityId) {
  try {
    const response = await fetch(`${HA_URL}/api/services/schedule/get_schedule?return_response`, {
      method: 'POST',
      headers: haHeaders(),
      body: JSON.stringify({ entity_id: entityId }),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return []
    const payload = await response.json()
    return normalizeSchedulePeriods(payload?.service_response?.[entityId] || payload?.service_response || payload)
  } catch {
    return []
  }
}

function demoClimatePayload() {
  return {
    demo: true,
    available: true,
    ...DEMO_CLIMATE,
  }
}

async function setClimateTemperature(temperature) {
  if (!Number.isFinite(temperature)) return null

  if (DEMO_MODE) {
    DEMO_CLIMATE.targetTemperatureF = snapClimateTemp(
      temperature,
      DEMO_CLIMATE.minTemp,
      DEMO_CLIMATE.maxTemp,
      DEMO_CLIMATE.step,
    )
    return demoClimatePayload()
  }

  const current = await loadClimatePayload()
  if (!current.available || !current.entityId) return null
  const next = snapClimateTemp(temperature, current.minTemp, current.maxTemp, current.step)
  const data = { entity_id: current.entityId }
  if (current.hvacMode === 'heat_cool' && current.targetTempLowF !== null && current.targetTempHighF !== null) {
    const delta = next - (current.targetTemperatureF ?? current.targetTempLowF)
    data.target_temp_low = snapClimateTemp(current.targetTempLowF + delta, current.minTemp, current.maxTemp, current.step)
    data.target_temp_high = snapClimateTemp(current.targetTempHighF + delta, current.minTemp, current.maxTemp, current.step)
  } else {
    data.temperature = next
  }
  await haCallService('climate', 'set_temperature', data)
  await waitForClimate(current.entityId, (entity) => {
    const unit = String(entity.attributes?.temperature_unit || '°F')
    const value = toFahrenheitOrNull(entity.attributes?.temperature, unit)
    return value !== null && Math.abs(value - next) < 0.05
  })
  return loadClimatePayload()
}

async function setClimatePreset(preset) {
  if (!preset) return null

  if (DEMO_MODE) {
    if (!DEMO_CLIMATE.presetModes.includes(preset)) return null
    DEMO_CLIMATE.presetMode = preset
    return demoClimatePayload()
  }

  const current = await loadClimatePayload()
  if (!current.available || !current.entityId) return null
  if (current.presetModes.length > 0 && !current.presetModes.includes(preset)) return null
  await haCallService('climate', 'set_preset_mode', { entity_id: current.entityId, preset_mode: preset })
  await waitForClimate(current.entityId, (entity) => entity.attributes?.preset_mode === preset)
  return loadClimatePayload()
}

async function setClimateHvacMode(hvacMode) {
  if (!hvacMode) return null

  if (DEMO_MODE) {
    if (!DEMO_CLIMATE.hvacModes.includes(hvacMode)) return null
    DEMO_CLIMATE.hvacMode = hvacMode
    DEMO_CLIMATE.hvacAction = hvacMode === 'off' ? 'off' : 'idle'
    return demoClimatePayload()
  }

  const current = await loadClimatePayload()
  if (!current.available || !current.entityId) return null
  if (current.hvacModes.length > 0 && !current.hvacModes.includes(hvacMode)) return null
  await haCallService('climate', 'set_hvac_mode', { entity_id: current.entityId, hvac_mode: hvacMode })
  await waitForClimate(current.entityId, (entity) => entity.state === hvacMode)
  return loadClimatePayload()
}

async function setClimateFanMode(fanMode) {
  if (!fanMode) return null

  if (DEMO_MODE) {
    if (!DEMO_CLIMATE.fanModes.includes(fanMode)) return null
    DEMO_CLIMATE.fanMode = fanMode
    DEMO_CLIMATE.fanRunning = fanMode === 'on'
    return demoClimatePayload()
  }

  const current = await loadClimatePayload()
  if (!current.available || !current.entityId) return null
  if (current.fanModes.length > 0 && !current.fanModes.includes(fanMode)) return null
  await haCallService('climate', 'set_fan_mode', { entity_id: current.entityId, fan_mode: fanMode })
  await waitForClimate(current.entityId, (entity) => entity.attributes?.fan_mode === fanMode)
  return loadClimatePayload()
}

function climateRangeTemp(value, unit) {
  const converted = toFahrenheitOrNull(value, unit)
  if (converted === null || converted <= 0) return null
  return converted
}

function snapClimateTemp(value, min, max, step) {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1
  const clamped = Math.max(min, Math.min(max, value))
  return Math.round(clamped / safeStep) * safeStep
}

async function waitForClimate(entityId, predicate) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await wait(250)
    try {
      const state = await haGetJson(`/api/states/${encodeURIComponent(entityId)}`)
      if (state && predicate(state)) return
    } catch {
      // Keep polling briefly; the follow-up payload load still reports the latest state.
    }
  }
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

async function loadCalendarPayload({ emptyCalendar, start = null, end = null }) {
  const range = calendarRange(start, end)
  if (DEMO_MODE) {
    return demoCalendarPayload({ empty: emptyCalendar, reason: 'demo-mode', start: range.start, end: range.end })
  }

  try {
    const calendars = await haGetJson('/api/calendars')
    if (!Array.isArray(calendars) || calendars.length === 0) {
      return demoCalendarPayload({
        empty: false,
        reason: 'no-calendar-entities',
        connected: false,
        start: range.start,
        end: range.end,
      })
    }

    const selected = selectCalendars(calendars)
    const events = []

    for (const calendar of selected.entities) {
      const entityId = String(calendar.entity_id || '')
      if (!ENTITY_ID_RE.test(entityId)) continue
      const path = `/api/calendars/${encodeURIComponent(entityId)}?start=${encodeURIComponent(range.start.toISOString())}&end=${encodeURIComponent(range.end.toISOString())}`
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
      start: range.start,
      end: range.end,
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
    precipitation: typeof entry.precipitation === 'number' ? entry.precipitation : null,
    precipitationUnit: String(entity?.attributes?.precipitation_unit || 'in'),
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

function demoCalendarPayload({ empty, reason, connected = false, start = null, end = null }) {
  const range = calendarRange(start, end)
  return {
    demo: true,
    connected,
    source: 'demo',
    reason,
    entities: [{ entityId: 'calendar.demo', name: 'Demo Calendar' }],
    events: empty ? [] : demoCalendarEvents().filter((event) => eventOverlapsRange(event, range.start, range.end)),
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
      precipitation: index % 5 === 4 ? 0.08 : 0,
      precipitationUnit: 'in',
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
      precipitation: conditions[index] === 'rainy' || conditions[index] === 'snowy' ? 0.12 : 0,
      precipitationUnit: 'in',
      humidity: 50,
      windSpeed: 9,
      type: 'daily',
    }
  })
}

function demoCalendarEvents() {
  const now = new Date()
  const tomorrow = new Date(startOfDay(now))
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(9, 0, 0, 0)
  const later = new Date(startOfDay(now))
  later.setDate(later.getDate() + 2)
  later.setHours(18, 30, 0, 0)
  const nextWeek = new Date(startOfDay(now))
  nextWeek.setDate(nextWeek.getDate() + 8)
  nextWeek.setHours(14, 0, 0, 0)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 11, 0, 0, 0)
  return [
    demoEvent('all-day', 'House systems check', startOfDay(now), endOfDay(now), true, 'Summit Station'),
    demoEvent('standup', 'Site standup', addMinutes(now, 75), addMinutes(now, 105), false, 'Office'),
    demoEvent('pickup', 'School pickup', addMinutes(now, 195), addMinutes(now, 225), false, 'North gate'),
    demoEvent('dinner', 'Family dinner', addMinutes(now, 330), addMinutes(now, 390), false, 'Home'),
    demoEvent('tomorrow', 'Morning briefing', tomorrow, addMinutes(tomorrow, 45), false, 'Office'),
    demoEvent('later', 'Neighborhood meeting', later, addMinutes(later, 60), false, 'Clubhouse'),
    demoEvent('next-week', 'Filter replacement', nextWeek, addMinutes(nextWeek, 60), false, 'Utility room'),
    demoEvent('month-end', 'Month-end systems review', monthEnd, addMinutes(monthEnd, 45), false, 'Summit Station'),
  ]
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

function parseCalendarBound(value) {
  if (value == null || value === '') return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date
}

function calendarRange(start, end) {
  if (start && end) return { start, end }
  const now = new Date()
  const rangeStart = start ?? new Date(now.getFullYear(), now.getMonth(), 1)
  const rangeEnd = end ?? new Date(now.getFullYear(), now.getMonth() + 2, 1)
  return { start: rangeStart, end: rangeEnd }
}

function eventOverlapsRange(event, start, end) {
  const eventStart = event.allDay && /^\d{4}-\d{2}-\d{2}$/.test(event.start) ? new Date(`${event.start}T00:00:00`) : new Date(event.start)
  const eventEnd = event.allDay && /^\d{4}-\d{2}-\d{2}$/.test(event.end) ? new Date(`${event.end}T00:00:00`) : new Date(event.end)
  return eventStart.getTime() < end.getTime() && eventEnd.getTime() > start.getTime()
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

async function haGetJson(path, timeoutMs = 8000) {
  const response = await fetch(`${HA_URL}${path}`, {
    headers: haHeaders(),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error('Home Assistant request failed')
  }
  return response.json()
}

async function haCallService(domain, service, data) {
  const response = await fetch(`${HA_URL}/api/services/${encodeURIComponent(domain)}/${encodeURIComponent(service)}`, {
    method: 'POST',
    headers: haHeaders(),
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    throw new Error('Home Assistant service call failed')
  }
  return response.json()
}

function attachAssistVoiceSocket(browserWs) {
  if (DEMO_MODE) {
    failVoice(browserWs, 'demo_mode', 'Grok voice needs Home Assistant connected.')
    return
  }

  let closed = false
  let haWs = null
  let nextHaId = 1
  let runId = null
  let handlerId = null
  let audioEnded = false
  let ttsStarted = false
  const pendingAudio = []
  const waiters = new Map()
  let haQueue = Promise.resolve()

  sendJson(browserWs, {
    type: 'voice.status',
    status: 'connecting',
    message: 'Connecting to Home Assistant Assist…',
  })

  browserWs.on('message', (raw, isBinary) => {
    if (closed) return
    if (isBinary) {
      const chunk = toBuffer(raw)
      if (!chunk.length) return
      if (handlerId == null) {
        pendingAudio.push(chunk)
        return
      }
      if (!audioEnded) forwardAudio(chunk)
      return
    }

    const message = parseJson(raw)
    if (message?.type === 'audio.end') {
      endAudio()
    }
  })

  browserWs.on('close', () => {
    closed = true
    closeHa()
  })

  browserWs.on('error', () => {
    closed = true
    closeHa()
  })

  void startAssistRun()

  async function startAssistRun() {
    const reachable = await pingHomeAssistant()
    if (closed) return
    if (!reachable) {
      failVoice(browserWs, 'ha_unreachable', 'Home Assistant is unreachable. Grok voice needs Assist.')
      closed = true
      return
    }

    try {
      haWs = await openAuthenticatedHaSocket()
    } catch (error) {
      if (closed) return
      const invalid = error instanceof Error && error.message === 'auth_invalid'
      failVoice(
        browserWs,
        invalid ? 'auth_invalid' : 'ha_unreachable',
        invalid
          ? 'Home Assistant rejected the dashboard connection. Grok voice needs Assist.'
          : 'Home Assistant is unreachable. Grok voice needs Assist.',
      )
      closed = true
      return
    }

    if (closed) {
      closeHa()
      return
    }

    haWs.on('message', (raw) => {
      haQueue = haQueue.then(() => handleHaMessage(raw)).catch(() => {})
    })
    haWs.on('close', () => {
      if (closed) return
      failVoice(browserWs, 'ha_unreachable', 'Home Assistant is unreachable. Grok voice needs Assist.')
      closed = true
    })
    haWs.on('error', () => {
      if (closed) return
      failVoice(browserWs, 'ha_unreachable', 'Home Assistant is unreachable. Grok voice needs Assist.')
      closed = true
      closeHa()
    })

    try {
      const listed = await haRequest('assist_pipeline/pipeline/list')
      const pipeline = selectPreferredPipeline(listed)
      if (!pipeline) {
        failVoice(
          browserWs,
          'assist_unavailable',
          'Home Assistant Assist is not available. Grok voice needs a preferred Assist pipeline.',
        )
        closed = true
        closeHa()
        return
      }
      if (!pipeline.stt_engine || !pipeline.tts_engine || !pipeline.conversation_engine) {
        failVoice(
          browserWs,
          'assist_unavailable',
          'The preferred Assist pipeline is missing speech-to-text, conversation, or text-to-speech. Grok voice is not available.',
        )
        closed = true
        closeHa()
        return
      }

      runId = nextHaId++
      haWs.send(
        JSON.stringify({
          id: runId,
          type: 'assist_pipeline/run',
          start_stage: 'stt',
          end_stage: 'tts',
          pipeline: pipeline.id,
          input: { sample_rate: ASSIST_SAMPLE_RATE },
        }),
      )
    } catch {
      if (closed) return
      failVoice(
        browserWs,
        'assist_unavailable',
        'Home Assistant Assist is not available. Grok voice could not start.',
      )
      closed = true
      closeHa()
    }
  }

  async function handleHaMessage(raw) {
    if (closed) return
    const message = parseJson(raw)
    if (!message || typeof message !== 'object') return

    if (typeof message.id === 'number' && waiters.has(message.id) && message.type === 'result') {
      const waiter = waiters.get(message.id)
      waiters.delete(message.id)
      if (message.success) waiter.resolve(message.result)
      else waiter.reject(new Error(message.error?.message || 'Home Assistant request failed'))
      return
    }

    if (message.id !== runId) return

    if (message.type === 'result' && message.success === false) {
      failVoice(
        browserWs,
        'assist_unavailable',
        assistErrorMessage(message.error?.code, message.error?.message),
      )
      closed = true
      closeHa()
      return
    }

    if (message.type !== 'event' || !message.event || typeof message.event !== 'object') return
    const event = message.event
    const data = event.data && typeof event.data === 'object' ? event.data : {}

    if (event.type === 'run-start') {
      const nextHandler = Number(data.runner_data?.stt_binary_handler_id)
      if (!Number.isInteger(nextHandler) || nextHandler < 0 || nextHandler > 255) {
        failVoice(browserWs, 'assist_unavailable', 'Home Assistant Assist did not start a speech session.')
        closed = true
        closeHa()
        return
      }
      handlerId = nextHandler
      sendJson(browserWs, {
        type: 'voice.status',
        status: 'listening',
        message: 'Listening. Speak to Grok.',
      })
      while (pendingAudio.length > 0) {
        forwardAudio(pendingAudio.shift())
      }
      return
    }

    if (event.type === 'stt-vad-end' || event.type === 'stt-end') {
      endAudio()
      if (event.type === 'stt-end') {
        const transcript = typeof data.stt_output?.text === 'string' ? data.stt_output.text : ''
        sendJson(browserWs, {
          type: 'voice.status',
          status: 'thinking',
          message: transcript ? `Heard: ${transcript}` : 'Working on a reply…',
          transcript: transcript || null,
        })
      }
      return
    }

    if (event.type === 'intent-end') {
      const speech = intentSpeech(data.intent_output)
      if (speech) {
        sendJson(browserWs, {
          type: 'voice.reply',
          text: speech,
        })
      }
      return
    }

    if (event.type === 'tts-start') {
      ttsStarted = true
      sendJson(browserWs, {
        type: 'voice.status',
        status: 'speaking',
        message: 'Grok is speaking.',
      })
      return
    }

    if (event.type === 'tts-end') {
      ttsStarted = true
      try {
        const clip = await storeTtsClip(data.tts_output)
        sendJson(browserWs, {
          type: 'voice.status',
          status: 'speaking',
          message: 'Grok is speaking.',
        })
        sendJson(browserWs, {
          type: 'voice.tts',
          url: `/api/voice/tts/${clip.id}`,
          mimeType: clip.mimeType,
        })
      } catch {
        failVoice(browserWs, 'tts_failed', 'Assist could not play the spoken reply.')
        closed = true
        closeHa()
      }
      return
    }

    if (event.type === 'error') {
      failVoice(browserWs, event.data?.code || 'assist_error', assistErrorMessage(data.code, data.message))
      closed = true
      closeHa()
      return
    }

    if (event.type === 'run-end') {
      if (!ttsStarted) {
        sendJson(browserWs, { type: 'voice.status', status: 'ended' })
        if (browserWs.readyState === WebSocket.OPEN) browserWs.close()
      } else {
        sendJson(browserWs, { type: 'voice.status', status: 'ended' })
      }
      closed = true
      closeHa()
    }
  }

  function haRequest(type, extra = {}) {
    return new Promise((resolve, reject) => {
      if (!haWs || haWs.readyState !== WebSocket.OPEN) {
        reject(new Error('Home Assistant socket is closed'))
        return
      }
      const id = nextHaId++
      const timer = setTimeout(() => {
        waiters.delete(id)
        reject(new Error('Home Assistant request timed out'))
      }, 8000)
      waiters.set(id, {
        resolve: (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      haWs.send(JSON.stringify({ id, type, ...extra }))
    })
  }

  function forwardAudio(chunk) {
    if (handlerId == null || !haWs || haWs.readyState !== WebSocket.OPEN || audioEnded) return
    const frame = Buffer.allocUnsafe(chunk.length + 1)
    frame[0] = handlerId
    chunk.copy(frame, 1)
    haWs.send(frame)
  }

  function endAudio() {
    if (audioEnded || handlerId == null || !haWs || haWs.readyState !== WebSocket.OPEN) return
    audioEnded = true
    haWs.send(Buffer.from([handlerId]))
  }

  function closeHa() {
    for (const waiter of waiters.values()) {
      waiter.reject(new Error('Home Assistant socket closed'))
    }
    waiters.clear()
    if (!haWs) return
    haWs.removeAllListeners()
    if (haWs.readyState === WebSocket.OPEN || haWs.readyState === WebSocket.CONNECTING) {
      haWs.close()
    }
    haWs = null
  }
}

function failVoice(browserWs, code, error) {
  sendJson(browserWs, { type: 'voice.error', code, error })
  if (browserWs.readyState === WebSocket.OPEN) browserWs.close()
}

function selectPreferredPipeline(listed) {
  const pipelines = Array.isArray(listed?.pipelines) ? listed.pipelines : []
  if (pipelines.length === 0) return null
  const preferredId = listed?.preferred_pipeline
  return pipelines.find((pipeline) => pipeline?.id === preferredId) || pipelines[0] || null
}

function intentSpeech(intentOutput) {
  const speech = intentOutput?.response?.speech?.plain?.speech
  return typeof speech === 'string' && speech.trim() ? speech.trim() : null
}

function assistErrorMessage(code, fallback) {
  switch (code) {
    case 'stt-provider-missing':
    case 'stt-provider-unsupported-metadata':
    case 'stt-stream-failed':
      return 'Home Assistant speech-to-text is not available. Grok voice could not start.'
    case 'stt-no-text-recognized':
      return 'Assist did not catch any speech. Try again.'
    case 'intent-agent-not-found':
    case 'intent-not-supported':
    case 'intent-failed':
      return 'The Grok conversation agent is not available in Home Assistant Assist.'
    case 'tts-not-supported':
      return 'Home Assistant text-to-speech is not available. Grok voice could not finish.'
    case 'timeout':
      return 'Home Assistant Assist timed out.'
    default:
      return typeof fallback === 'string' && fallback.trim()
        ? fallback.trim()
        : 'Home Assistant Assist could not complete the voice request.'
  }
}

async function storeTtsClip(ttsOutput) {
  const sourceUrl = resolveHaMediaUrl(ttsOutput?.url)
  if (!sourceUrl) {
    throw new Error('Missing TTS URL')
  }

  const response = await fetch(sourceUrl, {
    headers: { Authorization: `Bearer ${HA_TOKEN}` },
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    throw new Error('TTS fetch failed')
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length === 0 || buffer.length > TTS_MAX_BYTES) {
    throw new Error('TTS audio is empty or too large')
  }

  pruneTtsClips()
  const id = randomUUID()
  const mimeType =
    (typeof ttsOutput?.mime_type === 'string' && ttsOutput.mime_type) ||
    response.headers.get('content-type') ||
    'audio/mpeg'
  ttsClips.set(id, {
    buffer,
    mimeType,
    expiresAt: Date.now() + TTS_CLIP_TTL_MS,
  })
  return { id, mimeType }
}

function resolveHaMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) return null
  try {
    const resolved = new URL(rawUrl, `${HA_URL}/`)
    const haOrigin = new URL(HA_URL).origin
    if (resolved.origin !== haOrigin) return null
    if (!resolved.pathname.startsWith('/api/')) return null
    return resolved.toString()
  } catch {
    return null
  }
}

function pruneTtsClips() {
  const now = Date.now()
  for (const [id, clip] of ttsClips) {
    if (clip.expiresAt < now) ttsClips.delete(id)
  }
}

function openAuthenticatedHaSocket() {
  return new Promise((resolve, reject) => {
    let settled = false
    let socket
    try {
      socket = new WebSocket(haWebSocketUrl())
    } catch (error) {
      reject(error)
      return
    }

    const timer = setTimeout(() => {
      finish(new Error('Home Assistant websocket timed out'))
    }, 8000)

    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) {
        socket.removeAllListeners()
        socket.on('error', () => {})
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          try {
            socket.close()
          } catch {
            // Home Assistant may already have closed the socket.
          }
        }
        reject(error)
        return
      }
      resolve(value)
    }

    socket.on('message', (raw) => {
      const message = parseJson(raw)
      if (!message || typeof message !== 'object') return
      if (message.type === 'auth_required') {
        socket.send(JSON.stringify({ type: 'auth', access_token: HA_TOKEN }))
        return
      }
      if (message.type === 'auth_invalid') {
        finish(new Error('auth_invalid'))
        return
      }
      if (message.type === 'auth_ok') {
        socket.removeAllListeners()
        finish(null, socket)
      }
    })

    socket.on('error', () => {
      finish(new Error('Home Assistant websocket failed'))
    })

    socket.on('close', () => {
      finish(new Error('Home Assistant websocket closed'))
    })
  })
}

function toBuffer(raw) {
  if (Buffer.isBuffer(raw)) return raw
  if (raw instanceof ArrayBuffer) return Buffer.from(raw)
  if (ArrayBuffer.isView(raw)) return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  return Buffer.from(raw)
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
        result: demoStatesList(),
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
      try {
        socket.close()
      } catch {
        // Home Assistant may already have closed the socket.
      }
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
    haWs.on('error', () => {})
    if (haWs.readyState === WebSocket.OPEN || haWs.readyState === WebSocket.CONNECTING) {
      try {
        haWs.close()
      } catch {
        // Home Assistant may already have closed the socket.
      }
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

function demoMapEntity(entityId, state, name, attributes = {}) {
  const now = new Date().toISOString()
  return {
    entity_id: entityId,
    state,
    attributes: { friendly_name: name, ...attributes },
    last_changed: now,
    last_updated: now,
  }
}

function demoDeviceState(device) {
  const now = new Date().toISOString()
  return {
    entity_id: device.id,
    state: device.state,
    attributes: {
      friendly_name: device.name,
      brightness: device.brightness,
    },
    last_changed: now,
    last_updated: now,
  }
}

function demoStatesList() {
  return [
    withFreshTimestamps(DEMO_WEATHER),
    ...DEMO_DEVICES.map((device) => demoDeviceState(device)),
    ...DEMO_MAP_ENTITIES.values(),
  ]
}

function demoStateFor(entityId) {
  if (entityId === DEMO_WEATHER.entity_id) return withFreshTimestamps(DEMO_WEATHER)
  const device = DEMO_DEVICES.find((entry) => entry.id === entityId)
  if (device) return demoDeviceState(device)
  return DEMO_MAP_ENTITIES.get(entityId) || null
}

function applyDemoService(domain, service, entityId) {
  if (!entityId.startsWith(`${domain}.`)) return null

  const device = DEMO_DEVICES.find((entry) => entry.id === entityId)
  if (device) {
    if (service === 'toggle' || (service === 'turn_on' && device.state !== 'on') || (service === 'turn_off' && device.state !== 'off')) {
      toggleDemoDevice(entityId)
    }
    return demoDeviceState(DEMO_DEVICES.find((entry) => entry.id === entityId))
  }

  const entity = DEMO_MAP_ENTITIES.get(entityId)
  if (!entity) return null

  let next = entity.state
  if (service === 'toggle') {
    if (domain === 'cover') next = entity.state === 'open' ? 'closed' : 'open'
    else if (domain === 'lock') next = entity.state === 'locked' ? 'unlocked' : 'locked'
    else next = entity.state === 'on' ? 'off' : 'on'
  } else if (service === 'turn_on') {
    next = domain === 'cover' ? 'open' : domain === 'lock' ? 'unlocked' : 'on'
  } else if (service === 'turn_off') {
    next = domain === 'cover' ? 'closed' : domain === 'lock' ? 'locked' : 'off'
  }

  const updated = { ...entity, state: next, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() }
  DEMO_MAP_ENTITIES.set(entityId, updated)
  return updated
}

function emptyLayout() {
  return { rotation: 0, floors: { main: [], upper: [], basement: [] } }
}

function readLayout() {
  try {
    if (!existsSync(LAYOUT_FILE)) return emptyLayout()
    return normalizeLayout(JSON.parse(readFileSync(LAYOUT_FILE, 'utf8'))) || emptyLayout()
  } catch {
    return emptyLayout()
  }
}

function writeLayout(layout) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(LAYOUT_FILE, `${JSON.stringify(layout, null, 2)}\n`)
}

function readQuickControls() {
  try {
    if (!existsSync(QUICK_CONTROLS_FILE)) return { saved: false, ids: null }
    const prefs = normalizeQuickControls(JSON.parse(readFileSync(QUICK_CONTROLS_FILE, 'utf8')))
    if (!prefs) return { saved: false, ids: null }
    return { saved: true, ids: prefs.ids }
  } catch {
    return { saved: false, ids: null }
  }
}

function writeQuickControls(prefs) {
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(QUICK_CONTROLS_FILE, `${JSON.stringify({ ids: prefs.ids }, null, 2)}\n`)
}

function normalizeQuickControls(input) {
  if (!input || typeof input !== 'object') return null
  if (input.ids === null) return { ids: null }
  if (!Array.isArray(input.ids) || input.ids.length > 200) return null
  const ids = []
  const seen = new Set()
  for (const id of input.ids) {
    if (typeof id !== 'string') return null
    const clean = id.trim()
    if (!clean || clean.length > 80) return null
    if (seen.has(clean)) continue
    seen.add(clean)
    ids.push(clean)
  }
  return { ids }
}

function normalizeLayout(input) {
  if (!input || typeof input !== 'object' || !input.floors || typeof input.floors !== 'object') return null
  const floors = { main: [], upper: [], basement: [] }
  for (const floor of FLOOR_IDS) {
    const markers = input.floors[floor]
    if (markers == null) continue
    if (!Array.isArray(markers) || markers.length > 200) return null
    for (const marker of markers) {
      const clean = normalizeMarker(marker)
      if (!clean) return null
      floors[floor].push(clean)
    }
  }
  const rotation = input.rotation === 90 || input.rotation === 180 || input.rotation === 270 ? input.rotation : 0
  return { rotation, floors }
}

function normalizeMarker(marker) {
  if (!marker || typeof marker !== 'object') return null
  const id = typeof marker.id === 'string' ? marker.id.slice(0, 80) : ''
  const entityId = typeof marker.entityId === 'string' ? marker.entityId : ''
  const x = Number(marker.x)
  const y = Number(marker.y)
  if (!id || !ENTITY_ID_RE.test(entityId) || !Number.isFinite(x) || !Number.isFinite(y)) return null
  const clean = {
    id,
    entityId,
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  }
  if (typeof marker.label === 'string' && marker.label.trim()) clean.label = marker.label.trim().slice(0, 60)
  if (typeof marker.icon === 'string' && marker.icon.trim()) clean.icon = marker.icon.trim().slice(0, 32)
  return clean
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
