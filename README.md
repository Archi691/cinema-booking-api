# REST API для системы бронирования билетов в кинотеатр

Серверное приложение REST API для управления афишей кинотеатра, залами, расписанием сеансов и бронированием билетов. Проект выполнен в соответствии с техническим заданием по ПМ4 «Разработка браузерных приложений» (тема № 17).

[Репозиторий на GitHub](https://github.com/Archi691/cinema-booking-api) · [Пояснительная записка](docs/Пояснительная_записка.md)

## Стек технологий

- **Среда выполнения:** Node.js (ES Modules)
- **Веб-фреймворк:** Express.js
- **ORM:** Prisma ORM
- **СУБД:** PostgreSQL
- **Аутентификация и безопасность:** JWT (`jsonwebtoken`), хеширование паролей (`bcryptjs`), `helmet`, `cors`
- **Валидация:** `zod`
- **Тестирование:** `node:test`, `supertest`

---

## ER-диаграмма базы данных

```mermaid
erDiagram
    User {
        Int id PK
        String email UK
        String name
        Role role
        String password_hash
        DateTime created_at
        DateTime updated_at
    }

    Movie {
        Int id PK
        String title
        String description
        String genre
        Int duration_min
        String age_rating
        Int release_year
        DateTime created_at
        DateTime updated_at
    }

    Hall {
        Int id PK
        String name UK
        Int rows_count
        Int seats_per_row
        HallType hall_type
        DateTime created_at
        DateTime updated_at
    }

    Screening {
        Int id PK
        Int movie_id FK
        Int hall_id FK
        DateTime starts_at
        Int price
        DateTime created_at
        DateTime updated_at
    }

    Booking {
        Int id PK
        Int user_id FK
        Int screening_id FK
        Int row_number
        Int seat_number
        BookingStatus status
        Int total_price
        DateTime created_at
        DateTime updated_at
    }

    User ||--o{ Booking : "оформляет"
    Movie ||--o{ Screening : "показывается на"
    Hall ||--o{ Screening : "вмещает"
    Screening ||--o{ Booking : "содержит"
```

---

## Структура проекта

```text
├── prisma/
│   ├── migrations/            # SQL-миграции PostgreSQL
│   ├── schema.prisma          # Описание моделей БД и связей
│   └── seed.js                # Начальные тестовые данные
├── src/
│   ├── config/
│   │   ├── env.js             # Конфигурация переменных окружения
│   │   └── prisma.js          # Экземпляр PrismaClient
│   ├── controllers/           # Обработчики HTTP-запросов
│   ├── middleware/            # requireAuth, requireRole, validateBody, errorHandler
│   ├── routes/                # Маршруты Express (/api/*)
│   ├── services/              # Бизнес-логика и запросы к БД
│   ├── utils/                 # AppError и Zod-схемы валидации
│   ├── app.js                 # Сборка Express-приложения
│   └── server.js              # Точка входа HTTP-сервера
├── public/                    # Страница, стили, логика браузера и значок
├── tests/
│   └── api.test.js            # Интеграционные тесты API
├── docs/
│   └── Пояснительная_записка.md
├── .env.example               # Шаблон переменных окружения
├── .gitignore
└── package.json
```

---

## Установка и запуск

### 1. Предварительные требования
1. Установите **Node.js** версии 22 LTS или новее (`node -v`, `npm -v`).
2. Установите и запустите **PostgreSQL** версии 14+ (на Windows выберите PostgreSQL Server и Command Line Tools, откройте SQL Shell и подключитесь к базе postgres) и создайте пустую базу данных `cinema_booking`:
   ```sql
   CREATE DATABASE cinema_booking;
   ```

### 2. Установка зависимостей и настройка `.env`
```bash
npm ci
cp .env.example .env
```
На Windows (PowerShell):
```powershell
Copy-Item .env.example .env
```
В новой копии проекта задайте локальный пароль PostgreSQL в DATABASE_URL. Для JWT_SECRET создайте отдельный случайный ключ командой ниже. Для DEMO_ADMIN_PASSWORD и DEMO_USER_PASSWORD выберите два разных пароля. Файл .env исключён из Git.

    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

### 3. Подготовка Prisma и заполнение тестовыми данными
```bash
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
```
Миграции создают таблицы и уникальный индекс активных мест. Seed на пустой базе создаёт три фильма, три зала, три сеанса, три брони и две учётные записи. Вход администратора — admin@cinema.kz, зрителя — user@cinema.kz. Используйте соответствующий пароль из локального .env. Повторный seed сохраняет пароли существующих аккаунтов.

### 4. Запуск сервера и тестов
```bash
# Режим разработки (автоперезапуск)
npm run dev

# Продакшн-режим
npm start

# Запуск автотестов
npm test
```

---

## Матрица прав доступа

| Ресурс / Действие | `guest` (без JWT) | `user` | `admin` |
| --- | :---: | :---: | :---: |
| `POST /api/auth/register`, `POST /api/auth/login` | Да | Да | Да |
| `GET /api/auth/me` | Нет (401) | Да | Да |
| `GET /api/movies`, `GET /api/movies/:id` | Да | Да | Да |
| `POST/PATCH/DELETE /api/movies` | Нет (401) | Нет (403) | Да |
| `GET /api/halls`, `GET /api/halls/:id` | Да | Да | Да |
| `POST/PATCH/DELETE /api/halls` | Нет (401) | Нет (403) | Да |
| `GET /api/screenings`, `GET /api/screenings/:id` | Да | Да | Да |
| `POST/PATCH/DELETE /api/screenings` | Нет (401) | Нет (403) | Да |
| `GET /api/bookings` | Нет (401) | Только свои | Все |
| `POST /api/bookings` | Нет (401) | Для себя (из JWT) | Для себя (из JWT) |
| `GET/PATCH/DELETE /api/bookings/:id` | Нет (401) | Только свои (403 на чужие) | Любые |

---

## Справочник API

Ответы API имеют тип application/json. Для POST и PATCH нужен заголовок Content-Type: application/json. У GET и DELETE тело отсутствует. Для защищённых маршрутов передайте `Authorization: Bearer <JWT>`. Получить токен можно при регистрации или входе.

Параметр :id в пути — положительное целое число. PATCH принимает непустое подмножество редактируемых полей. Примеры ниже используют учебные данные. Указанный JWT замените токеном из ответа своего сервера.

| Ресурс | Поля |
| --- | --- |
| Регистрация | Email, имя (2–100 символов) и пароль (6–128 символов). Назначается роль user. Для входа достаточно email и пароля. |
| Фильм | Обязательны title (1–200), genre (2–80), durationMin (целое от 1 до 600) и releaseYear (1895–2100). Возможны description (до 2000 символов или null) и ageRating (0+, 6+, 12+, 16+, 18+, по умолчанию 12+). |
| Зал | Обязательны name (2–100), rowsCount и seatsPerRow (целые от 1 до 50). hallType принимает STANDARD (по умолчанию), THREE_D, IMAX или VIP. |
| Сеанс | Нужны movieId, hallId, startsAt (время UTC с суффиксом Z) и price (целая сумма от 100 до 100000 тенге). |
| Бронь | Для создания нужны screeningId, rowNumber и seatNumber. Ряды и места нумеруются с 1. При изменении доступны ряд, место и status (CONFIRMED или CANCELLED). Владельца и цену определяет сервер. |

Ошибки содержат поле error. При ошибке проверки тела в details перечислены поля и причины отказа. Код 400 означает ошибку входных данных, 401 — требуется действительный JWT либо неверны данные входа, 403 — недостаточно прав, 404 — запись или маршрут отсутствует, 409 — конфликт уникальности. Непредвиденная ошибка любого маршрута даёт 500 с сообщением «Внутренняя ошибка сервера».

### Состояние сервиса

#### `GET /api/health`

Проверить, что API отвечает. Доступ — любой посетитель. Возможные ошибки — 500.

Пример ответа `200`

```json
{
  "status": "ok",
  "service": "cinema-booking-api",
  "timestamp": "2026-12-09T16:37:08.340Z"
}
```

### Учётная запись

#### `POST /api/auth/register`

Зарегистрировать зрителя. Доступ — любой посетитель. Возможные ошибки — 400, 409, 500.

Тело запроса

```json
{
  "name": "Зритель",
  "email": "student@example.org",
  "password": "<локальный пароль>"
}
```

Пример ответа `201`

```json
{
  "user": {
    "id": 3,
    "email": "student@example.org",
    "name": "Зритель",
    "role": "user",
    "createdAt": "2026-12-09T16:37:08.466Z",
    "updatedAt": "2026-12-09T16:37:08.466Z"
  },
  "token": "<JWT>"
}
```

#### `POST /api/auth/login`

Войти и получить JWT. Доступ — любой посетитель. Возможные ошибки — 400, 401, 500.

Тело запроса

```json
{
  "email": "admin@cinema.kz",
  "password": "<локальный пароль>"
}
```

Пример ответа `200`

```json
{
  "user": {
    "id": 1,
    "email": "admin@cinema.kz",
    "name": "Администратор Кинотеатра",
    "role": "admin",
    "createdAt": "2026-12-09T16:37:07.969Z",
    "updatedAt": "2026-12-09T16:37:07.969Z"
  },
  "token": "<JWT>"
}
```

#### `GET /api/auth/me`

Получить свой профиль. Доступ — пользователь или администратор. Возможные ошибки — 401, 404, 500.

Пример ответа `200`

```json
{
  "user": {
    "id": 3,
    "email": "student@example.org",
    "name": "Зритель",
    "role": "user",
    "createdAt": "2026-12-09T16:37:08.466Z",
    "updatedAt": "2026-12-09T16:37:08.466Z"
  }
}
```

### Фильмы

#### `POST /api/movies`

Создать фильм. Доступ — администратор. Возможные ошибки — 400, 401, 403, 500.

Тело запроса

```json
{
  "title": "Премьера",
  "genre": "Драма",
  "durationMin": 90,
  "releaseYear": 2026
}
```

Пример ответа `201`

```json
{
  "data": {
    "id": 4,
    "title": "Премьера",
    "description": null,
    "genre": "Драма",
    "durationMin": 90,
    "ageRating": "12+",
    "releaseYear": 2026,
    "createdAt": "2026-12-09T16:37:08.557Z",
    "updatedAt": "2026-12-09T16:37:08.557Z"
  }
}
```

#### `GET /api/movies`

Получить список фильмов. Доступ — любой посетитель. Фильтры — строки search по названию и genre по жанру. Возможные ошибки — 400, 500.

Пример ответа `200`

```json
{
  "data": [
    {
      "id": 4,
      "title": "Премьера",
      "description": null,
      "genre": "Драма",
      "durationMin": 90,
      "ageRating": "12+",
      "releaseYear": 2026,
      "createdAt": "2026-12-09T16:37:08.557Z",
      "updatedAt": "2026-12-09T16:37:08.557Z",
      "_count": {
        "screenings": 0
      }
    }
  ],
  "count": 1
}
```

#### `GET /api/movies/:id`

Получить фильм по ID. Доступ — любой посетитель. Возможные ошибки — 400, 404, 500.

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "title": "Премьера",
    "description": null,
    "genre": "Драма",
    "durationMin": 90,
    "ageRating": "12+",
    "releaseYear": 2026,
    "createdAt": "2026-12-09T16:37:08.557Z",
    "updatedAt": "2026-12-09T16:37:08.557Z",
    "screenings": []
  }
}
```

#### `PATCH /api/movies/:id`

Изменить фильм. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Тело запроса

```json
{
  "durationMin": 95
}
```

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "title": "Премьера",
    "description": null,
    "genre": "Драма",
    "durationMin": 95,
    "ageRating": "12+",
    "releaseYear": 2026,
    "createdAt": "2026-12-09T16:37:08.557Z",
    "updatedAt": "2026-12-09T16:37:08.582Z"
  }
}
```

#### `DELETE /api/movies/:id`

Удалить фильм. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Пример ответа `200`

```json
{
  "message": "Фильм успешно удалён"
}
```

### Залы

#### `POST /api/halls`

Создать зал. Доступ — администратор. Возможные ошибки — 400, 401, 403, 409, 500.

Тело запроса

```json
{
  "name": "Малый зал",
  "rowsCount": 3,
  "seatsPerRow": 4
}
```

Пример ответа `201`

```json
{
  "data": {
    "id": 4,
    "name": "Малый зал",
    "rowsCount": 3,
    "seatsPerRow": 4,
    "hallType": "STANDARD",
    "createdAt": "2026-12-09T16:37:08.589Z",
    "updatedAt": "2026-12-09T16:37:08.589Z",
    "totalSeats": 12
  }
}
```

#### `GET /api/halls`

Получить список залов. Доступ — любой посетитель. Параметров нет. Возможные ошибки — 500.

Пример ответа `200`

```json
{
  "data": [
    {
      "id": 4,
      "name": "Малый зал",
      "rowsCount": 3,
      "seatsPerRow": 4,
      "hallType": "STANDARD",
      "createdAt": "2026-12-09T16:37:08.589Z",
      "updatedAt": "2026-12-09T16:37:08.589Z",
      "_count": {
        "screenings": 0
      },
      "totalSeats": 12
    }
  ],
  "count": 1
}
```

#### `GET /api/halls/:id`

Получить зал по ID. Доступ — любой посетитель. Возможные ошибки — 400, 404, 500.

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "name": "Малый зал",
    "rowsCount": 3,
    "seatsPerRow": 4,
    "hallType": "STANDARD",
    "createdAt": "2026-12-09T16:37:08.589Z",
    "updatedAt": "2026-12-09T16:37:08.589Z",
    "screenings": [],
    "totalSeats": 12
  }
}
```

#### `PATCH /api/halls/:id`

Изменить зал. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 409, 500.

Тело запроса

```json
{
  "name": "Синий зал"
}
```

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "name": "Синий зал",
    "rowsCount": 3,
    "seatsPerRow": 4,
    "hallType": "STANDARD",
    "createdAt": "2026-12-09T16:37:08.589Z",
    "updatedAt": "2026-12-09T16:37:08.606Z",
    "totalSeats": 12
  }
}
```

#### `DELETE /api/halls/:id`

Удалить зал. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Пример ответа `200`

```json
{
  "message": "Зал успешно удалён"
}
```

### Сеансы

#### `POST /api/screenings`

Создать сеанс. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Тело запроса

```json
{
  "movieId": 4,
  "hallId": 4,
  "startsAt": "2027-01-12T12:00:00.000Z",
  "price": 2500
}
```

Пример ответа `201`

```json
{
  "data": {
    "id": 4,
    "movieId": 4,
    "hallId": 4,
    "startsAt": "2027-01-12T12:00:00.000Z",
    "price": 2500,
    "createdAt": "2026-12-09T16:37:08.638Z",
    "updatedAt": "2026-12-09T16:37:08.638Z",
    "movie": {
      "id": 4,
      "title": "Премьера",
      "genre": "Драма",
      "durationMin": 95,
      "ageRating": "12+"
    },
    "hall": {
      "id": 4,
      "name": "Синий зал",
      "rowsCount": 3,
      "seatsPerRow": 4,
      "hallType": "STANDARD"
    }
  }
}
```

#### `GET /api/screenings`

Получить список сеансов. Доступ — любой посетитель. Фильтры — movieId и hallId. Возможные ошибки — 400, 500.

Пример ответа `200`

```json
{
  "data": [
    {
      "id": 4,
      "movieId": 4,
      "hallId": 4,
      "startsAt": "2027-01-12T12:00:00.000Z",
      "price": 2500,
      "createdAt": "2026-12-09T16:37:08.638Z",
      "updatedAt": "2026-12-09T16:37:08.638Z",
      "movie": {
        "id": 4,
        "title": "Премьера",
        "genre": "Драма",
        "durationMin": 95,
        "ageRating": "12+"
      },
      "hall": {
        "id": 4,
        "name": "Синий зал",
        "rowsCount": 3,
        "seatsPerRow": 4,
        "hallType": "STANDARD"
      }
    }
  ],
  "count": 1
}
```

#### `GET /api/screenings/:id`

Получить сеанс по ID. Доступ — любой посетитель. Возможные ошибки — 400, 404, 500.

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "movieId": 4,
    "hallId": 4,
    "startsAt": "2027-01-12T12:00:00.000Z",
    "price": 2500,
    "createdAt": "2026-12-09T16:37:08.638Z",
    "updatedAt": "2026-12-09T16:37:08.638Z",
    "movie": {
      "id": 4,
      "title": "Премьера",
      "genre": "Драма",
      "durationMin": 95,
      "ageRating": "12+"
    },
    "hall": {
      "id": 4,
      "name": "Синий зал",
      "rowsCount": 3,
      "seatsPerRow": 4,
      "hallType": "STANDARD"
    },
    "bookings": [],
    "totalSeats": 12,
    "availableSeats": 12
  }
}
```

#### `PATCH /api/screenings/:id`

Изменить сеанс. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Тело запроса

```json
{
  "price": 2800
}
```

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "movieId": 4,
    "hallId": 4,
    "startsAt": "2027-01-12T12:00:00.000Z",
    "price": 2800,
    "createdAt": "2026-12-09T16:37:08.638Z",
    "updatedAt": "2026-12-09T16:37:08.660Z",
    "movie": {
      "id": 4,
      "title": "Премьера",
      "genre": "Драма",
      "durationMin": 95,
      "ageRating": "12+"
    },
    "hall": {
      "id": 4,
      "name": "Синий зал",
      "rowsCount": 3,
      "seatsPerRow": 4,
      "hallType": "STANDARD"
    }
  }
}
```

#### `DELETE /api/screenings/:id`

Удалить сеанс. Доступ — администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Пример ответа `200`

```json
{
  "message": "Сеанс успешно удалён"
}
```

### Бронирования

#### `POST /api/bookings`

Создать бронь. Доступ — пользователь или администратор. Возможные ошибки — 400, 401, 404, 409, 500.

Тело запроса

```json
{
  "screeningId": 4,
  "rowNumber": 1,
  "seatNumber": 1
}
```

Пример ответа `201`

```json
{
  "data": {
    "id": 4,
    "userId": 3,
    "screeningId": 4,
    "rowNumber": 1,
    "seatNumber": 1,
    "status": "CONFIRMED",
    "totalPrice": 2800,
    "createdAt": "2026-12-09T16:37:08.670Z",
    "updatedAt": "2026-12-09T16:37:08.670Z",
    "user": {
      "id": 3,
      "name": "Зритель",
      "email": "student@example.org",
      "role": "user"
    },
    "screening": {
      "id": 4,
      "movieId": 4,
      "hallId": 4,
      "startsAt": "2027-01-12T12:00:00.000Z",
      "price": 2800,
      "createdAt": "2026-12-09T16:37:08.638Z",
      "updatedAt": "2026-12-09T16:37:08.660Z",
      "movie": {
        "id": 4,
        "title": "Премьера",
        "durationMin": 95,
        "ageRating": "12+"
      },
      "hall": {
        "id": 4,
        "name": "Синий зал",
        "hallType": "STANDARD"
      }
    }
  }
}
```

#### `GET /api/bookings`

Получить список бронирований. Доступ — пользователь или администратор. Фильтры — screeningId и status. Возможные ошибки — 400, 401, 500.

Пример ответа `200`

```json
{
  "data": [
    {
      "id": 4,
      "userId": 3,
      "screeningId": 4,
      "rowNumber": 1,
      "seatNumber": 1,
      "status": "CONFIRMED",
      "totalPrice": 2800,
      "createdAt": "2026-12-09T16:37:08.670Z",
      "updatedAt": "2026-12-09T16:37:08.670Z",
      "user": {
        "id": 3,
        "name": "Зритель",
        "email": "student@example.org",
        "role": "user"
      },
      "screening": {
        "id": 4,
        "movieId": 4,
        "hallId": 4,
        "startsAt": "2027-01-12T12:00:00.000Z",
        "price": 2800,
        "createdAt": "2026-12-09T16:37:08.638Z",
        "updatedAt": "2026-12-09T16:37:08.660Z",
        "movie": {
          "id": 4,
          "title": "Премьера",
          "durationMin": 95,
          "ageRating": "12+"
        },
        "hall": {
          "id": 4,
          "name": "Синий зал",
          "hallType": "STANDARD"
        }
      }
    }
  ],
  "count": 1
}
```

#### `GET /api/bookings/:id`

Получить бронь по ID. Доступ — владелец или администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "userId": 3,
    "screeningId": 4,
    "rowNumber": 1,
    "seatNumber": 1,
    "status": "CONFIRMED",
    "totalPrice": 2800,
    "createdAt": "2026-12-09T16:37:08.670Z",
    "updatedAt": "2026-12-09T16:37:08.670Z",
    "user": {
      "id": 3,
      "name": "Зритель",
      "email": "student@example.org",
      "role": "user"
    },
    "screening": {
      "id": 4,
      "movieId": 4,
      "hallId": 4,
      "startsAt": "2027-01-12T12:00:00.000Z",
      "price": 2800,
      "createdAt": "2026-12-09T16:37:08.638Z",
      "updatedAt": "2026-12-09T16:37:08.660Z",
      "movie": {
        "id": 4,
        "title": "Премьера",
        "durationMin": 95,
        "ageRating": "12+"
      },
      "hall": {
        "id": 4,
        "name": "Синий зал",
        "hallType": "STANDARD"
      }
    }
  }
}
```

#### `PATCH /api/bookings/:id`

Изменить бронь. Доступ — владелец или администратор. Возможные ошибки — 400, 401, 403, 404, 409, 500.

Тело запроса

```json
{
  "status": "CANCELLED"
}
```

Пример ответа `200`

```json
{
  "data": {
    "id": 4,
    "userId": 3,
    "screeningId": 4,
    "rowNumber": 1,
    "seatNumber": 1,
    "status": "CANCELLED",
    "totalPrice": 2800,
    "createdAt": "2026-12-09T16:37:08.670Z",
    "updatedAt": "2026-12-09T16:37:08.693Z",
    "user": {
      "id": 3,
      "name": "Зритель",
      "email": "student@example.org",
      "role": "user"
    },
    "screening": {
      "id": 4,
      "movieId": 4,
      "hallId": 4,
      "startsAt": "2027-01-12T12:00:00.000Z",
      "price": 2800,
      "createdAt": "2026-12-09T16:37:08.638Z",
      "updatedAt": "2026-12-09T16:37:08.660Z",
      "movie": {
        "id": 4,
        "title": "Премьера",
        "durationMin": 95,
        "ageRating": "12+"
      },
      "hall": {
        "id": 4,
        "name": "Синий зал",
        "hallType": "STANDARD"
      }
    }
  }
}
```

#### `DELETE /api/bookings/:id`

Удалить бронь. Доступ — владелец или администратор. Возможные ошибки — 400, 401, 403, 404, 500.

Пример ответа `200`

```json
{
  "message": "Бронирование успешно удалено"
}
```
