const express = require('express');
const { validate, Joi } = require('../middleware/validate');
const { signToken, authenticate } = require('../middleware/auth');
const { IdentityUnavailableError } = require('../services/identityService');

const loginSchema = Joi.object({
  username: Joi.string().trim().min(2).max(64).required().label('Kullanıcı adı'),
  password: Joi.string().min(1).max(128).required().label('Şifre'),
});

function authRoutes({ db, identity, loginGuard }) {
  const router = express.Router();

  const upsertUser = db.prepare(`
    INSERT INTO users (school_no, full_name, email, role, department, unit_id, last_synced_at)
    VALUES (@schoolNo, @fullName, @email, @role, @department, @unitId, @now)
    ON CONFLICT(school_no) DO UPDATE SET
      full_name = excluded.full_name, email = excluded.email, role = excluded.role,
      department = excluded.department, unit_id = excluded.unit_id,
      last_synced_at = excluded.last_synced_at
    RETURNING *
  `);
  const unitByCode = db.prepare('SELECT id FROM units WHERE code = ?');

  // Sisteme kayıt (sign-up) yoktur: hesaplar yalnızca okulun kimlik servisi doğruladığında oluşur.
  // Bu sayede sahte veya doğrulanmamış kullanıcı sisteme giremez.
  router.post('/login', validate(loginSchema), async (req, res) => {
    const { username, password } = req.valid.body;
    const ip = req.ip;

    if (loginGuard.isLocked(ip, username)) {
      return res
        .status(429)
        .json({ error: 'Çok fazla başarısız deneme. Lütfen bir süre sonra tekrar deneyin.' });
    }

    const profile = await identity.verifyCredentials(username, password);
    if (!profile) {
      loginGuard.recordFailure(ip, username);
      // Kullanıcı yok mu şifre mi yanlış, bilgisini sızdırmayan genel mesaj
      return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı' });
    }

    loginGuard.reset(ip, username);
    const unit = profile.unitCode ? unitByCode.get(profile.unitCode) : null;
    const user = upsertUser.get({
      schoolNo: profile.schoolNo,
      fullName: profile.fullName,
      email: profile.email,
      role: profile.role,
      department: profile.department ?? null,
      unitId: unit ? unit.id : null,
      now: new Date().toISOString(),
    });

    res.json({ token: signToken(user), user: publicUser(user) });
  });

  router.get('/me', authenticate(db), (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  return router;
}

function publicUser(u) {
  return {
    id: u.id,
    schoolNo: u.school_no,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    department: u.department,
    unitId: u.unit_id,
  };
}

module.exports = { authRoutes, publicUser, IdentityUnavailableError };
