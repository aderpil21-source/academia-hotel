FROM nginx:stable-alpine@sha256:f0727776f9401cbf050049551a438f4a5343b007220b14c9432af54a0bb9a849
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY *.html /srv/site/
COPY assets/ /srv/site/assets/
COPY yandex-cards/ /srv/site/yandex-cards/
COPY robots.txt sitemap.xml /srv/site/
USER 101:101
EXPOSE 8080
STOPSIGNAL SIGQUIT
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]
