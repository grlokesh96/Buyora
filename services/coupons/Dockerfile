# syntax=docker/dockerfile:1.7
FROM ruby:3.3-alpine3.22 AS build
ENV BUNDLE_PATH=/usr/local/bundle BUNDLE_WITHOUT="development:test" BUNDLE_JOBS=4 BUNDLE_RETRY=3
RUN apk add --no-cache --virtual .build-deps build-base mariadb-connector-c-dev
WORKDIR /app
COPY services/coupons/Gemfile ./Gemfile
RUN bundle install
COPY services/coupons/app.rb ./app.rb

FROM ruby:3.3-alpine3.22 AS runtime
ENV BUNDLE_PATH=/usr/local/bundle BUNDLE_WITHOUT="development:test" \
    DB_PASSWORD_FILE=/run/secrets/db_password
RUN apk add --no-cache mariadb-connector-c \
    && addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app \
    && mkdir -p /app \
    && chown 10001:10001 /app
WORKDIR /app
COPY --from=build --chown=10001:10001 /usr/local/bundle /usr/local/bundle
COPY --chown=10001:10001 services/coupons/app.rb ./app.rb
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["bundle", "exec", "ruby", "app.rb"]
