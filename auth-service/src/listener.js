// subscribes to Redis channel 'user_events' and syncs to MongoDB
const Redis = require('ioredis');
const redisSub = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const User = require('./models/User');

redisSub.subscribe('user_events', (err, count) => {
  if (err) return console.error('failed to subscribe', err);
  console.log('subscribed to user_events');
});

redisSub.on('message', async (channel, message) => {
  try {
    const ev = JSON.parse(message);
    console.log('event', ev.type);
    if (ev.type === 'USER_CREATED') {
      const { id, name, email, passwordHash } = ev.payload;
      // store passwordHash as received from user-service
      await User.updateOne({ id }, { id, name, email, passwordHash, createdAt: new Date() }, { upsert: true });
    } else if (ev.type === 'USER_UPDATED') {
      const { id, name, email, passwordHash } = ev.payload;
      const update = { $set: {} };
      if (name) update.$set.name = name;
      if (email) update.$set.email = email;
      if (passwordHash) update.$set.passwordHash = passwordHash;
      await User.updateOne({ id }, update, { upsert: true });
    } else if (ev.type === 'USER_DELETED') {
      const { id } = ev.payload;
      await User.deleteOne({ id });
    }
  } catch (err) {
    console.error('listener error', err);
  }
});
