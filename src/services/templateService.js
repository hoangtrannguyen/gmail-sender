const { getDb } = require('../config/db');
const { previewTemplate, getAvailableVariables } = require('../utils/variableSub');

function getAll() {
  return getDb().prepare('SELECT id, name, subject, created_at, updated_at FROM templates ORDER BY updated_at DESC').all();
}

function getById(id) {
  return getDb().prepare('SELECT * FROM templates WHERE id = ?').get(id);
}

function create({ name, subject, body_html }) {
  const result = getDb().prepare(
    'INSERT INTO templates (name, subject, body_html) VALUES (?, ?, ?)'
  ).run(name, subject, body_html || '');
  return { id: result.lastInsertRowid, name, subject, body_html };
}

function update(id, { name, subject, body_html }) {
  getDb().prepare(
    'UPDATE templates SET name = ?, subject = ?, body_html = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(name, subject, body_html, id);
  return getById(id);
}

function remove(id) {
  getDb().prepare('DELETE FROM templates WHERE id = ?').run(id);
}

function preview(id, contact) {
  const template = getById(id);
  if (!template) return null;
  const result = previewTemplate(template.body_html, template.subject, contact);
  return {
    ...template,
    subject_preview: result.subject,
    body_preview: result.body,
  };
}

function getVariablesHelp() {
  return [
    { variable: '{{ho_ten}}', description: 'Họ và tên người nhận' },
    { variable: '{{email}}', description: 'Email người nhận' },
    { variable: '{{dien_thoai}}', description: 'Số điện thoại người nhận' },
    { variable: '{{cong_ty}}', description: 'Công ty người nhận' },
    { variable: '{{nhom}}', description: 'Nhóm người nhận' },
    { variable: '{{ngay_gio}}', description: 'Ngày giờ hiện tại (VD: 08:30 ngày 15/05/2026)' },
    { variable: '{{campaign_name}}', description: 'Tên chiến dịch' },
    { variable: '{{sender_name}}', description: 'Tên người gửi' },
    { variable: '{{#if cong_ty}}...{{/if}}', description: 'Hiển thị nội dung nếu có công ty' },
  ];
}

module.exports = { getAll, getById, create, update, remove, preview, getVariablesHelp };
