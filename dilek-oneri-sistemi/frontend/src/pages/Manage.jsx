import { useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';
import { STATUS, TYPE } from '../labels.js';
import RequestList from '../components/RequestList.jsx';

export default function Manage() {
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ status: '', type: '', q: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 10 });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ page, limit: 10 });
      Object.entries(filters).forEach(([k, v]) => v && q.set(k, v));
      const [list, st] = await Promise.all([api(`/manage/requests?${q}`), api('/manage/stats')]);
      setData(list);
      setStats(st);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);
  const update = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };
  const pages = Math.max(1, Math.ceil(data.total / data.limit));

  return (
    <>
      <div className="page-head"><h1>Gelen başvurular</h1></div>
      {error && <p role="alert" className="error">{error}</p>}

      {stats && (
        <div className="stats">
          {Object.entries(STATUS).map(([k, v]) => (
            <div key={k} className={`stat badge-${k}`}>
              <strong>{stats.counts[k]}</strong>
              <span>{v.label}</span>
            </div>
          ))}
          <div className="stat">
            <strong>{stats.averageRating ?? '–'}</strong>
            <span>Ortalama memnuniyet</span>
          </div>
        </div>
      )}

      <div className="filters">
        <input type="search" placeholder="Başlık veya açıklamada ara" value={filters.q} onChange={update('q')} aria-label="Ara" />
        <select value={filters.status} onChange={update('status')} aria-label="Durum">
          <option value="">Tüm durumlar</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filters.type} onChange={update('type')} aria-label="Tür">
          <option value="">Tüm türler</option>
          {Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <RequestList items={data.items} showRequester empty={<div className="empty"><p>Bu filtrelere uyan başvuru yok.</p></div>} />

      {pages > 1 && (
        <div className="row between pager">
          <button className="btn-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</button>
          <span className="muted">Sayfa {page} / {pages}</span>
          <button className="btn-quiet" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sonraki</button>
        </div>
      )}
    </>
  );
}
