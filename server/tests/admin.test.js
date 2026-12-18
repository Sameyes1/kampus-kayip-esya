process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/db/pool', () => ({ query: jest.fn(), connect: jest.fn() }));

const http = require('http');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const pool = require('../src/db/pool');
const events = require('../src/events');
const app = require('../src/app');
const { tokenFor, admin, ayse } = require('./helpers');

async function waitUntil(condition, timeoutMs = 1000) {
  const start = Date.now();
  while (!condition() && Date.now() - start < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const auth = (u) => ({ Authorization: `Bearer ${tokenFor(u)}` });

beforeEach(() => jest.resetAllMocks());

describe('Pano istatistikleri', () => {
  test('admin sayaçları alır (200)', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ total: 6, open: 5, delivered: 1, lost: 4, found: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 3 }] });

    const res = await request(app).get('/api/admin/stats').set(auth(admin));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: { total: 6, open: 5, delivered: 1, lost: 4, found: 2 }, users: 3 });
  });

  test('normal kullanıcı 403, token yoksa 401 alır', async () => {
    expect((await request(app).get('/api/admin/stats').set(auth(ayse))).status).toBe(403);
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
  });
});

describe('Canlı akış anahtarı', () => {
  test('admin 60 saniyelik, yalnızca akışa özel anahtar alır', async () => {
    const res = await request(app).post('/api/admin/stream-token').set(auth(admin));
    expect(res.status).toBe(200);

    const payload = jwt.decode(res.body.token);
    expect(payload.purpose).toBe('sse');
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(60);
  });

  test('normal kullanıcı anahtar alamaz (403)', async () => {
    const res = await request(app).post('/api/admin/stream-token').set(auth(ayse));
    expect(res.status).toBe(403);
  });

  test('akış anahtarı normal API oturumu olarak kullanılamaz (401)', async () => {
    const { body } = await request(app).post('/api/admin/stream-token').set(auth(admin));
    const res = await request(app).get('/api/admin/stats').set({ Authorization: `Bearer ${body.token}` });
    expect(res.status).toBe(401);
  });

  test('akışa anahtar olmadan bağlanılamaz (401)', async () => {
    const res = await request(app).get('/api/admin/stream');
    expect(res.status).toBe(401);
  });

  test('normal oturum token\'ı akış anahtarı yerine geçmez (401)', async () => {
    const res = await request(app).get(`/api/admin/stream?token=${tokenFor(admin)}`);
    expect(res.status).toBe(401);
  });
});

describe('SSE akışı', () => {
  test('bağlanan panoya olaylar canlı iletilir, bağlantı kopunca abonelik temizlenir', async () => {
    const { body } = await request(app).post('/api/admin/stream-token').set(auth(admin));
    const server = app.listen(0);
    const { port } = server.address();

    const received = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Akış zaman aşımına uğradı')), 4000);
      let buffer = '';
      let emitted = false;

      const req = http.get({ port, path: `/api/admin/stream?token=${body.token}` }, (res) => {
        try {
          expect(res.statusCode).toBe(200);
          expect(res.headers['content-type']).toContain('text/event-stream');
        } catch (err) {
          clearTimeout(timer);
          return reject(err);
        }

        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          buffer += chunk;
          // Bağlantı kuruldu bildirimi gelince sahte bir olay yayınla.
          if (!emitted && buffer.includes('event: hello')) {
            emitted = true;
            events.emit('item:created', { id: 1, title: 'Siyah cüzdan' });
          }
          if (buffer.includes('event: item:created')) {
            clearTimeout(timer);
            req.destroy();
            resolve(buffer);
          }
        });
      });
      req.on('error', () => {}); // req.destroy() sonrası beklenen hata
    });

    // Olay, SSE biçiminde (event: ad / data: JSON) iletilmiş olmalı.
    expect(received).toContain('event: item:created');
    expect(received).toContain('"title":"Siyah cüzdan"');

    await new Promise((resolve) => server.close(resolve));
    // İstemci koptuktan sonra dinleyiciler kaldırılmış olmalı. Temizlik, bağlantı kapanışından
    // hemen sonra asenkron çalıştığı için sayı sıfırlanana kadar (en fazla 1 sn) beklenir.
    await waitUntil(() => events.listenerCount('item:created') === 0);
    expect(events.listenerCount('item:created')).toBe(0);
  });
});
