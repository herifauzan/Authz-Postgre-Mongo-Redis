const pool = require('./db');
const Redis = require('ioredis');
const { v4: uuidv4 } = require('uuid');
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const bcrypt = require('bcrypt');

async function publishEvent(type, payload) {
  const event = { type, payload, ts: Date.now() };
  await redis.publish('user_events', JSON.stringify(event));
}

module.exports = {
  async createUser(req, res) {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'name,email,password required' });
    const id = uuidv4();
    try {
      // hash password before storing and publishing
      const passwordHash = await bcrypt.hash(password, 10);
      const q = 'INSERT INTO users(id,name,email,password) VALUES($1,$2,$3,$4) RETURNING *';
      const { rows } = await pool.query(q, [id, name, email, passwordHash]);
      const user = rows[0];
      // publish full user payload including passwordHash so auth-service can replicate
      await publishEvent('USER_CREATED', { id: user.id, name: user.name, email: user.email, passwordHash });
      res.status(201).json({ user: { id: user.id, name: user.name, email: user.email } });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  },

  async listUsers(req, res) {
    try {
      const { rows } = await pool.query('SELECT id,name,email,created_at,updated_at FROM users');
      res.json({ users: rows });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async getUser(req, res) {
    try {
      const { id } = req.params;
      const { rows } = await pool.query('SELECT id,name,email,created_at,updated_at FROM users WHERE id=$1', [id]);
      if (!rows.length) return res.status(404).json({ error: 'not found' });
      res.json({ user: rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async updateUser(req, res) {
    try {
      const { id } = req.params;
      const { name, email, password } = req.body;
      let passwordHash = null;
      if (password) passwordHash = await bcrypt.hash(password, 10);
      const q = 'UPDATE users SET name = COALESCE($2,name), email = COALESCE($3,email), password = COALESCE($4,password), updated_at = now() WHERE id=$1 RETURNING id,name,email,created_at,updated_at';
      const { rows } = await pool.query(q, [id, name, email, passwordHash]);
      if (!rows.length) return res.status(404).json({ error: 'not found' });
      // publish updated event including passwordHash when changed
      const payload = { id: rows[0].id, name: rows[0].name, email: rows[0].email };
      if (passwordHash) payload.passwordHash = passwordHash;
      await publishEvent('USER_UPDATED', payload);
      res.json({ user: rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async deleteUser(req, res) {
    try {
      const { id } = req.params;
      const { rows } = await pool.query('DELETE FROM users WHERE id=$1 RETURNING id', [id]);
      if (!rows.length) return res.status(404).json({ error: 'not found' });
      await publishEvent('USER_DELETED', { id });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};
