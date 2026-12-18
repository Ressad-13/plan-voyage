# Plan Voyage : front + backend (Python standard, aucune dépendance).
# docker build -t plan-voyage .
# docker run -d -p 8080:8080 -v pv-data:/data --env-file .env plan-voyage
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN useradd --system --uid 10001 pv && mkdir -p /data && chown pv /data
USER pv
ENV PV_DB=/data/plan-voyage.db PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/api/health')"
CMD ["python3", "server/app.py"]
