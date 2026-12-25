const express = require('express');
const { validate, Joi } = require('../middleware/validate');
const { notify } = require('../services/notifier');
const { STATUSES, TRANSITIONS, createRepo, serialize, canView } = require('../services/requestsRepo');
const config = require('../config');

const TYPE_TR = { talep: 'talep', sikayet: 'şikayet', oneri: 'öneri' };

const createSchema = Joi.object({
  type: Joi.string().valid('talep', 'sikayet', 'oneri').required().label('Tür'),
  title: Joi.string().trim().min(5).max(120).required().label('Başlık'),
  description: Joi.string().trim().min(10).max(2000).required().label('Açıklama'),
  categoryId: Joi.number().integer().required().label('Kategori'),
  priority: Joi.string().valid('dusuk', 'normal', 'yuksek').default('normal').label('Öncelik'),
  hideIdentity: Joi.boolean().default(false).label('Kimliği gizle'),
});

const listSchema = Joi.object({
  status: Joi.string().valid(...STATUSES),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});

const feedbackSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required().label('Puan'),
  comment: Joi.string().trim().allow('').max(500).default('').label('Yorum'),
});

function permissionsFor(user, row, hasFeedback) {
  const isManager =
    user.role === 'admin' || (user.role === 'unit_manager' && user.unit_id === row.unit_id);
  return {
    canChangeStatus: isManager && TRANSITIONS[row.status].length > 0,
    allowedTransitions: isManager ? TRANSITIONS[row.status] : [],
    canReassign: user.role === 'admin',
    canGiveFeedback: row.user_id === user.id && row.status === 'resolved' && !hasFeedback,
  };
}

function requestsRoutes({ db }) {
  const router = express.Router();
  const repo = createRepo(db);

  router.get('/meta', (req, res) => {
    const categories = db
      .prepare(
        `SELECT c.id, c.name, u.name AS unitName FROM categories c JOIN units u ON u.id = c.unit_id ORDER BY c.id`
      )
      .all();
    const units = db.prepare('SELECT id, code, name FROM units ORDER BY id').all();
    res.json({ categories, units });
  });

  router.post('/', validate(createSchema), (req, res) => {
    const body = req.valid.body;
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(body.categoryId);
    if (!category) return res.status(400).json({ error: 'Seçilen kategori bulunamadı' });

    // Günlük gönderim sınırı (spam'e karşı)
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = db
      .prepare(`SELECT COUNT(*) AS n FROM requests WHERE user_id = ? AND created_at LIKE ?`)
      .get(req.user.id, `${today}%`).n;
    if (todayCount >= config.dailyRequestLimit) {
      return res
        .status(429)
        .json({ error: `Günde en fazla ${config.dailyRequestLimit} başvuru gönderebilirsiniz` });
    }

    const now = new Date().toISOString();
    // Kategoriye bağlı birim otomatik atanır (yönlendirme)
    const id = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO requests (user_id, type, title, description, category_id, unit_id, priority,
                                 status, hide_identity, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
        )
        .run(
          req.user.id, body.type, body.title, body.description, category.id, category.unit_id,
          body.priority, body.hideIdentity ? 1 : 0, now, now
        );
      repo.addHistory({ requestId: info.lastInsertRowid, kind: 'created', to: 'pending', by: req.user.id });
      return Number(info.lastInsertRowid);
    })();

    const row = repo.getById(id);
    const unit = db.prepare('SELECT email FROM units WHERE id = ?').get(row.unit_id);
    notify({
      to: unit.email,
      subject: `Yeni başvuru: ${row.title}`,
      text: `${row.unit_name} birimine yeni bir ${TYPE_TR[row.type]} iletildi.\nKategori: ${row.category_name}\nÖncelik: ${row.priority}`,
    });

    res.status(201).json({ request: serialize(row, req.user) });
  });

  router.get('/mine', validate(listSchema, 'query'), (req, res) => {
    const { status, page, limit } = req.valid.query;
    const where = ['r.user_id = ?'];
    const params = [req.user.id];
    if (status) {
      where.push('r.status = ?');
      params.push(status);
    }
    const { rows, total } = repo.list({ where, params, page, limit });
    res.json({ items: rows.map((r) => serialize(r, req.user)), page, limit, total });
  });

  router.get('/:id', (req, res) => {
    const row = repo.getById(Number(req.params.id));
    // Yetkisi olmayan kişiye talebin var olup olmadığını da söylemeyiz
    if (!row || !canView(req.user, row)) return res.status(404).json({ error: 'Başvuru bulunamadı' });
    const feedback = repo.feedback(row.id);
    res.json({
      request: serialize(row, req.user),
      history: repo.history(row, req.user),
      feedback,
      permissions: permissionsFor(req.user, row, !!feedback),
    });
  });

  router.post('/:id/feedback', validate(feedbackSchema), (req, res) => {
    const row = repo.getById(Number(req.params.id));
    if (!row || row.user_id !== req.user.id) return res.status(404).json({ error: 'Başvuru bulunamadı' });
    if (row.status !== 'resolved') {
      return res.status(409).json({ error: 'Geri bildirim yalnızca çözülen başvurular için verilebilir' });
    }
    if (repo.feedback(row.id)) {
      return res.status(409).json({ error: 'Bu başvuru için zaten geri bildirim verdiniz' });
    }
    const { rating, comment } = req.valid.body;
    db.prepare('INSERT INTO feedback (request_id, rating, comment, created_at) VALUES (?, ?, ?, ?)').run(
      row.id, rating, comment, new Date().toISOString()
    );
    res.status(201).json({ feedback: repo.feedback(row.id) });
  });

  return router;
}

module.exports = { requestsRoutes };
