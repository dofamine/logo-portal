# Logo Portal — шпаргалка администратора VPS

Снимок 20.12.2026 • TEST • команды для Ubuntu на VPS, если явно не указан Mac. Не выполнять разрушительные команды вслепую. Подключение/конфигурацию подтверждать по фактическому серверу.

## 1. Подключение (Mac)

```bash
ssh ovh
# Если alias отсутствует, используйте настроенный административный ключ:
ssh ubuntu@139.99.100.63
```

Приглашение `ubuntu@vps-d73b0d4c` показывает, что вы на сервере. `olehpriatko@Olehs-MBP` — локальный терминал Mac. Не отключать проверку SSH host key.

```bash
hostname
whoami
pwd
cd /opt/portal
ls -lah
```

## 2. Общая диагностика

```bash
uptime
free -h
df -h
lsblk
timedatectl
sudo ss -tulpn
sudo ufw status verbose
sudo journalctl -p err -n 50 --no-pager
sudo docker system df
```

Проверить CPU/память/диск: `top` (выход q); `df -i` — inode; `sudo du -h --max-depth=1 /opt/portal | sort -h` — размеры каталогов. UFW не доказывает отсутствие опубликованных Docker портов; проверить также Docker и внешние firewall правила. Не менять SSH firewall без плана восстановления.

## 3. Контейнеры

```bash
sudo docker ps
sudo docker ps -a
sudo docker stats --no-stream
sudo docker images
sudo docker volume ls
sudo docker network ls
sudo docker inspect --format '{{json .State.Health}}' logo-portal-app-1
sudo docker inspect --format '{{.Config.Image}}' logo-portal-app-1
sudo docker inspect --format '{{.Config.Image}}' logo-portal-caddy-1
sudo docker inspect --format '{{range .Mounts}}{{println .Name .Destination}}{{end}}' logo-portal-db-1
```

Используйте форматированные inspect, не публикуйте полный inspect (может содержать секреты).

Для Compose-команд используйте фактические флаги из deploy-portal. По известной структуре они выглядят так:

```bash
cd /opt/portal
sudo docker compose --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml ps -a
sudo docker compose --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml config --quiet
```

config --quiet проверяет YAML без вывода разрешённых переменных и секретов. Если deploy script использует другой env-file, проект или набор файлов, следуйте ему.

## 4. Логи и health

```bash
sudo docker logs --since 5m --tail 150 logo-portal-app-1
sudo docker logs --tail 100 -f logo-portal-app-1
# Ctrl+C завершает просмотр, не контейнер.
sudo docker logs --since 10m logo-portal-caddy-1
sudo docker logs --tail 100 logo-portal-db-1
curl -fsS https://139.99.100.63/health
```

HTTP 200 + status ok/database up ожидается при исправном DB health endpoint. 502 — смотреть app/proxy; 503 health — БД/зависимости; 403 AWS — IAM/ресурс/SES Sandbox; 404 API — смотреть Response, маршрут и запись в БД. Логи могут содержать персональные данные и токены: перед отправкой скринов удаляйте их.

## 5. Конфигурация и деплой

```bash
cd /opt/portal
sudo nano .env.compose.prod
# Сохранить: Ctrl+O, Enter, Ctrl+X
sudo docker exec logo-portal-app-1 printenv AWS_REGION S3_PATIENT_FILES_BUCKET S3_PATIENT_FILES_PREFIX
sudo /usr/local/bin/deploy-portal
# Для фронтенда отдельно:
sudo /usr/local/bin/deploy-frontend
```

Редактируйте серверный env, а не локальный. CI от GitHub push в proj-1 запускает соответствующий workflow при подходящих path filters. Если только env поменялся — push не нужен. Перезапуск Docker не обновляет env; необходим recreate. Deploy-скрипты тянут актуальные images и могут запускать миграции: убедиться в нужной версии и наличии бэкапа. Не запускать оба одновременно вручную. Не публиковать env или AWS ключи.

Проверка скриптов перед изменением (локально на VPS, не публикуя потенциальные секреты):
```bash
sudo ls -l /usr/local/bin/deploy-{portal,frontend}
sudo less /usr/local/bin/deploy-portal
sudo less /usr/local/bin/deploy-frontend
sudo docker exec logo-portal-caddy-1 caddy version
sudo docker exec logo-portal-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
```

## 6. PostgreSQL

```bash
sudo docker exec -it logo-portal-db-1 psql -U portal_user -d portal
```

В psql:
```sql
\conninfo
\dt public.*
SELECT current_database(), current_user;
SELECT 1;
\q
```

Просмотр миграций (только статус):
```bash
sudo docker exec logo-portal-app-1 ./node_modules/.bin/prisma migrate status --config prisma7.config.ts
```

Если Prisma CLI/файл больше не входят в app image, проверить migrate service вместо ручной установки. Никогда не выполнять prisma migrate reset или db push на VPS без отдельного плана.

### WebStorm / GUI через SSH tunnel

На VPS получить актуальный IP DB контейнера:
```bash
sudo docker inspect -f '{{range .NetworkSettings.Networks}}{{println .IPAddress}}{{end}}' logo-portal-db-1
```
На Mac открыть туннель, заменив пример IP на фактический (если несколько сетей, выбрать доступную с VPS):
```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:5431:172.18.0.2:5432 ovh
```
В IDE: host 127.0.0.1, port 5431, database portal, user portal_user, пароль из приватного env. Schema public. Не открывать Postgres в интернет. Ctrl+C закрывает туннель.

## 7. Backup / AWS

Точный путь backup script и cron нужно подтвердить:
```bash
sudo crontab -l
sudo ls -la /etc/cron.d /etc/cron.daily
sudo systemctl list-timers --all
sudo journalctl -u cron --since today --no-pager
sudo ls -la /usr/local/bin
```

Проверка отдельного backup AWS profile (не backend credentials):
```bash
sudo aws --profile portal-backup --region eu-north-1 sts get-caller-identity
sudo aws --profile portal-backup --region eu-north-1 s3 ls s3://logo-portal-db-backups-prod/
```
Если ListBucket запрещён, не расширять policy только ради проверки: использовать AWS Console с административным доступом. Проверять свежий объект, размер и результат restore в отдельной тестовой БД. Бэкап документов и базы — разные вещи; restore должен проверять обе части.

SES статус (AWS CloudShell, административная сессия; не backup user):
```bash
aws sesv2 get-account --region eu-north-1 --query '{ProductionAccess:ProductionAccessEnabled,Review:Details.ReviewDetails.Status}'
```

TLS срок сертификата (на Mac или VPS, без -k):
```bash
openssl s_client -connect 139.99.100.63:443 </dev/null 2>/dev/null | openssl x509 -noout -dates -issuer
```
Это проверяет сертификат, не механизм renewal. Повторять после смены сертификата; сверить Caddy logs.

## 8. Не делать без плана

- docker compose down -v / docker volume rm / docker system prune --volumes — риск удаления данных.
- Не удалять старый dev bucket, старые версии, volume PostgreSQL или Caddy TLS storage, просто чтобы исправить 403.
- Не публиковать 3000/5432 наружу, не отключать TLS verification, не открывать bucket для всех.
- Не запускать reset/migration вручную без проверенного бэкапа и согласования.
- Не публиковать .env, full docker inspect, auth headers, session cookie или presigned URL.
- Не обновлять ОС/перезагружать VPS без окна обслуживания, доступа к OVH console и плана восстановления.

## 9. Чек-лист после деплоя

1. Docker ps: app/db/caddy running, migrate exited 0 (если присутствует).
2. /health: 200 и DB up.
3. Открыть портал по HTTPS; login/logout.
4. Test-only: создать тестовую запись, загрузить/скачать/заменить/удалить файл.
5. Проверить SES-письмо на разрешённый адрес, приглашение после Production access.
6. Посмотреть свежие логи, свободное место и резервные копии.
7. Зафиксировать commit/image digest и изменения конфигурации в приватном журнале.

Документация: https://docs.docker.com/reference/cli/docker/compose/up/ • https://docs.docker.com/reference/cli/docker/compose/restart/
