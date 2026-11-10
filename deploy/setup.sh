#!/usr/bin/env bash
# One-time server setup for Quizz Fighter on a fresh Ubuntu 24.04 (run as root).
#   bash setup.sh
# Safe to run again: every step checks what is already done.
set -euo pipefail

APP_DIR=/opt/quizz-fighter
REPO=git@github.com:brewersasha/quizz-fighter.git
DOMAIN=quizzfighter.space

echo "== 1/7 Swap (2 GB) — keeps the build from running out of memory on a 1 GB machine"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== 2/7 System packages"
apt-get update
apt-get -y upgrade
apt-get install -y git curl ufw debian-keyring debian-archive-keyring apt-transport-https gnupg

echo "== 3/7 Node.js 24"
if ! node --version 2>/dev/null | grep -q '^v24'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
node --version

echo "== 4/7 Caddy (HTTPS)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

echo "== 5/7 Firewall: only SSH and web"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "== 6/7 App user, code and build"
id quizz >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/quizz --shell /usr/sbin/nologin quizz
if [ ! -d "$APP_DIR/.git" ]; then
  # The repo is private: clone with the deploy key added to GitHub (see DEPLOY.md).
  git clone "$REPO" "$APP_DIR"
fi
# root runs git in a folder owned by the app user
git config --global --add safe.directory "$APP_DIR"
cd "$APP_DIR"
if [ ! -f .env.local ]; then
  read -rsp "Пароль для входу на сайт: " PASSWORD; echo
  cat > .env.local <<EOF
QUIZ_PASSWORD=$PASSWORD
PUBLIC_URL=https://$DOMAIN
HOST=127.0.0.1
PORT=5199
EOF
  chmod 640 .env.local
fi
npm ci
npm run build
chown -R quizz:quizz "$APP_DIR"

echo "== 7/7 Services"
cp deploy/quizz-fighter.service /etc/systemd/system/quizz-fighter.service
cp deploy/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable --now quizz-fighter
systemctl restart quizz-fighter
systemctl reload caddy || systemctl restart caddy

sleep 2
systemctl --no-pager --lines=5 status quizz-fighter || true
echo
echo "Готово. Відкрийте https://$DOMAIN (перший раз сертифікат може отримуватися до хвилини)."
