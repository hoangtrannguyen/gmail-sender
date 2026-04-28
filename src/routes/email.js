const express = require('express');
const router = express.Router();
const { requireAuth, requireGmailConfig } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { createTransporter } = require('../config/gmail');
const { getDb } = require('../config/db');
const { previewTemplate, substitute, getAvailableVariables } = require('../utils/variableSub');
const contactService = require('../services/contactService');
const emailService = require('../services/emailService');

router.use(requireAuth);

function getAppSettings() {
  const db = getDb();
  const settings = {};
  db.prepare('SELECT key, value FROM settings').all().forEach(row => {
    settings[row.key] = row.value;
  });
  const pwRow = db.prepare("SELECT value FROM settings WHERE key = 'gmail_app_password'").get();
  if (pwRow) settings.gmail_app_password_encrypted = pwRow.value;
  return settings;
}

// Send single email
router.post('/send', requireGmailConfig, async (req, res) => {
  try {
    const { to, cc, bcc, subject, body_html, template_id, contact_id, attachments } = req.body;

    if (!to && !contact_id) {
      return res.status(400).json({ error: 'Phải cung cấp email người nhận hoặc chọn liên hệ' });
    }

    const settings = getAppSettings();
    if (!settings.gmail_email || !settings.gmail_app_password_encrypted) {
      return res.status(400).json({ error: 'Chưa cấu hình Gmail. Vui lòng vào Cài đặt.' });
    }

    const transporter = createTransporter(settings);
    emailService.setTransporter(transporter);

    let recipientEmail = to;
    let contact = null;

    if (contact_id) {
      contact = contactService.getById(parseInt(contact_id));
      if (!contact) return res.status(404).json({ error: 'Không tìm thấy liên hệ' });
      recipientEmail = contact.email;
    }

    let emailSubject = subject || '';
    let emailBody = body_html || '';

    if (template_id) {
      const db = getDb();
      const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(parseInt(template_id));
      if (template) {
        emailSubject = template.subject || '';
        emailBody = template.body_html || '';
      }
    }

    if (contact) {
      const variables = getAvailableVariables(contact, '', settings.sender_name || '');
      emailSubject = substitute(emailSubject, variables);
      emailBody = substitute(emailBody, variables);
    }

    const result = await emailService.sendWithRetry({
      to: recipientEmail,
      cc: cc || undefined,
      bcc: bcc || undefined,
      subject: emailSubject,
      html: emailBody,
      from: settings.gmail_email,
      fromName: settings.sender_name || '',
      attachments: attachments || [],
    });

    res.json({ message: 'Đã gửi email thành công', messageId: result.messageId });
  } catch (err) {
    res.status(500).json({ error: `Gửi email thất bại: ${err.message}` });
  }
});

// Send test to self
router.post('/test', requireGmailConfig, async (req, res) => {
  try {
    const settings = getAppSettings();
    if (!settings.gmail_email || !settings.gmail_app_password_encrypted) {
      return res.status(400).json({ error: 'Chưa cấu hình Gmail' });
    }

    const transporter = createTransporter(settings);
    emailService.setTransporter(transporter);

    const testHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #4285f4; color: white; padding: 20px; text-align: center;">
          <h1 style="margin: 0;">SendEmail Tool</h1>
        </div>
        <div style="padding: 30px; border: 1px solid #e0e0e0; border-top: none;">
          <h2 style="color: #333;">Kết nối Gmail thành công!</h2>
          <p style="color: #666; line-height: 1.6;">
            Nếu bạn nhận được email này, nghĩa là cấu hình Gmail SMTP đã chính xác.
            Bạn có thể bắt đầu gửi email hàng loạt.
          </p>
          <p style="color: #999; font-size: 12px;">
            Gửi lúc: ${new Date().toLocaleString('vi-VN')}
          </p>
        </div>
      </div>
    `;

    await emailService.sendWithRetry({
      to: settings.gmail_email,
      subject: 'SendEmail Tool - Test kết nối',
      html: testHtml,
      from: settings.gmail_email,
      fromName: settings.sender_name || 'SendEmail Tool',
      attachments: [],
    });

    res.json({ message: 'Đã gửi email test đến ' + settings.gmail_email });
  } catch (err) {
    res.status(500).json({ error: `Test thất bại: ${err.message}` });
  }
});

// Verify connection
router.get('/verify', requireGmailConfig, async (req, res) => {
  try {
    const settings = getAppSettings();
    if (!settings.gmail_email || !settings.gmail_app_password_encrypted) {
      return res.status(400).json({ error: 'Chưa cấu hình Gmail' });
    }

    const transporter = createTransporter(settings);
    await new Promise((resolve, reject) => {
      transporter.verify((err, success) => {
        if (err) reject(err);
        else resolve(success);
      });
    });

    res.json({ message: 'Kết nối Gmail thành công', email: settings.gmail_email });
  } catch (err) {
    res.status(500).json({ error: `Kết nối thất bại: ${err.message}` });
  }
});

// Upload attachment
router.post('/upload-attachment', requireGmailConfig, upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Chưa chọn file' });

    const db = getDb();
    const result = db.prepare(`
      INSERT INTO attachments (filename, original_name, size, mime_type, path)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.file.filename, req.file.originalname, req.file.size, req.file.mimetype, req.file.path);

    res.json({
      id: result.lastInsertRowid,
      filename: req.file.filename,
      original_name: req.file.originalname,
      size: req.file.size,
      path: req.file.path,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
