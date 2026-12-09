import { Prisma } from '@prisma/client';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Маршрут не найден',
    method: req.method,
    path: req.originalUrl,
  });
}

export function errorHandler(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Некорректный формат JSON в теле запроса',
    });
  }

  if (err.isOperational) {
    const response = { error: err.message };
    if (err.details) {
      response.details = err.details;
    }
    return res.status(err.statusCode).json(response);
  }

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

  console.error('Ошибка сервера:', err);
  return res.status(500).json({
    error: 'Внутренняя ошибка сервера',
  });
}

