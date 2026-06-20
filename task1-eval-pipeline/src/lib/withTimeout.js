/**
 * withTimeout(promise, ms) -> Promise
 * Resolves/rejects with whichever settles first: the real work or the timer.
 * Set ms > the expected operation duration — here 3000ms > mock's 2000ms delay.
 */
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('operation_timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

module.exports = { withTimeout };
