# task3-kanban

A lightweight Jira-like Kanban board. Create tickets, drag them across five columns (Backlog → Todo → In Progress → Review → Done), open a ticket to add subtasks and comments, and filter the board by status, priority, team, or assignee. Every change persists to the database.

---

## Setup

### 1. Backend

```bash
cd server
npm install
# Database is SQLite — no extra setup needed
npx prisma migrate dev --name init   # creates dev.db and runs migrations
npm run dev                          # starts on http://localhost:5000
```

### 2. Frontend (separate terminal)

```bash
cd client
npm install
npm run dev     # starts on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

### Optional: Prisma Studio (visual DB browser)

```bash
cd server
npx prisma studio    # http://localhost:5555
```

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend framework | Express 5 + CommonJS | Simple, consistent with other tasks |
| ORM | Prisma 5 | Beginner-friendly schema + migrations + auto-generated client |
| Database | SQLite (file-based) | Zero setup for local dev; switch to Postgres by changing one line in schema |
| Frontend | React 18 + Vite | Fast dev server, standard toolchain |
| Drag & drop | @dnd-kit/core | Maintained, works in React 18 StrictMode (react-beautiful-dnd does not) |
| Server state | @tanstack/react-query | Handles caching, loading states, and refetch after mutations |
| HTTP client | axios | Simple, consistent API |

---

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/tickets` | List tickets. Supports `?status=&priority=&team=&assignee=` |
| `POST` | `/api/tickets` | Create a ticket |
| `GET` | `/api/tickets/:id` | One ticket + children + comments |
| `PATCH` | `/api/tickets/:id` | Update any field — also used to move a card (change `status`) |
| `DELETE` | `/api/tickets/:id` | Delete a ticket |
| `GET` | `/api/tickets/:id/comments` | List comments |
| `POST` | `/api/tickets/:id/comments` | Add a comment |

Ticket shape:
```json
{
  "id": "cmq...",
  "title": "Login API",
  "description": "Build POST /login",
  "status": "TODO",
  "priority": "HIGH",
  "assignee": "asha",
  "teamTag": "backend",
  "position": 0,
  "parentId": null,
  "createdAt": "2026-06-18T10:00:00.000Z"
}
```

---

## Design choices

**Status = column.** A ticket's `status` field (`BACKLOG`, `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`) directly maps to a column on the board. Moving a card is just a `PATCH` of the `status` field — no special "move" endpoint needed.

**Subtasks shown in detail view, not on board.** Top-level tickets (`parentId = null`) appear as draggable cards. Subtasks are visible only inside the parent's modal. This keeps the board readable while still modelling hierarchy.

**Server-side filtering.** Filters are passed as query params to `GET /api/tickets` and applied in the Prisma `where` clause — not client-side. This is both correct and scalable: at 100K+ tickets you can't load everything and filter in the browser.

**@dnd-kit vs react-beautiful-dnd.** `react-beautiful-dnd` is effectively unmaintained and throws errors in React 18 StrictMode. `@dnd-kit` is the modern replacement with first-class React 18 support.

**Drag persists to DB.** `onDragEnd` fires `updateTicket(id, { status })` and then invalidates the React Query cache, triggering a refetch. The card's new position is therefore saved in the DB — it survives a page refresh.
