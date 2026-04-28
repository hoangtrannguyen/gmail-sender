function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validate(req, res, next) {
  const errors = [];

  if (req.path.includes('/contacts') && (req.method === 'POST' || req.method === 'PUT')) {
    if (!req.body.email && req.method === 'POST') {
      errors.push('Email là bắt buộc');
    }
    if (req.body.email && !validateEmail(req.body.email)) {
      errors.push('Email không hợp lệ');
    }
  }

  if (req.path.includes('/campaigns') && req.method === 'POST') {
    if (!req.body.name?.trim()) {
      errors.push('Tên chiến dịch là bắt buộc');
    }
  }

  if (req.path.includes('/templates') && req.method === 'POST') {
    if (!req.body.name?.trim()) {
      errors.push('Tên mẫu email là bắt buộc');
    }
    if (!req.body.body_html?.trim()) {
      errors.push('Nội dung email là bắt buộc');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(', ') });
  }
  next();
}

module.exports = { validate };
