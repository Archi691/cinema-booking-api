import 'dotenv/config';

if (!process.env.JWT_SECRET?.trim()) {
  throw new Error('Задайте JWT_SECRET в .env перед запуском сервера');
}

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
};

