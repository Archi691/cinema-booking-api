import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';

const BOOKING_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  screening: {
    include: {
      movie: {
        select: {
          id: true,
          title: true,
          durationMin: true,
          ageRating: true,
        },
      },
      hall: {
        select: {
          id: true,
          name: true,
          hallType: true,
        },
      },
    },
  },
};

function validateSeatBounds(hall, rowNumber, seatNumber) {
  if (rowNumber > hall.rowsCount) {
    throw new AppError(
      400,
      `Некорректный номер ряда: в зале "${hall.name}" всего ${hall.rowsCount} рядов`
    );
  }
  if (seatNumber > hall.seatsPerRow) {
    throw new AppError(
      400,
      `Некорректный номер места: в ряду всего ${hall.seatsPerRow} мест`
    );
  }
}

export async function getBookings({ user, screeningId, status } = {}) {
  const where = {};

  // Обычный пользователь видит только свои бронирования; admin — все
  if (user.role !== 'admin') {
    where.userId = user.id;
  }

  if (screeningId !== undefined) {
    where.screeningId = screeningId;
  }

  if (status) {
    where.status = status;
  }

  return prisma.booking.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: BOOKING_INCLUDE,
  });
}

export async function getBookingById(id, user) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: BOOKING_INCLUDE,
  });

  if (!booking) {
    throw new AppError(404, 'Бронирование не найдено');
  }

  if (user.role !== 'admin' && booking.userId !== user.id) {
    throw new AppError(403, 'Нет доступа к чужому бронированию');
  }

  return booking;
}

export async function createBooking(userId, { screeningId, rowNumber, seatNumber }) {
  return prisma.$transaction(async (tx) => {
    const screening = await tx.screening.findUnique({
      where: { id: screeningId },
      include: { hall: true },
    });

    if (!screening) {
      throw new AppError(404, 'Сеанс не найден');
    }

    validateSeatBounds(screening.hall, rowNumber, seatNumber);

    const occupied = await tx.booking.findFirst({
      where: {
        screeningId,
        rowNumber,
        seatNumber,
        status: 'CONFIRMED',
      },
      select: { id: true },
    });

    if (occupied) {
      throw new AppError(
        409,
        `Место (ряд ${rowNumber}, место ${seatNumber}) на данный сеанс уже забронировано`
      );
    }

    return tx.booking.create({
      data: {
        userId,
        screeningId,
        rowNumber,
        seatNumber,
        status: 'CONFIRMED',
        totalPrice: screening.price,
      },
      include: BOOKING_INCLUDE,
    });
  });
}

export async function updateBooking(id, user, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id },
      include: {
        screening: {
          include: { hall: true },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, 'Бронирование не найдено');
    }

    if (user.role !== 'admin' && existing.userId !== user.id) {
      throw new AppError(403, 'Нет прав на изменение чужого бронирования');
    }

    const nextRow = data.rowNumber ?? existing.rowNumber;
    const nextSeat = data.seatNumber ?? existing.seatNumber;
    const nextStatus = data.status ?? existing.status;

    validateSeatBounds(existing.screening.hall, nextRow, nextSeat);

    const seatChanged = nextRow !== existing.rowNumber || nextSeat !== existing.seatNumber;
    const reactivated = existing.status === 'CANCELLED' && nextStatus === 'CONFIRMED';

    if (nextStatus === 'CONFIRMED' && (seatChanged || reactivated)) {
      const conflict = await tx.booking.findFirst({
        where: {
          screeningId: existing.screeningId,
          rowNumber: nextRow,
          seatNumber: nextSeat,
          status: 'CONFIRMED',
          id: { not: existing.id },
        },
        select: { id: true },
      });

      if (conflict) {
        throw new AppError(
          409,
          `Место (ряд ${nextRow}, место ${nextSeat}) на данный сеанс уже занято`
        );
      }
    }

    return tx.booking.update({
      where: { id },
      data: {
        rowNumber: nextRow,
        seatNumber: nextSeat,
        status: nextStatus,
      },
      include: BOOKING_INCLUDE,
    });
  });
}

export async function deleteBooking(id, user) {
  const existing = await prisma.booking.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new AppError(404, 'Бронирование не найдено');
  }

  if (user.role !== 'admin' && existing.userId !== user.id) {
    throw new AppError(403, 'Нет прав на удаление чужого бронирования');
  }

  await prisma.booking.delete({ where: { id } });
}

