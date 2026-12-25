class IdentityUnavailableError extends Error {
  constructor(message = 'Okul kimlik servisine ulaşılamıyor') {
    super(message);
    this.name = 'IdentityUnavailableError';
  }
}

// Okulun kimlik servisine (LDAP/SSO köprüsü) HTTP ile bağlanan istemci.
// Kullanıcı doğrulanamazsa null, servis çalışmıyorsa IdentityUnavailableError fırlatır.
function createIdentityClient({ baseUrl, apiKey, timeoutMs = 5000 }) {
  return {
    async verifyCredentials(username, password) {
      let res;
      try {
        res = await fetch(`${baseUrl}/auth/verify`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
          body: JSON.stringify({ username, password }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new IdentityUnavailableError();
      }
      if (res.status === 401) return null;
      if (!res.ok) throw new IdentityUnavailableError();
      return res.json();
    },
  };
}

module.exports = { createIdentityClient, IdentityUnavailableError };
