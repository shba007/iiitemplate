<div align="center">

<h1>iii Template</h1>

<strong>An event-driven, distributed microservice template built on the iii engine and TypeScript with Bun.</strong>

<p>
  <a href="https://github.com/shba007/iiitemplate/releases"><img src="https://img.shields.io/github/v/release/shba007/iiitemplate?style=flat-square" alt="Latest Release" /></a>
  <a href="https://github.com/shba007/iiitemplate/actions/workflows/integrate.yml"><img src="https://img.shields.io/github/actions/workflow/status/shba007/iiitemplate/integrate.yml?branch=develop&label=CI&style=flat-square" alt="CI" /></a>
  <a href="https://github.com/shba007/iiitemplate/actions/workflows/deploy.yml"><img src="https://img.shields.io/github/actions/workflow/status/shba007/iiitemplate/deploy.yml?label=CD&style=flat-square" alt="CD" /></a>
  <a href="https://github.com/shba007/iiitemplate/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/iii--sdk-v0.28.0-blue?style=flat-square" alt="iii-sdk" />
  <img src="https://img.shields.io/badge/Bun-%3E%3D1.2.0-fbf0df?logo=bun&logoColor=black&style=flat-square" alt="Bun" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D22.0.0-339933?logo=node.js&logoColor=white&style=flat-square" alt="Node.js" />
  <img src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white&style=flat-square" alt="Docker" />
  <img src="https://img.shields.io/badge/Oxc-oxlint%20%2B%20oxfmt-7c3aed?style=flat-square" alt="Oxc" />
</p>

</div>

---

A template for building and orchestrating distributed backend services using the [iii](https://iii.dev) real-time engine. Workers connect to the engine over a lightweight WebSocket channel to dynamically register functions and HTTP ingress triggers, decoupling business logic from transport and routing layers.

### Features

- **Bun-Powered TypeScript**: Fast runtime execution on Bun (`>=1.2.0`) with native TypeScript support and hot-reloading (`bun --watch`).
- **Decoupled Engine & Worker Model**: Workers register endpoints dynamically over a dedicated WebSocket bridge with zero coupling to HTTP framework internals.
- **HTTP & Inter-Worker RPC**: Expose external HTTP routes via `worker.observe('http::on-request', ...)` (`GET /health`, `POST /math/add`) that delegate to internal worker functions via `worker.call()`.
- **Out-of-the-Box Observability**: Integrated OpenTelemetry tracing and structured logging via `Logger` from `@iii-dev/helpers/observability`, visualized in the iii Web Console.
- **Containerized & Production Ready**: Separate `docker-compose.yml` (local build & test) and `docker-compose.prod.yml` (Docker Swarm) orchestrating `iiidev/iii:0.28.0` and the non-root Bun worker.
- **Modern Developer Tooling**: Linting and formatting powered by `oxlint` and `oxfmt`, backed by Husky, `betterleaks`, and conventional commit linting.

---

## Quick Start

1. **Clone the repository**

   ```bash
   git clone https://github.com/shba007/iiitemplate.git
   cd iiitemplate
   ```

2. **Install dependencies**

   ```bash
   bun install
   bun install --cwd workers/caller-worker
   ```

3. **Start development services**

   | Target      | Command              | Endpoint / Output                              |
   | :---------- | :------------------- | :--------------------------------------------- |
   | iii Engine  | `bun run dev`        | WebSocket `:49134`                             |
   | HTTP Worker | `bun run dev:http`   | HTTP ingress `:3111` (`worker-compose.yaml`)   |
   | Web Console | `bun run console`    | `http://localhost:3113`                        |
   | Worker      | `bun run worker:dev` | Connects to `ws://127.0.0.1:49134` with reload |

### Architecture & Port Mapping

```text
                     +---------------------------------------+
                     |              iii Engine               |
                     |          (iiidev/iii:0.28.0)          |
                     +-------------------+-------------------+
                                         |
         +-------------------------------+-------------------------------+
         |                               |                               |
    Port 3111                       Port 3113                       Port 49134
  [HTTP Ingress]                  [Web Console]                [Engine WebSocket]
         |                               |                               |
  External Requests              Dashboard & Traces              Bi-directional RPC
(curl, Webhooks, etc.)        http://localhost:3113                      |
                                                                         |
                                                               +---------v---------+
                                                               |   caller-worker   |
                                                               |   (TypeScript)    |
                                                               +-------------------+
```

| Port    | Protocol  | Service               | Description                                                                        |
| :------ | :-------- | :-------------------- | :--------------------------------------------------------------------------------- |
| `49134` | WebSocket | Engine Worker Manager | Bi-directional worker connection, registration, and RPC dispatch (`config.yaml`).  |
| `3111`  | HTTP      | HTTP Worker           | Ingress endpoint router for external HTTP triggers (`worker-compose.yaml`).        |
| `3113`  | HTTP / WS | Developer Web Console | Visual UI for inspecting connected workers, registered functions, traces, metrics. |

---

## Programmatic API

The included `caller-worker` (`workers/caller-worker/src/worker.ts`) connects to the engine via `registerWorker` from `iii-sdk`:

```typescript
import { Logger } from '@iii-dev/helpers/observability'
import { registerWorker } from 'iii-sdk'

const engineUrl = process.env.III_URL ?? 'ws://127.0.0.1:49134'
const worker = registerWorker(engineUrl, {
  workerName: 'caller-worker',
  invocationTimeoutMs: 30000,
})

const logger = new Logger()
```

### `registerWorker(address, options)`

| Option                   | Type                     | Default             | Description                                                         |
| :----------------------- | :----------------------- | :------------------ | :------------------------------------------------------------------ |
| `address`                | `string`                 | _(Required)_        | WebSocket URL of the iii engine (e.g. `ws://127.0.0.1:49134`).      |
| `workerName`             | `string`                 | `hostname:pid`      | Display identifier for the worker in engine logs and console UI.    |
| `enableMetricsReporting` | `boolean`                | `true`              | Enables worker runtime metrics collection via OpenTelemetry.        |
| `invocationTimeoutMs`    | `number`                 | `30000`             | Default timeout in milliseconds for `worker.call()` invocations.    |
| `reconnectionConfig`     | `object`                 | `1s → 30s (×2)`     | Automatic WebSocket reconnection backoff (`jitter: 0.3`, infinite). |
| `otel`                   | `object`                 | `{ enabled: true }` | OpenTelemetry options (disable with `OTEL_ENABLED=false`).          |
| `headers`                | `Record<string, string>` | `undefined`         | Custom HTTP headers sent during the WebSocket handshake.            |

### Registered Primitives

| Function ID             | Trigger           | Description                                                           |
| :---------------------- | :---------------- | :-------------------------------------------------------------------- |
| `api::health`           | `GET /health`     | Returns `status`, `timestamp`, `node` (`HOSTNAME`), and `uptime`.     |
| `http::add_two_numbers` | `POST /math/add`  | Validates `{ a, b }` with `zod` and delegates to `math::add` via RPC. |
| `math::add`             | Direct / Internal | Computes `a + b` and logs execution details via OpenTelemetry.        |

```bash
curl http://localhost:3111/health

curl -X POST http://localhost:3111/math/add \
  -H "Content-Type: application/json" \
  -d '{"a": 10, "b": 20}'

iii trigger math::add a=10 b=20
```

---

## Docker Deployment

### 1. Configure Environment Variables

Copy `.env.example` to `.env` before running Docker Compose:

```bash
cp .env.example .env
```

| Variable   | Local Example          | Docker / Swarm Example | Description                                        |
| :--------- | :--------------------- | :--------------------- | :------------------------------------------------- |
| `NODE_ENV` | `development`          | `production`           | Runtime environment indicator.                     |
| `III_URL`  | `ws://127.0.0.1:49134` | `ws://engine:49134`    | Engine WebSocket endpoint for worker registration. |

### 2. Local Build & Test (`docker-compose.yml`)

```bash
docker compose up -d --build
docker compose ps
curl http://localhost:3111/health
```

To stop and remove the local stack:

```bash
docker compose down
```

### 3. Production / Swarm (`docker-compose.prod.yml`)

> [!IMPORTANT]
> Docker Swarm ignores `.env` and `depends_on`. Export `.env` into your shell before deploying.

```bash
set -a; source .env; set +a
docker stack deploy -c docker-compose.prod.yml iii-template
```

### Validate Compose Files

```bash
docker compose --env-file .env.example config --quiet
docker compose --env-file .env.example -f docker-compose.prod.yml config --quiet
```

- **Non-root runner:** `Dockerfile` runs as `USER bun` with `--chown=bun:bun` and includes a matching `HEALTHCHECK`.
- **Explicit env mapping:** Neither Compose file uses `env_file:` or `:-fallback` defaults; all variables map explicitly via `${VAR}`.
- **Network isolation:** `docker-compose.prod.yml` uses the prebuilt `ghcr.io/shba007/iiitemplate:latest` image, `expose:` only, and isolates `caller-worker` on an internal `back-tier` overlay network while attaching `engine` and `http` to both `front-tier` and `back-tier`.
- **Dedicated healthchecks:** `engine` calls `engine::health::check`, `http` confirms its worker is registered, and `caller-worker` probes `http://http:3111/health`.

---

<details>
<summary><strong>Local Development & Architecture Notes</strong></summary>

- **System requirements:** Bun `>= 1.2.0`, Node.js `>= 22.0.0`, the [iii CLI](https://iii.dev), and optionally Docker & Docker Compose.
- **Git hooks (`.husky/`):**
  - `pre-commit` scans staged diffs with `betterleaks` (when installed), runs `oxlint --fix`, and formats staged files with `oxfmt`.
  - `commit-msg` validates commit messages with `commitlint` (Conventional Commits).
- **Code style:** Configured via `.oxlintrc.json` and `.oxfmtrc.json` (`singleQuote: true`, `semi: false`, `printWidth: 200`, `endOfLine: lf`).
- **Optional runtime variables:** `HOSTNAME` (returned in `api::health`, set automatically by Docker) and `OTEL_ENABLED` (defaults to `true`).

</details>

---

## License

This project is licensed under the [MIT License](https://github.com/shba007/iiitemplate/blob/main/LICENSE).

<br />

<a href="https://github.com/shba007/iiitemplate/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=shba007/iiitemplate" alt="Contributors" />
</a>