# Buyora

Shop Smarter. Live Better.

## Repository layout

All application and service directories are grouped under [`services/`](services/). Each service keeps its own source files, configuration, dependencies, and Dockerfile together. Shared Python helpers and SQL assets are kept in `services/common/` and `services/sql/` respectively.

See [`services/README.md`](services/README.md) for the service layout and Docker build-context conventions.
