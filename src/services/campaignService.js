const { getDb } = require('../config/db');
const emailService = require('./emailService');
const { getAvailableVariables, substitute } = require('../utils/variableSub');
const logger = require('../utils/logger');

function getAll() {
  return getDb().prepare(`
    SELECT c.*, t.name as template_name,
      (SELECT COUNT(*) FROM send_logs WHERE campaign_id = c.id) as log_count
    FROM campaigns c
    LEFT JOIN templates t ON c.template_id = t.id
    ORDER BY c.created_at DESC
  `).all();
}

function getById(id) {
  return getDb().prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
}

function create({ name, template_id, subject, body_html, cc, bcc, batch_size, interval_ms, daily_limit }) {
  const result = getDb().prepare(`
    INSERT INTO campaigns (name, template_id, subject, body_html, cc, bcc, batch_size, interval_ms, daily_limit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, template_id || null, subject, body_html, cc || '', bcc || '',
    batch_size || 50, interval_ms || 5000, daily_limit || 200);
  return getById(result.lastInsertRowid);
}

function update(id, { name, template_id, subject, body_html, cc, bcc, batch_size, interval_ms, daily_limit }) {
  getDb().prepare(`
    UPDATE campaigns SET
      name = ?, template_id = ?, subject = ?, body_html = ?,
      cc = ?, bcc = ?, batch_size = ?, interval_ms = ?, daily_limit = ?
    WHERE id = ?
  `).run(name, template_id || null, subject, body_html, cc || '', bcc || '',
    batch_size || 50, interval_ms || 5000, daily_limit || 200, id);
  return getById(id);
}

function remove(id) {
  getDb().prepare('DELETE FROM campaigns WHERE id = ?').run(id);
}

function getContactsForCampaign() {
  return getDb().prepare('SELECT c.*, g.name as group_name FROM contacts c LEFT JOIN contact_groups g ON c.group_id = g.id ORDER BY c.id').all();
}

async function startCampaign(campaignId, transporter, settings) {
  const campaign = getById(campaignId);
  if (!campaign) throw new Error('Campaign không tồn tại');

  if (!['draft', 'paused'].includes(campaign.status)) {
    throw new Error(`Không thể bắt đầu campaign có trạng thái: ${campaign.status}`);
  }

  getDb().prepare('UPDATE campaigns SET status = ?, started_at = CURRENT_TIMESTAMP WHERE id = ?').run('running', campaignId);

  emailService.setTransporter(transporter);
  emailService.cancel();
  emailService.paused = false;
  emailService.cancelled = false;

  let template = null;
  if (campaign.template_id) {
    template = getDb().prepare('SELECT * FROM templates WHERE id = ?').get(campaign.template_id);
  }

  const subject = template?.subject || campaign.subject || '';
  const bodyHtml = template?.body_html || campaign.body_html || '';
  const senderName = settings.sender_name || '';
  const from = settings.gmail_email;

  const contacts = getContactsForCampaign();
  if (contacts.length === 0) {
    getDb().prepare("UPDATE campaigns SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(campaignId);
    return { message: 'Không có người nhận nào trong danh sách' };
  }

  getDb().prepare('UPDATE campaigns SET total_recipients = ? WHERE id = ?').run(contacts.length, campaignId);

  const items = contacts.map(contact => {
    const variables = getAvailableVariables(contact, campaign.name, senderName);
    return {
      contact,
      emailData: {
        to: contact.email,
        cc: campaign.cc || undefined,
        bcc: campaign.bcc || undefined,
        subject: substitute(subject, variables),
        html: substitute(bodyHtml, variables),
        from,
        fromName: senderName,
        attachments: [],
      },
    };
  });

  const today = new Date().toISOString().split('T')[0];
  const sentToday = getDb().prepare(`
    SELECT COUNT(*) as n FROM send_logs sl
    JOIN campaigns c ON sl.campaign_id = c.id
    WHERE DATE(sl.sent_at) = ? AND c.status = 'running'
  `).get(today)?.n || 0;

  const remainingLimit = Math.max(0, (campaign.daily_limit || 200) - sentToday);
  const itemsToSend = items.slice(0, remainingLimit);

  const result = await emailService.sendBatch(campaignId, itemsToSend, {
    intervalMs: campaign.interval_ms || 5000,
    onProgress: (item) => {
      getDb().prepare(`INSERT INTO send_logs (campaign_id, contact_id, status, sent_at) VALUES (?, ?, 'sent', CURRENT_TIMESTAMP)`).run(campaignId, item.contact.id);
      getDb().prepare('UPDATE campaigns SET sent_count = sent_count + 1 WHERE id = ?').run(campaignId);
    },
    onError: (item, err) => {
      getDb().prepare(`INSERT INTO send_logs (campaign_id, contact_id, status, error_message, sent_at) VALUES (?, ?, 'failed', ?, CURRENT_TIMESTAMP)`).run(campaignId, item.contact.id, err.message);
      getDb().prepare('UPDATE campaigns SET failed_count = failed_count + 1 WHERE id = ?').run(campaignId);
    },
    onPaused: () => {
      getDb().prepare("UPDATE campaigns SET status = 'paused' WHERE id = ?").run(campaignId);
    },
    onCancelled: () => {
      getDb().prepare("UPDATE campaigns SET status = 'cancelled', completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(campaignId);
    },
  });

  if (result.completed) {
    getDb().prepare("UPDATE campaigns SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(campaignId);
    logger.info(`Campaign ${campaignId} completed`);
  }

  return { message: 'Campaign hoàn thành', ...result };
}

function pauseCampaign(campaignId) {
  emailService.pause();
  getDb().prepare("UPDATE campaigns SET status = 'paused' WHERE id = ?").run(campaignId);
  return getById(campaignId);
}

function resumeCampaign(campaignId) {
  const campaign = getById(campaignId);
  if (campaign.status !== 'paused') {
    throw new Error('Chỉ có thể resume campaign đang paused');
  }
  emailService.resume();
  return getById(campaignId);
}

function cancelCampaign(campaignId) {
  emailService.cancel();
  getDb().prepare("UPDATE campaigns SET status = 'cancelled', completed_at = CURRENT_TIMESTAMP WHERE id = ?").run(campaignId);
  return getById(campaignId);
}

function getCampaignLogs(campaignId, { page = 1, limit = 50, status } = {}) {
  let sql = `
    SELECT sl.*, c.email, c.name as contact_name
    FROM send_logs sl
    LEFT JOIN contacts c ON sl.contact_id = c.id
    WHERE sl.campaign_id = ?
  `;
  const params = [campaignId];

  if (status) {
    sql += ' AND sl.status = ?';
    params.push(status);
  }

  const total = getDb().prepare(sql.replace('SELECT sl.*, c.email, c.name as contact_name', 'SELECT COUNT(*) as total')).get(...params)?.total || 0;

  sql += ' ORDER BY sl.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, (page - 1) * limit);

  const logs = getDb().prepare(sql).all(...params);
  return { logs, total, page, limit, pages: Math.ceil(total / limit) };
}

function getStats() {
  const total = getDb().prepare('SELECT COUNT(*) as n FROM campaigns').get()?.n || 0;
  const byStatus = getDb().prepare('SELECT status, COUNT(*) as n FROM campaigns GROUP BY status').all();
  const totalSent = getDb().prepare('SELECT SUM(sent_count) as n FROM campaigns').get()?.n || 0;
  const totalFailed = getDb().prepare('SELECT SUM(failed_count) as n FROM campaigns').get()?.n || 0;

  return {
    total,
    byStatus: Object.fromEntries(byStatus.map(s => [s.status, s.n])),
    totalSent,
    totalFailed,
    successRate: totalSent + totalFailed > 0 ? Math.round((totalSent / (totalSent + totalFailed)) * 100) : 0,
  };
}

module.exports = {
  getAll, getById, create, update, remove,
  startCampaign, pauseCampaign, resumeCampaign, cancelCampaign,
  getCampaignLogs, getStats,
};
