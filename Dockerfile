FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 NAQSH_DB=/app/data/naqsh.db
WORKDIR /app
COPY server.py img2img_service.py README.md LICENSE THIRD_PARTY.md ./
COPY static ./static
RUN useradd --create-home --uid 10001 naqsh && mkdir /app/data && chown naqsh:naqsh /app/data
USER naqsh
VOLUME ["/app/data"]
EXPOSE 8000
CMD ["python", "server.py", "--port", "8000", "--host", "0.0.0.0"]
