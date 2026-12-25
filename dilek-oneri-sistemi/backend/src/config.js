const path = require('path');
require('dotenv').config({ quiet: true });

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3001,
  jwtSecret: process.env.JWT_SECRET || 'gelistirme-icin-gizli-anahtar-degistir',
  jwtExpires: process.env.JWT_EXPIRES || '8h',
  dbFile: process.env.DB_FILE || path.join(__dirname, '..', 'data', 'app.db'),

  // Okulun kimlik servisi (bu demoda sahte servis kullanılır)
  identityUrl: process.env.IDENTITY_URL || 'http://localhost:4000',
  identityApiKey: process.env.IDENTITY_API_KEY || 'demo-identity-key',
  startMockIdentity: process.env.START_MOCK_IDENTITY !== 'false',
  mockIdentityPort: Number(process.env.MOCK_IDENTITY_PORT) || 4000,

  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  dailyRequestLimit: Number(process.env.DAILY_REQUEST_LIMIT) || 5,

  // Başarısız giriş sınırları
  loginMaxFailsPerUser: 5,
  loginMaxFailsPerIp: 20,
  loginLockMinutes: 15,

  smtp: process.env.SMTP_HOST
    ? {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
        from: process.env.SMTP_FROM || 'dilek-oneri@universite.edu.tr',
      }
    : null,
};
