process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');
const { createLoginGuard } = require('../src/services/loginGuard');
const { createIdentityClient, IdentityUnavailableError } = require('../src/services/identityService');
const { createMockIdentityApp, findUser } = require('../src/mock-identity/app');

function setup(identityOverride) {
  const db = createDb(':memory:');
  const identity = identityOverride || { verifyCredentials: async (u, p) => findUser(u, p) };
  const app = createApp({ db, identity, loginGuard: createLoginGuard() });
  return { db, app };
}

async function login(app, username, password = 'demo123') {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  return res;
}
async function tokenFor(app, username) {
  const res = await login(app, username);
  return res.body.token;
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });

const validBody = {
  type: 'sikayet',
  title: 'Yurtta internet çok yavaş',
  description: 'B blok üçüncü katta akşam saatlerinde internet neredeyse hiç çalışmıyor.',
  categoryId: 3, // İnternet ve Wi-Fi -> Bilgi İşlem
};

describe('kimlik doğrulama', () => {
  test('geçerli okul hesabı ile giriş yapılır ve kullanıcı bilgisi okul servisinden gelir', async () => {
    const { app } = setup();
    const res = await login(app, '20210001');
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ fullName: 'Ayşe Yılmaz', role: 'student' });
  });

  test('yanlış şifre ve olmayan kullanıcı aynı genel hatayı döner', async () => {
    const { app } = setup();
    const a = await login(app, '20210001', 'yanlis');
    const b = await login(app, 'yok-boyle-biri', 'demo123');
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error).toBe(b.body.error);
  });

  test('kayıt (sign-up) uç noktası yoktur: sahte hesap oluşturulamaz', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/register').send({ username: 'x', password: 'y' });
    expect(res.status).toBe(404);
  });

  test('token olmadan korumalı uç noktalara erişilemez', async () => {
    const { app } = setup();
    expect((await request(app).get('/api/requests/mine')).status).toBe(401);
    expect((await request(app).post('/api/requests').send(validBody)).status).toBe(401);
    expect((await request(app).get('/api/requests/mine').set(auth('sahte.token.degeri'))).status).toBe(401);
  });

  test('art arda başarısız denemeden sonra hesap geçici kilitlenir', async () => {
    const { app } = setup();
    for (let i = 0; i < 5; i++) await login(app, '20210001', 'yanlis');
    const locked = await login(app, '20210001', 'demo123'); // doğru şifre bile kabul edilmez
    expect(locked.status).toBe(429);
  });

  test('kimlik servisi çalışmıyorsa 503 döner ve giriş verilmez', async () => {
    const { app } = setup({
      verifyCredentials: async () => {
        throw new IdentityUnavailableError();
      },
    });
    const res = await login(app, '20210001');
    expect(res.status).toBe(503);
  });

  test('HTTP kimlik istemcisi sahte okul servisiyle uçtan uca çalışır', async () => {
    const server = createMockIdentityApp({ apiKey: 'k' }).listen(0);
    const baseUrl = `http://localhost:${server.address().port}`;
    try {
      const ok = await createIdentityClient({ baseUrl, apiKey: 'k' }).verifyCredentials('20210001', 'demo123');
      expect(ok.fullName).toBe('Ayşe Yılmaz');
      const bad = await createIdentityClient({ baseUrl, apiKey: 'k' }).verifyCredentials('20210001', 'x');
      expect(bad).toBeNull();
      await expect(
        createIdentityClient({ baseUrl: 'http://localhost:1', apiKey: 'k', timeoutMs: 500 }).verifyCredentials('a', 'b')
      ).rejects.toBeInstanceOf(IdentityUnavailableError);
    } finally {
      server.close();
    }
  });
});

describe('başvuru oluşturma ve yönlendirme', () => {
  test('başvuru kategoriye göre doğru birime yönlendirilir', async () => {
    const { app } = setup();
    const t = await tokenFor(app, '20210001');
    const res = await request(app).post('/api/requests').set(auth(t)).send(validBody);
    expect(res.status).toBe(201);
    expect(res.body.request.unit.code).toBe('BILISL');
    expect(res.body.request.status).toBe('pending');
    expect(res.body.request.ref).toMatch(/^DOS-\d{4}-00001$/);
  });

  test('geçersiz veri 400 ile reddedilir', async () => {
    const { app } = setup();
    const t = await tokenFor(app, '20210001');
    const res = await request(app).post('/api/requests').set(auth(t)).send({ ...validBody, title: 'a' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Başlık/);
    const noCat = await request(app).post('/api/requests').set(auth(t)).send({ ...validBody, categoryId: 999 });
    expect(noCat.status).toBe(400);
  });

  test('günlük başvuru sınırı uygulanır', async () => {
    const { app } = setup();
    const t = await tokenFor(app, '20210001');
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/api/requests').set(auth(t)).send(validBody)).status).toBe(201);
    }
    expect((await request(app).post('/api/requests').set(auth(t)).send(validBody)).status).toBe(429);
  });
});

describe('yetkilendirme ve kimlik gizleme', () => {
  async function seedRequest(app, hideIdentity = false) {
    const t = await tokenFor(app, '20210001');
    const res = await request(app).post('/api/requests').set(auth(t)).send({ ...validBody, hideIdentity });
    return { owner: t, id: res.body.request.id };
  }

  test('başvuru yalnızca sahibi, ilgili birim sorumlusu ve yönetici tarafından görülür', async () => {
    const { app } = setup();
    const { owner, id } = await seedRequest(app);
    const other = await tokenFor(app, '20210002');
    const wrongUnit = await tokenFor(app, 'ogrisl.sorumlu');
    const rightUnit = await tokenFor(app, 'bilgiislem.sorumlu');
    const admin = await tokenFor(app, 'yonetici');

    expect((await request(app).get(`/api/requests/${id}`).set(auth(owner))).status).toBe(200);
    expect((await request(app).get(`/api/requests/${id}`).set(auth(other))).status).toBe(404);
    expect((await request(app).get(`/api/requests/${id}`).set(auth(wrongUnit))).status).toBe(404);
    expect((await request(app).get(`/api/requests/${id}`).set(auth(rightUnit))).status).toBe(200);
    expect((await request(app).get(`/api/requests/${id}`).set(auth(admin))).status).toBe(200);
  });

  test('öğrenci yönetim uç noktalarına erişemez', async () => {
    const { app } = setup();
    const t = await tokenFor(app, '20210001');
    expect((await request(app).get('/api/manage/requests').set(auth(t))).status).toBe(403);
  });

  test('birim sorumlusu yalnızca kendi birimini listeler', async () => {
    const { app } = setup();
    const { id } = await seedRequest(app);
    const bil = await tokenFor(app, 'bilgiislem.sorumlu');
    const ogr = await tokenFor(app, 'ogrisl.sorumlu');
    const a = await request(app).get('/api/manage/requests').set(auth(bil));
    const b = await request(app).get('/api/manage/requests').set(auth(ogr));
    expect(a.body.items.map((x) => x.id)).toEqual([id]);
    expect(b.body.items).toHaveLength(0);
  });

  test('"kimliği gizle" seçilirse birim sorumlusu başvuru sahibini görmez; yönetici ve sahibi görür', async () => {
    const { app } = setup();
    const { owner, id } = await seedRequest(app, true);
    const mgr = await tokenFor(app, 'bilgiislem.sorumlu');
    const admin = await tokenFor(app, 'yonetici');

    const asManager = await request(app).get(`/api/requests/${id}`).set(auth(mgr));
    expect(asManager.body.request.requester.fullName).toBe('Anonim kullanıcı');
    expect(JSON.stringify(asManager.body)).not.toMatch(/Ayşe|20210001/);

    const asAdmin = await request(app).get(`/api/requests/${id}`).set(auth(admin));
    expect(asAdmin.body.request.requester.fullName).toBe('Ayşe Yılmaz');
    const asOwner = await request(app).get(`/api/requests/${id}`).set(auth(owner));
    expect(asOwner.body.request.requester.fullName).toBe('Ayşe Yılmaz');
  });
});

describe('durum akışı ve geri bildirim', () => {
  test('geçerli durum akışı, geçersiz geçişler ve geri bildirim kuralları', async () => {
    const { app } = setup();
    const owner = await tokenFor(app, '20210001');
    const mgr = await tokenFor(app, 'bilgiislem.sorumlu');
    const { body } = await request(app).post('/api/requests').set(auth(owner)).send(validBody);
    const id = body.request.id;
    const patch = (status, note) =>
      request(app).patch(`/api/manage/requests/${id}/status`).set(auth(mgr)).send({ status, note });

    // beklemede -> çözüldü doğrudan olamaz
    expect((await patch('resolved')).status).toBe(409);
    // geri bildirim çözülmeden verilemez
    expect((await request(app).post(`/api/requests/${id}/feedback`).set(auth(owner)).send({ rating: 5 })).status).toBe(409);

    expect((await patch('in_progress')).status).toBe(200);
    expect((await patch('resolved', 'Erişim noktası değiştirildi')).status).toBe(200);
    // çözülen başvuru yeniden açılamaz
    expect((await patch('in_progress')).status).toBe(409);

    const fb = await request(app).post(`/api/requests/${id}/feedback`).set(auth(owner)).send({ rating: 4, comment: 'Teşekkürler' });
    expect(fb.status).toBe(201);
    expect((await request(app).post(`/api/requests/${id}/feedback`).set(auth(owner)).send({ rating: 5 })).status).toBe(409);

    const detail = await request(app).get(`/api/requests/${id}`).set(auth(owner));
    expect(detail.body.history.map((h) => h.toValue)).toEqual(['pending', 'in_progress', 'resolved']);
    expect(detail.body.feedback.rating).toBe(4);
  });

  test('reddetmek için gerekçe zorunludur', async () => {
    const { app } = setup();
    const owner = await tokenFor(app, '20210001');
    const mgr = await tokenFor(app, 'bilgiislem.sorumlu');
    const { body } = await request(app).post('/api/requests').set(auth(owner)).send(validBody);
    const noNote = await request(app).patch(`/api/manage/requests/${body.request.id}/status`).set(auth(mgr)).send({ status: 'rejected' });
    expect(noNote.status).toBe(400);
    const ok = await request(app).patch(`/api/manage/requests/${body.request.id}/status`).set(auth(mgr)).send({ status: 'rejected', note: 'Kapsam dışı' });
    expect(ok.status).toBe(200);
  });

  test('başka birimin sorumlusu durumu değiştiremez, yönetici başvuruyu yeniden atayabilir', async () => {
    const { app } = setup();
    const owner = await tokenFor(app, '20210001');
    const wrong = await tokenFor(app, 'ogrisl.sorumlu');
    const admin = await tokenFor(app, 'yonetici');
    const { body } = await request(app).post('/api/requests').set(auth(owner)).send(validBody);
    const id = body.request.id;

    expect((await request(app).patch(`/api/manage/requests/${id}/status`).set(auth(wrong)).send({ status: 'in_progress' })).status).toBe(404);
    expect((await request(app).patch(`/api/manage/requests/${id}/unit`).set(auth(wrong)).send({ unitId: 1 })).status).toBe(403);

    const re = await request(app).patch(`/api/manage/requests/${id}/unit`).set(auth(admin)).send({ unitId: 1, note: 'Yanlış birime düşmüş' });
    expect(re.status).toBe(200);
    expect(re.body.request.unit.code).toBe('OGRISL');
    const stats = await request(app).get('/api/manage/stats').set(auth(wrong));
    expect(stats.body.counts.pending).toBe(1);
  });
});
