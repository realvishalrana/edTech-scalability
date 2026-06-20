const { Queue } = require('bullmq');
const { connection } = require('./connection');

const executionQueue = new Queue('code-execution', { connection });

module.exports = { executionQueue };
