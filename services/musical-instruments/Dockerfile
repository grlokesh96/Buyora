# syntax=docker/dockerfile:1.7
FROM node:24-alpine3.22 AS build
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node services/musical-instruments/package.json services/musical-instruments/package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 npm ci --no-audit --no-fund
COPY --chown=node:node services/musical-instruments/ ./
RUN npm run build

FROM nginx:1.28.0-alpine3.21@sha256:30f1c0d78e0ad60901648be663a710bdadf19e4c10ac6782c235200619158284 AS runtime
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
COPY --chown=101:101 docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chown=101:101 services/musical-instruments/nginx.conf /etc/nginx/conf.d/default.conf

USER 101:101
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
