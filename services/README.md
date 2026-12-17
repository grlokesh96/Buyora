# Services

Every independently deployable application or API lives in its own directory directly under `services/`. The reorganization keeps each service's source, runtime configuration, dependency manifest, and Dockerfile together without flattening files that share names (for example, `src/App.jsx`).

## Shared resources

- `common/` contains shared Python helpers and requirements used by several Flask services.
- `sql/` contains SQL scripts used by the project.

## Docker build contexts

Build standalone services with that service directory as the Docker build context:

```sh
docker build -f services/<service>/Dockerfile services/<service>
```

The Python services that copy both `common/` and their own service directory need the `services/` directory as the build context:

```sh
docker build -f services/<service>/Dockerfile services
```

This shared-context convention applies to `auth`, `bills`, `cart`, `history`, `insurance`, `orders`, `payments`, `recharges`, `service-activity`, and `users`. It lets their existing `COPY common/ ...` and `COPY <service>/...` instructions resolve consistently.
