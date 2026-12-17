FROM php:8.3-cli
RUN docker-php-ext-install mysqli
WORKDIR /app
COPY index.php ./
EXPOSE 5000
# Route every request to index.php via the built-in server router.
CMD ["php", "-S", "0.0.0.0:5000", "index.php"]
