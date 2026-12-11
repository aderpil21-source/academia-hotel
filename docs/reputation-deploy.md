# Развёртывание закрытого кабинета

Для первого запуска использовать только main и ручной workflow «Deploy hotel reputation Worker».
Нужны GitHub Actions repository secrets:
- REPUTATION_CF_API_TOKEN: отдельный токен аккаунта с Workers Scripts Edit и D1 Edit, Account Settings Read при необходимости, только нужный аккаунт. Не использовать ключ сборки Pages без проверки прав.
- CLOUDFLARE_ACCOUNT_ID: ID аккаунта, в котором уже находится база academia-hotel-reviews из wrangler.toml.
- ADMIN_MODERATOR_TOKEN: 64 случайных шестнадцатеричных символа (32 байта).
- ADMIN_VIEWER_TOKEN: необязательный отдельный ключ наблюдателя, такой же формат.

Ключи генерировать локально криптографическим генератором, например Windows PowerShell:
```powershell
$b = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($b)
[BitConverter]::ToString($b).Replace('-', '').ToLowerInvariant() | Set-Clipboard
$rng.Dispose()
```
Команда копирует ключ в буфер, без публикации в чат или GitHub-файлы. Хранить ключ в менеджере паролей. Не передавать токены в поля ручного запуска workflow.

Workflow выполняет тесты, dry-run сборки, проверку секретов, шесть миграций D1, деплой с ключами, проверки живого API и двух ролей. Адрес кабинета выводится в Summary только при успехе. Если база имеет таблицы, созданные вручную до миграций, остановиться и проверить схему/историю миграций; не удалять таблицы. Публичный приём отзывов и AI остаются отключёнными. Не включать гостевую форму и не загружать реальные персональные данные до согласования с Академией. Не переключать платный план. Существующий публичный сайт и интеграция бронирования не меняются. GitHub Pages по-прежнему использует публичный снимок; подключение публичного API потребует отдельной настройки после проверки адреса. Проверки cron и внешних партнёров остаются отдельным шагом.

Документация: https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/
