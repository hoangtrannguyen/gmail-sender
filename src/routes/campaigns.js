const express = require('express');
const router = express.Router();
const { requireAuth, requireGmailConfig } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const campaignService = require('../services/campaignService');
const { createTransporter } = require('../config/gmail');
const { getDb } = require('../config/db');

function getAppSettings() {
  const db = getDb();
  const settings = {};
  db.prepare('SELECT key, value FROM settings').all().forEach(row => {
    settings[row.key] = row.value;
  });
  // Get encrypted app password
  const pwRow = db.prepare("SELECT value FROM settings WHERE key = 'gmail_app_password'").get();
  if (pwRow) settings.gmail_app_password_encrypted = pwRow.value;
  return settings;
}

router.use(requireAuth);

// List
router.get('/', (req, res) => {
  try {
    res.json(campaignService.getAll());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single
router.get('/:id', (req, res) => {
  try {
    const campaign = campaignService.getById(parseInt(req.params.id));
    if (!campaign) return res.status(404).json({ error: 'Không tìm thấy chiến dịch' });
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create
router.post('/', validate, (req, res) => {
  try {
    const campaign = campaignService.create(req.body);
    res.status(201).json(campaign);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update
router.put('/:id', validate, (req, res) => {
  try {
    const campaign = campaignService.update(parseInt(req.params.id), req.body);
    res.json(campaign);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete
router.delete('/:id', (req, res) => {
  try {
    campaignService.remove(parseInt(req.params.id));
    res.json({ message: 'Đã xóa chiến dịch' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start campaign
router.post('/:id/start', requireGmailConfig, async (req, res) => {
  try {
    const settings = getAppSettings();
    if (!settings.gmail_email || !settings.gmail_app_password_encrypted) {
      return res.status(400).json({ error: 'Chưa cấu hình Gmail. Vui lòng vào Cài đặt.' });
    }
    const transporter = createTransporter(settings);
    const result = await campaignService.startCampaign(parseInt(req.params.id), transporter, settings);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pause
router.post('/:id/pause', (req, res) => {
  try {
    const campaign = campaignService.pauseCampaign(parseInt(req.params.id));
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Resume
router.post('/:id/resume', (req, res) => {
  try {
    const campaign = campaignService.resumeCampaign(parseInt(req.params.id));
    res.json(campaign);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Cancel
router.post('/:id/cancel', (req, res) => {
  try {
    const campaign = campaignService.cancelCampaign(parseInt(req.params.id));
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get logs
router.get('/:id/logs', (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const result = campaignService.getCampaignLogs(parseInt(req.params.id), {
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 50,
      status,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stats
router.get('/stats/overview', (req, res) => {
  try {
    res.json(campaignService.getStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
