process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/db/pool', () => ({ query: jest.fn(), connect: jest.fn() }));

const request = require('supertest');
const pool = require('../src/db/pool');
const app = require('../src/app');
const { tokenFor, admin, ayse, mehmet } = require('./helpers');

const auth = (u) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const validItem = { category_id: 1, type: 'kayip', title: 'Siyah cüzdan', location: 'Kantin' };

beforeEach(() => jest.resetAllMocks());

describe('İlan listeleme', () => {
  test('token olmadan 401 döner', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(401);
  });

  test('geçersiz limit 400 döner', async () => {
    const res = await request(app).get('/api/items?limit=1000').set(auth(ayse));
    expect(res.status).toBe(400);
  });

  test('geçersiz tür filtresi 400 döner', async () => {
    const res = await request(app).get('/api/items?type=baska').set(auth(ayse));
    expect(res.status).toBe(400);
  });

  test('sayfalama bilgisiyle 200 döner ve arama parametreli sorguya girer', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ total: 25 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1, title: 'Kulaklık' }] });

    const res = await request(app).get('/api/items?q=kulak&page=2&limit=10').set(auth(ayse));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 2, limit: 10, total: 25, totalPages: 3 });
    // Arama değeri SQL metnine değil parametre dizisine gider (SQL Injection koruması)
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).not.toContain('kulak');
    expect(params).toContain('%kulak%');
  });

  test('SQL kaçış karakterleri aramada etkisizleştirilir', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ total: 0 }] }).mockResolvedValueOnce({ rows: [] });
    await request(app).get("/api/items?q=%25_").set(auth(ayse));
    expect(pool.query.mock.calls[0][1]).toContain('%\\%\\_%');
  });
});

describe('İlan ekleme', () => {
  test('geçersiz tür 400 döner', async () => {
    const res = await request(app).post('/api/items').set(auth(ayse)).send({ ...validItem, type: 'x' });
    expect(res.status).toBe(400);
  });

  test('olmayan kategori 400 döner', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const res = await request(app).post('/api/items').set(auth(ayse)).send(validItem);
    expect(res.status).toBe(400);
  });

  test('geçerli ilan 201 döner ve sahibi giriş yapan kullanıcı olur', async () => {
    pool.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{}] })
      .mockResolvedValueOnce({ rows: [{ id: 9 }] })
      .mockResolvedValueOnce({ rows: [{ id: 9, title: 'Siyah cüzdan', user_id: 2 }] });

    const res = await request(app).post('/api/items').set(auth(ayse)).send(validItem);

    expect(res.status).toBe(201);
    expect(res.body.id).toBe(9);
    expect(pool.query.mock.calls[1][1][0]).toBe(2); // INSERT user_id = token'daki kullanıcı
  });
});

describe('İlan detay, güncelleme, silme', () => {
  test('olmayan ilan 404 döner', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/api/items/999').set(auth(ayse));
    expect(res.status).toBe(404);
  });

  test('başkasının ilanını güncellemek 403 döner', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5, user_id: 2 }] });
    const res = await request(app).put('/api/items/5').set(auth(mehmet)).send(validItem);
    expect(res.status).toBe(403);
  });

  test('başkasının ilanını silmek 403 döner', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5, user_id: 2 }] });
    const res = await request(app).delete('/api/items/5').set(auth(mehmet));
    expect(res.status).toBe(403);
  });

  test('ilan sahibi kendi ilanını silebilir (204)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5, user_id: 2 }] }).mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete('/api/items/5').set(auth(ayse));
    expect(res.status).toBe(204);
  });

  test('admin başkasının ilanını silebilir (204)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5, user_id: 2 }] }).mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete('/api/items/5').set(auth(admin));
    expect(res.status).toBe(204);
  });
});

describe('Rol bazlı yetkilendirme', () => {
  test('normal kullanıcı kategori ekleyemez (403)', async () => {
    const res = await request(app).post('/api/categories').set(auth(ayse)).send({ name: 'Yeni' });
    expect(res.status).toBe(403);
  });

  test('admin kategori ekleyebilir (201)', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] }).mockResolvedValueOnce({ rows: [{ id: 8, name: 'Yeni' }] });
    const res = await request(app).post('/api/categories').set(auth(admin)).send({ name: 'Yeni' });
    expect(res.status).toBe(201);
  });

  test('normal kullanıcı teslim kaydı oluşturamaz (403)', async () => {
    const res = await request(app).post('/api/items/5/handover').set(auth(ayse)).send({ receiver_id: 2 });
    expect(res.status).toBe(403);
  });

  test('ilanı olan kategori silinemez (400)', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [{}] });
    const res = await request(app).delete('/api/categories/1').set(auth(admin));
    expect(res.status).toBe(400);
  });
});
