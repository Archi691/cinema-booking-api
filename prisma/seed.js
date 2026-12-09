import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seed(tx) {
  console.log('Начало заполнения базы данных тестовыми данными...');

  const { DEMO_ADMIN_PASSWORD, DEMO_USER_PASSWORD } = process.env;
  if (!DEMO_ADMIN_PASSWORD || !DEMO_USER_PASSWORD) {
    throw new Error('Укажите DEMO_ADMIN_PASSWORD и DEMO_USER_PASSWORD в локальном .env');
  }

  const adminPasswordHash = await bcrypt.hash(DEMO_ADMIN_PASSWORD, 10);
  const userPasswordHash = await bcrypt.hash(DEMO_USER_PASSWORD, 10);

  const admin = await tx.user.upsert({
    where: { email: 'admin@cinema.kz' },
    update: {},
    create: {
      email: 'admin@cinema.kz',
      name: 'Администратор Кинотеатра',
      role: 'admin',
      passwordHash: adminPasswordHash,
    },
  });

  const user = await tx.user.upsert({
    where: { email: 'user@cinema.kz' },
    update: {},
    create: {
      email: 'user@cinema.kz',
      name: 'Алихан Сериков',
      role: 'user',
      passwordHash: userPasswordHash,
    },
  });

  const hall1 = await tx.hall.upsert({
    where: { name: 'Зал 1 (IMAX)' },
    update: {},
    create: {
      name: 'Зал 1 (IMAX)',
      rowsCount: 10,
      seatsPerRow: 14,
      hallType: 'IMAX',
    },
  });

  const hall2 = await tx.hall.upsert({
    where: { name: 'Зал 2 (Стандарт)' },
    update: {},
    create: {
      name: 'Зал 2 (Стандарт)',
      rowsCount: 8,
      seatsPerRow: 12,
      hallType: 'STANDARD',
    },
  });

  const hall3 = await tx.hall.upsert({
    where: { name: 'Зал 3 (VIP)' },
    update: {},
    create: {
      name: 'Зал 3 (VIP)',
      rowsCount: 5,
      seatsPerRow: 6,
      hallType: 'VIP',
    },
  });

  const films = [
    { title: 'Дюна: Часть вторая', genre: 'Фантастика', durationMin: 166, ageRating: '16+', releaseYear: 2024,
      description: 'Пол Атрейдес объединяется с Чани и фрименами на Арракисе.' },
    { title: 'Интерстеллар', genre: 'Фантастика', durationMin: 169, ageRating: '12+', releaseYear: 2014,
      description: 'Исследователи отправляются на поиски нового дома для человечества.' },
    { title: 'Головоломка 2', genre: 'Анимация', durationMin: 96, ageRating: '6+', releaseYear: 2024,
      description: 'Райли становится подростком и знакомится с новыми эмоциями.' },
  ];
  const movies = [];
  for (const film of films) {
    const existing = await tx.movie.findFirst({ where: { title: film.title, releaseYear: film.releaseYear } });
    movies.push(existing ?? await tx.movie.create({ data: film }));
  }

  if (await tx.screening.count() === 0) {
    const now = new Date();
    const tomorrow18 = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    tomorrow18.setHours(18, 0, 0, 0);

    const tomorrow21 = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    tomorrow21.setHours(21, 0, 0, 0);

    const dayAfter15 = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    dayAfter15.setHours(15, 30, 0, 0);

    const screenings = await Promise.all([
      tx.screening.create({
        data: {
          movieId: movies[0].id,
          hallId: hall1.id,
          startsAt: tomorrow18,
          price: 3200,
        },
      }),
      tx.screening.create({
        data: {
          movieId: movies[1].id,
          hallId: hall3.id,
          startsAt: tomorrow21,
          price: 4500,
        },
      }),
      tx.screening.create({
        data: {
          movieId: movies[2].id,
          hallId: hall2.id,
          startsAt: dayAfter15,
          price: 1800,
        },
      }),
    ]);
    await tx.booking.createMany({
      data: [
        {
          userId: user.id,
          screeningId: screenings[0].id,
          rowNumber: 5,
          seatNumber: 7,
          status: 'CONFIRMED',
          totalPrice: screenings[0].price,
        },
        {
          userId: user.id,
          screeningId: screenings[0].id,
          rowNumber: 5,
          seatNumber: 8,
          status: 'CONFIRMED',
          totalPrice: screenings[0].price,
        },
        {
          userId: admin.id,
          screeningId: screenings[1].id,
          rowNumber: 2,
          seatNumber: 3,
          status: 'CONFIRMED',
          totalPrice: screenings[1].price,
        },
      ],
    });
  }

  console.log('Тестовые данные успешно загружены!');
}

prisma.$transaction(seed, { timeout: 30000 })
  .catch((error) => {
    console.error('Ошибка при заполнении базы данных:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

