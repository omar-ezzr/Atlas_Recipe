# Docker deployment

The default Compose configuration is for local development. For production, use
Docker Compose 2.24.4 or newer and supply `sqlserver.production.env` and
`API/.env.production` using the existing example files as a starting point. Set
production credentials, JWT settings, connection string and allowed origins;
never commit these files. Use a separate Compose project and volumes for each
environment. The environment files are relative to the repository root.

```sh
docker compose -p recepie-prod -f docker-compose.yml -f docker-compose.production.yml config --quiet
docker compose -p recepie-prod -f docker-compose.yml -f docker-compose.production.yml up -d --build
```

The production override removes the SQL Server host port and disables automatic
migration. Apply EF Core migrations as an explicit deployment step before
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
