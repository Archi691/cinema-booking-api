import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';

const SCREENING_INCLUDE = {
  movie: {
    select: {
      id: true,
      title: true,
      genre: true,
      durationMin: true,
      ageRating: true,
    },
  },
  hall: {
    select: {
      id: true,
      name: true,
      rowsCount: true,
      seatsPerRow: true,
      hallType: true,
    },
  },
};

export async function getAllScreenings({ movieId, hallId } = {}) {
  const where = {};

  if (movieId !== undefined) {
    where.movieId = movieId;
  }
  if (hallId !== undefined) {
    where.hallId = hallId;
  }

  return prisma.screening.findMany({
    where,
    orderBy: { startsAt: 'asc' },
    include: SCREENING_INCLUDE,
  });
}

export async function getScreeningById(id) {
  const screening = await prisma.screening.findUnique({
    where: { id },
    include: {
      ...SCREENING_INCLUDE,
      bookings: {
        where: { status: 'CONFIRMED' },
        select: {
          id: true,
          rowNumber: true,
          seatNumber: true,
        },
        orderBy: [{ rowNumber: 'asc' }, { seatNumber: 'asc' }],
      },
    },
  });

  if (!screening) {
    throw new AppError(404, 'Сеанс не найден');
  }

  const totalSeats = screening.hall.rowsCount * screening.hall.seatsPerRow;
  const occupiedCount = screening.bookings.length;

  return {
    ...screening,
    totalSeats,
    availableSeats: totalSeats - occupiedCount,
  };
}

export async function createScreening(data) {
  const [movie, hall] = await Promise.all([
    prisma.movie.findUnique({ where: { id: data.movieId }, select: { id: true } }),
    prisma.hall.findUnique({ where: { id: data.hallId }, select: { id: true } }),
  ]);

  if (!movie) {
    throw new AppError(404, 'Указанный фильм не найден');
  }
  if (!hall) {
    throw new AppError(404, 'Указанный зал не найден');
  }

  return prisma.screening.create({
    data: {
      movieId: data.movieId,
      hallId: data.hallId,
      startsAt: new Date(data.startsAt),
      price: data.price,
    },
    include: SCREENING_INCLUDE,
  });
}

export async function updateScreening(id, data) {
  const existing = await prisma.screening.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Сеанс не найден');
  }

  if (data.movieId !== undefined) {
    const movie = await prisma.movie.findUnique({ where: { id: data.movieId }, select: { id: true } });
    if (!movie) {
      throw new AppError(404, 'Указанный фильм не найден');
    }
  }

  if (data.hallId !== undefined) {
    const hall = await prisma.hall.findUnique({ where: { id: data.hallId }, select: { id: true } });
    if (!hall) {
      throw new AppError(404, 'Указанный зал не найден');
    }
  }

  const updateData = { ...data };
  if (data.startsAt !== undefined) {
    updateData.startsAt = new Date(data.startsAt);
  }

  return prisma.screening.update({
    where: { id },
    data: updateData,
    include: SCREENING_INCLUDE,
  });
}

export async function deleteScreening(id) {
  const existing = await prisma.screening.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Сеанс не найден');
  }

  await prisma.screening.delete({ where: { id } });
}

