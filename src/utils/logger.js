const fs = require('fs');
const path = require('path');

const LOG_FILE = path.join(__dirname, '../../logs/app.log');
const LOG_DIR = path.dirname(LOG_FILE);

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function format(level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}\n`;
}

function write(text) {
  ensureLogDir();
  fs.appendFileSync(LOG_FILE, text);
}

const logger = {
  info: (msg, meta) => {
    const text = format('info', msg, meta);
    write(text);
    console.log(text.trim());
  },
  warn: (msg, meta) => {
    const text = format('warn', msg, meta);
    write(text);
    console.warn(text.trim());
  },
  error: (msg, meta) => {
    const text = format('error', msg, meta);
    write(text);
    console.error(text.trim());
  },
  debug: (msg, meta) => {
    if (process.env.NODE_ENV === 'development') {
      const text = format('debug', msg, meta);
      write(text);
      console.debug(text.trim());
    }
  },
};

module.exports = logger;
