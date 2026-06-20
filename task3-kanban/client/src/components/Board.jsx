import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useTickets } from '../hooks/useTickets';
import Column from './Column';
import TicketCard from './TicketCard';

const COLUMNS = [
  { id: 'BACKLOG', label: 'Backlog' },
  { id: 'TODO', label: 'Todo' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'REVIEW', label: 'Review' },
  { id: 'DONE', label: 'Done' },
];

export default function Board({ filters, onCardClick }) {
  const { tickets, isLoading, moveTicket } = useTickets(filters);
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const activeTicket = tickets.find(t => t.id === activeId);

  function handleDragStart(event) {
    setActiveId(event.active.id);
  }

  function handleDragEnd(event) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const ticket = tickets.find(t => t.id === active.id);
    if (ticket && ticket.status !== over.id) {
      moveTicket.mutate({ id: active.id, status: over.id });
    }
  }

  function handleDragCancel() {
    setActiveId(null);
  }

  if (isLoading) return <p className="loading">Loading board…</p>;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="board">
        {COLUMNS.map(col => (
          <Column
            key={col.id}
            column={col}
            tickets={tickets.filter(t => t.status === col.id && !t.parentId)}
            onCardClick={onCardClick}
            activeId={activeId}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTicket ? (
          <TicketCard ticket={activeTicket} isOverlay />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
