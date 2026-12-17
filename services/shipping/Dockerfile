# syntax=docker/dockerfile:1.7
FROM rust:1.90-alpine3.22 AS build
WORKDIR /app
RUN apk add --no-cache --virtual .build-deps build-base
COPY services/shipping/Cargo.toml ./Cargo.toml
COPY services/shipping/src ./src
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/usr/local/cargo/git \
    cargo build --release

FROM alpine:3.22 AS runtime
RUN apk add --no-cache ca-certificates \
    && addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app
COPY --from=build --chown=10001:10001 /app/target/release/shipping /usr/local/bin/shipping
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
ENV DB_PASSWORD_FILE=/run/secrets/db_password
USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["/usr/local/bin/shipping"]
