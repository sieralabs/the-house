# Deployment proof

This document records the reproducible proof for the fixture-only VPS demo in this branch. It does not claim a public deployment. No live URL, screenshot, GIF, CoinGecko response, Solana RPC response, or secret is stored here.

## Build and local proof

Run from the repository root:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

Expected result: every command exits with status 0. CI repeats the same checks without credentials and without live network data.

## Container proof

```bash
cp .env.example .env
mkdir -p var/lib/the-house/snapshots
docker compose up -d --build
curl --fail http://127.0.0.1:3000/api/health
docker compose ps
docker compose down
```

The health response should have this shape:

```json
{
  "status": "ok",
  "service": "the-house",
  "snapshot": {
    "available": false,
    "generatedAt": null,
    "source": "fixture"
  }
}
```

The exact JSON formatting is not part of the API contract. `available: false` is expected because this branch serves the checked-in empty fixture.

## VPS SSH proof

On the VPS, record the release commit before starting the service:

```bash
git rev-parse HEAD
docker compose up -d --build
curl --fail http://127.0.0.1:3000/api/health
docker compose ps
```

Record the output in the release ticket or deployment log. Keep credentials out of the log. If a reverse proxy is configured, verify the same endpoint through the proxy only after TLS and access control are in place.

For systemd, use:

```bash
sudo systemctl enable --now the-house.service
sudo systemctl is-active --quiet the-house.service
curl --fail http://127.0.0.1:3011/api/health
sudo journalctl -u the-house.service -n 100 --no-pager
```

## Evidence placeholders

Replace these placeholders only after capturing evidence from the same deployed commit:

- Public demo URL: **not captured**
- Deployment commit: **not captured**
- Screenshot 1: **not captured**
- Screenshot 2: **not captured**
- GIF or demo video: **not captured**

Do not replace a placeholder with a guessed URL or an image from another build. The current UI only proves fixture provenance and service health.

## Rollback proof

Before an upgrade, keep the prior image or release directory. To verify a Docker rollback:

```bash
docker compose down
# restore the previous release or image tag
docker compose up -d
curl --fail http://127.0.0.1:3000/api/health
```

To verify a systemd rollback:

```bash
sudo ln -sfn /opt/the-house/releases/PREVIOUS_COMMIT /opt/the-house/current
sudo systemctl restart the-house.service
curl --fail http://127.0.0.1:3000/api/health
```

A rollback is successful when the service is active and the endpoint returns `status: "ok"`. Snapshot contents are not rolled back by these commands because the live snapshot pipeline is not wired into this branch.

## Known proof gaps

The branch has no live analytics snapshot, CoinGecko request record, Solana RPC record, wallet sign-in proof, public deployment, or matching screenshots. The next release must add those artifacts only after the corresponding product path is implemented and tested.
