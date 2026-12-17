# Services

Every deployable application is kept in its own directory directly under `services/`. Frontend source files stay with their Vite app; API services keep their language-specific source, dependency manifest, and container definition together. The root [`compose.yaml`](../compose.yaml) builds all application images from the repository root and routes browser traffic through the unprivileged `gateway` container.

## Shared resources and dependencies

- `common/` contains the shared Python Flask helpers, the pinned/hash-checked Python dependency lock, and a shared FastAPI dependency lock.
- `sql/` contains the safe first-run database bootstrap and the separate destructive `test.sql` fixture. Compose mounts only `init.sql` into MySQL.
- Each Node service has a committed `package-lock.json`; its Dockerfile uses `npm ci`.
- Go module versions are declared in each `go.mod`. The original Go projects did not include `go.sum`; the builder downloads/verifies module checksums during image build.
- The Ruby and Rust projects do not currently have committed `Gemfile.lock` / `Cargo.lock` files.

## Build and run

All application Dockerfiles expect the repository root as build context so the shared `.dockerignore` and shared Docker entrypoint can be used:

```sh
docker build -f services/<service>/Dockerfile .
```

For normal development, configure `.env` from the root `.env.example` and start the complete stack with:

```sh
docker compose up -d --build
```

The root README documents service URLs, ports, persistent data, health checks, and Compose operations.
