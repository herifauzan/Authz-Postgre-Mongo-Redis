const express = require('express');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const redis = require('./redisClient');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'secret';
const TOKEN_TTL = 60 * 60 * 24; // 1 day

// NOTE: Registration endpoint removed. User creation is performed by user-service and replicated via Redis events.

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'invalid' });
  const ok = await bcrypt.compare(password, user.passwordHash || '');
  if (!ok) return res.status(401).json({ error: 'invalid' });
  const token = jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: TOKEN_TTL });
  // store token in redis set for active tokens (optional) or use blacklist on logout
  await redis.set(`token:${token}`, '1', 'EX', TOKEN_TTL);
  res.json({ token });
});

// Logout (invalidate token)
router.post('/logout', async (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.replace('Bearer ', '');
  if (!token) return res.status(400).json({ error: 'no token' });
  // delete token key or set to blacklist
  await redis.del(`token:${token}`);
  // add to blacklist with TTL equals remaining time
  try {
    const decoded = jwt.decode(token, { complete: true });
    if (decoded && decoded.payload && decoded.payload.exp) {
      const ttl = decoded.payload.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await redis.set(`blacklist:${token}`, '1', 'EX', ttl);
    }
  } catch (err) {}
  res.json({ ok: true });
});

// Protected route example middleware
async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'missing' });
  // check blacklist
  const black = await redis.get(`blacklist:${token}`);
  if (black) return res.status(401).json({ error: 'token invalidated' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'invalid token' });
  }
}

router.get('/me', authMiddleware, async (req, res) => {
  const user = await User.findOne({ id: req.user.sub }, '-passwordHash');
  res.json({ user });
});

router.get('/users', async (req, res) => {
  const users = await User.find({}, '-passwordHash');
  res.json({ users });
});

module.exports = router;
