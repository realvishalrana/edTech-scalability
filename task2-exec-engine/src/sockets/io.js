let io = null;

/** Called once from server.js after the http.Server is created. */
function initIo(serverIo) {
  io = serverIo;
}

/**
 * emitStatus(jobId, payload)
 * Pushes a status update to everyone subscribed to job:<jobId>.
 * Safe to call before initIo — silently no-ops.
 */
function emitStatus(jobId, payload) {
  if (!io) return;
  io.to(`job:${jobId}`).emit('status', { job_id: jobId, ...payload });
}

module.exports = { initIo, emitStatus };
