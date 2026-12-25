import { Routes, Route, Navigate, NavLink, Link } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { ROLE } from './labels.js';
import Login from './pages/Login.jsx';
import MyRequests from './pages/MyRequests.jsx';
import NewRequest from './pages/NewRequest.jsx';
import RequestDetail from './pages/RequestDetail.jsx';
import Manage from './pages/Manage.jsx';

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="page">Yükleniyor…</p>;
  if (!user) return <Navigate to="/giris" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Shell({ children }) {
  const { user, logout } = useAuth();
  const isManager = user.role === 'unit_manager' || user.role === 'admin';
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">Dilek ve Öneri</Link>
          <nav aria-label="Ana menü">
            <NavLink to="/" end>Başvurularım</NavLink>
            <NavLink to="/yeni">Yeni başvuru</NavLink>
            {isManager && <NavLink to="/yonetim">Yönetim</NavLink>}
          </nav>
          <div className="who">
            <span>
              {user.fullName}
              <small>{ROLE[user.role]}</small>
            </span>
            <button className="btn-quiet" onClick={logout}>Çıkış yap</button>
          </div>
        </div>
      </header>
      <main className="page">{children}</main>
    </>
  );
}

export default function App() {
  const { user } = useAuth();
  const wrap = (el, roles) => (
    <Protected roles={roles}>
      <Shell>{el}</Shell>
    </Protected>
  );
  return (
    <Routes>
      <Route path="/giris" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={wrap(<MyRequests />)} />
      <Route path="/yeni" element={wrap(<NewRequest />)} />
      <Route path="/basvuru/:id" element={wrap(<RequestDetail />)} />
      <Route path="/yonetim" element={wrap(<Manage />, ['unit_manager', 'admin'])} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
