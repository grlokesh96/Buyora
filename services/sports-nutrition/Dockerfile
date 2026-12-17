# syntax=docker/dockerfile:1.7
FROM node:24-alpine3.22 AS build
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node services/sports-nutrition/package.json services/sports-nutrition/package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 npm ci --no-audit --no-fund
COPY --chown=node:node services/sports-nutrition/ ./
RUN npm run build

FROM nginx:1.28-alpine3.22 AS runtime
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
COPY --chown=101:101 docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chown=101:101 services/sports-nutrition/nginx.conf /etc/nginx/conf.d/default.conf

USER 101:101
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
