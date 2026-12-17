# syntax=docker/dockerfile:1.7
FROM python:3.11-slim-bookworm AS wheels
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential libffi-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY services/common/requirements.lock.txt ./requirements.lock.txt
RUN --mount=type=cache,target=/root/.cache/pip python -m pip wheel --require-hashes --wheel-dir=/wheels -r requirements.lock.txt

FROM python:3.11-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    DB_PASSWORD_FILE=/run/secrets/db_password
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --home-dir /app --no-create-home app \
    && mkdir -p /app \
    && chown 10001:10001 /app
WORKDIR /app
COPY --from=wheels /wheels /wheels
COPY services/common/requirements.lock.txt /tmp/requirements.lock.txt
RUN python -m pip install --no-cache-dir --no-index --find-links=/wheels --require-hashes -r /tmp/requirements.lock.txt \
    && rm -rf /wheels /tmp/requirements.lock.txt /root/.cache
COPY --chown=10001:10001 services/common/common.py ./common.py
COPY --chown=10001:10001 services/service-activity/app.py ./app.py
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint

USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["gunicorn", "--workers", "2", "--bind", "0.0.0.0:5000", "--access-logfile", "-", "--error-logfile", "-", "app:app"]
