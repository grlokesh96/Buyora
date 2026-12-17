# Buyora

Shop Smarter. Live Better.

## Repository layout

All application and service directories live under [`services/`](services/). Each service keeps its own source, runtime configuration, dependency manifests, and Dockerfile together. Shared Python helpers and SQL assets are in `services/common/` and `services/sql/`.

The repository contains 34 static React/Vite frontends and 26 HTTP APIs implemented with Python, Node.js, Ruby, Go, Java, PHP, Rust, and .NET. The APIs use MySQL. There is no Redis, message broker, or other required infrastructure service in the current source tree. See [`services/README.md`](services/README.md) for dependency-lock and build-context details.

## Deploying with Docker Compose

Docker Compose is the supported single-host deployment path for local development, integration testing, or a private staging environment. It starts the Buyora gateway, 34 frontends, 26 APIs, and MySQL. Follow the setup and start steps below in order. This is not a production deployment profile: before serving public traffic, configure production-grade secrets, TLS/ingress, backups, monitoring, and a reviewed migration process.

### Prerequisites

- Git.
- Docker Engine 27 or later with BuildKit enabled (Docker Desktop includes the engine on macOS and Windows).
- Docker Compose plugin 2.32 or later. The stack uses Compose environment-backed secrets.
- Enough free disk space for 61 application/API/gateway images plus MySQL. The first build can take several minutes. Per-service resource caps are adjustable in `.env`; build concurrency can be lowered with `COMPOSE_PARALLEL_LIMIT=2` before invoking Compose.

### Clone and configure

```sh
git clone https://github.com/grlokesh96/Buyora.git
cd Buyora
cp .env.example .env
```

Review `.env` before starting. The checked-in values are safe local-development examples, not production credentials. `DB_PASSWORD` and `DB_ROOT_PASSWORD` are supplied to Compose as file-backed secrets; the API images read the app password from `/run/secrets/db_password` at startup. `.env` is ignored by Git. Change both sample database passwords before sharing a development environment, and never put live credentials in `.env.example` or an image.

`DB_NAME` defaults to `flipkart_ecommerce`. The MySQL image selects the configured database before it runs `services/sql/init.sql`, so changing `DB_NAME` does not require editing the SQL file. The database account name and password are used by every API service. `WEB_PORT` defaults to `8080`. For stronger local passwords compatible with the current Rust service's MySQL URL handling, generate alphanumeric values with `openssl rand -hex 32`. SMTP and payment-provider values are optional; email sending is skipped when SMTP credentials are blank, and payment integrations remain unconfigured until real credentials are supplied.

### Build, deploy, and verify

```sh
docker compose config --quiet
COMPOSE_PARALLEL_LIMIT=2 docker compose build --pull
docker compose up -d
docker compose ps
docker compose logs --tail=100
```

`docker compose config --quiet` validates the Compose model. `docker compose build --pull` refreshes referenced base-image metadata and builds the gateway, all 34 frontend images, and all 26 API images. `docker compose up -d` starts the application stack and pulls the MySQL 8.4 image when needed; Compose waits for MySQL health before starting APIs, and the gateway waits for its upstream services to become healthy. Check `docker compose ps` for each service's state and health, then inspect the last 100 log lines if a service does not become healthy. The static frontend and gateway NGINX images are pinned to the official multi-platform `nginx:1.28.0-alpine3.21` manifest digest and run as UID/GID 101 without requiring privileged ports or writable root filesystems.

### Application access and ports

| Access | URL / port | Exposure |
| --- | --- | --- |
| Main Buyora storefront | `http://localhost:8080/` by default | Published on the host by `gateway` |
| Product/service frontends | `http://localhost:8080/<service>/` by default | Routed through `gateway`; examples: `/fashion/`, `/electronics/`, `/mobiles/` |
| API endpoints | `http://localhost:8080/api/...` by default | Routed through `gateway`; API containers are private |
| API container listener | `5000/tcp` | Internal Docker networks only |
| Frontend container listener | `8080/tcp` | Internal Docker networks only |
| MySQL | `3306/tcp` | Private to the API/database network; no host port is published |

The URLs in the table assume the default `WEB_PORT=8080`; if you choose a different numeric host port, substitute it in the URL. The gateway maps the existing `/api/...` route prefixes to their owning API containers. Frontend requests use same-origin `/api` URLs in local Compose, so the browser does not need to resolve Docker service names.

### Accessing a remote deployment

By default, Compose publishes the gateway's HTTP listener on `WEB_PORT` (8080) on the host. For a remote or public deployment, put a TLS-enabled reverse proxy or cloud load balancer in front of the gateway, point DNS at that HTTPS endpoint, and restrict the host firewall so only trusted clients or the proxy can reach the gateway port. The gateway itself does not terminate TLS. If the reverse proxy runs on the same host, set `WEB_PORT=127.0.0.1:8080` in `.env` to bind the published gateway port to loopback; configure the proxy to forward to `http://127.0.0.1:8080`. Only the gateway is published—API and MySQL ports remain private to their Docker networks.

For production, do not rely on the sample `.env` values. Use a managed secret store or another reviewed secret-injection process, configure encrypted off-host database backups and monitoring, and establish a safe schema migration/rollback procedure before public launch. See the database persistence and troubleshooting sections below for the Compose volume and health-check behavior.

### Services

- **Gateway:** `gateway` — the only published application port; serves the main frontend and routes category frontends and API paths.
- **Frontends (34):** `appliances`, `auto`, `beauty`, `books`, `computers`, `earphones`, `electronics`, `fashion`, `flipkartgrocery`, `flipkartmusic`, `flipkartpay`, `food`, `furniture`, `gaming`, `garden`, `gift-cards`, `grocery-fresh`, `home`, `jewellery`, `luggage`, `main`, `mobiles`, `musical-instruments`, `office`, `pet-supplies`, `pharmacy`, `smart-home`, `sports`, `sports-nutrition`, `stationery`, `toys`, `travel`, `two-wheelers`, and `watches`.
- **APIs (26):** `auth`, `bills`, `bus`, `cart`, `coupons`, `events`, `flights`, `history`, `hotels`, `insurance`, `inventory`, `metro`, `movies`, `notifications`, `orders`, `payments`, `recharges`, `recommendations`, `reviews`, `search`, `service-activity`, `shipping`, `support`, `trains`, `users`, and `wishlist`.
- **Database:** `db` — MySQL 8.4 with a named persistent volume.

The stack uses dedicated frontend, API, database, and egress networks. MySQL is isolated on the database network; APIs have outbound access for configured SMTP/payment integrations. Only the gateway publishes a host port.

### Verify health and inspect logs

```sh
docker compose ps
docker compose logs -f
docker compose logs -f auth
```

`docker compose ps` shows each service's state and health. Use `docker compose logs -f` to follow the stack; replace `auth` in the last command with a Compose service name such as `db`, `gateway`, or `main` to inspect one container. The gateway health endpoint is available at `http://localhost:${WEB_PORT:-8080}/healthz`.

### Database initialization and persistence

On a **new, empty** MySQL volume, the MySQL image creates the configured database and application user, then runs the idempotent `services/sql/init.sql` script. It creates the core account, cart, order, payment, recharge, and activity tables. Other API-owned feature tables are created lazily by the existing services. There is no separate migration framework in the repository today.

Initialization scripts run only when MySQL initializes an empty data directory. They are not replayed against an existing volume. `services/sql/test.sql` is a destructive test/reset script containing `DROP TABLE` statements; it is deliberately not mounted into Compose. Do not run it against data you need to keep.

MySQL data is stored in the named volume `buyora_mysql_data` by default and survives `docker compose down` and container restarts. Inspect it with:

```sh
docker volume inspect buyora_mysql_data
```

If you change `DB_PASSWORD` or `DB_ROOT_PASSWORD` after the volume has been initialized, update the corresponding MySQL account password in that existing database as well; changing `.env` alone does not rewrite users in an initialized volume.

### Rebuild, restart, and shutdown

To deploy a newer revision from the default branch on the host:

```sh
git pull --ff-only
COMPOSE_PARALLEL_LIMIT=2 docker compose build --pull
docker compose up -d
docker compose ps
```

For other maintenance tasks:

```sh
docker compose restart
docker compose build --no-cache
docker compose down
```

`docker compose restart` restarts the running stack. `docker compose build --no-cache` rebuilds images without cached layers; run `docker compose up -d --build` afterward to recreate containers from those images. `docker compose down` removes the containers and project networks but retains the MySQL volume.

To stop the stack and **permanently delete its persistent database volume**, run:

```sh
docker compose down -v
```

> **Warning:** `docker compose down -v` deletes `buyora_mysql_data` and all data stored in it. This cannot be undone unless you have a backup.

### Troubleshooting

- **Port already in use:** set a different `WEB_PORT` in `.env`, then rerun `docker compose up -d --build`.
- **Missing credentials / secret errors:** ensure `.env` exists and contains non-empty `DB_PASSWORD` and `DB_ROOT_PASSWORD`; use the required recent Compose plugin for environment-backed secrets.
- **MySQL is unhealthy:** inspect `docker compose logs -f db`. On a new volume, MySQL runs the SQL bootstrap once. On an existing volume, init scripts are not replayed.
- **An API stays unhealthy:** inspect `docker compose logs -f auth` (replace `auth` with the affected service) and `docker compose logs -f db`. Check that `DB_HOST=db`, the app database user/password match the initialized volume, and required external SMTP/payment variables are set only when those integrations are used.
- **A frontend loads but its API call fails:** access it through the gateway URL, confirm `gateway` is healthy, and inspect the owning API logs. Frontends use same-origin `/api` paths in local mode.
- **Builds are slow or the host is memory constrained:** build with controlled concurrency using `COMPOSE_PARALLEL_LIMIT=2 docker compose build --pull`, then run `docker compose up -d`. Adjust `FRONTEND_*`, `BACKEND_*`, `DATABASE_*`, and `GATEWAY_*` limits in `.env`; resource values are caps and should be sized for the host.
- **Go build reports a missing `go.sum` entry or checksum mismatch:** retain both `go.mod` and `go.sum` in the service source tree and build context (the repository `.dockerignore` does not exclude either). Run `go mod tidy`, `go mod download`, and `go mod verify` in the affected service directory, review any checksum changes, then rebuild that service with `docker compose build --pull support` (replace `support` with `reviews` or `metro`). Do not use `-mod=mod` in container builds; builds use `-mod=readonly` so dependency drift fails visibly.
