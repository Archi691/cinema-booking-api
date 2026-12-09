import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Начало заполнения базы данных тестовыми данными...');

  const adminPasswordHash = await bcrypt.hash('Admin123!', 10);
  const userPasswordHash = await bcrypt.hash('User123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@cinema.kz' },
    update: {},
    create: {
      email: 'admin@cinema.kz',
      name: 'Администратор Кинотеатра',
      role: 'admin',
      passwordHash: adminPasswordHash,
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@cinema.kz' },
    update: {},
    create: {
      email: 'user@cinema.kz',
      name: 'Алихан Сериков',
      role: 'user',
      passwordHash: userPasswordHash,
    },
  });

  // Создаём залы
  const hall1 = await prisma.hall.upsert({
    where: { name: 'Зал 1 (IMAX)' },
    update: {},
    create: {
      name: 'Зал 1 (IMAX)',
      rowsCount: 10,
      seatsPerRow: 14,
      hallType: 'IMAX',
    },
  });

  const hall2 = await prisma.hall.upsert({
    where: { name: 'Зал 2 (Стандарт)' },
    update: {},
    create: {
      name: 'Зал 2 (Стандарт)',
      rowsCount: 8,
      seatsPerRow: 12,
      hallType: 'STANDARD',
    },
  });

  const hall3 = await prisma.hall.upsert({
    where: { name: 'Зал 3 (VIP)' },
    update: {},
    create: {
      name: 'Зал 3 (VIP)',
      rowsCount: 5,
      seatsPerRow: 6,
      hallType: 'VIP',
    },
  });

  // Создаём фильмы (если таблица пуста)
  const existingMoviesCount = await prisma.movie.count();
  let movies = [];

  if (existingMoviesCount === 0) {
    movies = await Promise.all([
      prisma.movie.create({
        data: {
          title: 'Дюна: Часть вторая',
          description:
            'Пол Атрейдес объединяется с Чани и фрименами, чтобы отомстить заговорщикам, уничтожившим его семью.',
          genre: 'Фантастика',
          durationMin: 166,
          ageRating: '16+',
          releaseYear: 2024,
        },
      }),
      prisma.movie.create({
        data: {
          title: 'Интерстеллар',
          description:
            'Команда исследователей отправляется сквозь червоточину в поисках нового дома для человечества.',
          genre: 'Фантастика',
          durationMin: 169,
          ageRating: '12+',
          releaseYear: 2014,
        },
      }),
      prisma.movie.create({
        data: {
          title: 'Головоломка 2',
          description:
            'Новые эмоции врываются в головной отдел Райли, когда она становится подростком.',
          genre: 'Анимация',
          durationMin: 96,
          ageRating: '6+',
          releaseYear: 2024,
        },
      }),
    ]);
  } else {
    movies = await prisma.movie.findMany({ take: 3 });
  }

  // Создаём сеансы (если таблица пуста)
  const existingScreeningsCount = await prisma.screening.count();
  let screenings = [];

  if (existingScreeningsCount === 0 && movies.length >= 3) {
    const now = new Date();
    const tomorrow18 = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    tomorrow18.setHours(18, 0, 0, 0);

    const tomorrow21 = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    tomorrow21.setHours(21, 0, 0, 0);

    const dayAfter15 = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    dayAfter15.setHours(15, 30, 0, 0);

    screenings = await Promise.all([
      prisma.screening.create({
        data: {
          movieId: movies[0].id,
          hallId: hall1.id,
          startsAt: tomorrow18,
          price: 3200,
        },
      }),
      prisma.screening.create({
        data: {
          movieId: movies[1].id,
          hallId: hall3.id,
          startsAt: tomorrow21,
          price: 4500,
        },
      }),
      prisma.screening.create({
        data: {
          movieId: movies[2].id,
          hallId: hall2.id,
          startsAt: dayAfter15,
          price: 1800,
        },
      }),
    ]);
  } else {
    screenings = await prisma.screening.findMany({ take: 3 });
  }

  // Создаём тестовые бронирования
  const existingBookingsCount = await prisma.booking.count();
  if (existingBookingsCount === 0 && screenings.length >= 2) {
    await prisma.booking.createMany({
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
  console.log('Учётные записи для проверки:');
  console.log('  admin: admin@cinema.kz / Admin123!');
  console.log('  user:  user@cinema.kz  / User123!');
}

main()
  .catch((error) => {
    console.error('Ошибка при заполнении базы данных:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

