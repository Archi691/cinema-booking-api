import { z } from 'zod';
import { AppError } from './appError.js';

export function parseIdParam(rawId, label = 'ID') {
  const id = Number(rawId);
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId) || id <= 0 || id > 2147483647) {
    throw new AppError(400, `Некорректный параметр ${label}: ожидается положительное целое число`);
  }
  return id;
}

export const registerSchema = z.object({
  email: z.string({ required_error: 'Email обязателен' }).trim().email('Некорректный формат email'),
  name: z
    .string({ required_error: 'Имя обязательно' })
    .trim()
    .min(2, 'Имя должно содержать минимум 2 символа')
    .max(100, 'Имя не должно превышать 100 символов'),
  password: z
    .string({ required_error: 'Пароль обязателен' })
    .min(6, 'Пароль должен содержать минимум 6 символов')
    .max(128, 'Пароль слишком длинный'),
});

export const loginSchema = z.object({
  email: z.string({ required_error: 'Email обязателен' }).trim().email('Некорректный формат email'),
  password: z.string({ required_error: 'Пароль обязателен' }).min(1, 'Пароль не может быть пустым'),
});

export const createMovieSchema = z.object({
  title: z
    .string({ required_error: 'Название фильма обязательно' })
    .trim()
    .min(1, 'Название не может быть пустым')
    .max(200, 'Название слишком длинное'),
  description: z.string().trim().max(2000).optional().nullable(),
  genre: z
    .string({ required_error: 'Жанр обязателен' })
    .trim()
    .min(2, 'Жанр должен содержать минимум 2 символа')
    .max(80),
  durationMin: z
    .number({ required_error: 'Длительность обязательна', invalid_type_error: 'Длительность должна быть числом' })
    .int('Длительность должна быть целым числом')
    .min(1, 'Длительность должна быть больше 0')
    .max(600, 'Длительность не может превышать 600 минут'),
  ageRating: z
    .enum(['0+', '6+', '12+', '16+', '18+'], {
      errorMap: () => ({ message: 'Возрастной рейтинг должен быть одним из: 0+, 6+, 12+, 16+, 18+' }),
    })
    .optional()
    .default('12+'),
  releaseYear: z
    .number({ required_error: 'Год выпуска обязателен', invalid_type_error: 'Год выпуска должен быть числом' })
    .int()
    .min(1895, 'Некорректный год выпуска')
    .max(2100, 'Некорректный год выпуска'),
});

export const updateMovieSchema = createMovieSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Необходимо передать хотя бы одно поле для обновления',
  });

export const createHallSchema = z.object({
  name: z
    .string({ required_error: 'Название зала обязательно' })
    .trim()
    .min(2, 'Название зала должно содержать минимум 2 символа')
    .max(100),
  rowsCount: z
    .number({ required_error: 'Количество рядов обязательно', invalid_type_error: 'rowsCount должно быть числом' })
    .int()
    .min(1, 'Минимум 1 ряд')
    .max(50, 'Максимум 50 рядов'),
  seatsPerRow: z
    .number({ required_error: 'Количество мест в ряду обязательно', invalid_type_error: 'seatsPerRow должно быть числом' })
    .int()
    .min(1, 'Минимум 1 место в ряду')
    .max(50, 'Максимум 50 мест в ряду'),
  hallType: z
    .enum(['STANDARD', 'THREE_D', 'IMAX', 'VIP'], {
      errorMap: () => ({ message: 'Тип зала должен быть одним из: STANDARD, THREE_D, IMAX, VIP' }),
    })
    .optional()
    .default('STANDARD'),
});

export const updateHallSchema = createHallSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Необходимо передать хотя бы одно поле для обновления',
  });

export const createScreeningSchema = z.object({
  movieId: z
    .number({ required_error: 'movieId обязателен', invalid_type_error: 'movieId должен быть числом' })
    .int().max(2147483647)
    .positive('movieId должен быть положительным'),
  hallId: z
    .number({ required_error: 'hallId обязателен', invalid_type_error: 'hallId должен быть числом' })
    .int().max(2147483647)
    .positive('hallId должен быть положительным'),
  startsAt: z
    .string({ required_error: 'Дата и время начала сеанса обязательны' })
    .datetime({ message: 'startsAt должен быть корректной датой в формате ISO 8601' }),
  price: z
    .number({ required_error: 'Цена билета обязательна', invalid_type_error: 'price должен быть числом' })
    .int('Цена должна быть целым числом')
    .min(100, 'Цена не может быть меньше 100')
    .max(100000, 'Слишком высокая цена'),
});

export const updateScreeningSchema = createScreeningSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Необходимо передать хотя бы одно поле для обновления',
  });

export const createBookingSchema = z.object({
  screeningId: z
    .number({ required_error: 'screeningId обязателен', invalid_type_error: 'screeningId должен быть числом' })
    .int().max(2147483647)
    .positive('screeningId должен быть положительным'),
  rowNumber: z
    .number({ required_error: 'Номер ряда обязателен', invalid_type_error: 'rowNumber должен быть числом' })
    .int().max(2147483647)
    .positive('Номер ряда должен быть положительным'),
  seatNumber: z
    .number({ required_error: 'Номер места обязателен', invalid_type_error: 'seatNumber должен быть числом' })
    .int().max(2147483647)
    .positive('Номер места должен быть положительным'),
});

export const updateBookingSchema = z
  .object({
    rowNumber: z.number().int().positive('Номер ряда должен быть положительным').optional(),
    seatNumber: z.number().int().positive('Номер места должен быть положительным').optional(),
    status: z
      .enum(['CONFIRMED', 'CANCELLED'], {
        errorMap: () => ({ message: 'Статус должен быть CONFIRMED или CANCELLED' }),
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Необходимо передать хотя бы одно поле для обновления',
  });

