const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const { createBullBoard } = require('@bull-board/api');
const { BullMQAdapter } = require('@bull-board/api/bullMQAdapter');
const { ExpressAdapter } = require('@bull-board/express');

const { PORT } = require('./config');
const executeRoute = require('./routes/execute');
const { executionQueue } = require('./queue/queue');
const { initIo } = require('./sockets/io');
const { startWorker } = require('./queue/worker');

const app = express();
app.use(express.json());
app.use(express.static('public'));

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/execute', executeRoute);

const boardAdapter = new ExpressAdapter();
boardAdapter.setBasePath('/admin/queues');
createBullBoard({ queues: [new BullMQAdapter(executionQueue)], serverAdapter: boardAdapter });
app.use('/admin/queues', boardAdapter.getRouter());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// initIo MUST run before startWorker so emitStatus has a live io reference
initIo(io);

io.on('connection', (socket) => {
  socket.on('subscribe', (jobId) => socket.join(`job:${jobId}`));
});

// Worker runs in the same process (PoC). For production, split into a separate service
// and use the Socket.io Redis adapter so any server instance can push to any client.
startWorker();

server.listen(PORT, () => console.log(`Server + sockets on http://localhost:${PORT}`));
