# syntax=docker/dockerfile:1.7
FROM node:24-alpine3.22 AS dependencies
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node services/movies/package.json services/movies/package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 npm ci --omit=dev --no-audit --no-fund

FROM node:24-alpine3.22 AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app \
    && chown 10001:10001 /app
COPY --from=dependencies --chown=10001:10001 /app/node_modules ./node_modules
COPY --chown=10001:10001 services/movies/package.json ./package.json
COPY --chown=10001:10001 services/movies/server.js ./
COPY --chown=10001:10001 services/movies/data.js ./
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint

USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["node", "server.js"]
