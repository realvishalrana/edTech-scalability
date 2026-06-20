# task1-eval-pipeline

A small Node.js/Express service that receives a student's interview answer, grades it via a simulated AI, and returns scores with practice-module recommendations — handling AI failures gracefully so the student never sees a 500 error.

---

## Setup & run

```bash
npm install
npm run dev        # nodemon auto-restart on save
# or
npm start          # plain node
```

Server starts on **http://localhost:3000** (override with `PORT` env var).

### Quick test

```bash
curl -X POST http://localhost:3000/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "interview_id": "int-9901",
    "user_id": "user-445",
    "role_config": {
      "role": "Customer Success",
      "thresholds": { "pacing": 6, "knowledge": 5 }
    },
    "transcript": "I, uh, think that customer satisfaction is the most important thing.",
    "audio_metadata": { "duration_seconds": 12, "filler_word_count": 3 }
  }'
```

### Run tests

```bash
npm test
```

---

## Tech stack

| Concern | Choice | Why |
|---|---|---|
| Language | Node.js v20+ | CommonJS; no transpilation |
| Framework | Express 4 | Simplest, best-documented |
| ID gen | `uuid` | Request-level tracing (available, not required) |
| Dev reload | `nodemon` | Auto-restart on save |
| Tests | `node --test` | Built-in, zero deps |

---

## Scoring convention

Scores are integers **1–10**. A **lower score means weaker performance** — the student needs practice in that dimension.

| Dimension | Default threshold | Practice module flagged when below |
|---|---|---|
| `pacing` | 6 | Pacing Practice |
| `knowledge` | 5 | Structure Practice |
| `filler_words` | 5 | Filler Word Practice |

Thresholds can be overridden per role via `role_config.thresholds`.

---

## Response shapes

**Success (HTTP 200)**

```json
{
  "interview_id": "int-9901",
  "user_id": "user-445",
  "status": "completed",
  "scores": { "knowledge": 7, "pacing": 4, "filler_words": 5 },
  "remediation": ["Pacing Practice"],
  "evaluated_at": "2026-06-16T10:00:00.000Z"
}
```

**Graceful failure (HTTP 200 — not 500)**

```json
{
  "interview_id": "int-9901",
  "user_id": "user-445",
  "status": "pending",
  "scores": null,
  "remediation": [],
  "reason": "ai_unavailable",
  "evaluated_at": "2026-06-16T10:00:00.000Z"
}
```

`reason` is `"ai_circuit_open"` when the circuit breaker has tripped, `"ai_unavailable"` for individual failures/timeouts.

**Bad input (HTTP 400)**

```json
{ "error": "interview_id is required" }
```

---

## Resilience approach

Three layers are stacked around every AI call:

1. **`withTimeout` (3 000 ms)** — `Promise.race` against a timer so a hung AI never blocks a request indefinitely. The timeout is set above the mock's 2 s delay to avoid false trips under normal conditions.
2. **`CircuitBreaker`** (threshold: 3 failures, cooldown: 10 s) — After 3 consecutive failures the breaker opens and rejects instantly (`circuit_open`) for 10 s, protecting the server from a pile-up of slow requests against a dead service. After the cooldown one trial call is allowed (`HALF_OPEN`); success resets it to `CLOSED`.
3. **Pending fallback** — Any exception from either layer is caught in the route handler and converted to a `status: "pending"` HTTP 200. The student never sees a 500 error; the app can silently retry later.

The breaker is a **module-level singleton** so failure counts accumulate correctly across requests.
