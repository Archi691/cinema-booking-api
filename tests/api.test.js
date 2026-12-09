import test, { describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import 'dotenv/config';

process.env.JWT_SECRET ||= randomBytes(32).toString('hex');
const { default: app } = await import('../src/app.js');
import { prisma } from '../src/config/prisma.js';
const { env } = await import('../src/config/env.js');

const restores = [];

function stub(target, key, impl) {
  const original = target[key];
  target[key] = impl;
  restores.push(() => {
    target[key] = original;
  });
}

function makeToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: '1h' }
  );
}

describe('Cinema Booking REST API', () => {
  afterEach(() => {
    while (restores.length > 0) {
      const restore = restores.pop();
      restore();
    }
  });

  test('GET /api/health возвращает статус ok (200)', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'cinema-booking-api');
  });

  test('GET /api/unknown возвращает 404 JSON', async () => {
    const res = await request(app).get('/api/unknown-route');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Маршрут не найден');
  });

  test('Некорректные идентификаторы и повторяющиеся фильтры дают 400', async () => {
    for (const path of ['/movies/2147483648', '/screenings?hallId=', '/movies?genre=a&genre=b']) {
      const response = await request(app).get('/api' + path);
      assert.equal(response.status, 400, path);
    }
  });

  test('POST /api/auth/register создаёт пользователя с ролью user, без passwordHash (201)', async () => {
    stub(prisma.user, 'findUnique', async () => null);
    stub(prisma.user, 'create', async ({ data }) => ({
      id: 10,
      email: data.email,
      name: data.name,
      role: data.role,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const res = await request(app).post('/api/auth/register').send({
      email: 'newuser@cinema.kz',
      name: 'Новый Пользователь',
      password: 'Password123!',
      role: 'admin',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.ok(res.body.token);
  });

  test('POST /api/auth/register при дубликате email возвращает 409', async () => {
    stub(prisma.user, 'findUnique', async () => ({ id: 1 }));

    const res = await request(app).post('/api/auth/register').send({
      email: 'user@cinema.kz',
      name: 'Пользователь',
      password: 'Password123!',
    });

    assert.equal(res.status, 409);
  });

  test('POST /api/auth/login возвращает JWT при верном пароле (200) и 401 при неверном', async () => {
    const hash = await bcrypt.hash('Secret123!', 4);
    stub(prisma.user, 'findUnique', async () => ({
      id: 2,
      email: 'user@cinema.kz',
      name: 'Алихан',
      role: 'user',
      passwordHash: hash,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'user@cinema.kz',
      password: 'Secret123!',
    });
    assert.equal(okRes.status, 200);
    assert.ok(okRes.body.token);
    assert.equal(okRes.body.user.passwordHash, undefined);

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'user@cinema.kz',
      password: 'WrongPassword',
    });
    assert.equal(badRes.status, 401);
  });

  test('GET /api/bookings без JWT возвращает 401', async () => {
    const res = await request(app).get('/api/bookings');
    assert.equal(res.status, 401);
  });

  test('POST /api/movies от имени user возвращает 403, от имени admin — 201', async () => {
    const userToken = makeToken({ id: 2, email: 'user@cinema.kz', role: 'user' });
    const adminToken = makeToken({ id: 1, email: 'admin@cinema.kz', role: 'admin' });

    const forbiddenRes = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Начало',
        genre: 'Фантастика',
        durationMin: 148,
        releaseYear: 2010,
      });
    assert.equal(forbiddenRes.status, 403);

    stub(prisma.movie, 'create', async ({ data }) => ({
      id: 5,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const createdRes = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Начало',
        genre: 'Фантастика',
        durationMin: 148,
        releaseYear: 2010,
      });
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.body.data.title, 'Начало');
  });

  test('POST /api/movies с невалидными данными возвращает 400', async () => {
    const adminToken = makeToken({ id: 1, email: 'admin@cinema.kz', role: 'admin' });

    const res = await request(app)
      .post('/api/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: '',
        durationMin: -10,
        releaseYear: 'not-a-number',
      });

    assert.equal(res.status, 400);
    assert.ok(Array.isArray(res.body.details));
  });

  test('POST /api/bookings создаёт бронь (201) и возвращает 409 при занятом месте', async () => {
    const userToken = makeToken({ id: 2, email: 'user@cinema.kz', role: 'user' });

    stub(prisma, '$transaction', async (callback) => {
      const tx = {
        screening: {
          findUnique: async () => ({
            id: 1,
            price: 3200,
            hall: { id: 1, name: 'Зал 1', rowsCount: 10, seatsPerRow: 14 },
          }),
        },
        booking: {
          findFirst: async () => null,
          create: async ({ data }) => ({
            id: 100,
            ...data,
            user: { id: data.userId, name: 'Алихан', email: 'user@cinema.kz', role: 'user' },
            screening: { id: 1, price: 3200 },
          }),
        },
      };
      return callback(tx);
    });

    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        screeningId: 1,
        rowNumber: 4,
        seatNumber: 6,
        userId: 999,
      });

    assert.equal(created.status, 201);
    assert.equal(created.body.data.userId, 2);
    assert.equal(created.body.data.totalPrice, 3200);

    stub(prisma, '$transaction', async (callback) => {
      const tx = {
        screening: {
          findUnique: async () => ({
            id: 1,
            price: 3200,
            hall: { id: 1, name: 'Зал 1', rowsCount: 10, seatsPerRow: 14 },
          }),
        },
        booking: {
          findFirst: async () => ({ id: 100 }),
        },
      };
      return callback(tx);
    });

    const conflict = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        screeningId: 1,
        rowNumber: 4,
        seatNumber: 6,
      });

    assert.equal(conflict.status, 409);
  });

  test('GET /api/bookings/:id запрещает доступ к чужому бронированию (403)', async () => {
    const userToken = makeToken({ id: 2, email: 'user@cinema.kz', role: 'user' });
    stub(prisma.booking, 'findUnique', async () => ({
      id: 50,
      userId: 99,
      screeningId: 1,
      rowNumber: 1,
      seatNumber: 1,
      status: 'CONFIRMED',
      totalPrice: 2000,
    }));

    const res = await request(app)
      .get('/api/bookings/50')
      .set('Authorization', `Bearer ${userToken}`);

    assert.equal(res.status, 403);
  });
});
