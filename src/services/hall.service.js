import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';

export async function getAllHalls() {
  const halls = await prisma.hall.findMany({
    orderBy: { id: 'asc' },
    include: {
      _count: {
        select: { screenings: true },
      },
    },
  });

  return halls.map((hall) => ({
    ...hall,
    totalSeats: hall.rowsCount * hall.seatsPerRow,
  }));
}

export async function getHallById(id) {
  const hall = await prisma.hall.findUnique({
    where: { id },
    include: {
      screenings: {
        orderBy: { startsAt: 'asc' },
        include: {
          movie: {
            select: {
              id: true,
              title: true,
              durationMin: true,
              ageRating: true,
            },
          },
        },
      },
    },
  });

  if (!hall) {
    throw new AppError(404, 'Зал не найден');
  }

  return {
    ...hall,
    totalSeats: hall.rowsCount * hall.seatsPerRow,
  };
}

export async function createHall(data) {
  const existing = await prisma.hall.findUnique({
    where: { name: data.name },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'Зал с таким названием уже существует');
  }

  const hall = await prisma.hall.create({ data });
  return {
    ...hall,
    totalSeats: hall.rowsCount * hall.seatsPerRow,
  };
}

export async function updateHall(id, data) {
  const existing = await prisma.hall.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Зал не найден');
  }

  const hall = await prisma.hall.update({
    where: { id },
    data,
  });

  return {
    ...hall,
    totalSeats: hall.rowsCount * hall.seatsPerRow,
  };
}

export async function deleteHall(id) {
  const existing = await prisma.hall.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Зал не найден');
  }

  await prisma.hall.delete({ where: { id } });
}

