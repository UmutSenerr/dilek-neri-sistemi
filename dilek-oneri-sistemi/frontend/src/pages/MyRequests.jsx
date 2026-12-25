import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { STATUS } from '../labels.js';
import RequestList from '../components/RequestList.jsx';

export default function MyRequests() {
  const [status, setStatus] = useState('');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (p, st, append) => {
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ page: p, limit: 10, ...(st ? { status: st } : {}) });
      const d = await api(`/requests/mine?${q}`);
      setItems((prev) => (append ? [...prev, ...d.items] : d.items));
      setTotal(d.total);
      setPage(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(1, status, false); }, [status, load]);

  return (
    <>
      <div className="page-head">
        <h1>Başvurularım</h1>
        <Link to="/yeni" className="btn">Yeni başvuru</Link>
      </div>

      <div className="chips" role="group" aria-label="Duruma göre filtrele">
        {[['', 'Tümü'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])].map(([k, label]) => (
          <button key={k} className={`chip ${status === k ? 'on' : ''}`} aria-pressed={status === k} onClick={() => setStatus(k)}>
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="error">{error}</p>}
      <RequestList
        items={items}
        empty={
          !loading && (
            <div className="empty">
              <p>{status ? 'Bu durumda başvurunuz yok.' : 'Henüz bir başvuru göndermediniz.'}</p>
              {!status && <Link to="/yeni" className="btn">İlk başvurunuzu oluşturun</Link>}
            </div>
          )
        }
      />
      {loading && <p className="muted">Yükleniyor…</p>}
      {items.length < total && !loading && (
        <button className="btn-quiet more" onClick={() => load(page + 1, status, true)}>
          Daha fazla göster ({total - items.length} başvuru daha)
        </button>
      )}
    </>
  );
}
