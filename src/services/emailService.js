const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.paused = false;
    this.cancelled = false;
    this.currentCampaignId = null;
  }

  setTransporter(transporter) {
    this.transporter = transporter;
  }

  async sendEmail({ to, cc, bcc, subject, html, from, fromName, attachments = [] }) {
    if (!this.transporter) {
      throw new Error('Transporter chưa được cấu hình. Vui lòng kiểm tra cài đặt Gmail.');
    }

    const mailOptions = {
      from: fromName ? `"${fromName}" <${from}>` : from,
      to,
      cc: cc || undefined,
      bcc: bcc || undefined,
      subject: subject || '',
      html: html || '',
      attachments: attachments.map(a => ({
        filename: a.original_name || a.filename,
        path: a.path,
      })),
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent to ${to}`, { messageId: result.messageId });
      return { success: true, messageId: result.messageId };
    } catch (err) {
      logger.error(`Failed to send email to ${to}`, { error: err.message });
      throw err;
    }
  }

  async sendWithRetry(emailData, maxRetries = 3) {
    const delays = [30000, 60000, 120000]; // 30s, 60s, 120s

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.sendEmail(emailData);
      } catch (err) {
        const isRetryable = this._isRetryableError(err);
        if (!isRetryable || attempt === maxRetries) {
          throw err;
        }
        const delay = delays[attempt] || delays[delays.length - 1];
        logger.warn(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`, { error: err.message, to: emailData.to });
        await this._sleep(delay);
      }
    }
  }

  _isRetryableError(err) {
    const msg = err.message || '';
    const code = err.code || '';
    const retryableCodes = [
      'ECONNRESET', 'ETIMEDOUT', 'ESOCKET', 'ECONNREFUSED', 'EAI_AGAIN',
      'EPIPE', '450', '421', 'service not available',
    ];
    return retryableCodes.some(c => msg.includes(c) || code.includes(c));
  }

  async sendBatch(campaignId, items, options) {
    const {
      intervalMs = 5000,
      onProgress,
      onError,
      onSent,
      onPaused,
      onCancelled,
    } = options;

    this.currentCampaignId = campaignId;
    this.paused = false;
    this.cancelled = false;

    for (let i = 0; i < items.length; i++) {
      if (this.cancelled) {
        logger.info(`Campaign ${campaignId} cancelled by user`);
        if (onCancelled) onCancelled();
        return { cancelled: true, processed: i };
      }

      while (this.paused) {
        if (onPaused) onPaused();
        await this._sleep(1000);
        if (this.cancelled) break;
      }

      if (this.cancelled) break;

      const item = items[i];
      try {
        const result = await this.sendWithRetry(item.emailData);
        if (onSent) onSent(item, result, i, items.length);
      } catch (err) {
        if (onError) onError(item, err, i, items.length);
      }

      if (i < items.length - 1) {
        await this._sleep(intervalMs);
      }
    }

    this.currentCampaignId = null;
    return { completed: true, processed: items.length };
  }

  pause() {
    this.paused = true;
    logger.info('Email sending paused');
  }

  resume() {
    this.paused = false;
    logger.info('Email sending resumed');
  }

  cancel() {
    this.cancelled = true;
    this.paused = false;
    logger.info('Email sending cancelled');
  }

  isPaused() {
    return this.paused;
  }

  isCancelled() {
    return this.cancelled;
  }

  getCurrentCampaignId() {
    return this.currentCampaignId;
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async verifyConnection() {
    if (!this.transporter) {
      throw new Error('Transporter chưa được cấu hình');
    }
    return new Promise((resolve, reject) => {
      this.transporter.verify((err, success) => {
        if (err) reject(err);
        else resolve(success);
      });
    });
  }
}

module.exports = new EmailService();
