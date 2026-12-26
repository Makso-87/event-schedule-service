# Деплой через GHCR

Workflow `.github/workflows/deploy.yml` собирает образ для amd64/arm64 и публикует его в `ghcr.io/<owner>/<repository>`.
На сервер передаётся точный digest образа. Git, npm и Docker build на сервере не используются.

Полная инструкция по настройке трёх приложений и общего Compose: [DEPLOYMENT.md репозитория nginx](https://github.com/Makso-87/event-schedule-nginx/blob/main/DEPLOYMENT.md).

Первый запуск: оставь `DEPLOY_ENABLED=false`, опубликуй образы и сделай пакеты Public в GHCR.
Подготовь сервер по общей инструкции, затем включи `DEPLOY_ENABLED=true`. Начни с сервиса, после него обнови клиент и админку.

Secrets: `SSH_HOST`, `SSH_USERNAME`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`.
Variables: `DEPLOY_PATH=/home/makso/projects`, `SSH_PORT=22`, `DEPLOY_ENABLED=true`.
Для публикации используется `GITHUB_TOKEN` с правом `packages:write`; сервер публичные образы скачивает без токена.

`deploy/deploy.sh` выполняется на сервере через stdin SSH: скачивает образ, проверяет запуск, обновляет Nginx и сохраняет версию в `.images.env`.
При неудаче запуска пытается вернуть прежний образ. Эти два shell-скрипта одинаковы во всех трёх репозиториях: изменения общего механизма следует переносить во все копии.
