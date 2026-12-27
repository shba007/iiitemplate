<div align="center">

# iii Template

An event-driven, distributed microservice template built on the [iii](https://iii.dev) engine and TypeScript with Bun.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/shba007/motiatemplate/blob/main/LICENSE)
[![Bun Version](https://img.shields.io/badge/Bun-%3E%3D1.2.0-fbf0df?logo=bun&logoColor=black)](https://bun.sh)
[![Node.js Version](https://img.shields.io/badge/Node.js-%3E%3D22.0.0-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com)
[![iii-sdk](https://img.shields.io/badge/iii--sdk-v0.28.0-blue)](https://www.npmjs.com/package/iii-sdk)
[![Stars](https://img.shields.io/github/stars/shba007/motiatemplate?style=flat)](https://github.com/shba007/motiatemplate/stargazers)

</div>

---

A production-ready template for building and orchestrating distributed backend services using the **iii** real-time engine. Workers connect to the engine over a lightweight WebSocket channel to dynamically register functions and HTTP ingress triggers, completely decoupling business logic from transport and routing layers.

### Features

- ⚡ **Bun-Powered TypeScript**: Blazing-fast runtime execution on Bun (`>=1.2.0`) with native TypeScript support and hot-reloading (`bun --watch`).
- 🔌 **Decoupled Engine & Worker Model**: Zero coupling to HTTP framework internals; workers register endpoints dynamically over a dedicated WebSocket bridge.
- 🌐 **HTTP & Inter-Worker RPC**: Expose external HTTP routes via `worker.observe('http::on-request', ...)` (`GET /health`, `POST /math/add`) that seamlessly delegate to internal worker functions via `worker.call()`.
- 📊 **Out-of-the-Box Observability**: Integrated OpenTelemetry tracing and structured logging via `Logger` from `@iii-dev/helpers/observability`, with instant visualization in the iii Web Console.
- 🐳 **Containerized & Production Ready**: Pre-configured `Dockerfile`, `docker-compose.yml` (local build & test), and `docker-compose.prod.yml` (Docker Swarm) orchestrating the official `iiidev/iii:0.28.0` engine and worker services.
- 🛠️ **Modern Developer Tooling**: Sub-millisecond linting and code formatting powered by `oxlint` and `oxfmt`, backed by Husky and conventional commit linting.

---

## Architecture & Port Mapping

```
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

| Port        | Protocol  | Service               | Description                                                                                      |
| :---------- | :-------- | :-------------------- | :----------------------------------------------------------------------------------------------- |
| **`49134`** | WebSocket | Engine Worker Manager | Bi-directional worker connection, capability registration, and RPC dispatch (`config.yaml`).     |
| **`3111`**  | HTTP      | Ingress Gateway       | Ingress endpoint router for external HTTP triggers.                                              |
| **`3113`**  | HTTP / WS | Developer Web Console | Visual UI dashboard for inspecting connected workers, registered functions, traces, and metrics. |

---

## Prerequisites

Ensure the following tools are installed on your machine:

1. **Bun** (`>= 1.2.0`):
   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```
2. **iii CLI**:
   ```bash
   curl -fsSL https://install.iii.dev/iii/main/install.sh | sh
   ```
   _(macOS Homebrew alternative: `brew install iii`)_
3. **Docker & Docker Compose** _(optional, for containerized execution)_

---

## Quickstart & Local Development

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/shba007/motiatemplate.git
cd motiatemplate

# Install root dev tools (oxlint, oxfmt, types)
bun install

# Install worker dependencies (iii-sdk, zod, types)
bun install --cwd workers/caller-worker
```

### 2. Start the Engine Daemon

In your first terminal, start the local `iii` engine daemon:

```bash
bun run dev
# or invoke the binary directly:
iii
```

### 3. Launch the Developer Console (Optional)

In a second terminal, open the visual flow and observability console:

```bash
bun run console
# or invoke:
iii console
```

Navigate to `http://localhost:3113` in your browser to inspect registered functions, triggers, and real-time logs.

### 4. Start the Worker Service

In a third terminal, start the TypeScript worker in watch mode:

```bash
bun run worker:dev
```

You should see:

```text
Caller worker initialized { engineUrl: 'ws://127.0.0.1:49134' }
```

---

## Worker Primitives & Endpoints

The included `caller-worker` (`workers/caller-worker/src/worker.ts`) registers three primitives:

### 1. Health Check (`api::health`)

- **HTTP Trigger:** `GET http://localhost:3111/health`
- **Function ID:** `api::health`
- **Description:** Verifies service health, node hostname, and engine uptime.

```bash
curl http://localhost:3111/health
```

**Response (`200 OK`):**

```json
{
  "status": "OK",
  "timestamp": "2026-10-15T17:40:00.000Z",
  "node": "local-node",
  "uptime": 12.34
}
```

---

### 2. Add Two Numbers Ingress (`http::add_two_numbers`)

- **HTTP Trigger:** `POST http://localhost:3111/math/add`
- **Function ID:** `http::add_two_numbers`
- **Description:** Validates incoming payload types with `zod` and forwards parameters to the internal `math::add` function via `worker.call()`.

```bash
curl -X POST http://localhost:3111/math/add \
  -H "Content-Type: application/json" \
  -d '{"a": 10, "b": 20}'
```

**Success Response (`200 OK`):**

```json
{
  "a": 10,
  "b": 20,
  "result": 30
}
```

**Validation Error (`400 Bad Request`):**

```json
{
  "error": "Payload must contain finite numbers \"a\" and \"b\""
}
```

---

### 3. Internal Math Addition (`math::add`)

- **Function ID:** `math::add`
- **Type:** Direct / Internal Worker Function
- **Description:** Computes the sum of numbers `a` and `b`, logging execution details through OpenTelemetry.

Can be invoked internally by other workers:

```typescript
const result = await worker.call({
  function_id: 'math::add',
  payload: { a: 15, b: 25 },
})
```

Or invoked directly from your terminal using the iii CLI:

```bash
iii trigger math::add a=10 b=20
```

---

## Programmatic API Reference (`iii-sdk`)

The worker connects to the engine using `registerWorker` from `iii-sdk`:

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

### `registerWorker(address, options)` Options

| Option                   | Type                     | Default             | Description                                                                          |
| :----------------------- | :----------------------- | :------------------ | :----------------------------------------------------------------------------------- |
| `address`                | `string`                 | _(Required)_        | WebSocket URL of the iii engine (e.g. `ws://127.0.0.1:49134`).                       |
| `workerName`             | `string`                 | `hostname:pid`      | Display identifier for the worker in engine logs and the console UI.                 |
| `enableMetricsReporting` | `boolean`                | `true`              | Enables worker runtime metrics collection via OpenTelemetry.                         |
| `invocationTimeoutMs`    | `number`                 | `30000`             | Default timeout in milliseconds for function executions invoked via `worker.call()`. |
| `reconnectionConfig`     | `object`                 | See below           | Configures automatic WebSocket reconnection backoff behavior.                        |
| `otel`                   | `object`                 | `{ enabled: true }` | OpenTelemetry options. Set `{ enabled: false }` or `OTEL_ENABLED=false` to disable.  |
| `headers`                | `Record<string, string>` | `undefined`         | Custom HTTP headers sent during the WebSocket connection handshake.                  |

#### Reconnection Configuration Defaults

- `initialDelayMs`: `1000`
- `maxDelayMs`: `30000`
- `backoffMultiplier`: `2`
- `jitterFactor`: `0.3`
- `maxRetries`: `-1` (infinite retries)

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the values before running Docker Compose (no hardcoded defaults or `env_file:` are used in Compose files):

```bash
cp .env.example .env
```

| Variable       | Example (Local)        | Example (Docker / Swarm) | Description                                                   |
| :------------- | :--------------------- | :----------------------- | :------------------------------------------------------------ |
| `NODE_ENV`     | `development`          | `production`             | Node environment indicator.                                   |
| `III_URL`      | `ws://127.0.0.1:49134` | `ws://engine:49134`      | Engine WebSocket endpoint for worker registration.            |
| `HOSTNAME`     | Host OS name           | Container hostname       | Identifier returned in health check metadata (`api::health`). |
| `OTEL_ENABLED` | `true`                 | `true`                   | Toggles OpenTelemetry metric and trace collection.            |

---

## Docker Deployment

### Local Build & Test (`docker-compose.yml`)

```bash
# Ensure .env is configured first
cp .env.example .env

# Build and launch services in detached mode
docker compose up -d --build
```

Alternatively, use the package scripts:

```bash
bun run docker:build
bun run docker:up
```

Verify both services reach `(healthy)` and smoke-test the HTTP ingress:

```bash
# Inspect container status and health
docker compose ps

# Follow worker logs
docker compose logs -f caller-worker

# Test HTTP ingress
curl http://localhost:3111/health
```

To stop containers and clean up:

```bash
docker compose down
```

### Cloud / Production (`docker-compose.prod.yml` — Docker Swarm)

`docker-compose.prod.yml` uses the prebuilt registry image (`ghcr.io/shba007/iiitemplate:latest`), `expose:` only (no host ports), and isolates `caller-worker` on an internal `back-tier` overlay network while attaching `engine` to both `front-tier` and `back-tier`.

Because Docker Swarm ignores `.env` and `depends_on`, export `.env` into your shell before deploying:

```bash
set -a; source .env; set +a
docker stack deploy -c docker-compose.prod.yml iii-template
```

### Validate Compose Files

```bash
docker compose --env-file .env.example config --quiet
docker compose --env-file .env.example -f docker-compose.prod.yml config --quiet
```

---

## Development Workflow

<details>
<summary><strong>View all available repository scripts</strong></summary>

All task scripts defined in root `package.json` and worker `package.json`:

| Script                 | Command                                     | Purpose                                                       |
| :--------------------- | :------------------------------------------ | :------------------------------------------------------------ |
| `bun run dev`          | `iii`                                       | Starts the local iii engine daemon                            |
| `bun run console`      | `iii console`                               | Launches the interactive developer web console                |
| `bun run worker:dev`   | `bun run --cwd workers/caller-worker dev`   | Runs the worker with hot reload (`bun --watch src/worker.ts`) |
| `bun run worker:build` | `bun run --cwd workers/caller-worker build` | Compiles TypeScript worker files using `tsc`                  |
| `bun run lint`         | `oxlint . --fix`                            | Runs Oxlint across the repository with automatic fixing       |
| `bun run format`       | `oxfmt . --write`                           | Formats all files using Oxfmt                                 |
| `bun run docker:build` | `docker compose build`                      | Builds Docker images for the stack                            |
| `bun run docker:up`    | `docker compose up -d`                      | Runs Docker Compose services in the background                |

</details>

---

## License

This project is licensed under the [MIT License](https://github.com/shba007/motiatemplate/blob/main/LICENSE).

<br />

<a href="https://github.com/shba007/motiatemplate/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=shba007/motiatemplate" alt="Contributors" />
</a>