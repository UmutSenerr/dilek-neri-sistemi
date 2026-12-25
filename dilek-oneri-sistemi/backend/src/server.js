const config = require('./config');
const { createDb } = require('./db');
const { createApp } = require('./app');
const { createIdentityClient } = require('./services/identityService');
const { createMockIdentityApp } = require('./mock-identity/app');

if (config.env === 'production' && config.jwtSecret.startsWith('gelistirme')) {
  console.error('JWT_SECRET üretim ortamında mutlaka değiştirilmelidir.');
  process.exit(1);
}

if (config.startMockIdentity) {
  createMockIdentityApp({ apiKey: config.identityApiKey }).listen(config.mockIdentityPort, () =>
    console.log(`Sahte okul kimlik servisi: http://localhost:${config.mockIdentityPort}`)
  );
}

const db = createDb(config.dbFile);
const identity = createIdentityClient({ baseUrl: config.identityUrl, apiKey: config.identityApiKey });
createApp({ db, identity }).listen(config.port, () =>
  console.log(`API çalışıyor: http://localhost:${config.port}`)
);
