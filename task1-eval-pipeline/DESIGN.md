# DESIGN.md — Part B: System Design Answers

---

## Q1 — Drop-off / resume after a dropped connection

**Problem:** A student on a cheap phone with patchy internet starts an interview, loses signal mid-way, reconnects. They must resume from where they stopped — not restart.

**Approach: checkpoint after every answer**

After the student submits each answer the server immediately persists the current session state keyed by `interview_id`:

```
{
  interview_id,
  user_id,
  current_question_index,
  answers: [...],        // answers so far
  scores_so_far: [...],  // partial grades already computed
  status: "in_progress"
}
```

On reconnect the client calls `GET /interview/:id/state`; the server returns the saved checkpoint and the client fast-forwards the UI to the right question.

**Idempotency:** If the same answer is re-submitted due to a retry (double-tap on flaky network), the server de-dupes by a client-generated `answer_id` so scores are not double-counted.

**Storage choice:** Redis for the live session (fast reads/writes, auto-expiry after e.g. 24 h) + a relational DB write at the end for the permanent record.

```
Client ──POST /interview/:id/answer──► Server
                                         │
                                    persist to Redis
                                         │
                                    async grade (mockAi)
                                         │
                                    update Redis with score
                                         │
                                    200 OK → client advances
```

**Trade-off:** More writes per session, but reliability wins for this demographic where dropped connections are the norm.

---

## Q2 — State management: client vs server vs hybrid

**Recommendation: hybrid — server is the source of truth, client holds a thin optimistic cache.**


| Location    | Pros                          | Cons                                                              |
| ----------- | ----------------------------- | ----------------------------------------------------------------- |
| Client-only | Fast, no round-trips          | Lost when cheap phone's browser is killed or RAM is reclaimed     |
| Server-only | Reliable, survives reconnects | Every interaction needs a round-trip; feels laggy on bad internet |
| **Hybrid**  | Reliable + snappy             | Slightly more complexity                                          |


**How hybrid works here:**

- **Server (Redis)** — authoritative live state: current question, answers, partial scores. Survives any client crash.
- **Client cache** — optimistic copy for instant UI updates. On reconnect the client calls `GET /interview/:id/state`, diffs its local copy against the server's, and re-syncs.
- On reconnect: server response wins any conflict.

**Why Redis for the live layer?** Interview sessions are short-lived (minutes), read/written on every interaction, and benefit from sub-millisecond latency. Redis is in-memory and ideal for this access pattern; the DB handles the durable end-of-session record.

---

## Q3 — Safe role versioning (publish without breaking live sessions)

**Problem:** An admin edits a role's questions or thresholds and hits "Publish". Students mid-interview must not suddenly see different questions or have their partial scores re-calculated against new thresholds.

**Approach: immutable versioned role objects**

Each published role gets a permanent, immutable ID:

```
role_config_v1  (published 2026-01-01)
role_config_v2  (published 2026-06-01)
```

- When a new session starts it is **pinned** to the current default version: `session.role_version = "v2"`.
- "Publish" only moves a pointer (`default_version = "v2"`). It never mutates `v1`.
- A live session always loads its pinned version — it is unaffected by any future publish.

**Bonus: status pipeline for safe rollout**

```
draft ──(vet)──► vetted ──(approve)──► published
```

Only `published` versions are offered to new sessions. `draft` and `vetted` versions can be previewed internally without risk.

**Trade-off:** Old versions accumulate in storage. A cleanup job can archive versions that have no active sessions pinned to them.

---

## Q4 — Caching & queuing for 5,000 concurrent voice users

### TTS cache — interviewer prompts

The questions an AI interviewer speaks are **fixed text per role**. Synthesising audio costs money and adds 200–800 ms latency. Since the text is identical for every student:

```
On first synthesis → store audio file in object storage (S3/CDN)
On subsequent requests → serve the cached file directly
```

Cache key: `hash(role_version + question_index + voice_id)`. Result: near-zero TTS cost and latency for all but the first student on a new role version.

### STT + LLM queue — student answers

Transcription and grading are CPU/GPU-heavy. 5,000 simultaneous submissions would overload any fixed worker pool:

```
POST /evaluate
     │
     ▼
Job queue (e.g. BullMQ / SQS)
     │
     ▼
Worker pool (N workers)
     │
     ▼
Result stored in Redis → client polls or receives via WebSocket
```

The queue absorbs bursts and turns a spike into a manageable backlog instead of a crash. Workers auto-scale based on queue depth.

### Connection pooling + pre-warm

- Keep a **warm pool** of model API connections so the first request of a burst doesn't pay a cold-start penalty.
- Pre-synthesise TTS audio for common phrases ("Let's begin", "Take your time") at deploy time.

### Latency vs accuracy on weak networks

On 2G/3G, prefer **streaming partial STT** (send audio chunks as they arrive rather than waiting for silence) with a smaller, faster model. A slightly lower accuracy score is a better UX trade-off than a 5-second lag that makes the conversation feel broken.