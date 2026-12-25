const config = require('../config');

// Başarısız girişleri kullanıcı adı ve IP bazında sayan basit bellek içi koruma.
// Üretimde Redis gibi paylaşımlı bir depoya taşınmalıdır.
function createLoginGuard({
  maxPerUser = config.loginMaxFailsPerUser,
  maxPerIp = config.loginMaxFailsPerIp,
  lockMinutes = config.loginLockMinutes,
} = {}) {
  const windowMs = lockMinutes * 60 * 1000;
  const fails = new Map(); // anahtar -> [zaman damgaları]

  function prune(key, now) {
    const list = (fails.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length) fails.set(key, list);
    else fails.delete(key);
    return list;
  }

  return {
    isLocked(ip, username, now = Date.now()) {
      return (
        prune(`u:${username}`, now).length >= maxPerUser ||
        prune(`ip:${ip}`, now).length >= maxPerIp
      );
    },
    recordFailure(ip, username, now = Date.now()) {
      for (const key of [`u:${username}`, `ip:${ip}`]) {
        const list = prune(key, now);
        list.push(now);
        fails.set(key, list);
      }
    },
    reset(ip, username) {
      fails.delete(`u:${username}`);
    },
  };
}

module.exports = { createLoginGuard };
