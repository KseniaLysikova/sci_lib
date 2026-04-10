FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

ARG REQUIREMENTS_FILE=requirements.base.txt

COPY requirements.base.txt /app/requirements.base.txt
COPY requirements.ml.txt /app/requirements.ml.txt
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/${REQUIREMENTS_FILE}

COPY backend /app/backend

EXPOSE 8000

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
