const { getDb } = require('../config/db');
const campaignService = require('./campaignService');
const logger = require('../utils/logger');

let schedulerInterval = null;
let transporter = null;
let appSettings = null;

function setTransporter(t) {
  transporter = t;
}

function setSettings(settings) {
  appSettings = settings;
}

function start() {
  if (schedulerInterval) return;

  schedulerInterval = setInterval(async () => {
    try {
      await processScheduledCampaigns();
    } catch (err) {
      logger.error('Scheduler error', { error: err.message });
    }
  }, 60000); // Check every minute

  logger.info('Scheduler started');
}

function stop() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    logger.info('Scheduler stopped');
  }
}

async function processScheduledCampaigns() {
  if (!transporter || !appSettings?.gmail_email) return;

  const db = getDb();
  const now = new Date().toISOString();
  const due = db.prepare(`
    SELECT * FROM campaigns
    WHERE status = 'draft'
    AND scheduled_at IS NOT NULL
    AND scheduled_at <= ?
  `).all(now);

  for (const campaign of due) {
    try {
      logger.info(`Starting scheduled campaign: ${campaign.name} (${campaign.id})`);
      await campaignService.startCampaign(campaign.id, transporter, appSettings);
    } catch (err) {
      logger.error(`Scheduled campaign ${campaign.id} failed`, { error: err.message });
      db.prepare("UPDATE campaigns SET status = 'draft' WHERE id = ?").run(campaign.id);
    }
  }
}

module.exports = { start, stop, setTransporter, setSettings };
