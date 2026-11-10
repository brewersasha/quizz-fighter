#!/usr/bin/env bash
# Pull the latest code from GitHub, rebuild and restart (run as root on the server).
#   bash /opt/quizz-fighter/deploy/update.sh
set -euo pipefail
cd /opt/quizz-fighter
git pull --ff-only
npm ci
npm run build
chown -R quizz:quizz /opt/quizz-fighter
# Pick up changes to the service or proxy config too.
cp deploy/quizz-fighter.service /etc/systemd/system/quizz-fighter.service
cp deploy/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl restart quizz-fighter
systemctl reload caddy
systemctl --no-pager --lines=3 status quizz-fighter
