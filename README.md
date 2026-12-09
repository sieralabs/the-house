# The House

The House is a Next.js application for studying repeat-winner Solana wallets. The production shape is a standalone Node 20 service with a read-only snapshot volume.

## Local checks

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

The test suite uses only local fixtures. CI runs the same checks and never receives API secrets or calls CoinGecko, Solana RPC, or another live API.

## Local Docker run

```bash
cp .env.example .env
mkdir -p var/lib/the-house/snapshots
docker compose up --build
curl http://127.0.0.1:3000/api/health
```

`SNAPSHOT_PATH` points to `latest.json`. If the file is absent or invalid, the app serves the checked-in empty fixture. Runtime snapshots belong under `/var/lib/the-house/snapshots` and are not committed.

## SSH deployment

The examples below assume a Debian or Ubuntu VPS and a deploy user with access to `/opt/the-house`.

1. Install Node 20, create separate `the-house-web` and `the-house-refresh` service users plus a `the-house-data` group, and make both users members of that group. Create `/var/lib/the-house/snapshots` owned by `the-house-refresh:the-house-data` with mode `0750`, giving the web service group read/search access. Keep `/etc/the-house` owned by `root:root` (mode `0755`), and keep both environment files owned by `root:root` (mode `0600`); systemd reads them before switching to the distinct `User=` identities.
2. Copy the release to a new immutable directory such as `/opt/the-house/releases/<commit>`. Run `npm ci --omit=dev` only after the release has passed CI. Keep `/opt/the-house/current` as a symlink to the active release.
3. Copy `.env.example` to `/etc/the-house/the-house.env` for the snapshot writer, then run `sudo chown root:root /etc/the-house/the-house.env && sudo chmod 0600 /etc/the-house/the-house.env`. For the systemd units, keep `SNAPSHOT_DIR=/var/lib/the-house/snapshots`, `SNAPSHOT_LOCK_PATH=/run/lock/the-house-snapshot.lock`, and the published filename `latest.json`; put any operator-only API credential in this writer-only file. If a non-default snapshot directory is required, set the same `SNAPSHOT_DIR` in the writer environment and add a systemd drop-in granting the snapshot unit write access and the web unit read access to that exact directory; if a non-default filename is required, put only the matching `SNAPSHOT_PATH=/path/to/latest.json` in `/etc/the-house/the-house-web.env`. Keep that reader file `root:root` mode `0600` as well. Never give the web service writer credentials. Do not put secrets in Git, Docker image layers, or CI logs.
4. Install `deploy/the-house.service` into `/etc/systemd/system/`, then run `sudo systemctl daemon-reload`, `sudo systemctl enable --now the-house.service`, and `curl --fail http://127.0.0.1:3000/api/health`.
5. Put a reverse proxy and TLS termination in front of port 3000. Expose only the proxy port to the public network.

The Docker path is equivalent: build the image on the VPS or in a trusted image pipeline, set `THE_HOUSE_DATA_GID` to the group ID owning the host snapshot directory, mount that directory read-only, and start `docker compose up -d`. The container runs as UID 1001 with that group for read/search access and has no write access to the mounted snapshot directory.

## Snapshot job

Snapshot refresh is intentionally separate from PR CI. `scripts/snapshot-job.sh` is a manual/daily skeleton; start it through systemd with `sudo systemctl start the-house-snapshot.service` so `/etc/the-house/the-house.env` is loaded and the job runs as `the-house-refresh`, keeping the shared lock writable by the timer. It refuses to run until `SNAPSHOT_JOB_COMMAND` is configured, so it cannot fabricate data or make an accidental live API call. The configured command must write JSON to `SNAPSHOT_OUTPUT_PATH`.

For a daily systemd run:

```bash
sudo install -m 0755 scripts/snapshot-job.sh /usr/local/lib/the-house/snapshot-job.sh
sudo install -m 0644 deploy/the-house-snapshot.service /etc/systemd/system/
sudo install -m 0644 deploy/the-house-snapshot.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now the-house-snapshot.timer
systemctl list-timers the-house-snapshot.timer
```

The job uses `flock` to prevent overlap. It validates JSON, writes to a temporary file, and atomically renames it to `latest.json`. A failed command leaves the previous snapshot in place. Keep the previous snapshot until the new file has passed application health checks; delete it only after a successful deployment window.

## Rollback

For an application rollback, point `/opt/the-house/current` to the previous release and run `sudo systemctl restart the-house.service`. Verify that the process is active, request the root page with `curl --fail http://127.0.0.1:3000/`, and inspect `sudo journalctl -u the-house.service -n 100`; use `/api/health` only when the target release provides that endpoint.

For a snapshot rollback, stop both the timer and `the-house-snapshot.service`, wait for the service to stop, restore `latest.json.previous` to `latest.json` with an atomic `mv`, verify that the application is active and its root page responds with `curl --fail http://127.0.0.1:3000/`, and use `/api/health` only when the target release provides that endpoint; then start the timer again. Never edit `latest.json` in place while the service is running.

## CI and secrets policy

`.github/workflows/ci.yml` is limited to dependency installation, lint, typecheck, unit tests, and build. It has no secret context and must not be changed to call live APIs. Live snapshot refresh, if enabled later, must remain an operator-controlled workflow or VPS timer outside PR CI.
