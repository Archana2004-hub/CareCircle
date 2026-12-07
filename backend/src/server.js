const http = require('node:http');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./sockets');
const { startScheduler } = require('./services/schedulerService');

async function start() {
  try {
    await connectDB();
    console.log('CareCircle connected to MongoDB');

    const app = createApp();
    const server = http.createServer(app);
    initSocket(server);
    startScheduler();

    server.listen(config.port, '0.0.0.0', () => {
      console.log(`CareCircle API listening on http://0.0.0.0:${config.port}`);
    });
  } catch (err) {
    console.error('Failed to start CareCircle API:', err.message);
    process.exit(1);
  }
}

start();
