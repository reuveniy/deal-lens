# DealLens · דיל־לנס

Hebrew-first, RTL real-estate intelligence over Israeli closed-deal data, with
dedicated sections for buyers (קונים), sellers (מוכרים), brokers (מתווכים),
investors (יזמים) and mortgage advisors (יועצי משכנתאות). Built for the Madlan
senior tech-lead challenge — see `CLAUDE.md` (binding spec) and
`madlan_tech_lead_challenge.md` (the brief).

Every LLM feature follows one spine: free text → LLM compiles a typed,
zod-validated QuerySpec → a deterministic engine computes every number over the
in-memory deal store → the LLM narrates only what the engine returned, citing
deal IDs. The model never computes numbers; "not enough data" is a first-class
answer; the site keeps working with the LLM down.

## Prerequisites

- Node.js ≥ 22 (uses `import.meta.dirname`) and npm
- Docker + Docker Compose (for the container path)
- The raw datasets in `data/raw/` (checked in, minus the large fetched CSVs)

## Run with local Node

```bash
npm ci

# Dev mode: server on :3000 (self-signed HTTPS) + Vite on :5173 with /api proxy
./run.sh                          # kills stale dev processes first
# or directly:
npm run dev

# Production mode: build the SPA + Storybook, then serve everything from :3000
npm run build
npm run storybook:build -w @deallens/web
npm run start -w @deallens/server
```

In dev, open http://localhost:5173. In production mode, open
https://localhost:3000 (self-signed cert — accept the warning, or set
`HTTP_ONLY=1` for plain HTTP). The server serves the SPA at `/`, Storybook at
`/storybook/`, the REST API under `/api/*`, and Prometheus metrics on an
internal-only port (`127.0.0.1:9464/metrics`).

Checks: `npm run typecheck` · `npm run lint` · `npm test` (fast-check
property tests via Vitest).

## Run with Docker

The image (`Dockerfile`) contains the server, built SPA and Storybook — **no
data files**. Raw datasets and mutable runtime state are volumes.

Single container:

```bash
docker build -t deallens .
docker run --rm -p 3000:3000 \
  -v "$PWD/data:/data" \
  -v deallens-state:/state \
  -e SESSION_SECRET="$(openssl rand -hex 32)" \
  deallens
# → https://localhost:3000 (self-signed; add -e HTTP_ONLY=1 for plain HTTP)
```

Full droplet stack (app + Caddy TLS + Prometheus + Grafana — spec §6):

```bash
cp ops/.env.example ops/.env      # set SESSION_SECRET (required) + the rest
docker compose -f ops/docker-compose.yml --env-file ops/.env up -d --build
# → https://localhost (Caddy; a real SITE_ADDRESS domain gets Let's Encrypt)
```

Prometheus (scrapes `app:9464`, evaluates `ops/prometheus/alerts.yml`) is bound
to `127.0.0.1:9090`; Grafana — with a pre-provisioned **DealLens** dashboard
(business KPIs, user experience, LLM usage/spend, system health) — to
`127.0.0.1:3001` (login `admin` / `GRAFANA_PASSWORD`). Both are reachable via
SSH tunnel only, e.g. `ssh -L 3001:127.0.0.1:3001 -L 9090:127.0.0.1:9090 <droplet>`.

## Configuration

| Env var | Default | Purpose |
|---|---|---|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | App server bind |
| `HTTP_ONLY` | unset (HTTPS on) | `1` = plain HTTP (behind a TLS proxy) |
| `PUBLIC_URL` | `https://localhost:3000` | OAuth redirect origin |
| `DATA_DIR` | `./data` (`/data` in Docker) | Raw datasets root |
| `STATE_DIR` | `./.state` (`/state` in Docker) | Mutable runtime state (LLM key, flags) |
| `SESSION_SECRET` | dev-only value | Session cookie signing — set in production |
| `ADMIN_EMAILS` | project admins | Comma-separated Google-login allowlist for `/admin` |
| `GOOGLE_CLIENT_ID/SECRET` | unset | Google OIDC sign-in (site fully readable without) |
| `LLM_PROVIDER` / `LLM_API_KEY` | unset | Seed key for first boot; rotate later from `/admin`. Without a key the site runs in deterministic mode |
| `METRICS_PORT` / `METRICS_HOST` | `9464` / `127.0.0.1` | Internal metrics endpoint |

## Repository layout

npm-workspaces monorepo: `packages/shared` (zod schemas, deal model),
`packages/server` (Fastify, engine, LLM adapter), `packages/web`
(React + Storybook), `packages/pipeline` (data fetch/convert scripts). Full map
and architecture in `CLAUDE.md`; product backlog in `PRODUCT_IDEAS.md`; AI work
log (challenge deliverable) in `docs/ai-work-log.md`.
