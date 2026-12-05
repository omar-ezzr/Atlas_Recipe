# Docker deployment

The default Compose configuration is for local development. For production, use
Docker Compose 2.24.4 or newer and supply `sqlserver.production.env` and
`API/.env.production` using the existing example files as a starting point. Set
production credentials, JWT settings and allowed origins;
never commit these files. Use a separate Compose project and volumes for each
environment. The environment files are relative to the repository root.

Set `DOCKER_CONNECTION_STRING` in the shell or Compose's root `.env` file to
the appropriate SQL Server connection string for each environment. Its server
must be `sqlserver,1433` when using the Compose database. Compose explicitly
overrides `ConnectionStrings__DefaultConnection` from the API environment file;
if `DOCKER_CONNECTION_STRING` is missing, the API fails startup instead of
using the local `localhost,1433` connection. The database is published on host
port 1434 for local host access. Keep the root `.env` private.

```sh
docker compose -p recepie-prod -f docker-compose.yml -f docker-compose.production.yml config --quiet
docker compose -p recepie-prod -f docker-compose.yml -f docker-compose.production.yml up -d --build
```

Both Compose configurations disable automatic migration. The production override
also removes the SQL Server host port. Review and apply EF Core migrations as an explicit deployment step before
starting a new application version. The production startup policy does not run
the development seed. Provision the first administrator through a separately
controlled operational process.

The API runs as the .NET image's built-in app user (UID/GID 1654). Existing
media volumes created by an older root-running image may need their top-level
directory ownership changed to that user before upgrading. Do not delete or
recreate the volume. Ensure backups preserve both the media and Data Protection
volumes. The Data Protection key ring is persisted but is not encrypted at rest
by this configuration; restrict volume access and use encrypted host storage
or an appropriate key-encryption provider for production.

SQL Server and Nginx are pinned to verified image digests. Review and update
those digests as part of routine security patching.

Set `PublicAppOrigin=https://your-public-domain.example` in `API/.env.production` to the public HTTPS origin (without a path). Recipe link previews require this setting. Nginx routes recognized social crawlers to the API preview endpoint while serving Angular to browsers.

Redis uses distinct key prefixes for local development, Docker development,
testing, and production. When deploying another database against a shared
Redis instance, assign it a unique `Redis__InstanceName`. Old prefixes expire
naturally. Production Redis remains disabled by default.

Catalog reads fall back to SQL Server while the Redis circuit is open. The
default cooldown is 10 seconds and the next eligible request probes Redis.
Invalidation still attempts to delete the entry after a successful database
write. If deletion fails, the old value can be served after recovery until
its original expiration (30 minutes for categories, 5 minutes for cuisines
and regions). A write during an outage may still wait for an invalidation
timeout.
