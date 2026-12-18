process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/db/pool', () => ({ query: jest.fn(), connect: jest.fn() }));

const request = require('supertest');
const pool = require('../src/db/pool');
const app = require('../src/app');
const events = require('../src/events');
const { tokenFor, admin, ayse } = require('./helpers');

const auth = (u) => ({ Authorization: `Bearer ${tokenFor(u)}` });

// Transaction kullanan teslim işlemi için sahte bağlantı: SQL metnine göre cevap verir.
function mockClient(answers) {
  const client = {
    query: jest.fn(async (sql) => {
      for (const [part, result] of answers) {
        if (sql.includes(part)) return result;
      }
      return { rows: [], rowCount: 0 };
    }),
    release: jest.fn(),
  };
  pool.connect.mockResolvedValue(client);
  return client;
}
const ran = (client, text) => client.query.mock.calls.some(([sql]) => sql.includes(text));

beforeEach(() => jest.resetAllMocks());

describe('Teslim kaydı', () => {
  test('admin açık bir ilanı teslim edebilir: kayıt eklenir, durum güncellenir, işlem onaylanır', async () => {
    const client = mockClient([
      ['SELECT title, status FROM items', { rows: [{ title: 'Siyah cüzdan', status: 'acik' }] }],
      ['SELECT name FROM users', { rowCount: 1, rows: [{ name: 'Ayşe Öğrenci' }] }],
      ['INSERT INTO handovers', { rows: [{ id: 1, item_id: 5, receiver_id: 2, admin_id: 1 }] }],
    ]);

    const res = await request(app).post('/api/items/5/handover').set(auth(admin)).send({ receiver_id: 2, note: 'Kimlik kontrol edildi' });

    expect(res.status).toBe(201);
    expect(res.body.item_id).toBe(5);
    expect(ran(client, "UPDATE items SET status = 'teslim_edildi'")).toBe(true);
    expect(ran(client, 'COMMIT')).toBe(true);
    expect(client.release).toHaveBeenCalled();
  });

  test('zaten teslim edilmiş ilan 400 döner ve işlem geri alınır', async () => {
    const client = mockClient([['SELECT title, status FROM items', { rows: [{ title: 'Siyah cüzdan', status: 'teslim_edildi' }] }]]);

    const res = await request(app).post('/api/items/5/handover').set(auth(admin)).send({ receiver_id: 2 });

    expect(res.status).toBe(400);
    expect(ran(client, 'INSERT INTO handovers')).toBe(false);
    expect(ran(client, 'ROLLBACK')).toBe(true);
    expect(client.release).toHaveBeenCalled();
  });

  test('olmayan ilan 404 döner', async () => {
    mockClient([]);
    const res = await request(app).post('/api/items/999/handover').set(auth(admin)).send({ receiver_id: 2 });
    expect(res.status).toBe(404);
  });

  test('olmayan teslim alan kullanıcı 400 döner ve kayıt eklenmez', async () => {
    const client = mockClient([['SELECT title, status FROM items', { rows: [{ title: 'Siyah cüzdan', status: 'acik' }] }]]);
    const res = await request(app).post('/api/items/5/handover').set(auth(admin)).send({ receiver_id: 77 });
    expect(res.status).toBe(400);
    expect(ran(client, 'INSERT INTO handovers')).toBe(false);
    expect(ran(client, 'ROLLBACK')).toBe(true);
  });

  test('teslim alan kullanıcı belirtilmezse 400 döner ve veritabanına bağlanılmaz', async () => {
    const res = await request(app).post('/api/items/5/handover').set(auth(admin)).send({});
    expect(res.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

describe('Yönetici kullanıcı araması', () => {
  test('token olmadan 401 döner', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.status).toBe(401);
  });

  test('normal kullanıcı 403 alır', async () => {
    const res = await request(app).get('/api/admin/users').set(auth(ayse));
    expect(res.status).toBe(403);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('admin arama yapabilir; arama değeri parametre olarak gönderilir, şifre hash dönmez', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 2, name: 'Ayşe Öğrenci', email: 'ayse@kampus.edu.tr', role: 'user' }] });

    const res = await request(app).get('/api/admin/users?q=ayse').set(auth(admin));

    expect(res.status).toBe(200);
    expect(res.body.data[0].email).toBe('ayse@kampus.edu.tr');
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).not.toContain('password_hash');
    expect(sql).not.toContain('ayse');
    expect(params).toEqual(['%ayse%']);
  });
});

describe('Teslim olayı', () => {
  test('teslim sonrası panoya ilan başlığı ve alıcı adıyla olay yayınlanır', async () => {
    mockClient([
      ['SELECT title, status FROM items', { rows: [{ title: 'Siyah cüzdan', status: 'acik' }] }],
      ['SELECT name FROM users', { rowCount: 1, rows: [{ name: 'Ayşe Öğrenci' }] }],
      ['INSERT INTO handovers', { rows: [{ id: 1, item_id: 5, receiver_id: 2, admin_id: 1 }] }],
    ]);
    const emitted = jest.fn();
    events.on('item:handover', emitted);

    await request(app).post('/api/items/5/handover').set(auth(admin)).send({ receiver_id: 2 });

    events.off('item:handover', emitted);
    expect(emitted).toHaveBeenCalledWith(
      expect.objectContaining({ item_id: 5, title: 'Siyah cüzdan', receiver_name: 'Ayşe Öğrenci' })
    );
  });
});
