const { getDb } = require('../config/db');
const { parseCSV } = require('../utils/csvParser');
const logger = require('../utils/logger');

function getAll({ groupId, search, page = 1, limit = 50 } = {}) {
  const db = getDb();
  let sql = 'SELECT c.*, g.name as group_name FROM contacts c LEFT JOIN contact_groups g ON c.group_id = g.id WHERE 1=1';
  const params = [];

  if (groupId) {
    sql += ' AND c.group_id = ?';
    params.push(groupId);
  }
  if (search) {
    sql += ' AND (c.email LIKE ? OR c.name LIKE ? OR c.company LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s);
  }

  const countSql = sql.replace('SELECT c.*, g.name as group_name', 'SELECT COUNT(*) as total');
  const total = getDb().prepare(countSql).get(...params)?.total || 0;

  sql += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, (page - 1) * limit);

  const rows = getDb().prepare(sql).all(...params);
  return { contacts: rows, total, page, limit, pages: Math.ceil(total / limit) };
}

function getById(id) {
  return getDb().prepare('SELECT c.*, g.name as group_name FROM contacts c LEFT JOIN contact_groups g ON c.group_id = g.id WHERE c.id = ?').get(id);
}

function create({ email, name, phone, company, group_id, notes }) {
  try {
    const result = getDb().prepare(
      'INSERT INTO contacts (email, name, phone, company, group_id, notes) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(email?.toLowerCase().trim(), name, phone, company, group_id || null, notes);
    return { id: result.lastInsertRowid, email, name, phone, company, group_id, notes };
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      throw new Error(`Email "${email}" đã tồn tại trong danh sách liên hệ`);
    }
    throw err;
  }
}

function update(id, { email, name, phone, company, group_id, notes }) {
  getDb().prepare(
    'UPDATE contacts SET email = ?, name = ?, phone = ?, company = ?, group_id = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(email?.toLowerCase().trim(), name, phone, company, group_id || null, notes, id);
  return getById(id);
}

function remove(id) {
  getDb().prepare('DELETE FROM contacts WHERE id = ?').run(id);
}

function importFromCSV(buffer) {
  const { contacts, errors, duplicates } = parseCSV(buffer);

  const imported = [];
  const failed = [];

  for (const c of contacts) {
    try {
      let groupId = null;
      if (c.group_name) {
        const existing = getDb().prepare('SELECT id FROM contact_groups WHERE name = ?').get(c.group_name);
        if (existing) {
          groupId = existing.id;
        } else {
          const r = getDb().prepare('INSERT INTO contact_groups (name) VALUES (?)').run(c.group_name);
          groupId = r.lastInsertRowid;
        }
      }
      const result = getDb().prepare(
        'INSERT INTO contacts (email, name, phone, company, group_id, notes) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(c.email, c.name, c.phone, c.company, groupId, c.notes);
      imported.push({ id: result.lastInsertRowid, ...c });
    } catch (err) {
      if (err.message.includes('UNIQUE')) {
        duplicates.push({ email: c.email, reason: 'Email đã tồn tại' });
      } else {
        failed.push({ contact: c, error: err.message });
      }
    }
  }

  logger.info(`CSV import: ${imported.length} imported, ${errors.length} parse errors, ${duplicates.length} duplicates`);
  return { imported, errors, duplicates, failed };
}

function exportToCSV(contacts) {
  const header = 'email,name,phone,company,group,notes\n';
  const rows = contacts.map(c => {
    const escape = (v) => {
      if (!v) return '';
      const s = String(v).replace(/"/g, '""');
      return s.includes(',') || s.includes('\n') ? `"${s}"` : s;
    };
    return [escape(c.email), escape(c.name), escape(c.phone), escape(c.company), escape(c.group_name || ''), escape(c.notes)].join(',');
  }).join('\n');
  return '﻿' + header + rows;
}

// Groups
function getAllGroups() {
  const groups = getDb().prepare('SELECT * FROM contact_groups ORDER BY name').all();
  const counts = getDb().prepare('SELECT group_id, COUNT(*) as count FROM contacts WHERE group_id IS NOT NULL GROUP BY group_id').all();
  const countMap = Object.fromEntries(counts.map(c => [c.group_id, c.count]));
  return groups.map(g => ({ ...g, contact_count: countMap[g.id] || 0 }));
}

function createGroup(name, description) {
  try {
    const result = getDb().prepare('INSERT INTO contact_groups (name, description) VALUES (?, ?)').run(name, description);
    return { id: result.lastInsertRowid, name, description };
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      throw new Error(`Nhóm "${name}" đã tồn tại`);
    }
    throw err;
  }
}

function updateGroup(id, name, description) {
  getDb().prepare('UPDATE contact_groups SET name = ?, description = ? WHERE id = ?').run(name, description, id);
  return getDb().prepare('SELECT * FROM contact_groups WHERE id = ?').get(id);
}

function deleteGroup(id) {
  getDb().prepare('DELETE FROM contact_groups WHERE id = ?').run(id);
}

function getStats() {
  const total = getDb().prepare('SELECT COUNT(*) as n FROM contacts').get()?.n || 0;
  const groups = getDb().prepare('SELECT COUNT(*) as n FROM contact_groups').get()?.n || 0;
  return { total, groups };
}

module.exports = {
  getAll, getById, create, update, remove,
  importFromCSV, exportToCSV,
  getAllGroups, createGroup, updateGroup, deleteGroup,
  getStats,
};
