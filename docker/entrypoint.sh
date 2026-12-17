#!/bin/sh
set -eu

# Compose mounts the database credential as a file-backed secret. Keep the
# application-facing environment variable expected by the existing services.
if [ -n "${DB_PASSWORD_FILE:-}" ]; then
    if [ ! -r "$DB_PASSWORD_FILE" ]; then
        printf '%s\n' "DB_PASSWORD_FILE is not readable: $DB_PASSWORD_FILE" >&2
        exit 1
    fi
    DB_PASSWORD="$(cat "$DB_PASSWORD_FILE")"
    export DB_PASSWORD
fi

exec "$@"
