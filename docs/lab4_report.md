# Отчёт по лабораторной работе №4  
**«Интеграция, инференс, мониторинг и контейнеризация ML-сервиса»**

**ФИО:** Лысикова К. А.  
**Группа:** БВТ2203

---

## Цель работы

Завершена сборка рабочего контура: инференс на базе языковой модели Qwen, интеграция с API и БД, базовый мониторинг HTTP, логирование в Fluent Bit, запуск всего стека через Docker Compose и описание в README.

---

## Шаг 1. Разработка инференс-модуля

**Что сделано**

1. **Выделен асинхронный контур обработки PDF** — не отдельный HTTP-микросервис, а **фоновый воркер** (`backend/worker.py`), который читает очередь Redis и для каждой задачи вызывает `process_upload` из `backend/worker_tasks.py`. Так снимается блокировка HTTP-запроса на время долгого инференса на CPU.

2. **Модуль извлечения метаданных** — `backend/services/ai_extractor.py`:
   - из PDF текст через **PyPDF** (`extract_pdf_text`);
   - загрузка **токенизатора и модели** Hugging Face (**Qwen**, конфигурируется через `QWEN_HF_MODEL`, локальный путь `QWEN_HF_MODEL_PATH`);
   - промпт с требованием ответа в виде JSON (title, authors, year, abstract, tags, journal, volume, pages, doi);
   - разбор ответа модели (`_parse_json_from_llm`, нормализация полей).

3. **Таймаут инференса** — `asyncio.wait_for` + `ML_INFERENCE_TIMEOUT_SECONDS`, чтобы зависший прогон не держал воркер бесконечно.

4. **Результат в БД** — в записи `PendingUpload` сохраняются `extracted_json` и `ai_status` (`processing` / `done` / `failed`); при ошибке подставляется структура «пустого» неуспешного результата (`empty_extracted_failed`).

**Итог шага:** инференс оформлен как переиспользуемый сервисный слой + воркер очереди, а не как отдельный контейнер только с моделью; для лабораторной это соответствует «микросервису предсказаний» в смысле изолированного процесса (`ml-worker`).

---

## Шаг 2. Интеграция компонентов

**Что сделано**

| Компонент | Роль в системе |
|-----------|----------------|
| **frontend** (`sci_lib`) | React UI: каталог, статьи, загрузка PDF, опрос статуса загрузки |
| **backend** | FastAPI: JWT, роли, CRUD статей, загрузка файла, постановка задачи в Redis (`RPUSH`), выдача статуса `GET /api/uploads/{id}` |
| **ml-worker** | Тот же репозиторий, образ с ML-зависимостями; `BLPOP` очереди, вызов инференса, запись в PostgreSQL |
| **Redis** | Очередь задач и кэш ответов API |
| **БД** | SQLAlchemy, в Docker — PostgreSQL в volume (`DATABASE_URL`), сиды демо-пользователей |

**Поток загрузки PDF:** клиент → `POST /api/uploads/pdf` → файл на диск, запись в БД, задача в Redis → воркер забирает задачу → PDF → текст → Qwen → обновление БД → клиент по polling видит `done` или `failed`.

**Архитектурная документация:** актуальное описание и схема потока приведены в корневом **README.md** (разделы «Архитектура», «Структура репозитория», «Пайплайн загрузки PDF и ML»). Отдельные диаграммы в `docs/` при необходимости можно добавить и дать ссылки из README.

**Итог шага:** модули собраны в единую систему с явными границами процессов (API / воркер / хранилище / кэш).

---

## Шаг 3. Внедрение базового мониторинга

**Что сделано**

1. **Логирование запросов и событий**
   - стандартные логи **uvicorn** (доступ и ошибки);
   - при заданных `FLUENT_BIT_HOST` / `FLUENT_BIT_PORT` — дублирование в **Fluent Bit** по протоколу forward (`fluent-logger`, модуль `backend/fluent_logging.py`): тег по умолчанию `sci.library`, поля `level`, `service`, `logger`, `message`;
   - Fluent Bit (`infra/fluent-bit/fluent-bit.conf`): вход `forward` :24224, вывод в **stdout** и файл **`aggregated.log`** в volume `logger_data`.

2. **Метрики нагрузки и доступности (экспорт для наблюдения)**
   - middleware `backend/middleware/metrics_middleware.py` для всех путей, кроме `/api/metrics/*`: фиксируются длительность запроса, входящий и исходящий объём (по `Content-Length` где возможно);
   - агрегация в `backend/services/metrics_collector.py` (окно `METRICS_WINDOW_SECONDS`, порог SLA `METRICS_LATENCY_SLA_MS`);
   - **latency инференса Qwen:** `ml-worker` пишет длительность вызова модели в Redis (`backend/services/qwen_inference_metrics.py`), в том же `GET /api/metrics/summary` отдаётся блок `qwen_inference_latency_ms` (перцентили, успех/ошибка, отдельный SLA `QWEN_METRICS_SLA_MS`);
   - **экспорт:** `GET /api/metrics/summary` (роль **admin**, JWT), возвращает снимок: RPS, трафик байт/с, HTTP latency, Qwen latency, доли нарушений SLA.

**Итог шага:** есть и «сырые» логи (контейнер + опционально файл на volume), и сводные метрики API для администратора.

---

## Шаг 4. Контейнеризация и оркестрация

**Что сделано**

1. **Dockerfile на функциональный компонент**
   - `backend/Dockerfile` — Python 3.11, установка зависимостей из `requirements.base.txt` (API) или полного `requirements.txt` (воркер с ML через build-arg `REQUIREMENTS_FILE`);
   - `sci_lib/Dockerfile` — сборка React-приложения и раздача через встроенный статический сервер.

2. **`docker-compose.yml`**
   - сервисы: **logger** (Fluent Bit), **redis**, **backend**, **ml-worker**, **frontend**;
   - **зависимости** (`depends_on`): backend и worker ждут redis и logger; worker — backend; frontend — backend;
   - **переменные окружения:** Redis, PostgreSQL, TTL кэша, `HF_TOKEN`, таймауты ML, `FLUENT_BIT_*` для отправки логов на `logger:24224`;
   - **тома:** данные БД и загрузок, кэш Hugging Face у воркера, данные логов Fluent Bit.

3. **Запуск одной командой** (из README):  
   `docker compose build …` при необходимости, затем **`docker compose up -d`** (с подготовленным `.env` для `HF_TOKEN`).

4. **README.md** содержит требования (Docker Compose), быстрый старт, переменные окружения, API, метрики, логирование, безопасность.

**Итог шага:** проект поднимается как единый стек; границы сервисов соответствуют Dockerfile’ам и сервисам Compose.
