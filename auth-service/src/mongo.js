const mongoose = require('mongoose');

const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/authdb';

async function connect() {
  await mongoose.connect(uri, { dbName: 'authdb' });
  console.log('Connected to MongoDB');
}

module.exports = { connect };
