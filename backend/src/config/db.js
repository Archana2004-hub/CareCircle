const dns = require('node:dns');
const mongoose = require('mongoose');
const config = require('./env');

async function connectDB(uri = config.mongodbUri) {
  try {
    await mongoose.connect(uri);
  } catch (err) {
    if (err && (err.syscall === 'querySrv' || err.code === 'ECONNREFUSED')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(uri);
    } else {
      throw err;
    }
  }
  return mongoose.connection;
}

module.exports = { connectDB };
