import { useState } from 'react';
import { useTicketDetail } from '../hooks/useTicketDetail';

const STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function TicketModal({
  ticketId,
  navStack = [],
  onClose,
  onBack,
  onOpenTicket,
  onBreadcrumbNav,
}) {
  const { ticket, isLoading, updateMut, deleteMut, addSubtaskMut, addCommentMut } = useTicketDetail(ticketId);

  const [commentText, setCommentText] = useState('');
  const [commentAuthor, setCommentAuthor] = useState('');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({});

  if (isLoading || !ticket) return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <p className="loading">Loading…</p>
      </div>
    </div>
  );

  const startEdit = () => {
    setEditData({
      title: ticket.title,
      description: ticket.description || '',
      status: ticket.status,
      priority: ticket.priority,
      assignee: ticket.assignee || '',
      teamTag: ticket.teamTag || '',
    });
    setEditing(true);
  };

  const handleSave = () => {
    updateMut.mutate(editData, { onSuccess: () => setEditing(false) });
  };

  const handleDelete = () => {
    deleteMut.mutate(undefined, { onSuccess: onClose });
  };

  const handleAddSubtask = () => {
    if (!subtaskTitle) return;
    addSubtaskMut.mutate(subtaskTitle, { onSuccess: () => setSubtaskTitle('') });
  };

  const handleAddComment = () => {
    if (!commentText) return;
    addCommentMut.mutate(
      { body: commentText, author: commentAuthor },
      { onSuccess: () => { setCommentText(''); setCommentAuthor(''); } }
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>

        {/* Breadcrumb navigation */}
        <nav className="breadcrumb">
          <span className="bc-item bc-home" onClick={onClose}>Board</span>
          {navStack.map((item, idx) => (
            <span key={item.id} className="bc-seg">
              <span className="bc-sep">›</span>
              <span
                className={`bc-item${idx === navStack.length - 1 ? ' bc-current' : ''}`}
                onClick={() => idx < navStack.length - 1 && onBreadcrumbNav && onBreadcrumbNav(idx)}
              >
                {item.title}
              </span>
            </span>
          ))}
        </nav>

        {/* Back button (only visible when drilled in 2+ levels) */}
        {onBack && (
          <div className="modal-nav">
            <button className="btn-back" onClick={onBack}>← Back</button>
            {/* Parent hint: shown when the ticket has a parent but we're at stack root */}
            {ticket.parent && navStack.length <= 1 && (
              <span
                className="parent-hint"
                onClick={() => onOpenTicket && onOpenTicket(ticket.parent.id, ticket.parent.title)}
              >
                ↑ {ticket.parent.title}
              </span>
            )}
          </div>
        )}

        {/* Parent hint at root level (no back button showing) */}
        {!onBack && ticket.parent && (
          <div className="modal-nav">
            <span
              className="parent-hint"
              onClick={() => onOpenTicket && onOpenTicket(ticket.parent.id, ticket.parent.title)}
            >
              ↑ Parent: {ticket.parent.title}
            </span>
          </div>
        )}

        {/* Header / Edit form */}
        {editing ? (
          <div className="modal-edit">
            <input
              className="input-full"
              value={editData.title}
              onChange={e => setEditData({ ...editData, title: e.target.value })}
              placeholder="Title"
            />
            <textarea
              className="input-full"
              rows={3}
              value={editData.description}
              onChange={e => setEditData({ ...editData, description: e.target.value })}
              placeholder="Description"
            />
            <div className="edit-row">
              <label>Status
                <select value={editData.status} onChange={e => setEditData({ ...editData, status: e.target.value })}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label>Priority
                <select value={editData.priority} onChange={e => setEditData({ ...editData, priority: e.target.value })}>
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label>Assignee
                <input value={editData.assignee} onChange={e => setEditData({ ...editData, assignee: e.target.value })} placeholder="assignee" />
              </label>
              <label>Team
                <input value={editData.teamTag} onChange={e => setEditData({ ...editData, teamTag: e.target.value })} placeholder="team" />
              </label>
            </div>
            <div className="edit-actions">
              <button className="btn-primary" onClick={handleSave}>Save</button>
              <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="modal-header">
            <h2>{ticket.title}</h2>
            {ticket.description && <p className="description">{ticket.description}</p>}
            <div className="modal-meta">
              <span className="badge">{ticket.status}</span>
              <span className="badge">{ticket.priority}</span>
              {ticket.assignee && <span className="badge">👤 {ticket.assignee}</span>}
              {ticket.teamTag && <span className="badge">🏷 {ticket.teamTag}</span>}
            </div>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={startEdit}>Edit</button>
              <button className="btn-danger" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        )}

        {/* Subtasks */}
        <section className="modal-section">
          <h4>Subtasks ({ticket.children?.length || 0})</h4>
          {ticket.children?.map(child => (
            <div
              key={child.id}
              className="subtask-row clickable"
              onClick={() => onOpenTicket && onOpenTicket(child.id, child.title)}
              title="Open subtask"
            >
              <span className={`badge small ${child.status === 'DONE' ? 'done' : ''}`}>{child.status}</span>
              <span className="subtask-title">{child.title}</span>
              {child._count?.children > 0 && (
                <span className="count-badge" title="Has subtasks">⤷ {child._count.children}</span>
              )}
              <span className="subtask-arrow">→</span>
            </div>
          ))}
          <div className="add-row">
            <input
              placeholder="New subtask title…"
              value={subtaskTitle}
              onChange={e => setSubtaskTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddSubtask()}
            />
            <button className="btn-primary" disabled={!subtaskTitle} onClick={handleAddSubtask}>
              + Add
            </button>
          </div>
        </section>

        {/* Comments */}
        <section className="modal-section">
          <h4>Comments ({ticket.comments?.length || 0})</h4>
          <div className="comments-list">
            {ticket.comments?.map(c => (
              <div key={c.id} className="comment">
                <div className="comment-avatar">{(c.author || '?')[0]}</div>
                <div className="comment-content">
                  <div className="comment-header">
                    <span className="comment-author">{c.author}</span>
                    <span className="comment-time">{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="comment-body">{c.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="add-comment">
            <input
              placeholder="Your name"
              value={commentAuthor}
              onChange={e => setCommentAuthor(e.target.value)}
            />
            <textarea
              placeholder="Add a comment…"
              rows={2}
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
            />
            <button className="btn-primary" disabled={!commentText} onClick={handleAddComment}>
              Post
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
