const jwt = require('jsonwebtoken');
const config = require('../config');

// Token'ı doğrular, kullanıcıyı veritabanından yükler (rol her istekte güncel kalır).
function authenticate(db) {
  const getUser = db.prepare('SELECT * FROM users WHERE id = ?');
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Giriş yapmanız gerekiyor' });
    }
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const user = getUser.get(payload.sub);
      if (!user) return res.status(401).json({ error: 'Oturum geçersiz' });
      req.user = user;
      next();
    } catch {
      res.status(401).json({ error: 'Oturum süresi doldu veya geçersiz' });
    }
  };
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bu işlem için yetkiniz yok' });
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpires,
  });
}

module.exports = { authenticate, requireRole, signToken };
