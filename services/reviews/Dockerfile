# syntax=docker/dockerfile:1.7
FROM golang:1.26-alpine3.22 AS build
ENV CGO_ENABLED=0 GOTOOLCHAIN=local
WORKDIR /src
COPY services/reviews/go.mod services/reviews/go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY services/reviews/*.go ./
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go mod verify \
    && mkdir -p /out \
    && go build -trimpath -ldflags="-s -w -buildid=" -mod=readonly -o /out/reviews .

FROM alpine:3.22 AS runtime
RUN apk add --no-cache ca-certificates \
    && addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app
COPY --from=build --chown=10001:10001 /out/reviews /usr/local/bin/reviews
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
ENV DB_PASSWORD_FILE=/run/secrets/db_password
USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["/usr/local/bin/reviews"]
