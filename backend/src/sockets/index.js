const jwt = require('jsonwebtoken');
const config = require('../config/env');

let ioInstance = null;

function initSocket(httpServer) {
  const { Server } = require('socket.io');
  ioInstance = new Server(httpServer, {
    cors: {
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace('Bearer ', '').trim();
      if (!token) {
        return next(new Error('Authentication required for realtime updates'));
      }
      const decoded = jwt.verify(token, config.jwtSecret);
      socket.user = decoded;
      next();
    } catch {
      next(new Error('Invalid socket token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.user?.userId;
    const role = socket.user?.role;
    if (userId) socket.join(`user:${userId}`);
    if (role === 'admin') socket.join('admins');
  });

  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${String(userId)}`).emit(event, payload);
  }
}

function emitToAdmins(event, payload) {
  if (ioInstance) {
    ioInstance.to('admins').emit(event, payload);
  }
}

module.exports = { initSocket, emitToUser, emitToAdmins };
