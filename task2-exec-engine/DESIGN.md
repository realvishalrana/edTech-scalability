# DESIGN.md — Part B: System Design

---

## 1. System Architecture

```mermaid
flowchart LR
    Client -->|"POST /execute"| API["Express API"]
    API -->|"add job (202)"| Queue["Redis / BullMQ Queue"]
    Worker -->|"pull job"| Queue
    Worker -->|"docker run --rm --network none ..."| Container["Isolated Container"]
    Container -->|"stdout / stderr"| Worker
    Worker -->|"emitStatus()"| SocketIO["Socket.io"]
    SocketIO -->|"queued → running → completed"| Client
```



**Components:**

- **Express API** — validates input, adds jobs to the queue, returns 202 immediately.
- **BullMQ Queue (Redis)** — durable waiting line; holds job state (`waiting → active → completed/failed`).
- **Worker** — consumes jobs from the queue; runs each one in Docker; emits Socket.io status events.
- **Docker container** — one disposable, locked-down container per job; discarded after execution.
- **Socket.io** — real-time push channel; clients subscribe to a per-job room (`job:<id>`) and receive lifecycle events.

**Data flow:** `Client → API → Queue → Worker → Container → Worker → Socket.io → Client`

---

## 2. Execution Strategy

**All user code runs inside Docker containers** — never with `eval`, `vm`, or `child_process` directly on the host. That would share the host kernel's filesystem and process tree, making it trivial for user code to read server files or escape.

**Per-job container lifecycle:**

```
write code to temp dir
  └─ docker run --rm [flags] -v tmpdir:/sandbox:ro image cmd
       └─ executes code
       └─ stdout/stderr captured
  └─ docker rm -f (in finally, belt-and-suspenders)
  └─ rm -rf tmpdir
```

**Multi-language support** is a single config map in `src/config.js`. Adding a language = adding one entry: `{ image, file, cmd }`. No code changes elsewhere.

**Docker vs process-based tradeoff:**


| Approach                | Startup    | Isolation     | Safety for untrusted code |
| ----------------------- | ---------- | ------------- | ------------------------- |
| `eval` / `vm`           | ~0ms       | None          | Dangerous                 |
| `child_process` on host | ~10ms      | Partial       | Risky (shares filesystem) |
| Docker container        | ~100–300ms | Full OS-level | Safe                      |


For running strangers' code, isolation is non-negotiable. We accept the ~100–300ms container startup cost (mitigated by pre-pulling images).

---

## 3. Scalability Approach

The queue absorbs traffic spikes. Under a sudden burst, jobs wait politely in the line rather than overwhelming Docker and crashing the box.

**Horizontal scaling:** run more worker processes (or machines) all consuming the same Redis queue. No code change required — BullMQ coordinates them automatically.

```
[API server]  ──adds jobs──►  [Redis Queue]  ◄──pull──  [Worker 1]
                                                  ◄──pull──  [Worker 2]
                                                  ◄──pull──  [Worker N]
```

**Tuning knobs:**

- Per-worker `concurrency` (currently 5): controls how many Docker containers run in parallel per worker process. Tune to host CPU/memory.
- Queue depth cap: reject requests past a threshold to protect the system under extreme load, returning `503 Try again later`.
- Worker replicas: add more machines to increase throughput linearly.

---

## 4. Failure Handling

**User-code failures (crash, timeout, OOM)** are captured as structured results — never crash the server:


| Failure                     | Result `status` | How                                                          |
| --------------------------- | --------------- | ------------------------------------------------------------ |
| Code throws / non-zero exit | `error`         | stderr returned                                              |
| Exceeds 5s                  | `timeout`       | `execFile` kills docker client + `docker rm -f` in `finally` |
| Output > 1 MB               | `error`         | `maxBuffer` exceeded                                         |


**Worker-level crash** (infrastructure failure): BullMQ marks just that job `failed` and the worker continues processing the next job. Other jobs are unaffected.

**Retries:** `attempts: 1` — disabled by default. Blindly retrying arbitrary user code can repeat side effects. For infrastructure failures (Docker daemon hiccup) a targeted retry on specific error codes would be safe, but that's an explicit opt-in.

**Blast radius:** one failed job = one failed job. The queue/worker model ensures that.

---

## 5. State & Persistence

**Job state lives in Redis via BullMQ.** The worker's return value (the result object) is stored as the job's `returnvalue`. `removeOnComplete: 1000` and `removeOnFail: 1000` cap the number of stored results so Redis doesn't fill up.

**On client disconnect:** the job keeps running. When the client reconnects it can:

1. Re-subscribe to `job:<id>` via Socket.io — if the job is still running, it will receive the final event.
2. Call a future `GET /jobs/:id` endpoint that reads the result from Redis using `queue.getJob(id)`.

**Why not in-memory only?** The Node process can restart. Redis survives restarts and is shared across multiple server replicas — it's the right middle ground between volatile memory and a heavy database.

---

## 6. Low-bandwidth Optimization

**For users on weak mobile connections:**

- **Output size cap** — `MAX_OUTPUT_BYTES = 1 MB` prevents giant payloads. For long-running scripts, stream incremental stdout events rather than one large final payload.
- **Small Socket.io frames** — status events carry only the delta (`{ job_id, status, result }`), not the full job object.
- **Gzip** — add `compression` middleware to Express to compress HTTP responses.
- **Chunked stdout streaming** — for future improvement: emit a `stdout` event per chunk as the container writes, so the user sees progress on slow links rather than waiting for the full result.
- **Smaller images** — `-alpine` images reduce pull time and container startup on workers with slow internet.

---

## 7. Operational Considerations

**Logging:** structured log per job — `{ job_id, user_id, language, duration_ms, result_status, timestamp }`. Use a library like `pino` for JSON logs that are easy to query.

**Monitoring metrics to watch:**

- BullMQ queue depth (proxy for backlog / slow workers)
- Worker concurrency utilization
- Container failure rate by language
- p50 / p95 / p99 execution time
- Redis memory usage

**Debugging failed runs:** persist stderr + the submitted code (keyed by `job_id`) to a separate log store. Be careful with privacy — sanitise before storing.

**Deployment:**

- API servers behind a load balancer.
- Workers as a scalable replica set (Kubernetes Deployment or ECS Service).
- Redis as a managed service (ElastiCache, Upstash) or containerized with persistence.
- Docker daemon available to workers — either Docker-in-Docker or a remote Docker API endpoint.
- In production: use the **Socket.io Redis adapter** so any API server can push to any connected client regardless of which instance handled their HTTP request.

---

## 8. Tradeoffs


| Decision                  | Choice made                | Alternative                      | Reason                                                                                   |
| ------------------------- | -------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------- |
| Sandbox                   | Docker container           | `vm`/`isolated-vm`/child_process | Docker = real OS isolation; others share host kernel — unsafe for untrusted code         |
| Worker location           | In-process with API (PoC)  | Separate worker service          | Simpler for PoC; production should split them and use Socket.io Redis adapter            |
| Retries                   | Off (`attempts: 1`)        | Auto-retry on infra errors       | Prevents side-effect duplication; safer default                                          |
| Result storage            | Redis (BullMQ returnvalue) | Database                         | Redis is fast and sufficient for short-lived results; DB adds complexity                 |
| Real-time                 | Socket.io rooms            | Polling / SSE                    | Push is more efficient than polling; SSE is one-way and harder to manage per-job routing |
| Container startup latency | Accepted (~100–300ms)      | Warm container pool              | Warm pools reduce latency but add complexity; acceptable at this scale                   |


**Performance vs cost:** more worker replicas + larger concurrency = lower latency but higher compute cost. Tune based on observed queue depth and p95 execution time.

**Simplicity vs scale:** the PoC runs worker in-process for simplicity. For real scale, split the API and workers into separate deployable units so they can scale independently — the API is CPU-light (just validates + enqueues), while workers are CPU/memory-heavy (Docker containers).