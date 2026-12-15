# Заголовки безопасности основного домена

Дата: 15.12.2026. По production-проверке GitHub Actions 49595049979 главная и privacy.html вернули HTTP 200 без шести проверенных HTTP-заголовков. Мета CSP и Referrer-Policy в HTML сохраняются.

## Настройка без платного тарифа

Требуется доступ к зоне ranepa-hotel.ru. Не применять к другим доменам. Сначала проверить, что запись уже проксируется Cloudflare и HTTPS до origin работает, не менять DNS и режим TLS без отдельной проверки. Если домен обслуживается GitHub Pages напрямую без прокси, правила Cloudflare на него не действуют.

В Cloudflare Rules → Transform Rules → Modify Response Header создать правило с выражением `(http.host eq "ranepa-hotel.ru")`. Set static:
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin
- X-Frame-Options: DENY
- Permissions-Policy: camera=(), microphone=(), geolocation=()

Не устанавливать единую HTTP CSP поверх всех страниц без проверки маршрутов: текущие мета CSP различаются, главная разрешает GET-форму бронирования, карта имеет отдельный frame-src. Для anti-framing HTTP CSP можно задать отдельно `frame-ancestors 'none'` при сохранении мета CSP; не перезаписывать существующую HTTP CSP, если она появится. Проверить редактор: его предпросмотр использует собственные копии шаблонов; при наличии внешнего iframe согласовать исключение до включения DENY.

После проверки стабильного HTTPS и редиректа HTTP→HTTPS включить HSTS с малым max-age, например 300 секунд через response header, без includeSubDomains и preload. Повысить срок после проверки. Не применять HSTS к недоступным HTTPS-поддоменам. Если используется настройка HSTS в SSL/TLS → Edge Certificates, проверить предлагаемые сроки и условия.

После изменения повторить GET /, /privacy.html, /contacts.html, /booking.html, форму поиска, галерею и мобильное меню. Проверить фактические заголовки через scripts/security-header-report.mjs. Не считать действие выполненным до подтверждения production.

Официальные инструкции:
- https://developers.cloudflare.com/rules/transform/response-header-modification/create-dashboard/
- https://developers.cloudflare.com/rules/transform/
- https://developers.cloudflare.com/ssl/edge-certificates/additional-options/http-strict-transport-security/

Настройки внешнего сайта Контур.Отеля контролирует поставщик.
