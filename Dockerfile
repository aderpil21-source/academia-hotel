FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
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
