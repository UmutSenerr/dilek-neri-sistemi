// Talep sorguları, görünürlük kuralları ve durum geçiş kuralları.

const STATUSES = ['pending', 'in_progress', 'resolved', 'rejected'];

// Bir durumdan hangi durumlara geçilebilir
const TRANSITIONS = {
  pending: ['in_progress', 'rejected'],
  in_progress: ['resolved', 'rejected'],
  rejected: ['in_progress'],
  resolved: [],
};

const BASE_SELECT = `
  SELECT r.*,
         u.full_name AS u_name, u.role AS u_role, u.department AS u_dept, u.school_no AS u_school_no,
         c.name AS category_name,
         un.name AS unit_name, un.code AS unit_code,
         (SELECT rating FROM feedback f WHERE f.request_id = r.id) AS rating
  FROM requests r
  JOIN users u ON u.id = r.user_id
  JOIN categories c ON c.id = r.category_id
  JOIN units un ON un.id = r.unit_id
`;

function refNo(row) {
  return `DOS-${row.created_at.slice(0, 4)}-${String(row.id).padStart(5, '0')}`;
}

// Talebi görüntüleyebilir mi: sahibi, ilgili birimin sorumlusu veya yönetici
function canView(user, row) {
  if (row.user_id === user.id) return true;
  if (user.role === 'admin') return true;
  return user.role === 'unit_manager' && user.unit_id === row.unit_id;
}

// Kimlik gizleme: "kimliğimi gizle" seçilen taleplerde birim sorumlusu başvuru sahibini görmez.
// Kayıt her zaman doğrulanmış kullanıcıya bağlı kalır; sahibi ve sistem yöneticisi (kötüye
// kullanım incelemesi için) gerçek kimliği görebilir.
function serialize(row, viewer) {
  const isOwner = row.user_id === viewer.id;
  const showIdentity = isOwner || viewer.role === 'admin' || !row.hide_identity;
  return {
    id: row.id,
    ref: refNo(row),
    type: row.type,
    title: row.title,
    description: row.description,
    category: { id: row.category_id, name: row.category_name },
    unit: { id: row.unit_id, code: row.unit_code, name: row.unit_name },
    priority: row.priority,
    status: row.status,
    hideIdentity: !!row.hide_identity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    rating: row.rating ?? null,
    requester: showIdentity
      ? { fullName: row.u_name, role: row.u_role, department: row.u_dept, schoolNo: row.u_school_no }
      : { fullName: 'Anonim kullanıcı', role: row.u_role, department: null, anonymous: true },
  };
}

function createRepo(db) {
  return {
    getById: (id) => db.prepare(`${BASE_SELECT} WHERE r.id = ?`).get(id),

    list({ where = [], params = [], page = 1, limit = 10 }) {
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db
        .prepare(`SELECT COUNT(*) AS n FROM requests r JOIN users u ON u.id = r.user_id ${clause}`)
        .get(...params).n;
      const rows = db
        .prepare(`${BASE_SELECT} ${clause} ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`)
        .all(...params, limit, (page - 1) * limit);
      return { rows, total };
    },

    // Geçmiş kayıtları; kimliği gizlenen başvuru sahibinin adı yetkisiz görüntüleyenden saklanır.
    history(row, viewer) {
      const hide = row.hide_identity && row.user_id !== viewer.id && viewer.role !== 'admin';
      return db
        .prepare(
          `SELECT h.id, h.kind, h.changed_by AS changedById, h.from_value AS fromValue, h.to_value AS toValue, h.note,
                  h.created_at AS createdAt, u.full_name AS changedByName, u.role AS changedByRole
           FROM request_history h LEFT JOIN users u ON u.id = h.changed_by
           WHERE h.request_id = ? ORDER BY h.id`
        )
        .all(row.id)
        .map(({ changedById, ...h }) =>
          hide && changedById === row.user_id ? { ...h, changedByName: 'Anonim kullanıcı' } : h
        );
    },

    addHistory({ requestId, kind, from, to, note, by }) {
      db.prepare(
        `INSERT INTO request_history (request_id, kind, from_value, to_value, note, changed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(requestId, kind, from ?? null, to ?? null, note ?? null, by ?? null, new Date().toISOString());
    },

    feedback: (requestId) =>
      db
        .prepare('SELECT rating, comment, created_at AS createdAt FROM feedback WHERE request_id = ?')
        .get(requestId) || null,
  };
}

module.exports = { STATUSES, TRANSITIONS, createRepo, serialize, canView, refNo };
