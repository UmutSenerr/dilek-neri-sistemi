import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { STATUS, TYPE, PRIORITY, ROLE, fmtDate } from '../labels.js';

function describe(h) {
  if (h.kind === 'created') return 'Başvuru oluşturuldu';
  if (h.kind === 'reassigned') return `Birim değişti: ${h.fromValue} → ${h.toValue}`;
  return `Durum: ${STATUS[h.fromValue].label} → ${STATUS[h.toValue].label}`;
}

export default function RequestDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [units, setUnits] = useState([]);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [unitId, setUnitId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() =>
    api(`/requests/${id}`).then(setData).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (data?.permissions.canReassign) api('/requests/meta').then((m) => setUnits(m.units));
  }, [data?.permissions.canReassign]);

  async function act(fn) {
    setBusy(true);
    setError('');
    try { await fn(); setNote(''); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  if (error && !data) return <><p role="alert" className="error">{error}</p><Link to="/">Başvurularıma dön</Link></>;
  if (!data) return <p className="muted">Yükleniyor…</p>;
  const { request: r, history, feedback, permissions: p } = data;

  return (
    <>
      <p><Link to="/" className="back">← Başvurular</Link></p>
      <div className="page-head">
        <div>
          <span className="req-ref">{r.ref}</span>
          <h1>{r.title}</h1>
        </div>
        <StatusBadge status={r.status} />
      </div>
      {error && <p role="alert" className="error">{error}</p>}

      <dl className="meta card">
        <div><dt>Tür</dt><dd>{TYPE[r.type]}</dd></div>
        <div><dt>Konu</dt><dd>{r.category.name}</dd></div>
        <div><dt>Birim</dt><dd>{r.unit.name}</dd></div>
        <div><dt>Öncelik</dt><dd>{PRIORITY[r.priority]}</dd></div>
        <div>
          <dt>Başvuran</dt>
          <dd>
            {r.requester.fullName}
            <span className="muted"> · {ROLE[r.requester.role]}{r.requester.department ? ` · ${r.requester.department}` : ''}</span>
            {r.hideIdentity && <span className="muted"> · kimlik gizli</span>}
          </dd>
        </div>
        <div><dt>Tarih</dt><dd>{fmtDate(r.createdAt)}</dd></div>
      </dl>

      <section className="card">
        <h2>Açıklama</h2>
        <p className="prose">{r.description}</p>
      </section>

      <section className="card">
        <h2>Süreç</h2>
        <ol className="timeline">
          {history.map((h) => (
            <li key={h.id}>
              <strong>{describe(h)}</strong>
              <span className="muted">{fmtDate(h.createdAt)} · {h.changedByName}</span>
              {h.note && <p className="note">{h.note}</p>}
            </li>
          ))}
        </ol>
      </section>

      {p.canChangeStatus && (
        <section className="card">
          <h2>Durumu güncelle</h2>
          <label>
            Başvuru sahibine iletilecek not
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000}
              placeholder="Çözüm bilgisi veya reddetme gerekçesi" />
          </label>
          <div className="row">
            {p.allowedTransitions.map((s) => (
              <button key={s} className={s === 'rejected' ? 'btn-danger' : 'btn'} disabled={busy}
                onClick={() => act(() => api(`/manage/requests/${r.id}/status`, { method: 'PATCH', body: { status: s, note } }))}>
                {s === 'in_progress' && (r.status === 'rejected' ? 'Yeniden işleme al' : 'İşleme al')}
                {s === 'resolved' && 'Çözüldü olarak işaretle'}
                {s === 'rejected' && 'Reddet'}
              </button>
            ))}
          </div>
          {p.allowedTransitions.includes('rejected') && <small className="muted">Reddetmek için not yazmak zorunludur.</small>}
        </section>
      )}

      {p.canReassign && (
        <section className="card">
          <h2>Başka birime aktar</h2>
          <div className="row">
            <select value={unitId} onChange={(e) => setUnitId(e.target.value)} aria-label="Hedef birim">
              <option value="">Birim seçin</option>
              {units.filter((u) => u.id !== r.unit.id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <button className="btn" disabled={!unitId || busy}
              onClick={() => act(() => api(`/manage/requests/${r.id}/unit`, { method: 'PATCH', body: { unitId: Number(unitId), note } }))}>
              Aktar
            </button>
          </div>
        </section>
      )}

      {feedback && (
        <section className="card">
          <h2>Değerlendirme</h2>
          <p><strong>{feedback.rating} / 5</strong> {feedback.comment && <span className="muted">· {feedback.comment}</span>}</p>
        </section>
      )}

      {p.canGiveFeedback && (
        <section className="card">
          <h2>Çözümden memnun kaldınız mı?</h2>
          <div className="stack">
            <label>
              Puan
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>
              Yorum (isteğe bağlı)
              <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
            </label>
            <div><button className="btn" disabled={busy}
              onClick={() => act(() => api(`/requests/${r.id}/feedback`, { method: 'POST', body: { rating, comment } }))}>
              Değerlendirmeyi gönder
            </button></div>
          </div>
        </section>
      )}
    </>
  );
}
