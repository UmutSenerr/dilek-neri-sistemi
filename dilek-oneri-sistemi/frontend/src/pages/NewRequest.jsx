import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { TYPE, TYPE_HINT, PRIORITY, fmtDate } from '../labels.js';

export default function NewRequest() {
  const [meta, setMeta] = useState(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    type: 'talep', categoryId: '', title: '', description: '', priority: 'normal', hideIdentity: false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => { api('/requests/meta').then(setMeta).catch((e) => setError(e.message)); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const category = meta?.categories.find((c) => String(c.id) === String(form.categoryId));

  function next(e) {
    e.preventDefault();
    if (form.title.trim().length < 5) return setError('Başlık en az 5 karakter olmalıdır');
    setError('');
    setStep(2);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const d = await api('/requests', { method: 'POST', body: { ...form, categoryId: Number(form.categoryId) } });
      setReceipt(d.request);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <section className="receipt" aria-live="polite">
        <div className="stamp" aria-hidden="true">ALINDI</div>
        <p className="muted">Başvuru numaranız</p>
        <p className="receipt-no">{receipt.ref}</p>
        <h1>{receipt.title}</h1>
        <dl className="meta">
          <div><dt>İletildiği birim</dt><dd>{receipt.unit.name}</dd></div>
          <div><dt>Tür</dt><dd>{TYPE[receipt.type]}</dd></div>
          <div><dt>Tarih</dt><dd>{fmtDate(receipt.createdAt)}</dd></div>
        </dl>
        <p>Durum değiştiğinde e-posta ile haber vereceğiz. Başvurunuzu istediğiniz zaman takip edebilirsiniz.</p>
        <div className="row">
          <Link to={`/basvuru/${receipt.id}`} className="btn">Başvuruyu görüntüle</Link>
          <Link to="/" className="btn-quiet">Başvurularıma dön</Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="page-head"><h1>Yeni başvuru</h1><span className="muted">Adım {step} / 2</span></div>
      {error && <p role="alert" className="error">{error}</p>}

      {step === 1 && (
        <form onSubmit={next} className="stack card">
          <fieldset>
            <legend>Ne iletmek istiyorsunuz?</legend>
            <div className="type-grid">
              {Object.keys(TYPE).map((t) => (
                <label key={t} className={`type-card ${form.type === t ? 'on' : ''}`}>
                  <input type="radio" name="type" value={t} checked={form.type === t} onChange={set('type')} />
                  <strong>{TYPE[t]}</strong>
                  <span className="muted">{TYPE_HINT[t]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Konu
            <select value={form.categoryId} onChange={set('categoryId')} required>
              <option value="">Konu seçin</option>
              {meta?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {category && <p className="route-note">Başvurunuz <strong>{category.unitName}</strong> birimine iletilecek.</p>}
          <label>
            Başlık
            <input value={form.title} onChange={set('title')} maxLength={120} placeholder="Sorunu veya isteği kısaca özetleyin" required />
          </label>
          <div className="row end"><button className="btn">Devam et</button></div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={submit} className="stack card">
          <label>
            Açıklama
            <textarea rows={7} value={form.description} onChange={set('description')} maxLength={2000} minLength={10}
              placeholder="Ne oldu, nerede, ne zamandan beri? Ne olmasını istiyorsunuz?" required />
            <small className="muted">{form.description.length} / 2000</small>
          </label>
          <label>
            Öncelik
            <select value={form.priority} onChange={set('priority')}>
              {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={form.hideIdentity} onChange={set('hideIdentity')} />
            <span>
              Kimliğimi birim yetkilisinden gizle
              <small className="muted">
                Adınız birime gösterilmez. Başvuru yine okul hesabınıza bağlı kalır; yalnızca sistem
                yöneticisi, kötüye kullanım incelemesi gerekirse görebilir.
              </small>
            </span>
          </label>
          <div className="row between">
            <button type="button" className="btn-quiet" onClick={() => setStep(1)}>Geri dön</button>
            <button className="btn" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Başvuruyu gönder'}</button>
          </div>
        </form>
      )}
    </>
  );
}
