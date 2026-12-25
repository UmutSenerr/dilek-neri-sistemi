const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  unit_id INTEGER NOT NULL REFERENCES units(id)
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_no TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','staff','unit_manager','admin')),
  department TEXT,
  unit_id INTEGER REFERENCES units(id),
  last_synced_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('talep','sikayet','oneri')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  unit_id INTEGER NOT NULL REFERENCES units(id),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('dusuk','normal','yuksek')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','in_progress','resolved','rejected')),
  hide_identity INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_requests_user ON requests(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_requests_unit ON requests(unit_id, status);

CREATE TABLE IF NOT EXISTS request_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES requests(id),
  kind TEXT NOT NULL CHECK (kind IN ('created','status','reassigned')),
  from_value TEXT,
  to_value TEXT,
  note TEXT,
  changed_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL UNIQUE REFERENCES requests(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT NOT NULL
);
`;

const UNITS = [
  ['OGRISL', 'Öğrenci İşleri Daire Başkanlığı', 'ogrenciisleri@universite.edu.tr'],
  ['BILISL', 'Bilgi İşlem Daire Başkanlığı', 'bilgiislem@universite.edu.tr'],
  ['YURT', 'Yurt Müdürlüğü', 'yurt@universite.edu.tr'],
  ['KUTUP', 'Kütüphane ve Dokümantasyon', 'kutuphane@universite.edu.tr'],
];

const CATEGORIES = [
  ['Ders kaydı ve not işlemleri', 'OGRISL'],
  ['Belge ve transkript', 'OGRISL'],
  ['İnternet ve Wi-Fi', 'BILISL'],
  ['Öğrenci hesabı ve e-posta', 'BILISL'],
  ['Yurt ve barınma', 'YURT'],
  ['Kütüphane hizmetleri', 'KUTUP'],
  ['Diğer / genel', 'OGRISL'],
];

function seedReferenceData(db) {
  const hasUnits = db.prepare('SELECT COUNT(*) AS n FROM units').get().n > 0;
  if (hasUnits) return;
  const insUnit = db.prepare('INSERT INTO units (code, name, email) VALUES (?, ?, ?)');
  const insCat = db.prepare(
    'INSERT INTO categories (name, unit_id) VALUES (?, (SELECT id FROM units WHERE code = ?))'
  );
  db.transaction(() => {
    UNITS.forEach((u) => insUnit.run(...u));
    CATEGORIES.forEach((c) => insCat.run(...c));
  })();
}

function createDb(file = ':memory:') {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  seedReferenceData(db);
  return db;
}

module.exports = { createDb };
