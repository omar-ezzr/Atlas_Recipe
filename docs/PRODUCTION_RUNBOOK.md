# Production Runbook

## Architecture

Recepie deploys as four coordinated components (either via Docker Compose using `docker-compose.yml` + `docker-compose.production.yml` or on managed host infrastructure):

- **Angular + Nginx Frontend (`recepie-prod-frontend`):** Static SPA bundle served by Nginx (`Dockerfile.frontend` mounting `nginx.conf` at `/etc/nginx/conf.d/default.conf`), proxying API, media, health, and social crawler Open Graph requests.
- **ASP.NET Core .NET 10 API (`recepie-prod-api`):** Published from `API/API.csproj` and run as non-root UID `1654`.
- **SQL Server 2022 (`recepie-prod-sqlserver`):** Persistent relational store (`recepie-sql-data-v3` volume or external managed SQL Server).
- **Redis 7.4 (`recepie-prod-redis`, `--profile redis`):** Internal distributed catalog cache (`recepie-cache-net`, `internal: true`) protected by an application-level 10-second circuit breaker so Redis outages degrade cleanly to SQL Server.

Production traffic uses this same-origin routing contract behind an edge TLS reverse proxy:

```text
https://your-domain.com/              -> Angular static SPA (with crawler rewrite on /recipes/{guid})
https://your-domain.com/api/*         -> ASP.NET Core API (client_max_body_size 8m)
https://your-domain.com/images/*      -> ASP.NET Core static & persistent media files
https://your-domain.com/health/live   -> ASP.NET Core liveness endpoint
https://your-domain.com/health/ready  -> ASP.NET Core readiness endpoint (includes SQL Server check)
```

TLS terminates at the upstream edge reverse proxy (Caddy, Traefik, host Nginx, Cloudflare, or cloud load balancer) forwarding to `recepie-prod-frontend` (`127.0.0.1:8081`). `nginx.conf` preserves an incoming `X-Forwarded-Proto` (`https` / `http`) and falls back to `$scheme` when absent.

## Required Software

- Docker Engine & Docker Compose v2.24.4+ (for container deployments).
- .NET 10 SDK and `dotnet-ef` (`10.x`) on the controlled build/migration host or CI runner.
- Node.js 22+ for standalone Angular builds (`Dockerfile.frontend` uses `node:22-alpine`).

## Required Production Configuration & Environment Files

Production **never** auto-loads `.env` via `DotNetEnv`. For Docker Compose deployments, create three local git-ignored files from `.env.example` and `sqlserver.production.env.example` (never commit real credentials):

1. **`sqlserver.production.env`** — `ACCEPT_EULA=Y`, `MSSQL_PID=Express`, `MSSQL_SA_PASSWORD=CHANGE_ME_STRONG_SA_PASSWORD`.
2. **`.env.production`** (passed via `--env-file .env.production`) — `DOCKER_CONNECTION_STRING` (must target `Server=sqlserver,1433;...`), `Redis__Enabled`, `ConnectionStrings__Redis`, and `Redis__InstanceName`.
3. **`API/.env.production`** — ASP.NET Core double-underscore environment variables:

```env
ASPNETCORE_ENVIRONMENT=Production
ConnectionStrings__DefaultConnection=Server=sqlserver,1433;Database=FoodRecipeDb;User Id=sa;Password=CHANGE_ME_STRONG_SA_PASSWORD;TrustServerCertificate=True;Encrypt=True;

Jwt__Key=CHANGE_ME_TO_A_SECURE_RANDOM_VALUE_AT_LEAST_32_BYTES
Jwt__Issuer=Recepie.Api
Jwt__Audience=Recepie.Web
Jwt__AccessTokenMinutes=5
Jwt__RefreshTokenDays=7

# Indexed array format required by ASP.NET Core configuration binding (do NOT use comma-separated strings)
Cors__AllowedOrigins__0=https://your-domain.com
# Cors__AllowedOrigins__1=https://www.your-domain.com

AllowedHosts=your-domain.com
PublicAppOrigin=https://your-domain.com

Database__AutoMigrate=false
CuisineOperatorSeed__Enabled=false
AdminSeed__Enabled=false

RecipeMedia__StoragePath=/var/lib/recepie/media/recipes
RecipeMedia__PublicPath=/images/recipes
DataProtection__KeyPath=/var/lib/recepie/dataprotection

Redis__Enabled=true
ConnectionStrings__Redis=redis:6379,abortConnect=false,connectTimeout=1000,asyncTimeout=1000,syncTimeout=1000,connectRetry=0
Redis__InstanceName=recepie:production:foodrecipedb:v1:
Redis__CircuitBreaker__Enabled=true
Redis__CircuitBreaker__BreakDurationSeconds=10

# Trust the controlled Docker bridge CIDR (or specific reverse proxy IP) for X-Forwarded-For & X-Forwarded-Proto
ReverseProxy__KnownNetworks__0=172.16.0.0/12
# ReverseProxy__KnownProxies__0=127.0.0.1
```

### Edge TLS & Reverse Proxy Requirements

- Configure the upstream TLS terminator on port `443` with **`client_max_body_size 8m`** so multipart photo uploads (`POST /api/recipes/{id}/media`, 8 MB request limit / 5 MB per photo) are not rejected before reaching Nginx/Kestrel.
- Forward `X-Forwarded-For` and `X-Forwarded-Proto: https` from the edge TLS proxy to `recepie-prod-frontend:8081`.
- Configure `ReverseProxy__KnownNetworks__0` (to the Docker bridge subnet CIDR of `recepie-prod-net`) or `ReverseProxy__KnownProxies__0` so Kestrel's `ForwardedHeadersMiddleware` resolves real client IPs for auth rate limiting (`login`: 5/min, `register`: 3/10min, `refresh`/`logout`: 15/min) and emits `Strict-Transport-Security` (`HSTS`) on HTTPS requests. Do not set wildcard proxy trust.
- `PublicAppOrigin` must be an `https://` origin without path, query, or credentials; `GET /api/recipe-preview/{id}` returns `503` in Production if `PublicAppOrigin` is missing or `http://`.

The API fails fast at startup if `DefaultConnection`, `Jwt:Key` (>= 32 bytes), `Jwt:Issuer`, `Jwt:Audience`, or `Cors:AllowedOrigins` are missing.

## Build Artifacts (Standalone / Non-Docker)

Backend:

```bash
dotnet restore
dotnet publish API/API.csproj -c Release
```

Frontend:

```bash
cd app
npm ci
npm run build
```

Deploy Angular browser assets from `app/dist/app/browser` and API publish output from `API/bin/Release/net10.0/publish`.

### Generic Linux systemd Service Shape (Placeholders Only)

```ini
[Unit]
Description=Recepie API
After=network.target

[Service]
WorkingDirectory=/opt/recepie/api
ExecStart=/usr/bin/dotnet /opt/recepie/api/API.dll
Restart=always
RestartSec=5
User=recepie
Environment=ASPNETCORE_ENVIRONMENT=Production
Environment=ASPNETCORE_URLS=http://127.0.0.1:5130
EnvironmentFile=/etc/recepie/api.env

[Install]
WantedBy=multi-user.target
```

## Recipe Media & Data Protection Storage

- **Media (`recepie-recipe-media` -> `/var/lib/recepie/media/recipes`):** Galleries accept 1–9 photos per recipe (JPEG, PNG, WebP, max 5 MB per photo, max 8 MB per upload request). Served publicly at `/images/recipes`.
- **Data Protection (`recepie-data-protection` -> `/var/lib/recepie/dataprotection`):** Persists the ASP.NET Core key ring across container restarts. Keys are not encrypted at rest by default; restrict host directory permissions (`0750`, UID `1654` in Docker) and use encrypted host storage.
- Local filesystem media storage targets a single API instance unless backed by shared storage mounted at the same path across instances.

## Release Sequence (Docker Compose Production)

1. Back up SQL Server (`recepie-sql-data-v3`), recipe media (`recepie-recipe-media`), and Data Protection keys (`recepie-data-protection`).
2. Check out the verified release tag/commit.
3. Validate the merged Compose configuration:

   ```bash
   docker compose -p recepie-prod --profile redis --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml config --quiet
   ```

4. Build and start the stack:

   ```bash
   docker compose -p recepie-prod --profile redis --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml up -d --build
   ```

5. Inspect and apply EF Core migrations explicitly (`Database__AutoMigrate=false` and all development seeders are locked off in Production):

   ```bash
   ASPNETCORE_ENVIRONMENT=Production \
   ConnectionStrings__DefaultConnection="<production-sqlserver-connection-string>" \
   dotnet ef migrations list --project Infrastructure --startup-project API

   ASPNETCORE_ENVIRONMENT=Production \
   ConnectionStrings__DefaultConnection="<production-sqlserver-connection-string>" \
   dotnet ef database update --project Infrastructure --startup-project API
   ```

6. Verify `/health/live` and `/health/ready` return `200 Healthy`.
7. Run the production smoke script through the public origin (or local Nginx port `8081`):

   ```bash
   sh scripts/production-smoke.sh https://your-domain.com
   ```

## Health Checks & Smoke Test Scope

- `/health/live` confirms the API process is responsive without querying SQL Server or Redis.
- `/health/ready` verifies database connectivity (`AppDbContext` check); Redis outages do not fail readiness.
- `scripts/production-smoke.sh` verifies `/`, `/health/live`, `/health/ready`, and `/api/categories`.
- Follow with post-deploy checks for registration approval (`202 Accepted`), login & refresh-token rotation, role authorization (`403` for non-admins on admin endpoints), social crawlers (`/recipes/{guid}` Open Graph HTML), and media persistence across container restart.

## Backup and Restore (Docker Volumes)

A complete coordinated backup captures all three stateful volumes from the same release point:

1. **SQL Server (`recepie-sql-data-v3`):**
   ```bash
   docker exec recepie-prod-sqlserver sh -c '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -Q "BACKUP DATABASE [FoodRecipeDb] TO DISK = N'\''/var/opt/mssql/backup/FoodRecipeDb.bak'\'' WITH INIT, COMPRESSION;"'
   docker cp recepie-prod-sqlserver:/var/opt/mssql/backup/FoodRecipeDb.bak ./backups/FoodRecipeDb-$(date +%F).bak
   ```
2. **Recipe Media (`recepie-recipe-media`):**
   ```bash
   docker run --rm -v recepie-prod_recepie-recipe-media:/data:ro -v "$(pwd)/backups":/backup alpine \
     tar czf "/backup/recipe-media-$(date +%F).tar.gz" -C /data .
   ```
3. **DataProtection Keys (`recepie-data-protection`):**
   ```bash
   docker run --rm -v recepie-prod_recepie-data-protection:/data:ro -v "$(pwd)/backups":/backup alpine \
     tar czf "/backup/dataprotection-$(date +%F).tar.gz" -C /data .
   ```

Restore steps:

1. Stop `recepie-prod-frontend` and `recepie-prod-api` to halt writes.
2. Verify matching SQL, media, and DataProtection backup archives.
3. Copy and restore `FoodRecipeDb.bak` into `recepie-prod-sqlserver` (`RESTORE DATABASE [FoodRecipeDb] FROM DISK = ... WITH REPLACE`).
4. Extract `recipe-media-*.tar.gz` and `dataprotection-*.tar.gz` into `recepie-prod_recepie-recipe-media` and `recepie-prod_recepie-data-protection`, ensuring ownership is `1654:1654`.
5. Start `recepie-prod-api` and `recepie-prod-frontend`, verify `/health/ready`, and run `scripts/production-smoke.sh`.

## Rollback

Application-only rollback can redeploy the prior container image digest/tag. Database rollback requires migration compatibility review — never run `Down()` migrations blindly against production data. If schema changes are incompatible, restore the coordinated pre-deployment SQL backup together with the matching `recepie-recipe-media` and `recepie-data-protection` backups.

## Known Deployment Risks

- Frontend auth tokens are stored in `localStorage` (while refresh tokens are SHA-256 hashed at rest in SQL Server); mitigate XSS strictly via CSP/encoding and evaluate `HttpOnly` cookie refresh tokens in a future pass.
- Local filesystem media storage requires shared mounted storage before horizontally scaling multiple API containers.
- Host-level TLS certificate renewal, off-host encrypted backup retention, and centralized log/metric alerting must be provided by the target hosting environment.
