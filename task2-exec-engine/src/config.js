module.exports = {
  PORT: process.env.PORT || 4000,
  EXEC_TIMEOUT_MS: 5000,
  MAX_OUTPUT_BYTES: 1024 * 1024, // 1 MB
  LANGUAGES: {
    javascript: {
      image: 'node:20-alpine',
      file: 'code.js',
      cmd: ['node', '/sandbox/code.js'],
    },
    python: {
      image: 'python:3.12-alpine',
      file: 'code.py',
      cmd: ['python3', '/sandbox/code.py'],
    },
  },
};
