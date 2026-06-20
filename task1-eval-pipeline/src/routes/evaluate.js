const express = require('express');
const router = express.Router();

const { gradeTranscript } = require('../services/mockAi');
const { decideRemediation } = require('../services/remediation');
const { withTimeout } = require('../lib/withTimeout');
const { CircuitBreaker } = require('../lib/circuitBreaker');

// Module-level singleton — must persist across requests to track failure counts
const breaker = new CircuitBreaker({ failureThreshold: 3, cooldownMs: 10000 });
const AI_TIMEOUT_MS = 3000; // above mock's 2000ms delay

function validate(body) {
  if (!body || typeof body !== 'object') return 'missing body';
  if (!body.interview_id) return 'interview_id is required';
  if (!body.user_id) return 'user_id is required';
  if (!body.transcript) return 'transcript is required';
  return null;
}

router.post('/', async (req, res) => {
  const body = req.body;
  const validationError = validate(body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  const base = {
    interview_id: body.interview_id,
    user_id: body.user_id,
    evaluated_at: new Date().toISOString(),
  };

  try {
    const scores = await breaker.call(() =>
      withTimeout(gradeTranscript(body), AI_TIMEOUT_MS)
    );

    const thresholds = body.role_config?.thresholds || {};
    const remediation = decideRemediation(scores, thresholds);

    return res.json({ ...base, status: 'completed', scores, remediation });
  } catch (err) {
    console.warn(`Grading failed for ${body.interview_id}: ${err.message}`);
    return res.json({
      ...base,
      status: 'pending',
      scores: null,
      remediation: [],
      reason: err.message === 'circuit_open' ? 'ai_circuit_open' : 'ai_unavailable',
    });
  }
});

module.exports = router;
