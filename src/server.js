import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

const server = app.listen(env.port, () => {
  console.log(`Cinema Booking API запущен: http://localhost:${env.port}`);
});

async function shutdown(signal) {
  console.log(`\nПолучен сигнал ${signal}. Завершение работы сервера...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('Соединение с базой данных закрыто.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

