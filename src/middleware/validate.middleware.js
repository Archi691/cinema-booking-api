import { AppError } from '../utils/appError.js';

/**
 * Middleware валидации тела запроса по схеме Zod.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new AppError(400, 'Ошибка валидации входных данных', details));
    }

    req.validatedBody = result.data;
    return next();
  };
}

