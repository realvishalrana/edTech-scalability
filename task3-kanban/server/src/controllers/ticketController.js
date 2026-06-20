const ticketService = require('../services/ticketService');

const VALID_STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

async function list(req, res) {
  try {
    const tickets = await ticketService.list(req.query);
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function create(req, res) {
  const { title, status, priority } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });
  if (status && !VALID_STATUSES.includes(status))
    return res.status(400).json({ error: `status must be one of ${VALID_STATUSES.join(', ')}` });
  if (priority && !VALID_PRIORITIES.includes(priority))
    return res.status(400).json({ error: `priority must be one of ${VALID_PRIORITIES.join(', ')}` });

  try {
    const ticket = await ticketService.create(req.body);
    res.status(201).json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getById(req, res) {
  try {
    const ticket = await ticketService.getById(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'ticket not found' });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function update(req, res) {
  const { status, priority } = req.body;
  if (status && !VALID_STATUSES.includes(status))
    return res.status(400).json({ error: `status must be one of ${VALID_STATUSES.join(', ')}` });
  if (priority && !VALID_PRIORITIES.includes(priority))
    return res.status(400).json({ error: `priority must be one of ${VALID_PRIORITIES.join(', ')}` });

  try {
    const ticket = await ticketService.update(req.params.id, req.body);
    res.json(ticket);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'ticket not found' });
    res.status(500).json({ error: err.message });
  }
}

async function remove(req, res) {
  try {
    await ticketService.remove(req.params.id);
    res.status(204).end();
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'ticket not found' });
    res.status(500).json({ error: err.message });
  }
}

module.exports = { list, create, getById, update, remove };
