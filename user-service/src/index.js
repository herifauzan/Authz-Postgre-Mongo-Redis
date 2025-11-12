const express = require('express');
const bodyParser = require('body-parser');
const routes = require('./routes');
const pool = require('./db');
const Redis = require('ioredis');

const app = express();
app.use(bodyParser.json());
app.use('/', routes);

// Health endpoint: checks Postgres and Redis connectivity
app.get('/health', async (req, res) => {
  const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  try {
    // check postgres
    await pool.query('SELECT 1');
    // check redis
    const pong = await redis.ping();
    redis.disconnect();
    if (pong === 'PONG') return res.json({ status: 'ok' });
    return res.status(500).json({ status: 'redis_error' });
  } catch (err) {
    console.error('health error', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log('User service listening on', port));
