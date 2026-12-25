const express = require('express');
const { validate, Joi } = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const { notify } = require('../services/notifier');
const { STATUSES, TRANSITIONS, createRepo, serialize, canView } = require('../services/requestsRepo');

const listSchema = Joi.object({
  status: Joi.string().valid(...STATUSES),
  type: Joi.string().valid('talep', 'sikayet', 'oneri'),
  q: Joi.string().trim().max(100),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});

const statusSchema = Joi.object({
  status: Joi.string().valid(...STATUSES).required().label('Durum'),
  note: Joi.string().trim().allow('').max(1000).default('').label('Not'),
});

const unitSchema = Joi.object({
  unitId: Joi.number().integer().required().label('Birim'),
  note: Joi.string().trim().allow('').max(500).default('').label('Not'),
});

const STATUS_TR = {
  pending: 'Beklemede',
  in_progress: 'İşlemde',
  resolved: 'Çözüldü',
  rejected: 'Reddedildi',
};

function manageRoutes({ db }) {
  const router = express.Router();
  const repo = createRepo(db);
  router.use(requireRole('unit_manager', 'admin'));

  // Birim sorumlusu yalnızca kendi birimini görür; yönetici hepsini
  function scope(user) {
    return user.role === 'admin' ? { where: [], params: [] } : { where: ['r.unit_id = ?'], params: [user.unit_id] };
  }

  router.get('/requests', validate(listSchema, 'query'), (req, res) => {
    const { status, type, q, page, limit } = req.valid.query;
    const { where, params } = scope(req.user);
    if (status) { where.push('r.status = ?'); params.push(status); }
    if (type) { where.push('r.type = ?'); params.push(type); }
    if (q) { where.push('(r.title LIKE ? OR r.description LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    const { rows, total } = repo.list({ where, params, page, limit });
    res.json({ items: rows.map((r) => serialize(r, req.user)), page, limit, total });
  });

  router.get('/stats', (req, res) => {
    const { where, params } = scope(req.user);
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT status, COUNT(*) AS n FROM requests r ${clause} GROUP BY status`).all(...params);
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    rows.forEach((r) => (counts[r.status] = r.n));
    const avg = db
      .prepare(
        `SELECT AVG(f.rating) AS avg FROM feedback f JOIN requests r ON r.id = f.request_id ${clause}`
      )
      .get(...params).avg;
    res.json({ counts, total: Object.values(counts).reduce((a, b) => a + b, 0), averageRating: avg ? Math.round(avg * 10) / 10 : null });
  });

  function loadManaged(req, res) {
    const row = repo.getById(Number(req.params.id));
    if (!row || !canView(req.user, row)) {
      res.status(404).json({ error: 'Başvuru bulunamadı' });
      return null;
    }
    return row;
  }

  router.patch('/requests/:id/status', validate(statusSchema), (req, res) => {
    const row = loadManaged(req, res);
    if (!row) return;
    const { status, note } = req.valid.body;

    if (!TRANSITIONS[row.status].includes(status)) {
      return res.status(409).json({
        error: `"${STATUS_TR[row.status]}" durumundaki başvuru "${STATUS_TR[status]}" durumuna alınamaz`,
      });
    }
    if (status === 'rejected' && !note) {
      return res.status(400).json({ error: 'Reddetme gerekçesi zorunludur' });
    }

    const now = new Date().toISOString();
    db.transaction(() => {
      db.prepare('UPDATE requests SET status = ?, updated_at = ? WHERE id = ?').run(status, now, row.id);
      repo.addHistory({ requestId: row.id, kind: 'status', from: row.status, to: status, note, by: req.user.id });
    })();

    const requester = db.prepare('SELECT email FROM users WHERE id = ?').get(row.user_id);
    notify({
      to: requester.email,
      subject: `Başvurunuzun durumu güncellendi: ${STATUS_TR[status]}`,
      text: `"${row.title}" başvurunuzun yeni durumu: ${STATUS_TR[status]}.${note ? `\nBirim notu: ${note}` : ''}`,
    });

    res.json({ request: serialize(repo.getById(row.id), req.user) });
  });

  // Yanlış yönlendirilen başvuruyu başka birime aktarma (yalnızca sistem yöneticisi)
  router.patch('/requests/:id/unit', requireRole('admin'), validate(unitSchema), (req, res) => {
    const row = loadManaged(req, res);
    if (!row) return;
    const { unitId, note } = req.valid.body;
    const unit = db.prepare('SELECT * FROM units WHERE id = ?').get(unitId);
    if (!unit) return res.status(400).json({ error: 'Birim bulunamadı' });
    if (unit.id === row.unit_id) return res.status(409).json({ error: 'Başvuru zaten bu birimde' });

    db.transaction(() => {
      db.prepare('UPDATE requests SET unit_id = ?, updated_at = ? WHERE id = ?').run(
        unit.id, new Date().toISOString(), row.id
      );
      repo.addHistory({ requestId: row.id, kind: 'reassigned', from: row.unit_name, to: unit.name, note, by: req.user.id });
    })();

    notify({
      to: unit.email,
      subject: `Başvuru biriminize aktarıldı: ${row.title}`,
      text: `"${row.title}" başlıklı başvuru ${row.unit_name} biriminden ${unit.name} birimine aktarıldı.`,
    });

    res.json({ request: serialize(repo.getById(row.id), req.user) });
  });

  return router;
}

module.exports = { manageRoutes };
