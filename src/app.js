require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

const { migrate } = require('./config/db');
const schedulerService = require('./services/schedulerService');
const logger = require('./utils/logger');

// Ensure log directory
const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Ensure temp directory
const tempDir = path.join(__dirname, '../temp/attachments');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 3000;

// Security
app.use(helmet({
  contentSecurityPolicy: false,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// Static files
app.use(express.static(path.join(__dirname, '../public')));

// Routes
const authRoutes = require('./routes/index');
const contactRoutes = require('./routes/contacts');
const templateRoutes = require('./routes/templates');
const campaignRoutes = require('./routes/campaigns');
const emailRoutes = require('./routes/email');
const settingsRoutes = require('./routes/settings');

app.use('/api', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/settings', settingsRoutes);

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: process.env.NODE_ENV === 'development' ? err.message : 'Lỗi server' });
});

// Start
(async () => {
  await migrate();
  logger.info(`Server starting on port ${PORT}`);

  app.listen(PORT, () => {
    logger.info(`SendEmail Tool running at http://localhost:${PORT}`);
    schedulerService.start();
  });
})();

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down...');
  schedulerService.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Shutting down...');
  schedulerService.stop();
  process.exit(0);
});
