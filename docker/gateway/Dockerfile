# syntax=docker/dockerfile:1.7
FROM nginx:1.28.0-alpine3.21@sha256:30f1c0d78e0ad60901648be663a710bdadf19e4c10ac6782c235200619158284

COPY --chown=101:101 docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chown=101:101 docker/gateway/nginx.conf /etc/nginx/conf.d/default.conf

USER 101:101
EXPOSE 8080

# Bypass the root-oriented image entrypoint scripts; run Nginx directly as the
# unprivileged nginx UID.
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
