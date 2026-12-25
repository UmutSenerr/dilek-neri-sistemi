const express = require('express');
const crypto = require('crypto');
const defaultUsers = require('./users');

function findUser(username, password, users = defaultUsers) {
  const u = users.find((x) => x.username === username);
  if (!u) return null;
  const a = Buffer.from(u.password);
  const b = Buffer.from(String(password));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return {
    schoolNo: u.username,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    department: u.department,
    unitCode: u.unitCode,
  };
}

// Okul kimlik servisini taklit eden küçük bir HTTP servisi.
function createMockIdentityApp({ apiKey, users = defaultUsers } = {}) {
  const app = express();
  app.use(express.json());
  app.post('/auth/verify', (req, res) => {
    if (apiKey && req.get('x-api-key') !== apiKey) {
      return res.status(403).json({ error: 'Geçersiz API anahtarı' });
    }
    const { username, password } = req.body || {};
    const profile = findUser(username, password, users);
    if (!profile) return res.status(401).json({ error: 'Kimlik doğrulanamadı' });
    res.json(profile);
  });
  return app;
}

module.exports = { createMockIdentityApp, findUser };
