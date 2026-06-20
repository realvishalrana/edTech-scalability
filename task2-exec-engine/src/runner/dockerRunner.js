const { execFile } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { LANGUAGES, EXEC_TIMEOUT_MS, MAX_OUTPUT_BYTES } = require('../config');

/**
 * runInDocker({ language, code })
 * -> Promise<{ status: 'success'|'error'|'timeout', output: string, execution_time_ms: number }>
 *
 * Only throws for unexpected infrastructure failures (e.g. Docker not installed).
 * User-code errors, timeouts, and crashes are returned as structured results.
 */
async function runInDocker({ language, code }) {
  const cfg = LANGUAGES[language];
  if (!cfg) {
    return { status: 'error', output: `Unsupported language: ${language}`, execution_time_ms: 0 };
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'exec-'));
  const containerName = 'exec-' + crypto.randomUUID();
  const startedAt = Date.now();

  try {
    await fs.writeFile(path.join(dir, cfg.file), code, 'utf8');

    const args = [
      'run', '--rm',
      '--name', containerName,
      '--network', 'none',
      '--memory', '256m',
      '--cpus', '0.5',
      '--pids-limit', '64',
      '--read-only',
      '--tmpfs', '/tmp:size=16m',
      '-v', `${dir}:/sandbox:ro`,
      cfg.image,
      ...cfg.cmd,
    ];

    const result = await new Promise((resolve) => {
      execFile(
        'docker',
        args,
        { timeout: EXEC_TIMEOUT_MS, killSignal: 'SIGKILL', maxBuffer: MAX_OUTPUT_BYTES },
        (err, stdout, stderr) => {
          const ms = Date.now() - startedAt;
          if (err && err.killed) {
            return resolve({ status: 'timeout', output: 'Execution timed out', execution_time_ms: ms });
          }
          if (err) {
            return resolve({ status: 'error', output: (stderr || err.message).toString(), execution_time_ms: ms });
          }
          return resolve({ status: 'success', output: stdout.toString(), execution_time_ms: ms });
        }
      );
    });

    return result;
  } finally {
    // Belt-and-suspenders: force-remove container (may still be alive after timeout)
    // and clean up temp directory. Both fire-and-forget.
    execFile('docker', ['rm', '-f', containerName], () => {});
    fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = { runInDocker };
