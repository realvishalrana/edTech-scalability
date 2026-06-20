import { useDraggable } from '@dnd-kit/core';

const PRIORITY_COLORS = {
  LOW: '#22c55e',
  MEDIUM: '#f59e0b',
  HIGH: '#ef4444',
  URGENT: '#7c3aed',
};

export default function TicketCard({ ticket, onCardClick, isOverlay }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ticket.id });

  const priorityColor = PRIORITY_COLORS[ticket.priority] || '#94a3b8';

  return (
    <div
      ref={setNodeRef}
      className={`card${isDragging ? ' dragging' : ''}${isOverlay ? ' overlay' : ''}`}
      style={{ borderLeft: `3px solid ${priorityColor}` }}
    >
      {/* Drag handle — only this element starts the drag */}
      <span className="grip" {...listeners} {...attributes} title="Drag to move">
        ⠿
      </span>

      {/* Clickable title area */}
      <div className="card-body" onClick={() => !isOverlay && onCardClick && onCardClick(ticket.id, ticket.title)}>
        <strong className="card-title">{ticket.title}</strong>

        {ticket.description && (
          <p className="card-desc">{ticket.description.slice(0, 60)}{ticket.description.length > 60 ? '…' : ''}</p>
        )}

        <div className="card-meta">
          <span
            className="prio-badge"
            style={{ background: priorityColor }}
          >
            {ticket.priority}
          </span>

          {ticket.assignee && <span className="tag">👤 {ticket.assignee}</span>}
          {ticket.teamTag && <span className="tag">🏷 {ticket.teamTag}</span>}

          <span className="card-counts">
            {ticket._count?.children > 0 && (
              <span className="count-badge" title="Subtasks">
                ⤷ {ticket._count.children}
              </span>
            )}
            {ticket._count?.comments > 0 && (
              <span className="count-badge" title="Comments">
                💬 {ticket._count.comments}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
