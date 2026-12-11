# Развёртывание AutoBaz

Весь проект (база, API, сайт) поднимается одной командой через Docker Compose.

## 1. Быстрый запуск (на своём компьютере или сервере)

Нужен только [Docker](https://docs.docker.com/get-docker/) с Docker Compose.

```bash
cp .env.example .env        # затем откройте .env и впишите пароль базы и JWT_SECRET
docker compose up -d --build
```

Сайт откроется на `http://localhost:8080` (порт меняется переменной `WEB_PORT`).
Первый запуск собирает образы и применяет миграции базы автоматически (несколько минут).

Проверка:

```bash
docker compose ps                      # все три сервиса должны быть healthy / running
curl http://localhost:8080/graphql -H "Content-Type: application/json" -d '{"query":"{ hello }"}'
```

### Что запускается

| Сервис     | Что делает                                         | Данные                  |
|------------|----------------------------------------------------|-------------------------|
| `db`       | PostgreSQL 16                                      | том `pgdata`            |
| `backend`  | API (NestJS). При старте применяет миграции        | том `uploads` (фото)    |
| `frontend` | сервер Next.js: рисует страницы на сервере (SEO), данные берёт у backend по внутренней сети | нет |
| `caddy`    | единственный вход снаружи: `/graphql`, `/uploads`, `/socket.io`, `/ai`, `/payments` отправляет в backend, остальное в Next.js; на домене сам получает HTTPS | тома `caddy_data`, `caddy_config` (сертификаты) |

API наружу напрямую не публикуется: всё идёт через Caddy (один адрес, без CORS-проблем). Настройки Caddy: `deploy/Caddyfile`.

## 2. Обязательные настройки (`.env`)

| Переменная          | Зачем                                                                                   |
|---------------------|-----------------------------------------------------------------------------------------|
| `POSTGRES_PASSWORD` | Пароль базы. Длинный случайный.                                                         |
| `JWT_SECRET`        | Секрет подписи токенов входа. Длинный случайный (`openssl rand -hex 48`). Смена разлогинит всех. Без него backend не запустится. |
| `WEB_PORT`          | HTTP-порт сайта на машине (по умолчанию 8080). На сервере с доменом: `80`.               |
| `HTTPS_PORT`        | HTTPS-порт (по умолчанию 8443). На сервере с доменом: `443`.                              |
| `SITE_ADDRESS`      | Адрес для Caddy. `:80` (по умолчанию) — обычный HTTP. На сервере: `azavto.az, www.azavto.az` — тогда Caddy сам выпускает сертификат. |
| `VITE_PUBLIC_APP_URL` | Публичный адрес сайта (имя переменной осталось прежним). Вшивается в сборку фронтенда и задаёт ссылки на вход и действия аккаунта. По умолчанию `https://autobaz.az`. |
| `CORS_ORIGIN`       | Нужен, только если API вызывается с другого адреса, чем сайт.                           |
| `AI_ENABLED`        | `true`, чтобы включить описание объявления и умный поиск. Без ключа AI всё равно выключен, и сайт прячет эти элементы. |
| `ANTHROPIC_API_KEY` | Ключ Anthropic. Только на сервере, никогда во фронтенде.                                |
| `AI_MODEL_DESCRIPTION` | Модель черновика описания. По умолчанию `claude-sonnet-5-5`.                         |
| `AI_MODEL_SEARCH`   | Модель разбора поискового запроса. По умолчанию `claude-haiku-5-5`.                      |
| `AI_TIMEOUT_MS`     | Таймаут запроса к модели, мс. По умолчанию `20000`.                                      |
| `AI_RATE_LIMIT_DESCRIPTION` | Сколько генераций описания может сделать один пользователь за окно. По умолчанию `20`. |
| `AI_RATE_LIMIT_DESCRIPTION_WINDOW_SEC` | Длина этого окна, секунды. По умолчанию `3600`.                       |
| `AI_RATE_LIMIT_SEARCH` | Сколько разборов поиска можно сделать с одного IP за окно. По умолчанию `30`.        |
| `AI_RATE_LIMIT_SEARCH_WINDOW_SEC` | Длина этого окна, секунды. По умолчанию `3600`.                            |
| `AI_SEARCH_CACHE_TTL_MS` | Сколько миллисекунд помнить разбор одного и того же запроса. По умолчанию `60000`. |
| `AI_MODEL_CHAT`     | Модель чата-помощника для текстовых сообщений и поиска по каталогу. По умолчанию дешёвая `claude-haiku-5-5`. |
| `AI_MODEL_CHAT_VISION` | Модель для сообщений с фото (распознать машину, деталь, значок). По умолчанию `claude-sonnet-5-5`. |
| `AI_CHAT_EFFORT`    | Глубина размышлений чата: `low`, `medium` или `high`. По умолчанию `low`.                 |
| `AI_CHAT_TIMEOUT_MS` | Общий таймаут одного ответа чата, мс. По умолчанию `45000`.                              |
| `AI_RATE_LIMIT_CHAT` | Сколько сообщений в чат можно отправить с одного IP за окно. По умолчанию `40`.         |
| `AI_RATE_LIMIT_CHAT_WINDOW_SEC` | Длина этого окна, секунды. По умолчанию `3600`.                              |
| `AI_RATE_LIMIT_CHAT_IMAGE` | Сколько фото в чат можно отправить с одного IP за окно. По умолчанию `15`. Фото не сохраняются. |
| `AI_RATE_LIMIT_CHAT_IMAGE_WINDOW_SEC` | Длина этого окна, секунды. По умолчанию `3600`.                    |
| `AI_DAILY_LIMIT_PER_IP` | Дневной лимит одного посетителя (IP) в «единицах»: текст = 1, фото = `AI_CHAT_IMAGE_WEIGHT`. Общий для чата, умного поиска и описаний. По умолчанию `60`. День считается по Баку. |
| `AI_CHAT_IMAGE_WEIGHT` | Сколько единиц стоит одно сообщение с фото. По умолчанию `5`.                         |
| `AI_DAILY_LIMIT_GLOBAL` | Сколько единиц может потратить весь сайт за день. По умолчанию `3000`.                |
| `AI_DAILY_BUDGET_USD` | Сколько долларов (по прайсу Anthropic, оценка по токенам) весь сайт может потратить за день. По умолчанию `5`. Когда этот лимит или `AI_DAILY_LIMIT_GLOBAL` исчерпан, весь AI сам выключается до полуночи по Баку: чат показывает дружелюбное сообщение, умный поиск и черновик описания прячутся. |
| `AI_CHAT_CACHE_TTL_SEC` | Сколько секунд помнить ответ на одинаковый первый вопрос (например, примеры в чате). По умолчанию `600`. |
| `AI_CATALOG_CACHE_TTL_SEC` | Сколько секунд помнить результат одинакового поиска по каталогу. По умолчанию `120`. |
| `PUBLIC_WEB_URL`    | **Обязательно на сервере.** Публичный адрес сайта, например `https://azavto.az`. Из него строятся ссылки возврата после оплаты, а на сайте: canonical, hreflang, превью ссылок и `sitemap.xml`. Читается при запуске, пересобирать не нужно. |
| `PAYMENT_MOCK_SECRET` | **Обязательно на сервере.** Секрет подписи обратных вызовов платёжной заглушки. Длинный случайный (`openssl rand -hex 32`). Без него действует известный всем `dev-mock-secret`. |
| `TRUSTED_PROXY_HOPS` | Сколько прокси стоит перед backend. По умолчанию 1 (Caddy из `docker-compose.yml`). Если перед ним ещё облачный балансировщик, поставьте 2 и добавьте его адреса в `trusted_proxies` в `deploy/Caddyfile`, иначе вместо IP посетителя считается IP балансировщика. |
| `PROMOTIONS_SCHEDULER` | `off` отключает фоновые часы продвижения (завершение размещений, поднятия). Нужно только если запущено несколько копий backend: тогда оставьте часы на одной, иначе поднятие сработает дважды. |

Каждый запрос к модели пишется в лог строкой `AI usage feature=… model=… in=… out=… cost=$… today=$…`, а итоги за день хранятся в таблице `AiUsageDay`.
Пустые поиски помощника (только фильтры, без IP и текста чата) копятся в таблице `AiSearchMiss`.
Посмотреть и то и другое: `npm run ai:report` в папке `backend` (или GraphQL-запросы `aiUsage` и `aiSearchMisses` под админом).
Ответ чата идёт потоком (`POST /ai/chat/stream`, NDJSON). Caddy передаёт его без буфера (`flush_interval -1`). Если перед сервером стоит ещё и nginx, сервер сам шлёт `X-Accel-Buffering: no`; другие прокси не должны буферизовать этот путь.

Файл `.env` с настоящими секретами **нельзя** коммитить (он в `.gitignore`).

## 3. Выход в интернет (домен и HTTPS)

HTTPS делает Caddy из `docker-compose.yml`, отдельно ничего ставить не нужно.

1. В DNS у регистратора создайте записи `A` (и `AAAA`, если есть IPv6) для `azavto.az` и `www` на адрес сервера.
2. В `.env` на сервере:

   ```
   SITE_ADDRESS=azavto.az, www.azavto.az
   WEB_PORT=80
   HTTPS_PORT=443
   PUBLIC_WEB_URL=https://azavto.az
   VITE_PUBLIC_APP_URL=https://azavto.az
   ```

3. `docker compose up -d --build`. Caddy сам выпустит и будет продлевать сертификат Let's Encrypt (порты 80 и 443 должны быть открыты).

`TRUSTED_PROXY_HOPS` оставьте `1`: перед backend стоит только Caddy.

Смена адреса в `VITE_PUBLIC_APP_URL` требует пересобрать образ фронтенда (`docker compose up -d --build`): он вшивается при сборке. `PUBLIC_WEB_URL` и `SITE_ADDRESS` читаются при запуске, хватает `docker compose up -d`.

Если не закрывать HTTPS, пароли и токены будут идти по сети открытым текстом.

## SEO после запуска

- Проверьте `https://azavto.az/robots.txt` и `https://azavto.az/sitemap.xml` (индекс; части лежат в `/sitemaps/…`).
- Добавьте сайт в [Google Search Console](https://search.google.com/search-console) и [Bing Webmaster Tools](https://www.bing.com/webmasters), подтвердите владение (DNS-запись TXT) и отправьте `https://azavto.az/sitemap.xml`.
- Проверьте пару объявлений в [Rich Results Test](https://search.google.com/test/rich-results) и превью ссылок в WhatsApp или Telegram.

## 4. Первый администратор (модерация)

Роль администратора выдаётся только командой на сервере, через API её получить нельзя:

```bash
docker compose exec backend npm run admin:grant -- someone@example.com
# снять роль:
docker compose exec backend npm run admin:grant -- someone@example.com --revoke
```

Аккаунт должен уже существовать (зарегистрируйтесь на сайте). После выдачи роли войдите заново:
в меню кабинета появится раздел «Модерация».

## 5. Запуск без Docker (для разработки)

Нужны Node.js 24 и PostgreSQL, запущенный на `localhost:5432`.

```bash
createdb -U postgres autobaz                      # один раз
cp backend/.env.example backend/.env             # проверьте DATABASE_URL и JWT_SECRET
cd backend && npm ci && npx prisma migrate deploy && npx prisma generate
npm run start:dev                                # API на http://localhost:4000

cd frontend && npm ci && npm run dev             # сайт на http://localhost:5173
```

Проверка API: `curl http://localhost:4000/health`.

Имя базы по умолчанию везде `autobaz` (и в Docker, и в `backend/.env.example`). Если у вас уже есть локальная база
с другим именем, например `avtobaz`, просто оставьте её в своём `backend/.env`: переименовывать ничего не нужно.

Тесты сами создают и чистят отдельную базу и не трогают рабочую:

```bash
cd backend && npx jest
```

## 6. Обновление версии

```bash
git pull
docker compose up -d --build     # пересоберёт образы; миграции применятся при старте backend
```

## 7. Резервные копии (важно)

Данные живут в двух томах: `pgdata` (база) и `uploads` (фото объявлений). Теряются они только если удалить тома
(`docker compose down -v` — **не запускайте**, это стирает всё).

```bash
# дамп базы
docker compose exec -T db pg_dump -U autobaz autobaz > backup-$(date +%F).sql

# восстановление в пустую базу
cat backup-2026-01-01.sql | docker compose exec -T db psql -U autobaz autobaz

# фото
docker run --rm -v autobaz_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads-$(date +%F).tgz -C /data .
```

Делайте копии по расписанию (cron) и храните их вне сервера.

## 8. Логи и диагностика

```bash
docker compose logs -f backend        # логи API
docker compose logs -f frontend       # логи сервера Next.js
docker compose logs -f caddy          # логи входа (Caddy)
curl http://localhost:8080/graphql ... # см. выше
```

Состояние API и базы: внутри сети доступен `GET /health` (`{"status":"ok","database":"up"}`),
его же использует Docker для healthcheck.

## 9. Что пока не готово для боевого запуска

- **Оплата.** Платёжный провайдер пока заглушка (`MockPaymentProvider`). Реальный эквайер подключается заменой одной реализации.
- **Почта.** Уведомления продавцам об обращениях по email не отправляются (отложено).
- **Хранение фото.** Фото лежат на диске сервера (том `uploads`). Для нескольких серверов или большого объёма
  нужно вынести в S3-подобное хранилище.
- **Ограничение попыток входа** хранится в памяти процесса: при нескольких копиях backend счётчики не общие
  (нужен Redis).
- **Мониторинг и алерты** не настроены (минимум: внешний uptime-монитор на сайт).
- **Автоматические бэкапы** нужно настроить самостоятельно (см. раздел 7).
