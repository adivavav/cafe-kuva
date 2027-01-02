FROM php:8.4-apache-bookworm
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr \
    DB_CONNECTION=pgsql DB_SSLMODE=require SESSION_DRIVER=database \
    SESSION_SECURE_COOKIE=true CACHE_STORE=database QUEUE_CONNECTION=sync \
    VIEW_COMPILED_PATH=/tmp/kuva-views KUVA_QRIS_DATABASE=true
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev unzip \
    && docker-php-ext-install pdo_pgsql opcache \
    && rm -rf /var/lib/apt/lists/* \
    && a2enmod rewrite headers \
    && sed -i 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/000-default.conf \
    && printf '%s\n' '<Directory /var/www/html/public>' 'AllowOverride All' 'Options -Indexes' '</Directory>' 'Header always set X-Content-Type-Options nosniff' 'Header always set X-Frame-Options DENY' 'ServerTokens Prod' 'ServerSignature Off' > /etc/apache2/conf-enabled/kuva.conf
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY . .
RUN mkdir -p bootstrap/cache storage/framework/views storage/framework/cache storage/framework/sessions storage/logs \
    && COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader
CMD ["sh","-ec","export DB_URL=\"${DB_URL:-${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}}\"; test -n \"$DB_URL\" && test -n \"$APP_KEY\" || exit 1; install -d -o www-data -g www-data /tmp/kuva-views; exec apache2-foreground"]
