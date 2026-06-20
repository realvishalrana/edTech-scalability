const commentService = require('../services/commentService');

async function list(req, res) {
  try {
    const comments = await commentService.listByTicket(req.params.id);
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function create(req, res) {
  const { body } = req.body;
  if (!body) return res.status(400).json({ error: 'body is required' });

  try {
    const comment = await commentService.create(req.params.id, req.body);
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { list, create };
