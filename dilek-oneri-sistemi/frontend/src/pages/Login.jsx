import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { ROLE } from '../labels.js';

// Demo ortamındaki sahte okul hesapları (gerçek kurulumda bu liste olmaz)
const DEMO = [
  ['20210001', 'Öğrenci', 'Ayşe Yılmaz'],
  ['p1001', 'Personel', 'Dr. Zeynep Arslan'],
  ['bilgiislem.sorumlu', 'Birim sorumlusu', 'Can Öztürk · Bilgi İşlem'],
  ['ogrisl.sorumlu', 'Birim sorumlusu', 'Fatma Demir · Öğrenci İşleri'],
  ['yonetici', 'Sistem yöneticisi', 'Sistem Yöneticisi'],
];

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="login-card">
        <h1>Dilek ve Öneri Sistemi</h1>
        <p className="lead">
          Talep, şikayet ve önerilerinizi okul yönetimine iletin. Giriş, okul hesabınızla yapılır;
          başvurunuz ilgili birime otomatik ulaşır.
        </p>
        <form onSubmit={submit} className="stack">
          <label>
            Okul kullanıcı adı
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Şifre
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
        </form>
      </section>

      <aside className="demo">
        <h2>Demo hesapları</h2>
        <p className="muted">
          Bu sürümde okul servisi taklit edilir. Bir hesap seçin, şifre hepsinde <code>demo123</code>.
        </p>
        <ul>
          {DEMO.map(([u, role, name]) => (
            <li key={u}>
              <button type="button" className="demo-item" onClick={() => { setUsername(u); setPassword('demo123'); }}>
                <strong>{name}</strong>
                <span className="muted">{role} · {u}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
