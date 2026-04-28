const { parse } = require('csv-parse/sync');

function detectDelimiter(sample) {
  const delimiters = [',', ';', '\t', '|'];
  let best = { delimiter: ',', count: 0 };

  for (const d of delimiters) {
    const lines = sample.split('\n').slice(0, 5);
    const counts = lines.map(l => (l.match(new RegExp(`\\${d}`, 'g')) || []).length);
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    if (avg > best.count) {
      best = { delimiter: d, count: avg };
    }
  }
  return best.delimiter;
}

function parseCSV(buffer) {
  let content = buffer.toString('utf8');

  // Remove BOM if present
  if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1);
  }

  // Try to convert from Windows-1258 if UTF-8 parse fails
  const delimiter = detectDelimiter(content);

  let records;
  try {
    records = parse(content, {
      delimiter,
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      relax_quotes: true,
    });
  } catch {
    // Fallback: try Windows-1258 conversion
    try {
      const win1258Buffer = Buffer.from(content, 'latin1');
      records = parse(win1258Buffer.toString('utf8'), {
        delimiter,
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      });
    } catch (fallbackErr) {
      throw new Error(`Không thể parse CSV: ${fallbackErr.message}`);
    }
  }

  const contacts = [];
  const errors = [];
  const duplicates = [];

  const emailField = findField(records, ['email', 'Email', 'EMAIL', 'E-Mail', 'mail', 'Mail', 'e-mail']);
  const nameField = findField(records, ['name', 'Name', 'NAME', 'ho_ten', 'hoten', 'Họ và tên', 'full_name', 'fullname', 'contact_name']);
  const phoneField = findField(records, ['phone', 'Phone', 'PHONE', 'dien_thoai', 'dienthoai', 'Điện thoại', 'mobile', 'Mobile', 'SDT', 'sdt']);
  const companyField = findField(records, ['company', 'Company', 'COMPANY', 'cong_ty', 'congty', 'Công ty', 'organization', 'Organization', 'org']);
  const groupField = findField(records, ['group', 'Group', 'GROUP', 'nhom', 'Nhóm', 'category', 'Category']);
  const notesField = findField(records, ['notes', 'Notes', 'NOTES', 'ghi_chu', 'ghichu', 'Ghi chú', 'description', 'Description']);

  if (!emailField) {
    throw new Error('CSV phải có cột "email". Các cột phát hiện được: ' + Object.keys(records[0] || {}).join(', '));
  }

  const seenEmails = new Set();

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const email = (row[emailField] || '').trim().toLowerCase();

    if (!email) {
      errors.push({ row: i + 2, message: 'Thiếu email ở dòng ' + (i + 2) });
      continue;
    }

    if (!isValidEmail(email)) {
      errors.push({ row: i + 2, message: `Email không hợp lệ: ${email}` });
      continue;
    }

    if (seenEmails.has(email)) {
      duplicates.push({ row: i + 2, email });
      continue;
    }
    seenEmails.add(email);

    contacts.push({
      email,
      name: normalizeValue(row[nameField]),
      phone: normalizeValue(row[phoneField]),
      company: normalizeValue(row[companyField]),
      group_name: normalizeValue(row[groupField]),
      notes: normalizeValue(row[notesField]),
    });
  }

  return { contacts, errors, duplicates, fieldMap: { email: emailField, name: nameField, phone: phoneField, company: companyField, group: groupField, notes: notesField } };
}

function findField(records, candidates) {
  if (!records || records.length === 0) return null;
  const headers = Object.keys(records[0]);
  for (const c of candidates) {
    if (headers.includes(c)) return c;
  }
  return null;
}

function normalizeValue(val) {
  if (!val) return '';
  return String(val).trim().replace(/^["']|["']$/g, '');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { parseCSV, isValidEmail };
