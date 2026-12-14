process.env.JWT_SECRET = 'test-secret';
process.env.ALLOWED_EMAIL_DOMAIN = 'kampus.edu.tr';

jest.mock('../src/db/pool', () => ({ query: jest.fn(), connect: jest.fn() }));
jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));

const request = require('supertest');
const bcrypt = require('bcrypt');
const pool = require('../src/db/pool');
const app = require('../src/app');
const { tokenFor, ayse } = require('./helpers');

beforeEach(() => jest.resetAllMocks());

describe('Kimlik doğrulama', () => {
  test('geçersiz e-posta ile kayıt 400 döner', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayşe', email: 'gecersiz', password: 'sifre1234' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('email');
  });

  test('kısa şifre ile kayıt 400 döner', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayşe', email: 'a@kampus.edu.tr', password: '123' });
    expect(res.status).toBe(400);
  });

  test('kampüs dışı e-posta ile kayıt 400 döner ve veritabanına gidilmez', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayşe', email: 'ayse@gmail.com', password: 'sifre1234' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('@kampus.edu.tr');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('alan adı kısıtı tanımlı değilse her e-posta ile kayıt olunabilir', async () => {
    delete process.env.ALLOWED_EMAIL_DOMAIN;
    pool.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 6, name: 'Can', email: 'can@gmail.com', role: 'user' }] });
    bcrypt.hash.mockResolvedValue('hashli-sifre');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Can', email: 'can@gmail.com', password: 'sifre1234' });
    expect(res.status).toBe(201);
    process.env.ALLOWED_EMAIL_DOMAIN = 'kampus.edu.tr';
  });

  test('kayıtlı e-posta ile tekrar kayıt 400 döner', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [{}] });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayşe', email: 'a@kampus.edu.tr', password: 'sifre1234' });
    expect(res.status).toBe(400);
  });

  test('kayıt başarılıysa 201 döner ve rol her zaman user olur', async () => {
    pool.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 5, name: 'Ayşe', email: 'a@kampus.edu.tr', role: 'user' }] });
    bcrypt.hash.mockResolvedValue('hashli-sifre');

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ayşe', email: 'a@kampus.edu.tr', password: 'sifre1234', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.password_hash).toBeUndefined();
    // INSERT sorgusu rolü gövdeden değil sabit 'user' olarak yazar
    expect(pool.query.mock.calls[1][0]).toContain("'user'");
  });

  test('yanlış şifreyle giriş 401 döner', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 2, password_hash: 'x', role: 'user' }] });
    bcrypt.compare.mockResolvedValue(false);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@kampus.edu.tr', password: 'yanlis' });
    expect(res.status).toBe(401);
  });

  test('doğru şifreyle giriş 200 ve token döner', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 2, name: 'Ayşe', email: 'a@kampus.edu.tr', password_hash: 'h', role: 'user' }],
    });
    bcrypt.compare.mockResolvedValue(true);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@kampus.edu.tr', password: 'sifre1234' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test('token olmadan /me 401 döner', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('geçersiz token 401 döner', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer sahte.token.degeri');
    expect(res.status).toBe(401);
  });

  test('geçerli token ile /me 200 döner', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 2, name: 'Ayşe', email: 'a@kampus.edu.tr', role: 'user' }] });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenFor(ayse)}`);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(2);
  });
});
