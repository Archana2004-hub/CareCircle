const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const config = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const elderlyRoutes = require('./routes/elderlyRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const wellnessRoutes = require('./routes/wellnessRoutes');
const caregiverRoutes = require('./routes/caregiverRoutes');
const adminRoutes = require('./routes/adminRoutes');
const emergencyRoutes = require('./routes/emergencyRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/health', (req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    res.json({
      status: 'ok',
      service: 'carecircle-api',
      dbState: states[mongoose.connection.readyState] || 'unknown',
      disclaimer:
        'CareCircle coordinates reminders and family care; it is not a medical or emergency service.',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/elderly', elderlyRoutes);
  app.use('/api/medicines', medicineRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/wellness', wellnessRoutes);
  app.use('/api/caregivers', caregiverRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/emergency', emergencyRoutes);
  app.use('/api', notificationRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
