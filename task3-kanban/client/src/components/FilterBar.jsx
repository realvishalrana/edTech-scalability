export default function FilterBar({ filters, onChange }) {
  const set = (key, val) => onChange({ ...filters, [key]: val || undefined });

  return (
    <div className="filter-bar">
      <label>
        Status
        <select value={filters.status || ''} onChange={e => set('status', e.target.value)}>
          <option value="">All</option>
          <option value="BACKLOG">Backlog</option>
          <option value="TODO">Todo</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="REVIEW">Review</option>
          <option value="DONE">Done</option>
        </select>
      </label>

      <label>
        Priority
        <select value={filters.priority || ''} onChange={e => set('priority', e.target.value)}>
          <option value="">All</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </label>

      <label>
        Team
        <input
          placeholder="e.g. backend"
          value={filters.team || ''}
          onChange={e => set('team', e.target.value)}
        />
      </label>

      <label>
        Assignee
        <input
          placeholder="e.g. asha"
          value={filters.assignee || ''}
          onChange={e => set('assignee', e.target.value)}
        />
      </label>

      <button className="btn-ghost" onClick={() => onChange({})}>Clear</button>
    </div>
  );
}
