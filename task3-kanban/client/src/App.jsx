import { useState } from 'react';
import { useTickets } from './hooks/useTickets';
import Board from './components/Board';
import FilterBar from './components/FilterBar';
import TicketModal from './components/TicketModal';

export default function App() {
  const [filters, setFilters] = useState({});
  const [navStack, setNavStack] = useState([]); // [{ id, title }, ...]
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', priority: 'MEDIUM', teamTag: '', assignee: '' });

  const { createTicketMut } = useTickets(filters);

  const currentTicketId = navStack.length > 0 ? navStack[navStack.length - 1].id : null;

  // Open a ticket from the board card — title comes from the in-memory tickets list
  const handleCardClick = (id, title) => setNavStack([{ id, title }]);

  // Drill into a subtask — title comes from the child object already loaded in the modal
  const handleOpenTicket = (id, title) => setNavStack(s => [...s, { id, title }]);

  // Go back one level
  const handleBack = () => setNavStack(s => s.slice(0, -1));

  // Jump to a specific breadcrumb position (truncates anything after it)
  const handleBreadcrumbNav = (idx) => setNavStack(s => s.slice(0, idx + 1));

  const handleCreate = () => {
    if (!form.title) return;
    createTicketMut.mutate(form, {
      onSuccess: () => {
        setForm({ title: '', priority: 'MEDIUM', teamTag: '', assignee: '' });
        setShowCreate(false);
      },
    });
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Kanban Board</h1>
        <button className="btn-primary" onClick={() => setShowCreate(s => !s)}>
          {showCreate ? 'Cancel' : '+ New Ticket'}
        </button>
      </header>

      {showCreate && (
        <div className="create-form">
          <input
            className="input-full"
            placeholder="Ticket title *"
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            onKeyDown={e => e.key === 'Enter' && handleCreate()}
          />
          <div className="create-row">
            <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
            <input
              placeholder="Team"
              value={form.teamTag}
              onChange={e => setForm({ ...form, teamTag: e.target.value })}
            />
            <input
              placeholder="Assignee"
              value={form.assignee}
              onChange={e => setForm({ ...form, assignee: e.target.value })}
            />
            <button className="btn-primary" disabled={!form.title} onClick={handleCreate}>
              Create
            </button>
          </div>
        </div>
      )}

      <FilterBar filters={filters} onChange={setFilters} />

      <Board filters={filters} onCardClick={handleCardClick} />

      {currentTicketId && (
        <TicketModal
          ticketId={currentTicketId}
          navStack={navStack}
          onClose={() => setNavStack([])}
          onBack={navStack.length > 1 ? handleBack : null}
          onOpenTicket={handleOpenTicket}
          onBreadcrumbNav={handleBreadcrumbNav}
        />
      )}
    </div>
  );
}
