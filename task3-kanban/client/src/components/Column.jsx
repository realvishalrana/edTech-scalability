import { useDroppable } from '@dnd-kit/core';
import TicketCard from './TicketCard';

export default function Column({ column, tickets, onCardClick, activeId }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div ref={setNodeRef} className={`column${isOver ? ' over' : ''}`}>
      <div className="column-header">
        <h3>{column.label}</h3>
        <span className="count">{tickets.length}</span>
      </div>
      <div className="column-body">
        {tickets.map(t => (
          <TicketCard
            key={t.id}
            ticket={t}
            onCardClick={onCardClick}
          />
        ))}
        {tickets.length === 0 && (
          <p className="empty-col">No tickets — drag one here</p>
        )}
      </div>
    </div>
  );
}
