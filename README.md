# REST API для системы бронирования билетов в кинотеатр

Серверное приложение REST API для управления афишей кинотеатра, залами, расписанием сеансов и бронированием билетов. Проект выполнен в соответствии с техническим заданием по ПМ4 «Разработка браузерных приложений» (тема № 17).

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
1. Установите **Node.js** версии 20+ (`node -v`, `npm -v`).
2. Установите и запустите **PostgreSQL** версии 14+ и создайте пустую базу данных `cinema_booking`:
   ```sql
   CREATE DATABASE cinema_booking;
   ```

### 2. Установка зависимостей и настройка `.env`
```bash
npm install
cp .env.example .env
```
На Windows (PowerShell):
```powershell
Copy-Item .env.example .env
```
Отредактируйте `.env`, указав строку подключения к PostgreSQL (`DATABASE_URL`) и надёжный `JWT_SECRET`:
```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/cinema_booking?schema=public"
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="24h"
```

### 3. Подготовка Prisma и заполнение тестовыми данными
```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run prisma:seed
```
> При желании применить схему без создания файлов миграций можно использовать `npm run prisma:push`.

После выполнения `npm run prisma:seed` будут созданы тестовые учётные записи:
- **admin:** `admin@cinema.kz` / `Admin123!`
- **user:** `user@cinema.kz` / `User123!`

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

## Документация REST API

Все запросы и ответы используют формат `application/json`. Для защищённых маршрутов передаётся заголовок:
`Authorization: Bearer <JWT_TOKEN>`

### 1. Аутентификация (`/api/auth`)

#### `POST /api/auth/register`
- **Назначение:** Регистрация нового пользователя (публично назначается только роль `user`).
- **Доступ:** `guest`, `user`, `admin`
- **Заголовки:** `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "email": "student@cinema.kz",
    "name": "Тимур Касымов",
    "password": "Password123!"
  }
  ```
- **Response Body (`201 Created`):**
  ```json
  {
    "user": {
      "id": 3,
      "email": "student@cinema.kz",
      "name": "Тимур Касымов",
      "role": "user",
      "createdAt": "2026-12-09T06:00:00.000Z",
      "updatedAt": "2026-12-09T06:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```
- **Ошибки:** `400` (невалидные поля), `409` (email уже занят), `500`.

#### `POST /api/auth/login`
- **Назначение:** Вход в систему и получение JWT.
- **Доступ:** `guest`, `user`, `admin`
- **Заголовки:** `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "email": "user@cinema.kz",
    "password": "User123!"
  }
  ```
- **Response Body (`200 OK`):**
  ```json
  {
    "user": {
      "id": 2,
      "email": "user@cinema.kz",
      "name": "Алихан Сериков",
      "role": "user"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```
- **Ошибки:** `400` (некорректные поля), `401` (неверный email или пароль), `500`.

#### `GET /api/auth/me`
- **Назначение:** Получение профиля текущего авторизованного пользователя.
- **Доступ:** `user`, `admin`
- **Заголовки:** `Authorization: Bearer <token>`
- **Response Body (`200 OK`):**
  ```json
  {
    "user": {
      "id": 2,
      "email": "user@cinema.kz",
      "name": "Алихан Сериков",
      "role": "user"
    }
  }
  ```
- **Ошибки:** `401` (нет или неверный токен), `404` (пользователь не найден).

---

### 2. Фильмы (`/api/movies`)

#### `GET /api/movies`
- **Назначение:** Получить список фильмов (с поддержкой query-параметров `genre`, `search`).
- **Доступ:** `guest`, `user`, `admin`
- **Параметры:** `?genre=Фантастика&search=Дюна`
- **Response Body (`200 OK`):**
  ```json
  {
    "data": [
      {
        "id": 1,
        "title": "Дюна: Часть вторая",
        "genre": "Фантастика",
        "durationMin": 166,
        "ageRating": "16+",
        "releaseYear": 2024,
        "_count": { "screenings": 1 }
      }
    ],
    "count": 1
  }
  ```

#### `GET /api/movies/:id`
- **Назначение:** Получить фильм по ID вместе со списком его сеансов и залов (связанный запрос Prisma `include`).
- **Доступ:** `guest`, `user`, `admin`
- **Параметры:** `id` (integer)
- **Response Body (`200 OK`):** объект фильма с массивом `screenings` и вложенным `hall`.
- **Ошибки:** `400` (некорректный `id`), `404` (фильм не найден).

#### `POST /api/movies`
- **Назначение:** Создание нового фильма.
- **Доступ:** `admin`
- **Заголовки:** `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "title": "Начало",
    "description": "Специалист по извлечению секретов из снов получает задание внедрить идею.",
    "genre": "Фантастика",
    "durationMin": 148,
    "ageRating": "12+",
    "releaseYear": 2010
  }
  ```
- **Response Body (`201 Created`):** `{ "data": { ... } }`
- **Ошибки:** `400`, `401`, `403`, `500`.

#### `PATCH /api/movies/:id`
- **Назначение:** Частичное обновление фильма.
- **Доступ:** `admin`
- **Request Body:** `{ "ageRating": "16+", "durationMin": 150 }`
- **Response Body (`200 OK`):** `{ "data": { ... } }`
- **Ошибки:** `400`, `401`, `403`, `404`.

#### `DELETE /api/movies/:id`
- **Назначение:** Удаление фильма.
- **Доступ:** `admin`
- **Response Body (`200 OK`):** `{ "message": "Фильм успешно удалён" }`
- **Ошибки:** `400`, `401`, `403`, `404`.

---

### 3. Кинозалы (`/api/halls`)

- `GET /api/halls` — список всех залов с вычисленным полем `totalSeats` (`guest`, `user`, `admin`, `200`).
- `GET /api/halls/:id` — зал по ID с расписанием сеансов (`guest`, `user`, `admin`, `200` / `404`).
- `POST /api/halls` — создание зала (`admin`, `201` / `400` / `401` / `403` / `409` при дубликате названия).
  ```json
  { "name": "Зал 4 (3D)", "rowsCount": 8, "seatsPerRow": 10, "hallType": "THREE_D" }
  ```
- `PATCH /api/halls/:id` — обновление зала (`admin`, `200` / `400` / `401` / `403` / `404`).
- `DELETE /api/halls/:id` — удаление зала (`admin`, `200` / `401` / `403` / `404`).

---

### 4. Сеансы (`/api/screenings`)

- `GET /api/screenings` — список сеансов с фильтрами `?movieId=1&hallId=1` и связанными `movie` и `hall` (`guest`, `user`, `admin`, `200`).
- `GET /api/screenings/:id` — информация о сеансе, фильме, зале, количестве свободных мест и списке занятых мест (`guest`, `user`, `admin`, `200` / `404`).
- `POST /api/screenings` — создание сеанса (`admin`, `201` / `400` / `401` / `403` / `404`).
  ```json
  { "movieId": 1, "hallId": 1, "startsAt": "2026-12-15T19:30:00.000Z", "price": 3000 }
  ```
- `PATCH /api/screenings/:id` — обновление сеанса (`admin`, `200` / `400` / `401` / `403` / `404`).
- `DELETE /api/screenings/:id` — удаление сеанса (`admin`, `200` / `401` / `403` / `404`).

---

### 5. Бронирования (`/api/bookings`)

#### `GET /api/bookings`
- **Назначение:** Список бронирований со связанными данными пользователя (без `passwordHash`), сеанса, фильма и зала. Обычный `user` получает только свои записи; `admin` — все (поддерживаются фильтры `?screeningId=1&status=CONFIRMED`).
- **Доступ:** `user`, `admin`
- **Ошибки:** `401`, `400`.

#### `GET /api/bookings/:id`
- **Назначение:** Получение конкретного бронирования.
- **Доступ:** владелец (`user`) или `admin`.
- **Ошибки:** `400`, `401`, `403` (чужое бронирование), `404`.

#### `POST /api/bookings`
- **Назначение:** Создание бронирования места на сеанс. Идентификатор владельца `userId` извлекается строго из JWT-токена.
- **Доступ:** `user`, `admin`
- **Request Body:**
  ```json
  {
    "screeningId": 1,
    "rowNumber": 3,
    "seatNumber": 5
  }
  ```
- **Response Body (`201 Created`):**
  ```json
  {
    "data": {
      "id": 4,
      "userId": 2,
      "screeningId": 1,
      "rowNumber": 3,
      "seatNumber": 5,
      "status": "CONFIRMED",
      "totalPrice": 3200
    }
  }
  ```
- **Ошибки:** `400` (выход за пределы зала или неверные типы), `401`, `404` (сеанс не найден), `409` (место уже занято).

#### `PATCH /api/bookings/:id`
- **Назначение:** Изменение места или отмена бронирования (`status: "CANCELLED"`).
- **Доступ:** владелец или `admin`.
- **Request Body:** `{ "status": "CANCELLED" }`
- **Ошибки:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/bookings/:id`
- **Назначение:** Удаление бронирования.
- **Доступ:** владелец или `admin`.
- **Response Body (`200 OK`):** `{ "message": "Бронирование успешно удалено" }`
- **Ошибки:** `400`, `401`, `403`, `404`.

---

## Сценарии проверки (curl)

1. **Запрос без токена (401):**
   ```bash
   curl -i http://localhost:3000/api/bookings
   ```
2. **Вход как `user` и получение JWT:**
   ```bash
   curl -s -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"user@cinema.kz","password":"User123!"}'
   ```
3. **Попытка создать фильм обычным пользователем (403):**
   ```bash
   curl -i -X POST http://localhost:3000/api/movies \
     -H "Authorization: Bearer <USER_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"title":"Тест","genre":"Драма","durationMin":120,"releaseYear":2024}'
   ```
4. **Бронирование места пользователем (201) и повторная бронь того же места (409):**
   ```bash
   curl -i -X POST http://localhost:3000/api/bookings \
     -H "Authorization: Bearer <USER_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"screeningId":1,"rowNumber":4,"seatNumber":4}'
   ```
5. **Вход как `admin` и создание фильма (201):**
   ```bash
   curl -s -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@cinema.kz","password":"Admin123!"}'

   curl -i -X POST http://localhost:3000/api/movies \
     -H "Authorization: Bearer <ADMIN_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"title":"Оппенгеймер","genre":"Биография","durationMin":180,"ageRating":"16+","releaseYear":2023}'
   ```

