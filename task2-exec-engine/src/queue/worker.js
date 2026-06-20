const { Worker } = require('bullmq');
const { connection } = require('./connection');
const { runInDocker } = require('../runner/dockerRunner');
const { emitStatus } = require('../sockets/io');

/**
 * startWorker() — call once from server.js.
 * concurrency: 5 = up to 5 Docker containers running in parallel per process.
 * attempts: 1 = no auto-retry of arbitrary user code (side-effect safety).
 */
function startWorker() {
  const worker = new Worker(
    'code-execution',
    async (job) => {
      const { language, code } = job.data;

      emitStatus(job.id, { status: 'running' });

      const result = await runInDocker({ language, code });

      const finalStatus = result.status === 'timeout' ? 'failed' : 'completed';
      emitStatus(job.id, { status: finalStatus, result });

      return result;
    },
    { connection, concurrency: 5 }
  );

  worker.on('failed', (job, err) => {
    if (job) {
      emitStatus(job.id, {
        status: 'failed',
        result: { status: 'error', output: String(err.message), execution_time_ms: 0 },
      });
    }
  });

  return worker;
}

module.exports = { startWorker };
