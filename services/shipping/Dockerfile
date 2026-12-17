# Build — Rust 1.90 (needs >=1.85 for deps that require edition2024, e.g. idna_adapter)
FROM rust:1.90-slim AS build
WORKDIR /app
COPY Cargo.toml ./
COPY src ./src
RUN cargo build --release

# Run
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/release/shipping /usr/local/bin/shipping
EXPOSE 5000
CMD ["shipping"]
