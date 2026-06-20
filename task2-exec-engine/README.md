# task2-exec-engine

A backend service that safely runs untrusted JavaScript and Python code submitted by users. Each job runs in an isolated, network-less Docker container with strict resource limits, while real-time status updates are pushed to the client over WebSockets.

---

## Setup

### 1. Prerequisites

- **Docker Desktop** installed and running
- **Node.js v20+**

Verify Docker works:
```bash
docker run --rm hello-world
```

### 2. Start Redis

```bash
docker-compose up -d
# or manually:
docker run -d --name redis -p 6379:6379 redis:7-alpine
```

### 3. Pull language images (one-time)

```bash
bash scripts/pull-images.sh
# or manually:
docker pull node:20-alpine
docker pull python:3.12-alpine
```

### 4. Install dependencies and start

```bash
npm install
npm run dev    # nodemon auto-restart
# or
npm start
```

Server starts on **http://localhost:4000**.

---

## Usage

### Submit a job (HTTP)

```bash
curl -X POST http://localhost:4000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user-123",
    "language": "javascript",
    "code": "console.log(\"Hello World\")"
  }'
```

Immediate response (HTTP 202):
```json
{ "job_id": "1", "status": "queued" }
```

### Receive live updates (WebSocket)

```js
const socket = io('http://localhost:4000');
socket.emit('subscribe', jobId);
socket.on('status', (event) => console.log(event));
```

Events arrive in order: `queued → running → completed` (or `failed`).

### Final result shape

```json
{
  "job_id": "1",
  "status": "completed",
  "result": {
    "status": "success",
    "output": "Hello World\n",
    "execution_time_ms": 623
  }
}
```

`result.status` is one of: `success | error | timeout`

### Bad input (HTTP 400)

```json
{ "error": "language and code are required" }
```

### Browser test page

Open **http://localhost:4000/test.html** to interact via the UI and watch the live lifecycle.

---

## Tech stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Express 5 | Simple, well-documented |
| Real-time | Socket.io | Bidirectional push with room support |
| Job queue | BullMQ + Redis | Durable queue, backpressure, horizontal scaling |
| Sandbox | Docker CLI via `child_process` | Real OS-level isolation; debuggable by hand |
| IDs | Auto-increment (BullMQ) | Simple, unique per queue |
| Module system | CommonJS | No transpilation needed |

---

## How execution works

1. `POST /execute` validates the request and adds a job to the BullMQ queue (Redis-backed). Returns `202` with a `job_id` immediately.
2. The BullMQ worker (running in-process) picks up the job and emits `running` via Socket.io.
3. The worker calls `runInDocker()`, which writes the code to a temp file, mounts it into a locked-down container, and runs it via `child_process.execFile`.
4. When the container exits, the result (`success / error / timeout`) is returned to the worker.
5. The worker emits the final status + result over the Socket.io room `job:<id>`, then stores the result in Redis.

---

## Security — Docker flags explained

| Flag | Protects against |
|---|---|
| `--network none` | Code phoning home, attacking internal services |
| `--memory 256m` | Memory exhaustion / OOM attacks on the host |
| `--cpus 0.5` | CPU starvation of other jobs and the host |
| `--pids-limit 64` | Fork bombs spawning unlimited processes |
| `--read-only` | Code modifying the container image or mounted files |
| `--tmpfs /tmp:size=16m` | Disk exhaustion (small writable scratch only) |
| `-v dir:/sandbox:ro` | Code reading/writing outside its own directory |
| `--rm` | Dead containers accumulating on the host |
| Named container + `docker rm -f` in `finally` | Zombie containers after timeout |
