# Summit Station

A local Home Assistant dashboard. Step 1 is the app scaffold, a server-side Home Assistant proxy, Docker packaging, and the top header bar.

The Home Assistant token stays on the server. The browser never sees `HA_TOKEN`.

## Local testing on Mac

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

`npm run dev` starts:

- the Home Assistant proxy on [http://localhost:3000](http://localhost:3000)
- the Vite UI with hot reload on [http://localhost:5173](http://localhost:5173)

Leave `HA_TOKEN` empty in `.env` to use **Demo Mode**. The header shows an amber Demo Mode pill, a fallback outdoor temperature, and a live clock. No Home Assistant instance is required for this first UI check.

To talk to a real Home Assistant:

1. In Home Assistant, open your profile → **Security** → **Long-lived access tokens** and create a token.
2. Put the token in `.env` as `HA_TOKEN=...`.
3. Set `HA_URL` if Home Assistant is not at `http://10.0.4.70:8123`.
4. Restart `npm run dev`.

The header pill turns green **Connected** when the proxy WebSocket is authenticated. Outdoor weather comes from `weather.forecast_home` when that entity exists, otherwise the first `weather.*` entity, and is shown in °F.

Summit Station is a wall-mounted landscape iPad kiosk. A left navigation bar switches among **Overview**, **Calendar**, **News**, **Markets**, **Devices**, and **Tesla**. Each page fills a landscape iPad screen without page scroll bars. Type and symbols are sized to read at 100% browser zoom on a landscape 11 inch iPad.

**Overview** shows today’s events, weather, and the Ecobee thermostat. The events widget shows only events that occur today, or an empty state when there are none, and stays the same height as weather. Weather shows current conditions with the hourly and daily forecast, sunrise, and sunset. Humidity and wind stay at the top right of the weather card. The daily forecast is one row of days, with each day’s high/low and rain kept readable. Joined Home Assistant conditions such as `partlycloudy` display as readable words, for example **Partly cloudy**. Hourly forecast stays horizontally scrollable. The Ecobee card shows a thermometer icon with live thermostat temperature, setpoint, humidity, HVAC mode, comfort setting, and occupancy. The setpoint moves by whole degrees. Mode, fan, and comfort open dropdowns. Calendar events come from Home Assistant `calendar.*` entities. The thermostat uses `climate.living_room_thermostat`. iCloud calendars are preferred when their entity id or name includes `icloud`, `apple`, or `caldav`. If Home Assistant has no calendar entities, Overview uses demo calendar data and shows how to connect iCloud.

**News** has two columns. The left column keeps Local, National, and Global headlines. Local merges KDKA and WTAE, National is NPR, and Global is BBC News. The right column is topic news with Science, Technology, Health, and Business. The server fetches `https://www.cbsnews.com/pittsburgh/latest/rss/local-news`, `https://www.wtae.com/topstories-rss`, `https://feeds.npr.org/1001/rss.xml`, `https://feeds.bbci.co.uk/news/rss.xml`, `https://feeds.bbci.co.uk/news/science_and_environment/rss.xml`, `https://feeds.bbci.co.uk/news/technology/rss.xml`, `https://feeds.bbci.co.uk/news/health/rss.xml`, and `https://feeds.bbci.co.uk/news/business/rss.xml`. Each headline wraps onto more than one line when needed and shows the story link and source credit. The selected News tab and topic save in `data/news.json`.

**Markets** shows Stocks and Crypto. Stocks uses Twelve Data from the server. Put `TWELVE_DATA_API_KEY` in `.env`; the browser never sees the key. If the key is missing, Stocks shows a setup state. DOW and S&P stay pinned first and show the Dow Jones Industrial Average and S&P 500 index values, using Yahoo Finance symbols `^DJI` and `^GSPC`. This Twelve Data key cannot load those indexes. Extra tickers and the selected Stocks period save in `data/stocks.json`. Crypto uses Binance public market data from `https://data-api.binance.vision` with no API key. BTC and ETH stay pinned first. Extra coins and the selected Crypto period save in `data/crypto.json`. Both lists scroll inside the card and only show complete rows. Day, month, year, and YTD sit at the top right. Long-click a non-pinned row to move or remove it. Add ticker and Add coin stay pinned to the bottom, with the lists scrolling above them. Every browser that uses the same Summit Station server sees the same lists, order, periods, News tab, and topic.

**Calendar** shows the same live iCloud calendar data in Monthly, Weekly, and Daily views. Events appear on the days they occur. Small arrows move to the previous or next period, and tapping the title returns to today.

To preview the empty agenda while Demo Mode is on, open [http://localhost:5173/?calendar=empty](http://localhost:5173/?calendar=empty).

**Devices** shows the Summit Station floorplans — Main, Upstairs, and Basement — beside quick controls. Click **Edit map** to drag Home Assistant entities onto the current floor, move or delete markers, then Save. Layouts are stored in `data/layout.json`. Quick Controls order and hidden devices are stored in `data/quick-controls.json`, so every browser that uses the same server sees the same list. A browser that still has an older local list copies it to the server once if the server has none. Hidden Quick Controls are also hidden on the map. Click a light, switch, or fan marker to toggle it. Dimmable lights also show a brightness slider. Rooms come from Home Assistant areas when those exist. Diagnostic and config entities, such as device LEDs, stay hidden. If `HA_TOKEN` is empty, Devices stays in Demo Mode. If Home Assistant is connected but no matching devices exist, the section shows an empty live state.

**Tesla** shows the solar inverter, wall connector, Model 3, and Model Y from Home Assistant. The solar inverter groups live flow and today’s totals as Solar, Home, and Grid. Wall connector daily energy is derived from lifetime energy since local midnight when Home Assistant has no daily sensor. Missing widgets stay visible and marked unavailable. To preview the disconnected state, open [http://localhost:5173/?tesla=missing](http://localhost:5173/?tesla=missing).

The header has a microphone button on the right, next to weather and the clock. Click it to start a Home Assistant Assist pipeline run: speech-to-text, conversation, then text-to-speech. Summit Station uses the preferred Assist pipeline, so Grok can answer when it is the Home Assistant voice assistant. The browser talks only to this app. The server proxies Assist and keeps `HA_TOKEN` off the browser. In Demo Mode, or when Home Assistant is not connected, the button stays on the dashboard and shows that Grok voice needs Home Assistant connected.

## Editing the floorplan

1. Click **Edit map**.
2. Search the entity list and drag an entity onto the current floor.
3. Drag a placed marker to move it. Select a marker to rename it, change its icon, or delete it.
4. Click **Save** to store the layout, or **Cancel** to discard the draft.

Marker positions are saved relative to each floor SVG, so they stay in place when the map scales. Demo Mode includes a sample entity list, so the map can be edited before a Home Assistant token is added.

### Production build on your Mac

```bash
npm run build
npm start
```

Then open [http://localhost:3000](http://localhost:3000). The Node server serves the built UI and the Home Assistant proxy together.

## Local testing with Docker

```bash
cp .env.example .env
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy on UGreen NAS (Docker Projects)

1. Copy this project folder onto the NAS.
2. Create `.env` from `.env.example` and set `HA_TOKEN` (and `HA_URL` if needed).
3. In UGOS, open **Docker** → **Projects** → create a project from this folder’s `docker-compose.yml`.
4. Start the project. The dashboard listens on port `3000`.
5. Open `http://<NAS-IP>:3000`.

The NAS must be able to reach Home Assistant at `HA_URL`. If Home Assistant and this dashboard run on the same NAS, use the NAS LAN address, not `localhost`.

### Optional: Home Assistant sidebar Webpage dashboard

1. In Home Assistant, go to **Settings** → **Dashboards** → **Add dashboard**.
2. Choose **Webpage**.
3. Set the URL to `http://<NAS-IP>:3000`.
4. Give it a title such as **Summit Station** and pick an icon.
5. Save. The dashboard appears in the Home Assistant sidebar.

If Home Assistant is served over HTTPS, the browser may block an HTTP iframe. In that case, open the dashboard directly at `http://<NAS-IP>:3000`, or put both services behind the same HTTPS reverse proxy.

## Environment

| Variable               | Default                  | Purpose                                                                 |
| ---------------------- | ------------------------ | ----------------------------------------------------------------------- |
| `HA_URL`               | `http://10.0.4.70:8123`  | Home Assistant base URL                                                 |
| `HA_TOKEN`             | empty                    | Long-lived token. Empty enables Demo Mode. Assist voice needs this token |
| `HA_CALENDAR_ENTITIES` | empty                    | Optional comma-separated `calendar.*` ids. Empty auto-discovers calendars |
| `TWELVE_DATA_API_KEY`  | empty                    | Twelve Data key for Markets stocks. Empty shows the stocks setup state      |
| `PORT`                 | `3000`                   | Node server port                                                        |

### iCloud calendar

Do not put Apple credentials in this dashboard. Connect calendars in Home Assistant, then let Summit Station read the resulting `calendar.*` entities:

1. **Apple iCloud integration** (Home Assistant 2026.10+): Settings → Devices & services → Add integration → Apple iCloud. Sign in with the Apple Account and approve two-factor authentication. Each iCloud calendar becomes a read-only `calendar.*` entity.
2. **CalDAV**: create an app-specific password at [account.apple.com](https://account.apple.com), then add the CalDAV integration with URL `https://caldav.icloud.com/`, the iCloud email, and that app-specific password.

After either path, restart is not required for Home Assistant; restart `npm run dev` only if you change `.env`. Optional: set `HA_CALENDAR_ENTITIES=calendar.home,calendar.work` to pin specific calendars.

## API

The browser talks only to this app:

- `GET /api/health` — Demo Mode vs live, and whether Home Assistant is reachable
- `GET /api/state/:entityId` — one entity state, fetched server-side
- `GET /api/weather` — discovered weather entity plus hourly and daily forecasts
- `GET /api/daily` — weather, sun, and calendar events for Overview
- `GET /api/calendar` — calendar events for a start and end range, used by the monthly Calendar page
- `GET /api/stocks` — pinned DOW/`^DJI` and S&P/`^GSPC` index quotes and charts, plus Twelve Data quotes for saved tickers, or a setup state when `TWELVE_DATA_API_KEY` is empty
- `GET /api/stocks/settings` — saved extra stock tickers and Day/Month/Year/YTD period from `data/stocks.json`
- `PUT /api/stocks/settings` — save the extra stock ticker list and/or Stocks period
- `GET /api/crypto` — Binance public prices and day/month/year/YTD charts for pinned BTC and ETH plus saved coins
- `GET /api/crypto/settings` — saved extra coins and Day/Month/Year/YTD period from `data/crypto.json`
- `PUT /api/crypto/settings` — save the extra coin list and/or Crypto period
- `GET /api/news` — Local KDKA and WTAE headlines, National NPR headlines, Global BBC News headlines, and Science, Technology, Health, and Business topic headlines, fetched on the server
- `GET /api/news/settings` — saved News tab and topic from `data/news.json`
- `PUT /api/news/settings` — save the News tab and/or topic
- `GET /api/layout` — saved floorplan markers and rotation from `data/layout.json`
- `PUT /api/layout` — save the floorplan layout
- `GET /api/quick-controls` — shared Quick Controls order and hidden devices from `data/quick-controls.json`
- `PUT /api/quick-controls` — save the shared Quick Controls list
- `GET /api/devices` — live Home Assistant lights, switches, plugs, and room map, or demo devices when `HA_TOKEN` is empty
- `POST /api/devices/:deviceId/toggle` — toggle a light, switch, or plug
- `POST /api/devices/:deviceId/brightness` — set brightness for a dimmable light
- `GET /api/climate` — live Ecobee / home thermostat from `climate.living_room_thermostat`, or a demo thermostat when `HA_TOKEN` is empty
- `POST /api/climate/temperature` — set the thermostat target temperature
- `POST /api/climate/preset` — set the thermostat comfort/preset mode
- `POST /api/climate/hvac` — set the thermostat HVAC mode
- `POST /api/climate/fan` — set the thermostat fan mode
- `GET /api/tesla` — live solar inverter, wall connector, day summary, and vehicles, or demo Tesla data when `HA_TOKEN` is empty
- `GET /api/voice/status` — whether Home Assistant is configured and reachable for Assist voice
- `GET /api/voice/tts/:clipId` — same-origin spoken reply audio fetched from Home Assistant
- `WS /ws/ha` — authenticated Home Assistant WebSocket proxy
- `WS /ws/voice` — server-side Home Assistant Assist proxy. The browser never sees `HA_TOKEN`
