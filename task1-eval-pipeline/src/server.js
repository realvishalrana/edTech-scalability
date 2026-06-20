const express = require('express');
const evaluateRoute = require('./routes/evaluate');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/evaluate', evaluateRoute);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));

module.exports = app;
