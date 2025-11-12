const express = require('express');
const routes = require('./routes');
const { connect } = require('./mongo');
const listener = require('./listener');
const redis = require('./redisClient');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());
app.use('/', routes);

// Health endpoint: checks MongoDB and Redis connectivity
app.get('/health', async (req, res) => {
  try {
    // mongoose.connection.readyState: 1 = connected
    const mongoState = mongoose.connection && mongoose.connection.readyState === 1;
    const pong = await redis.ping();
    if (mongoState && pong === 'PONG') return res.json({ status: 'ok' });
    return res.status(500).json({ status: 'error', mongo: mongoState, redis: pong });
  } catch (err) {
    console.error('health error', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

const port = process.env.PORT || 5000;
connect().then(() => {
  app.listen(port, () => console.log('Auth service listening on', port));
}).catch(err => console.error(err));
