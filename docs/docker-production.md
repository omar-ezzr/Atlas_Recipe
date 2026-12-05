# Docker Production Deployment

The base `docker-compose.yml` is configured for local development. For production, use Docker Compose 2.24.4 or newer with `docker-compose.production.yml` and a dedicated Compose project name (`-p recepie-prod`) so production volumes remain isolated.

## 1. Required Untracked Environment Files

Create three local, git-ignored files relative to the repository root from the tracked `.example` templates (never commit real secret values):

1. **`sqlserver.production.env`** (from `sqlserver.production.env.example`) — SQL Server 2022 container credentials:
   - `ACCEPT_EULA=Y`
   - `MSSQL_PID=Express`
   - `MSSQL_SA_PASSWORD=<strong-password>`
2. **`API/.env.production`** (from `.env.example`) — ASP.NET Core runtime configuration:
   - `Jwt__Key` (at least 32 UTF-8 bytes), `Jwt__Issuer`, `Jwt__Audience`
   - **Indexed CORS array format:** `Cors__AllowedOrigins__0=https://your-domain.com` (and `Cors__AllowedOrigins__1=...` for additional origins; ASP.NET Core binds `string[]` via indexed keys, not comma-separated lists)
   - `AllowedHosts=your-domain.com`
   - `PublicAppOrigin=https://your-domain.com` (must be `https://` without a path; required for social link previews)
   - `Database__AutoMigrate=false`, `CuisineOperatorSeed__Enabled=false`, `AdminSeed__Enabled=false`
   - `ReverseProxy__KnownNetworks__0=172.16.0.0/12` (or the exact CIDR of `recepie-prod-net` so Kestrel trusts forwarded headers from the Nginx container)
3. **`.env.production`** (from `.env.example`) — Docker Compose variable interpolation file passed via `--env-file .env.production`:
   - `DOCKER_CONNECTION_STRING` pointing to `Server=sqlserver,1433;Database=FoodRecipeDb;User Id=sa;Password=<strong-password>;TrustServerCertificate=True;Encrypt=True;` (overrides `ConnectionStrings__DefaultConnection` in `docker-compose.yml`)
   - `Redis__Enabled=true` (when deploying with `--profile redis`; defaults to `false` if omitted)
   - `ConnectionStrings__Redis=redis:6379,abortConnect=false,connectTimeout=1000,asyncTimeout=1000,syncTimeout=1000,connectRetry=0`
   - `Redis__InstanceName=recepie:production:foodrecipedb:v1:`

## 2. Validate & Start the Production Stack

```sh
docker compose -p recepie-prod --profile redis --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml config --quiet
docker compose -p recepie-prod --profile redis --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml up -d --build
```

In production:
- `recepie-prod-sqlserver`, `recepie-prod-redis`, and `recepie-prod-api` publish **no** host ports (`ports: !reset []`), keeping database, cache (`internal: true` network), and Kestrel strictly internal.
- Only `recepie-prod-frontend` (Nginx) publishes `8081:80` on the host for your edge TLS reverse proxy.

## 3. Explicit EF Core Migrations & Seeding Policy

Automatic migrations and development seeders (`DbSeeder.SeedAsync`, `SeedCuisineOperatorsAsync`, `RecipeSeeder`) are disabled and gated off in `Production`. Apply EF Core migrations explicitly as a controlled deployment step before routing traffic to a new release:

```sh
ASPNETCORE_ENVIRONMENT=Production \
ConnectionStrings__DefaultConnection="<target-production-sqlserver-connection-string>" \
dotnet ef database update --project Infrastructure --startup-project API
```

Verify `/health/live` and `/health/ready` return `200 Healthy` after migrations complete. Provision the initial administrator account through a separately controlled operational process.

## 4. Edge TLS Reverse Proxy & `nginx.conf`

`Dockerfile.frontend` mounts `nginx.conf` at `/etc/nginx/conf.d/default.conf`:
- Preserves an incoming `X-Forwarded-Proto` (`https` / `http`) from your upstream TLS terminator (Caddy, Traefik, host Nginx, Cloudflare, or cloud LB) and falls back to `$scheme` when absent.
- Routes `/api/*`, `/images/*`, `/health/live`, and `/health/ready` to `http://api:8080`, and rewrites social crawler requests on `/recipes/{guid}` to `/api/recipe-preview/{guid}` while serving Angular SPA deep links to browsers.

Configure your upstream edge TLS reverse proxy with:
- HTTPS termination on port `443` forwarding to `http://127.0.0.1:8081` with `X-Forwarded-For` and `X-Forwarded-Proto: https`.
- **`client_max_body_size 8m`** (matching `nginx.conf` and `[RequestSizeLimit(8 * 1024 * 1024)]` on `POST /api/recipes/{id}/media`).
- `ReverseProxy__KnownNetworks__0` (or `ReverseProxy__KnownProxies__0`) set in `API/.env.production` to the Docker bridge CIDR of `recepie-prod-net` so Kestrel accurately resolves client IPs for rate limiting and emits `Strict-Transport-Security` (`HSTS`).

## 5. Redis Caching & Outage Behavior

Redis uses environment-isolated prefixes (`recepie:production:foodrecipedb:v1:`). Catalog reads (`/api/categories`, `/api/cuisines`, `/api/cuisines/{id}/regions`) fall back to SQL Server automatically if Redis is unreachable: `RedisCacheService` opens a 10-second circuit breaker on connection/timeout/socket errors and probes recovery with a single request after cooldown. Neither `/health/live` nor `/health/ready` fails during a Redis outage.

## 6. Persistent Volumes, UID Ownership & Backups

Production state lives in three named Docker volumes (prefixed by your `-p <project>` name, e.g. `recepie-prod_*`):

- **`recepie-sql-data-v3`** (`/var/opt/mssql` in `recepie-prod-sqlserver`) — SQL Server database files.
- **`recepie-recipe-media`** (`/var/lib/recepie/media/recipes` in `recepie-prod-api`) — Uploaded recipe photos.
- **`recepie-data-protection`** (`/var/lib/recepie/dataprotection` in `recepie-prod-api`) — ASP.NET Core Data Protection key ring.

The API container runs as non-root `$APP_UID` (`1654`). Existing volumes created by older root-running images should have ownership updated (`chown -R 1654:1654`) rather than being recreated. Note that the Data Protection key ring is persisted unencrypted at rest by default; restrict host volume access and use encrypted storage.

### Backup Procedure

Take coordinated backups of SQL Server, recipe media, and Data Protection keys from the same release point:

```sh
# 1. SQL Server full database backup inside recepie-prod-sqlserver
docker exec recepie-prod-sqlserver sh -c '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -Q "BACKUP DATABASE [FoodRecipeDb] TO DISK = N'\''/var/opt/mssql/backup/FoodRecipeDb.bak'\'' WITH INIT, COMPRESSION;"'
docker cp recepie-prod-sqlserver:/var/opt/mssql/backup/FoodRecipeDb.bak ./backups/FoodRecipeDb-$(date +%F).bak

# 2. Recipe media volume archive
docker run --rm -v recepie-prod_recepie-recipe-media:/data:ro -v "$(pwd)/backups":/backup alpine \
  tar czf "/backup/recipe-media-$(date +%F).tar.gz" -C /data .

# 3. DataProtection key ring archive
docker run --rm -v recepie-prod_recepie-data-protection:/data:ro -v "$(pwd)/backups":/backup alpine \
  tar czf "/backup/dataprotection-$(date +%F).tar.gz" -C /data .
```

### Restore Procedure

1. Stop `recepie-prod-frontend` and `recepie-prod-api` to halt writes.
2. Restore `FoodRecipeDb.bak` into `recepie-prod-sqlserver` (`RESTORE DATABASE [FoodRecipeDb] FROM DISK = ... WITH REPLACE`).
3. Extract the matching `recipe-media-*.tar.gz` and `dataprotection-*.tar.gz` archives into their respective volumes and ensure `1654:1654` ownership (`chown -R 1654:1654 /data`).
4. Start `recepie-prod-api` and `recepie-prod-frontend`, then verify `/health/live`, `/health/ready`, and media reachability.
