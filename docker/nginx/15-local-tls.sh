#!/bin/sh
set -eu

cert=/etc/nginx/tls/fullchain.pem
key=/etc/nginx/tls/privkey.pem
if [ "${TLS_MODE:-production}" = local ]; then
    if [ ! -s "$cert" ] && [ ! -s "$key" ]; then
        umask 077
        openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
            -keyout "$key" -out "$cert" -subj '/CN=localhost' \
            -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1'
        echo 'Created a local-only localhost certificate.'
    fi
fi
if [ ! -s "$cert" ] || [ ! -s "$key" ]; then
    echo 'TLS certificate/key missing. Production requires a valid public certificate mounted at /etc/nginx/tls.' >&2
    exit 1
fi
