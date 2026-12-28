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

The header pill turns green **Connected** when the proxy WebSocket is authenticated. Outdoor weather comes from `weather.forecast_home` and is shown in °F.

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

| Variable   | Default                  | Purpose                                      |
| ---------- | ------------------------ | -------------------------------------------- |
| `HA_URL`   | `http://10.0.4.70:8123`  | Home Assistant base URL                      |
| `HA_TOKEN` | empty                    | Long-lived token. Empty enables Demo Mode    |
| `PORT`     | `3000`                   | Node server port                             |

## API

The browser talks only to this app:

- `GET /api/health` — Demo Mode vs live, and whether Home Assistant is reachable
- `GET /api/state/:entityId` — one entity state, fetched server-side
- `WS /ws/ha` — authenticated Home Assistant WebSocket proxy
