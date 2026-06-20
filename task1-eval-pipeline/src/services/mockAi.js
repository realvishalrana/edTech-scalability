// Simulates a call to a slow, sometimes-failing AI grader.
// No real API key, no network call — pure simulation.

function randomScore() {
  return Math.floor(Math.random() * 10) + 1;
}

/**
 * gradeTranscript(payload) -> Promise<{ knowledge, pacing, filler_words }>
 * - waits 2 seconds (simulates network + model latency)
 * - 10% of the time it rejects (simulates a timeout/outage)
 */
function gradeTranscript(payload) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.10) {
        return reject(new Error('mock_ai_timeout'));
      }
      resolve({
        knowledge: randomScore(),
        pacing: randomScore(),
        filler_words: randomScore(),
      });
    }, 2000);
  });
}

module.exports = { gradeTranscript };
