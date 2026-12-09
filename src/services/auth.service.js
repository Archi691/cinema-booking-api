import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Регистрация нового пользователя. Публичная регистрация всегда назначает роль "user".
 */
export async function registerUser({ email, name, password }) {
  const normalizedEmail = email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'Пользователь с таким email уже зарегистрирован');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name,
      role: 'user',
      passwordHash,
    },
    select: USER_PUBLIC_SELECT,
  });

  const token = signToken(user);
  return { user, token };
}

/**
 * Аутентификация пользователя по email и паролю с выдачей JWT.
 */
export async function loginUser({ email, password }) {
  const normalizedEmail = email.toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!userRecord) {
    throw new AppError(401, 'Неверный email или пароль');
  }

  const isPasswordValid = await bcrypt.compare(password, userRecord.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Неверный email или пароль');
  }

  const user = {
    id: userRecord.id,
    email: userRecord.email,
    name: userRecord.name,
    role: userRecord.role,
    createdAt: userRecord.createdAt,
    updatedAt: userRecord.updatedAt,
  };

  const token = signToken(user);
  return { user, token };
}

/**
 * Получение профиля текущего пользователя без passwordHash.
 */
export async function getUserProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new AppError(404, 'Пользователь не найден');
  }

  return user;
}

