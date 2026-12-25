const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { authenticate } = require('./middleware/auth');
const { authRoutes } = require('./routes/auth');
const { requestsRoutes } = require('./routes/requests');
const { manageRoutes } = require('./routes/manage');
const { createLoginGuard } = require('./services/loginGuard');
const { IdentityUnavailableError } = require('./services/identityService');

function createApp({ db, identity, loginGuard = createLoginGuard() }) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.use('/api/auth', authRoutes({ db, identity, loginGuard }));
  // Bundan sonraki tüm uç noktalar okul hesabıyla giriş yapmış kullanıcı gerektirir
  app.use('/api/requests', authenticate(db), requestsRoutes({ db }));
  app.use('/api/manage', authenticate(db), manageRoutes({ db }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Uç nokta bulunamadı' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof IdentityUnavailableError) {
      return res.status(503).json({ error: 'Okul kimlik servisine şu an ulaşılamıyor. Lütfen daha sonra tekrar deneyin.' });
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Geçersiz JSON' });
    console.error(err);
    res.status(500).json({ error: 'Beklenmeyen bir hata oluştu' });
  });

  return app;
}

module.exports = { createApp };
