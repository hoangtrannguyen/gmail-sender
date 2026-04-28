const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');

router.post('/auth/login', (req, res) => {
  const appPwHash = process.env.APP_PASSWORD_HASH;
  const bcrypt = require('bcryptjs');

  if (!appPwHash) {
    return res.status(500).json({ error: 'APP_PASSWORD_HASH chưa được cấu hình trong .env' });
  }

  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Chưa nhập mật khẩu' });
  }

  if (bcrypt.compareSync(password, appPwHash)) {
    req.session.authenticated = true;
    req.session.loginAt = new Date().toISOString();
    res.json({ message: 'Đăng nhập thành công' });
  } else {
    res.status(401).json({ error: 'Mật khẩu không đúng' });
  }
});

router.post('/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Đã đăng xuất' });
});

router.get('/auth/check', (req, res) => {
  res.json({ authenticated: !!(req.session && req.session.authenticated) });
});

module.exports = router;
