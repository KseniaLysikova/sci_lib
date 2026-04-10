# Scientific Library — полный стек

Веб-приложение **научной библиотеки**: React-фронтенд, FastAPI-бэкенд, SQLite, локальное хранение PDF, Redis для очереди задач и кэша, отдельный **ML-worker** для извлечения метаданных из PDF с помощью модели **Qwen** (Hugging Face Transformers, CPU).

---

## Содержание

- [Возможности](#возможности)
- [Архитектура](#архитектура)
- [Структура репозитория](#структура-репозитория)
- [Требования](#требования)
- [Быстрый старт (Docker)](#быстрый-старт-docker)
- [Локальный запуск без Docker](#локальный-запуск-без-docker)
- [Переменные окружения](#переменные-окружения)
- [API (кратко)](#api-кратко)
- [Пайплайн загрузки PDF и ML](#пайплайн-загрузки-pdf-и-ml)
- [Логирование (Fluent Bit)](#логирование-fluent-bit)
- [Безопасность и демо-данные](#безопасность-и-демо-данные)
- [Устранение неполадок](#устранение-неполадок)

---

## Возможности

- Роли пользователей: **student**, **teacher**, **admin** (JWT, bcrypt).
- Каталог статей: поиск, фильтр по тегам, сортировка.
- Карточка статьи: просмотр, редактирование (teacher/admin), PDF, избранное, цитаты, BibTeX.
- Заявки на доступ к системе (модерация admin).
- Загрузка PDF: постановка задачи в очередь Redis, асинхронная обработка в **ml-worker**, извлечение метаданных через LLM.
- Кэш частых ответов API в Redis (список статей, детали, избранное).

---

## Архитектура

| Компонент | Назначение |
|-----------|------------|
| **frontend** (`sci_lib`) | React 18, CRA, обращается к API по HTTP |
| **backend** | FastAPI, SQLite, очередь `RPUSH` / воркер `BLPOP`, Redis-кэш |
| **ml-worker** | Тот же образ Python, но с ML-зависимостями; читает очередь и пишет результат в БД |
| **redis** | Очередь задач + кэш |
| **logger** | Fluent Bit: приём логов по forward (порт 24224), вывод и файл в volume |

Схема потока при загрузке PDF:

1. Клиент → `POST /api/uploads/pdf` → файл на диск, запись `PendingUpload`, `RPUSH` в список Redis (`ML_QUEUE_NAME`).
2. **ml-worker** → `BLPOP` → извлечение текста (PyPDF) → инференс Qwen → обновление `extracted_json`, `ai_status`.
3. Клиент опрашивает `GET /api/uploads/{upload_id}` до статуса `done` / `failed`.

---

## Структура репозитория

```
fullstack/
├── backend/                 # Python-пакет приложения
│   ├── app.py               # FastAPI, CORS, роутеры
│   ├── main.py              # Точка входа uvicorn (sys.path → корень проекта)
│   ├── config.py            # Настройки и env
│   ├── db.py                # SQLAlchemy, SQLite, модели, seed
│   ├── auth.py              # JWT, пароли, зависимости маршрутов
│   ├── schemas.py           # Pydantic-схемы
│   ├── storage.py           # Локальные PDF (UPLOAD_DIR)
│   ├── worker.py            # Цикл Redis-очереди
│   ├── worker_tasks.py      # process_upload: PDF → Qwen → БД
│   ├── routers/             # auth, articles, favorites, uploads, access_requests
│   └── services/            # ai_extractor, cache, task_queue, startup, …
├── sci_lib/                 # React-приложение
│   └── src/
│       ├── api/index.js     # BASE_URL к бэкенду (по умолчанию localhost:8000)
│       └── pages/           # в т.ч. UploadPage с polling статуса
├── infra/fluent-bit/
│   └── fluent-bit.conf      # Конфиг лог-сервиса
├── requirements.base.txt    # API без torch
├── requirements.ml.txt      # torch CPU + transformers (для worker / полная установка)
├── requirements.txt         # base + ml (для локальной разработки с ML)
├── docker-compose.yml
├── backend/Dockerfile
└── sci_lib/Dockerfile
```

---

## Требования

**Docker-стек**

- Docker + Docker Compose v2
- Достаточно RAM для первой загрузки модели Qwen (~0.5B) и инференса на CPU (ориентир **4+ ГБ** свободной памяти)

**Локально без Docker**

- Python **3.11** (рекомендуется; на Windows 3.13 возможны нюансы с torch)
- Node.js **18+** / **20**
- Redis (локально или Docker только для Redis)

---

## Быстрый старт (Docker)

Из корня репозитория:

```bash
copy .env.example .env   # Windows
# cp .env.example .env    # Linux/macOS
# Отредактируйте .env: укажите HF_TOKEN (токен Hugging Face).

docker compose build --no-cache backend ml-worker
docker compose up -d
```

Docker Compose подхватывает переменные из файла `.env` в корне для подстановки `${HF_TOKEN}` в `docker-compose.yml`.

Сервисы:

| URL | Описание |
|-----|----------|
| http://localhost:3000 | Фронтенд (React dev server в контейнере) |
| http://localhost:8000 | API (документация: http://localhost:8000/docs) |
| localhost:6379 | Redis |
| localhost:24224 | Fluent Bit forward (для агрегации логов) |

Пересборка после изменений кода:

```bash
docker compose up -d --build
```

Логи:

```bash
docker compose logs -f backend
docker compose logs -f ml-worker
docker compose logs -f logger
```

---

## Локальный запуск без Docker

### 1. Redis

Запустите Redis на `127.0.0.1:6379` или задайте `REDIS_URL`.

### 2. Бэкенд и ML-worker

```bash
cd fullstack
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Linux/macOS

pip install -r requirements.txt
```

Терминал A — API (из корня проекта, чтобы импортировался пакет `backend`):

```bash
cd backend
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Терминал B — воркер:

```bash
python backend/worker.py
```

Переменные `DATABASE_URL`, `UPLOAD_DIR`, `REDIS_URL` должны совпадать у API и воркера (общая БД и папка `uploads`).

### 3. Фронтенд

```bash
cd sci_lib
npm install
npm start
```

В `sci_lib/src/api/index.js` константа `BASE_URL` по умолчанию `http://localhost:8000/api`. При другом хосте/порте измените её или вынесите в env через CRA (`REACT_APP_*`).

---

## Переменные окружения

| Переменная | Где используется | По умолчанию / примечание |
|------------|------------------|---------------------------|
| `DATABASE_URL` | backend, worker | `sqlite:///./data/library.db` |
| `UPLOAD_DIR` | backend, worker | `uploads` — каталог для PDF относительно CWD |
| `REDIS_URL` | backend, worker | `redis://127.0.0.1:6379/0` |
| `ML_QUEUE_NAME` | backend, worker | `ml_tasks` (список Redis) |
| `CACHE_TTL_SECONDS` | backend | `120` |
| `QWEN_HF_MODEL` | worker (ai_extractor) | `Qwen/Qwen2.5-0.5B-Instruct` |
| `QWEN_HF_MODEL_PATH` | worker | Локальный путь к модели вместо id с Hub |
| `QWEN_MAX_NEW_TOKENS` | worker | `1024` |
| `PDF_TEXT_MAX_CHARS` | worker | `8000` |
| `ML_INFERENCE_TIMEOUT_SECONDS` | worker | `600` |
| `HF_HOME` | worker (Docker) | Каталог кэша Hugging Face |
| `HF_TOKEN` | worker | Токен [Hugging Face](https://huggingface.co/settings/tokens) — выше лимиты и стабильнее загрузка |

Рекомендуется хранить секреты в файле `.env` в корне и подключать его в Compose через `env_file`, **не коммитить** `.env`.

Пример `.env`:

```env
HF_TOKEN=hf_xxxxxxxx
# опционально
# QWEN_HF_MODEL=Qwen/Qwen2.5-0.5B-Instruct
# ML_INFERENCE_TIMEOUT_SECONDS=900
```

---

## API (кратко)

Префикс: `/api`.

- **Auth**: `/auth/login`, `/auth/me`, `/auth/logout`
- **Articles**: `GET/PUT/DELETE /articles/...`, `GET .../pdf`, `GET .../bibtex`
- **Favorites**: `GET /favorites/`, `POST/DELETE /favorites/{id}`
- **Access requests**: CRUD/approve/reject под ролями
- **Uploads**: `POST /uploads/pdf`, `GET /uploads/{upload_id}`, `POST /uploads/articles`

Полная интерактивная схема: **http://localhost:8000/docs**

---

## Пайплайн загрузки PDF и ML

1. **POST** `/api/uploads/pdf` (роли teacher/admin) — файл сохраняется, в Redis кладётся `upload_id`, в БД `ai_status`: `queued`.
2. **ml-worker** забирает id, ставит `processing`, читает PDF, вызывает модель, пишет JSON в `extracted_json`, статус `done` или `failed`.
3. **GET** `/api/uploads/{upload_id}` возвращает поля метаданных + `ai_status`.
4. **POST** `/api/uploads/articles` создаёт статью и удаляет pending-запись.

Фронтенд на странице загрузки периодически опрашивает статус, пока не придёт `done` или `failed`.

---

## Логирование (Fluent Bit)

Сервис **logger** в Compose запускает Fluent Bit с конфигом `infra/fluent-bit/fluent-bit.conf`: вход **forward** на порту **24224**, вывод в stdout и файл в volume `logger_data`.

Просмотр логов контейнера логгера:

```bash
docker compose logs -f logger
```

Отдельные сервисы (`backend`, `ml-worker`) по умолчанию пишут в стандартный драйвер Docker; их логи: `docker compose logs -f backend` и т.д.

---

## Безопасность и демо-данные

- `SECRET_KEY` в `backend/config.py` задан для **демо** — в продакшене задайте через переменные окружения и храните в секретах.
- Демо-пользователи и статьи создаются при старте через `seed_if_empty` в `backend/db.py` (см. код при необходимости).
- Не публикуйте **HF_TOKEN** и не коммитьте его в репозиторий.

---

## Устранение неполадок

| Симптом | Что проверить |
|---------|----------------|
| Метаданные не появляются | Запущен ли `ml-worker`, `docker compose logs ml-worker`; длина очереди `redis-cli LLEN ml_tasks` |
| `503` при загрузке PDF | Redis недоступен с точки зрения API |
| Долгая первая обработка | Первая загрузка модели с Hugging Face; кэш в Docker — volume `hf_cache` |
| Фронт не достучится до API | `BASE_URL` в `sci_lib/src/api/index.js`, CORS в `backend/app.py` |
| Ошибки torch/CUDA | В Docker используется CPU-сборка `torch==2.2.2+cpu` из `requirements.ml.txt` |
| SQLite «database is locked» | Не запускайте два процесса с разными путями к одному файлу БД без настройки |

---

## Лицензия и модели

Убедитесь, что использование модели **Qwen** и данных Hugging Face соответствует их лицензиям и условиям сервиса.

---

## Разработка

- Форматирование и качество Python: при необходимости подключите flake8/ruff в CI.
- После изменений схемы БД для продакшена понадобятся миграции (Alembic); сейчас используется `init_db()` при старте.

Если нужны правки в коде или в `docker-compose` (например, вынести все секреты в `.env`), переключитесь в режим агента в Cursor и опишите задачу.
