import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';

export async function getAllMovies({ genre, search } = {}) {
  const where = {};

  if (genre) {
    where.genre = { contains: genre, mode: 'insensitive' };
  }

  if (search) {
    where.title = { contains: search, mode: 'insensitive' };
  }

  return prisma.movie.findMany({
    where,
    orderBy: { id: 'asc' },
    include: {
      _count: {
        select: { screenings: true },
      },
    },
  });
}

export async function getMovieById(id) {
  const movie = await prisma.movie.findUnique({
    where: { id },
    include: {
      screenings: {
        orderBy: { startsAt: 'asc' },
        include: {
          hall: {
            select: {
              id: true,
              name: true,
              hallType: true,
            },
          },
        },
      },
    },
  });

  if (!movie) {
    throw new AppError(404, 'Фильм не найден');
  }

  return movie;
}

export async function createMovie(data) {
  return prisma.movie.create({ data });
}

export async function updateMovie(id, data) {
  const existing = await prisma.movie.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Фильм не найден');
  }

  return prisma.movie.update({
    where: { id },
    data,
  });
}

export async function deleteMovie(id) {
  const existing = await prisma.movie.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw new AppError(404, 'Фильм не найден');
  }

  await prisma.movie.delete({ where: { id } });
}

