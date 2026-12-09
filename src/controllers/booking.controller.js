import * as bookingService from '../services/booking.service.js';
import { AppError } from '../utils/appError.js';
import { parseIdParam } from '../utils/validators.js';

export async function getAll(req, res, next) {
  try {
    const screeningId = req.query.screeningId
      ? parseIdParam(req.query.screeningId, 'screeningId')
      : undefined;
    const status = req.query.status;

    if (status && !['CONFIRMED', 'CANCELLED'].includes(status)) {
      throw new AppError(400, 'Некорректный статус: допустимы CONFIRMED или CANCELLED');
    }

    const bookings = await bookingService.getBookings({
      user: req.user,
      screeningId,
      status,
    });
    res.status(200).json({ data: bookings, count: bookings.length });
  } catch (error) {
    next(error);
  }
}

export async function getById(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const booking = await bookingService.getBookingById(id, req.user);
    res.status(200).json({ data: booking });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    // userId берётся исключительно из JWT (req.user.id), никогда из req.body
    const booking = await bookingService.createBooking(req.user.id, req.validatedBody);
    res.status(201).json({ data: booking });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const booking = await bookingService.updateBooking(id, req.user, req.validatedBody);
    res.status(200).json({ data: booking });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    await bookingService.deleteBooking(id, req.user);
    res.status(200).json({ message: 'Бронирование успешно удалено' });
  } catch (error) {
    next(error);
  }
}

