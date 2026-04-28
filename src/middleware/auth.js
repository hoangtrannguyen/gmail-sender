function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  res.status(401).json({ error: 'Chưa đăng nhập' });
}

function requireGmailConfig(req, res, next) {
  const { getDb } = require('../config/db');
  const db = getDb();
  const settings = {};
  db.prepare('SELECT key, value FROM settings').all().forEach(row => {
    settings[row.key] = row.value;
  });
  const gmailEmail = db.prepare("SELECT value FROM settings WHERE key = 'gmail_email'").get();
  if (!gmailEmail?.value) {
    return res.status(400).json({ error: 'Chưa cấu hình Gmail. Vui lòng vào Cài đặt để nhập App Password.' });
  }
  next();
}

module.exports = { requireAuth, requireGmailConfig };
