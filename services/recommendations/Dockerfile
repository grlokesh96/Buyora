# syntax=docker/dockerfile:1.7
FROM php:8.4-cli-alpine3.22 AS extension-build
RUN apk add --no-cache --virtual .build-deps $PHPIZE_DEPS mariadb-connector-c-dev \
    && docker-php-ext-install mysqli

FROM php:8.4-cli-alpine3.22 AS runtime
ENV DB_PASSWORD_FILE=/run/secrets/db_password
RUN addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app \
    && mkdir -p /app \
    && chown 10001:10001 /app
COPY --from=extension-build /usr/local/lib/php/extensions/ /usr/local/lib/php/extensions/
COPY --from=extension-build /usr/local/etc/php/conf.d/ /usr/local/etc/php/conf.d/
WORKDIR /app
COPY --chown=10001:10001 services/recommendations/index.php ./index.php
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["php", "-S", "0.0.0.0:5000", "index.php"]
