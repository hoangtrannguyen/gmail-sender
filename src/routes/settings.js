const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { getDb } = require('../config/db');
const { encrypt, decrypt } = require('../config/gmail');
const { createTransporter } = require('../config/gmail');
const logger = require('../utils/logger');

router.use(requireAuth);

function getSettings() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) {
    if (row.key === 'gmail_app_password') {
      try {
        settings[row.key] = decrypt(row.value);
      } catch {
        settings[row.key] = row.value;
      }
    } else {
      settings[row.key] = row.value;
    }
  }
  return settings;
}

function getSettingsMasked() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) {
    if (row.key === 'gmail_app_password') {
      settings[row.key] = row.value ? '********' : '';
    } else {
      settings[row.key] = row.value;
    }
  }
  return settings;
}

// Get all settings (masked)
router.get('/', (req, res) => {
  try {
    res.json(getSettingsMasked());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update settings
router.put('/', (req, res) => {
  try {
    const allowedKeys = [
      'gmail_email', 'gmail_app_password',
      'sender_name', 'default_signature',
      'batch_size', 'interval_ms', 'daily_limit', 'default_bcc',
    ];

    const db = getDb();
    const updateStmt = db.prepare(
      'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)'
    );

    for (const key of allowedKeys) {
      if (req.body[key] !== undefined) {
        let value = req.body[key];

        // Encrypt app password
        if (key === 'gmail_app_password' && value && value !== '********') {
          value = encrypt(value);
        }

        updateStmt.run(key, value);
        logger.info(`Setting updated: ${key}`);
      }
    }

    res.json(getSettingsMasked());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get stats overview
router.get('/stats', (req, res) => {
  try {
    const db = getDb();
    const campaignStats = {};
    const byStatus = db.prepare('SELECT status, COUNT(*) as n FROM campaigns GROUP BY status').all();
    byStatus.forEach(s => { campaignStats[s.status] = s.n; });

    const totalSent = db.prepare('SELECT SUM(sent_count) as n FROM campaigns').get()?.n || 0;
    const totalFailed = db.prepare('SELECT SUM(failed_count) as n FROM campaigns').get()?.n || 0;
    const totalContacts = db.prepare('SELECT COUNT(*) as n FROM contacts').get()?.n || 0;
    const totalCampaigns = db.prepare('SELECT COUNT(*) as n FROM campaigns').get()?.n || 0;
    const totalTemplates = db.prepare('SELECT COUNT(*) as n FROM templates').get()?.n || 0;

    res.json({
      totalContacts,
      totalCampaigns,
      totalTemplates,
      totalSent,
      totalFailed,
      successRate: totalSent + totalFailed > 0 ? Math.round((totalSent / (totalSent + totalFailed)) * 100) : 0,
      campaignStats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
