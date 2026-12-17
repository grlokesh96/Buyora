# Build
FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod ./
RUN go mod download || true
COPY *.go ./
RUN go mod tidy && CGO_ENABLED=0 go build -o /metro .

# Run
FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /metro /metro
EXPOSE 5000
CMD ["/metro"]
