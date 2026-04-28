const nodemailer = require('nodemailer');
const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const getEncryptionKey = () => {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key === 'your-32-byte-hex-key-here') {
    throw new Error('ENCRYPTION_KEY chưa được cấu hình trong .env');
  }
  return Buffer.from(key, 'hex');
};

function encrypt(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(ciphertext) {
  const key = getEncryptionKey();
  const [ivHex, tagHex, encryptedHex] = ciphertext.split(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final()
  ]).toString('utf8');
}

function createTransporter(settings) {
  const gmailEmail = settings.gmail_email;
  let appPassword = settings.gmail_app_password_encrypted;

  if (appPassword && appPassword.includes(':')) {
    try {
      appPassword = decrypt(appPassword);
    } catch {
      // Already decrypted or plaintext
    }
  }

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailEmail,
      pass: appPassword,
    },
    pool: true,
    maxConnections: 2,
    maxMessages: 100,
    rateLimit: 1,
    connectionTimeout: 30000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

module.exports = { createTransporter, encrypt, decrypt };
