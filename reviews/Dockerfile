# Build
FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod ./
RUN go mod download || true
COPY main.go ./
RUN go mod tidy && CGO_ENABLED=0 go build -o /reviews main.go

# Run
FROM alpine:3.20
COPY --from=build /reviews /reviews
EXPOSE 5000
CMD ["/reviews"]
