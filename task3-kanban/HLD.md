# HLD — Kanban Task Manager

---

## Phase 1 — Initial Design

### Architecture Overview

```mermaid
flowchart LR
    Browser["React 18\n(Vite, port 5173)"] -->|"REST API calls\naxios"| API["Express 5 API\n(port 5000)"]
    API -->|"Prisma ORM"| DB[(SQLite\ndev.db)]
    Browser <-->|"future: WebSocket\nfor real-time"| API
```

### Frontend Component Structure

```mermaid
flowchart TD
    App -->|"filters state"| FilterBar
    App -->|"filters prop + onCardClick"| Board
    Board -->|"one per status"| Column
    Column -->|"one per ticket"| TicketCard
    App -->|"ticketId prop"| TicketModal
    TicketModal -->|"subtask list"| SubtaskRow
    TicketModal -->|"comment list"| CommentRow
```

### Data Schema

```
Ticket
  id          String  (cuid)
  title       String
  description String?
  status      String  (BACKLOG | TODO | IN_PROGRESS | REVIEW | DONE)
  priority    String  (LOW | MEDIUM | HIGH | URGENT)
  assignee    String?
  teamTag     String?
  position    Int     (order within column)
  parentId    String? (self-reference → subtask)
  createdAt   DateTime
  updatedAt   DateTime

Comment
  id        String  (cuid)
  body      String
  author    String
  ticketId  String  (FK → Ticket)
  createdAt DateTime
```

The self-referencing `parentId` on `Ticket` implements an **adjacency list**: a ticket with `parentId = null` is top-level; one with a value is a subtask. `onDelete: SetNull` means deleting a parent orphans children as top-level tickets rather than cascade-deleting them.

### Typical Action — Moving a Card

```mermaid
sequenceDiagram
    participant U as User
    participant R as React (dnd-kit)
    participant A as Express API
    participant D as SQLite

    U->>R: drag card → drop on column
    R->>R: onDragEnd: active.id + over.id (column status)
    R->>A: PATCH /api/tickets/:id { status: "IN_PROGRESS" }
    A->>D: prisma.ticket.update(...)
    D-->>A: updated ticket
    A-->>R: 200 { ...ticket }
    R->>R: invalidateQueries(['tickets'])
    R->>A: GET /api/tickets
    A-->>R: full ticket list
    R->>U: board re-renders with new column
```

### API Routes Summary

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/tickets` | List + filter (status/priority/team/assignee) |
| `POST` | `/api/tickets` | Create |
| `GET` | `/api/tickets/:id` | Detail + children + comments |
| `PATCH` | `/api/tickets/:id` | Update any field (also: move = change status) |
| `DELETE` | `/api/tickets/:id` | Delete |
| `GET` | `/api/tickets/:id/comments` | List comments |
| `POST` | `/api/tickets/:id/comments` | Add comment |

---

## Phase 2 — Scaling to 100K+ Tickets / Thousands of Concurrent Users

```mermaid
flowchart LR
    Clients["React Clients"] -->|"REST"| LB["Load Balancer"]
    LB --> API1["API Instance 1"]
    LB --> API2["API Instance 2"]
    LB --> APIN["API Instance N"]
    API1 & API2 & APIN --> ORM["Prisma ORM"]
    ORM --> DB[(PostgreSQL\nRead Replica)]
    API1 & API2 & APIN -. cache .-> R[(Redis)]
    API1 & API2 & APIN -. pub/sub .-> WS["Socket.io\n+ Redis Adapter"]
    WS --> Clients
    API1 & API2 & APIN -. side-effects .-> Q["BullMQ\nJob Queue"]
```

### Database

**Switch to PostgreSQL.** Change one line in `schema.prisma`:
```
provider = "postgresql"
```
and set `DATABASE_URL` to the Postgres connection string. Everything else stays the same — this portability is a Prisma win.

**Indexes.** Already defined on `status`, `assignee`, `teamTag`. Add a composite `(status, position)` index for board queries that sort within a column. At 100K+ rows, queries without indexes become full table scans.

**Pagination.** Don't load all tickets at once. Use **cursor pagination** (not `OFFSET`) because `OFFSET N` requires the DB to scan and skip N rows — it degrades linearly. Cursor pagination: `WHERE id > lastSeenId ORDER BY id LIMIT 50`.

**Read replicas.** Board reads are much more frequent than writes. Route `GET` queries to a read replica and writes to the primary. Prisma supports this with `$extends` or a custom client.

**Sharding (future).** At millions of tickets, partition by `teamTag` or `projectId` so each team's data lives in its own shard, preventing one team's write volume from affecting others.

**Adjacency list → closure table.** If deep subtask nesting queries become a hotspot (e.g. "find all descendants"), the adjacency list requires recursive queries. A **closure table** (a separate table storing all ancestor-descendant pairs) makes these O(1) lookups at the cost of more writes. Evaluate at scale.

### Caching with Redis

Put Redis in front of expensive reads:

| What to cache | Cache key | Invalidate on |
|---|---|---|
| Board for a team | `board:{teamTag}` | Any ticket write for that team |
| Filter results | `tickets:{hash(filters)}` | Any ticket write |
| Team member list | `team:{tag}:members` | Member update |

Cache-invalidate on write, not on a timer, to avoid stale boards.

### Real-time Updates

When user A moves a card, user B should see it move instantly without refreshing. The current implementation uses React Query polling (refetch on mutation). For real-time:

1. Add **Socket.io** to the API server.
2. On a successful `PATCH /api/tickets/:id`, emit `ticket:updated` with the new ticket to a room named after the board (e.g. `board:{teamTag}`).
3. Clients subscribe to their board's room and update their React Query cache on receiving the event.
4. With multiple API instances, use the **Socket.io Redis adapter** so any instance can publish to any connected client — the same pattern from Task 2.

### Queues for Side Effects

Offload side-effects from the HTTP request path using **BullMQ** (the same queue from Task 2):

- Email/Slack notifications when a ticket is assigned
- Search index updates (Elasticsearch/Typesense)
- Audit log writes
- Webhook deliveries

This keeps the API fast — the request returns in milliseconds and the side-effects happen in the background.

### API Performance

**Avoid N+1 queries.** When listing tickets with comments, use Prisma `include` carefully — or omit comments from the list endpoint and only fetch them in the detail endpoint.

**Field selection.** The list endpoint doesn't need `description` or `comments`. Add `select` to only return what the board needs.

**Gzip.** Add `compression` middleware to Express.

**HTTP caching headers.** For stable reads (list of team members, static config), add `Cache-Control: max-age=60` headers.

### Rate Limiting

Use `express-rate-limit` backed by Redis to cap requests per user/IP. Prevents runaway clients from starving other users and protects the DB.

```js
const rateLimit = require('express-rate-limit');
const limiter = rateLimit({ windowMs: 60_000, max: 300, standardHeaders: true });
app.use('/api/', limiter);
```

### Horizontal Scaling

**Make the API stateless.** No in-memory session, no local file writes. State lives in PostgreSQL (durable) and Redis (live). This means you can run N identical API instances behind a load balancer with no coordination between them.

**Stateless checklist:**
- No `app.locals` data that differs per instance
- Session/auth stored in Redis or JWT (stateless token)
- No local filesystem writes (use object storage for uploads)

### Concurrency — Drag Conflicts

Two users drag the same card simultaneously. Without protection, the second write silently overwrites the first.

**Optimistic concurrency:** include `updatedAt` in the `PATCH` request. The server checks `WHERE id = ? AND updatedAt = ?`; if the row was updated since the client loaded it, return `409 Conflict`. The client re-fetches and shows the current state.

**Position races:** when multiple cards are reordered in the same column, use a fractional indexing scheme (e.g. `position` as a float between neighbours) or a dedicated reorder endpoint that locks the column atomically.
