import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';

/**
 * Обработчик несуществующих маршрутов (404).
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Маршрут не найден',
    method: req.method,
    path: req.originalUrl,
  });
}

/**
 * Централизованный обработчик ошибок Express.
 */
export function errorHandler(err, req, res, next) {
  // Некорректный JSON в теле запроса
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Некорректный формат JSON в теле запроса',
    });
  }

  // Операционные ошибки приложения (AppError)
  if (err.isOperational) {
    const response = { error: err.message };
    if (err.details) {
      response.details = err.details;
    }
    return res.status(err.statusCode).json(response);
  }

  // Ошибки Prisma ORM
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: 'Конфликт данных: запись с такими уникальными значениями уже существует',
        details: err.meta?.target || null,
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        error: 'Запрашиваемая запись не найдена',
      });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        error: 'Нарушение ссылочной целостности: связанная запись не существует',
      });
    }
  }

  // Непредвиденная ошибка сервера (500)
  console.error('Unhandled error:', err);
  return res.status(500).json({
    error: 'Внутренняя ошибка сервера',
    ...(env.nodeEnv === 'development' ? { message: err.message } : {}),
  });
}

