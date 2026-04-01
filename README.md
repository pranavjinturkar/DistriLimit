# Distributed Rate Limiter

> Atomic, race-condition-proof rate limiting powered by the **Token Bucket Algorithm** — built with Node.js, Express, TypeScript, and Redis.

---

## How It Works — Token Bucket Algorithm

The core logic runs entirely inside Redis as an **atomic Lua script**, so no two concurrent requests can ever corrupt the token state — even across multiple Node.js processes or containers.

```mermaid
flowchart TD
    A([Incoming Request]) --> B{Redis\nAvailable?}

    B -- No --> C[⚠️ Fail-Open\nLog error, allow request]
    C --> Z([✅ 200 OK — Pass Through])

    B -- Yes --> D[Run atomic\nLua script in Redis]

    D --> E[Read last_tokens\nand last_refreshed]
    E --> F[Compute delta_ms\n= now − last_refreshed]
    F --> G[Compute delta_tokens\n= delta_ms ÷ 1000 × rate]
    G --> H[tokens = min\ncapacity, last_tokens + delta_tokens]

    H --> I{tokens ≥\nrequested?}

    I -- Yes --> J[Deduct tokens\nUpdate timestamp in Redis]
    J --> K[Set headers:\nX-RateLimit-Limit\nX-RateLimit-Remaining]
    K --> Z

    I -- No --> L[Set headers:\nX-RateLimit-Limit\nX-RateLimit-Remaining = 0]
    L --> M([🚫 429 Too Many Requests])

    style A fill:#1a1a2e,color:#e0e0ff,stroke:#4f46e5
    style Z fill:#064e3b,color:#6ee7b7,stroke:#10b981
    style M fill:#450a0a,color:#fca5a5,stroke:#ef4444
    style C fill:#451a03,color:#fed7aa,stroke:#f97316
    style D fill:#1e1b4b,color:#c7d2fe,stroke:#6366f1
    style I fill:#1e1b4b,color:#c7d2fe,stroke:#6366f1
    style B fill:#1e1b4b,color:#c7d2fe,stroke:#6366f1
```

### Why Lua + Redis?

All token checks and deductions happen in a **single atomic operation** inside Redis. There is no gap between "read token count" and "write updated count" where a race condition could sneak in — Redis executes Lua scripts serially, making this bulletproof under high concurrency.

---

## Features

| Feature                | Description                                                            |
| ---------------------- | ---------------------------------------------------------------------- |
| **Token Bucket**       | Smooth rate limiting that allows controlled bursts                     |
| **Atomic Lua Script**  | Zero race conditions, even across multiple Node processes              |
| **Distributed-Ready**  | Works across Docker containers sharing the same Redis                  |
| **Fail-Open Strategy** | Redis downtime won't drop legitimate traffic                           |
| **Standard Headers**   | Sets `X-RateLimit-Limit` and `X-RateLimit-Remaining` on every response |
| **TypeScript**         | Fully typed and easily configurable                                    |

---

## Prerequisites

- **Node.js** (v18+ recommended)
- A running **Redis** instance (defaults to `localhost:6379`)

---

## Quickstart

**1. Install dependencies**

```bash
npm install
```

**2. Compile TypeScript**

```bash
npx tsc
```

**3. Start the server**

```bash
node dist/server.js
```

**4. Fire test requests**

The server allows **5 requests** initially, refilling at **1 token/second**.

```bash
# macOS / Linux
for i in {1..10}; do curl -i http://localhost:3000/; echo ""; done
```

```powershell
# Windows PowerShell
1..10 | ForEach-Object { Invoke-WebRequest -Uri "http://localhost:3000" }
```

Watch `X-RateLimit-Remaining` drop to `0`, then see `429 Too Many Requests` — and recover as tokens refill.

---

## Configuration

Edit the middleware options to tune the limiter for your use case:

| Option       | Description                 | Default |
| ------------ | --------------------------- | ------- |
| `capacity`   | Max tokens (burst ceiling)  | `5`     |
| `refillRate` | Tokens added per second     | `1`     |
| `requested`  | Tokens consumed per request | `1`     |

---

## Project Structure

```
rate-limiter/
├── src/
│   ├── rate-limiter.ts   # Token Bucket logic + Lua script
│   ├── middleware.ts      # Express middleware wrapper
│   ├── server.ts          # Demo Express server
│   └── redis.ts           # Redis client setup
├── .env.sample
├── tsconfig.json
└── package.json
```

---

## Response Headers

Every response includes rate limit metadata:

```
X-RateLimit-Limit: 5
X-RateLimit-Remaining: 3
```

When the bucket is empty, the server responds with:

```
HTTP/1.1 429 Too Many Requests
X-RateLimit-Limit: 5
X-RateLimit-Remaining: 0
```
