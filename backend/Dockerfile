FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY youtube_insight ./youtube_insight

EXPOSE 8000
CMD ["uvicorn", "youtube_insight.api:app", "--host", "0.0.0.0", "--port", "8000"]
