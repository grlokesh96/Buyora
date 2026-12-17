# syntax=docker/dockerfile:1.7
FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY services/notifications/pom.xml ./pom.xml
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp dependency:go-offline
COPY services/notifications/src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp package

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app
RUN addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app
COPY --from=build --chown=10001:10001 /app/target/notifications-1.0.0.jar /app/app.jar
COPY --chmod=0555 docker/entrypoint.sh /usr/local/bin/container-entrypoint
ENV DB_PASSWORD_FILE=/run/secrets/db_password \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError"
USER 10001:10001
EXPOSE 5000
ENTRYPOINT ["/usr/local/bin/container-entrypoint"]
CMD ["java", "-jar", "/app/app.jar"]
