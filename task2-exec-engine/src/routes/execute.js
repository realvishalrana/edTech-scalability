const express = require('express');
const router = express.Router();
const { executionQueue } = require('../queue/queue');
const { emitStatus } = require('../sockets/io');

router.post('/', async (req, res) => {
  const { user_id, language, code } = req.body || {};

  if (!language || typeof code !== 'string') {
    return res.status(400).json({ error: 'language and code are required' });
  }
  if (!['javascript', 'python'].includes(language)) {
    return res.status(400).json({ error: 'language must be javascript or python' });
  }

  const job = await executionQueue.add(
    'run',
    { user_id, language, code },
    { attempts: 1, removeOnComplete: 1000, removeOnFail: 1000 }
  );

  emitStatus(job.id, { status: 'queued' });
  return res.status(202).json({ job_id: job.id, status: 'queued' });
});

module.exports = router;
  