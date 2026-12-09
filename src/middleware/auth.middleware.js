import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

/**
 * Middleware аутентификации: проверяет Bearer JWT-токен в заголовке Authorization.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'Требуется аутентификация: отсутствует Bearer-токен'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Требуется аутентификация: пустой токен'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      role: payload.role,
    };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Срок действия токена истёк'));
    }
    return next(new AppError(401, 'Недействительный JWT-токен'));
  }
}

/**
 * Middleware авторизации по ролям: пропускает только пользователей с одной из разрешённых ролей.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Требуется аутентификация'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Недостаточно прав для выполнения этого действия'));
    }

    return next();
  };
}

