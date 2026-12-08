# Deploy Peacock Beach Hotel on Hostinger KVM 2

Lightweight production layout for this repository. No Docker.

| Piece | Where it runs | Why |
|---|---|---|
| Ubuntu 22.04, Nginx, Node.js 22, the Next.js app | KVM 2 (`189.31.39.60` in the current panel) | App only. Listens on localhost. |
| MongoDB | MongoDB Atlas replica set | Dining, staff, and content writes use transactions. A lone MongoDB process cannot do that. Atlas also keeps backups off the 8 GB VPS. |
| Images | Existing Cloudinary cloud | Already required by `CLOUDINARY_*`. |

KVM 2 in the panel is Ubuntu 22.04 with 100 GB disk. Keep the app, Nginx, and a 2 GB swap file on the VM. Do not install MongoDB, Docker, or a desktop.

The public site only receives what is on the Git remote. Commit and push the release you want before the server clone.

Production `APP_URL` must be `https://…` before `pnpm build`. Canonical URLs, sitemap, and Open Graph tags are taken from that value at build time.

## 0. What you need before SSH

1. The domain’s DNS under your control.
2. A MongoDB Atlas project (the host in `.env.production.example` is `cluster0.wlaneur.mongodb.net`).
3. Cloudinary cloud name, API key, and API secret. The app uses one cloud. `PEACOCK_ENV=production` stores uploads under `peacock/prod/`.
4. The Git remote URL for this repo, and permission to add a read-only deploy key.
5. Your Mac terminal. The Hostinger browser console is only the recovery path if SSH is locked out.

Replace `YOUR_DOMAIN` below with the real hostname, for example `peacockbeachhotel.com`. Use the apex, or `www`, and stay consistent. `APP_URL` must be that exact origin.

## 1. DNS

At the domain registrar, before requesting a certificate:

| Type | Name | Value |
|---|---|---|
| A | `@` | `189.31.39.60` |
| A | `www` | `189.31.39.60` |

Wait until `dig +short YOUR_DOMAIN` returns that address. Certbot fails while the name still points elsewhere.

Leave the Hostinger panel firewall off until the VM firewall below is working. The panel currently shows 0 firewall rules. If you enable the panel firewall, allow TCP 22, 80, and 443 first or you will cut off SSH.

## 2. Lock down SSH from your Mac

On your Mac, create a key used only for this server:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/peacock_kvm -C "peacock-kvm"
```

In hPanel, open the VPS, set the root password with **Reset password**, then copy your public key into the server. From the Mac:

```bash
ssh-copy-id -i ~/.ssh/peacock_kvm.pub root@189.31.39.60
ssh -i ~/.ssh/peacock_kvm root@189.31.39.60
```

Keep that root session open. Prove a second terminal can log in with the key before you disable passwords.

Optional Mac SSH config (`~/.ssh/config`):

```
Host peacock
  HostName 189.31.39.60
  User peacock
  IdentityFile ~/.ssh/peacock_kvm
  IdentitiesOnly yes
```

`User peacock` works after step 3.

## 3. First root session: updates, user, firewall

Run as root.

```bash
apt update && apt upgrade -y
apt install -y ufw fail2ban unattended-upgrades ca-certificates curl git build-essential python3
timedatectl set-timezone Asia/Colombo
```

Create the account that owns the app. It has sudo. Day-to-day SSH uses this user, not root.

```bash
adduser --disabled-password --gecos "" peacock
usermod -aG sudo peacock
install -d -m 700 -o peacock -g peacock /home/peacock/.ssh
cp /root/.ssh/authorized_keys /home/peacock/.ssh/authorized_keys
chown peacock:peacock /home/peacock/.ssh/authorized_keys
chmod 600 /home/peacock/.ssh/authorized_keys
```

Open a second terminal and confirm `ssh -i ~/.ssh/peacock_kvm peacock@189.31.39.60` works. Then, still as root:

```bash
printf '%s\n' \
  'PermitRootLogin no' \
  'PasswordAuthentication no' \
  'KbdInteractiveAuthentication no' \
  'PubkeyAuthentication yes' \
  'ChallengeResponseAuthentication no' \
  > /etc/ssh/sshd_config.d/99-peacock.conf
sshd -t && systemctl reload ssh
```

If `sshd -t` fails, do not reload. On Ubuntu 22.04 the service name is `ssh`. The Hostinger web console still reaches the machine if this reload locks you out. Fix the config there and run `systemctl reload ssh` again.

Firewall. SSH first, then the web ports, then enable:

```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status
```

Fail2ban for SSH:

```bash
printf '%s\n' \
  '[sshd]' \
  'enabled = true' \
  'maxretry = 5' \
  'findtime = 10m' \
  'bantime = 1h' \
  > /etc/fail2ban/jail.d/sshd.local
systemctl enable --now fail2ban
```

Security updates:

```bash
dpkg-reconfigure -plow unattended-upgrades
```

Accept the default “Yes”.

Swap, so `next build` does not get killed when RAM is tight on 8 GB:

```bash
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Log out of root. Later steps use `peacock` and `sudo`.

## 4. Node.js 22 and pnpm

This repo pins `pnpm@10.18.2`. Next.js 16 needs Node 20.9 or newer. Use Node 22 LTS.

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
sudo corepack enable
sudo corepack prepare pnpm@10.18.2 --activate
pnpm -v
```

`node -v` should print v22.x. `pnpm -v` should print `10.18.2`.

## 5. Atlas, secrets, and the app user

In Atlas:

1. Database name `peacock_beach_prod`. The URI path and `MONGODB_DB` must both be that name. Index and admin seed scripts reject any other production name.
2. A database user that can read and write only `peacock_beach_prod`. No `atlasAdmin`.
3. Network access: `189.31.39.60/32` only. Do not allow `0.0.0.0/0`.
4. Copy the SRV URI. Encode any `@`, `:`, or `/` in the password.

On the server, secrets live outside the git tree:

```bash
sudo install -d -m 750 -o root -g peacock /etc/peacock
sudo touch /etc/peacock/production.env
sudo chown root:peacock /etc/peacock/production.env
sudo chmod 640 /etc/peacock/production.env
```

Generate the auth secret on the server and keep it only in that file:

```bash
openssl rand -base64 48
```

Edit the file with `sudoedit /etc/peacock/production.env`:

```bash
PEACOCK_ENV=production
NODE_ENV=production
APP_URL=https://YOUR_DOMAIN
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.wlaneur.mongodb.net/peacock_beach_prod?retryWrites=true&w=majority
MONGODB_DB=peacock_beach_prod
AUTH_SECRET=paste-the-openssl-value
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-key
CLOUDINARY_API_SECRET=your-secret
TRUSTED_PROXY_HOPS=1
BOOTSTRAP_ADMIN_EMAIL=owner@YOUR_DOMAIN
```

`TRUSTED_PROXY_HOPS=1` because Nginx is the one proxy in front of Node. Leave `MONGODB_URI_TEST` unset. After the owner account exists, delete the `BOOTSTRAP_ADMIN_EMAIL` line.

Check the file is not world-readable:

```bash
sudo stat -c '%a %U %G' /etc/peacock/production.env
```

Expected: `640 root peacock`.

## 6. Clone with a read-only deploy key

As `peacock`:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C "peacock-kvm-deploy"
cat ~/.ssh/github_deploy.pub
```

On GitHub or the git host, add that public key as a **read-only deploy key** on this repository. Then:

```bash
cat >> ~/.ssh/config <<'EOF'
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/github_deploy
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config
ssh-keyscan github.com >> ~/.ssh/known_hosts
```

Clone (replace the URL):

```bash
sudo install -d -m 755 -o peacock -g peacock /var/www
git clone git@github.com:YOUR_ORG/peacock_Beach_Hotel-test.git /var/www/peacock
cd /var/www/peacock
git checkout main
git rev-parse --short HEAD
```

Record that short hash. It is what is running.

## 7. Install, indexes, owner, build

From `/var/www/peacock` as `peacock`. The build needs devDependencies (TypeScript, Tailwind), so do not pass `--prod`.

```bash
cd /var/www/peacock
pnpm install --frozen-lockfile
set -a
source /etc/peacock/production.env
set +a
PEACOCK_ENV_FILE=/etc/peacock/production.env PEACOCK_ALLOW_PRODUCTION=1 pnpm db:indexes
```

Create the owner once. The script prints a one-time password. Store it in a password manager, then clear the terminal scrollback. Do not put it in the repo or in `/etc/peacock`.

```bash
PEACOCK_ENV_FILE=/etc/peacock/production.env PEACOCK_ALLOW_PRODUCTION=1 pnpm db:seed-admin
```

Build with production env loaded. `APP_URL` must already be the public `https` origin.

```bash
export NODE_OPTIONS=--max-old-space-size=2048
pnpm build
```

If the build is killed, confirm swap is on (`swapon --show`) and run `pnpm build` again.

## 8. systemd, localhost only

Node binds to `127.0.0.1:3000`. UFW does not allow port 3000. Nginx is the only public entry.

```bash
sudo tee /etc/systemd/system/peacock.service >/dev/null <<'EOF'
[Unit]
Description=Peacock Beach Hotel
After=network.target

[Service]
Type=simple
User=peacock
Group=peacock
WorkingDirectory=/var/www/peacock
EnvironmentFile=/etc/peacock/production.env
Environment=NODE_ENV=production
Environment=NODE_OPTIONS=--max-old-space-size=1024
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now peacock
sudo systemctl status peacock --no-pager
curl -fsS http://127.0.0.1:3000/api/health
curl -fsS http://127.0.0.1:3000/api/ready
```

`/api/health` returns `{"ok":true}` and does not touch the database. `/api/ready` returns `{"ok":true,"database":"up"}` only after a MongoDB ping.

## 9. Nginx and the certificate

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

```bash
sudo tee /etc/nginx/sites-available/peacock >/dev/null <<'EOF'
server_tokens off;
client_max_body_size 12m;

limit_req_zone $binary_remote_addr zone=peacock_login:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=peacock_api:10m rate=30r/s;

server {
    listen 80;
    listen [::]:80;
    server_name YOUR_DOMAIN www.YOUR_DOMAIN;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }

    location = /admin/login {
        limit_req zone=peacock_login burst=5 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/ {
        limit_req zone=peacock_api burst=60 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
```

Replace `YOUR_DOMAIN`, then:

```bash
sudo ln -sf /etc/nginx/sites-available/peacock /etc/nginx/sites-enabled/peacock
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d YOUR_DOMAIN -d www.YOUR_DOMAIN --redirect --agree-tos -m you@YOUR_DOMAIN
```

Certbot installs the certificate and the HTTP to HTTPS redirect. Renewal is already on a timer. Check it:

```bash
sudo systemctl status certbot.timer
sudo certbot renew --dry-run
```

Confirm from your Mac:

```bash
curl -fsS https://YOUR_DOMAIN/api/health
curl -fsS https://YOUR_DOMAIN/api/ready
```

## 10. Smoke checks

1. `https://YOUR_DOMAIN/en` and `/ru` render.
2. `https://YOUR_DOMAIN/admin/login` loads. Sign in with the owner email and the one-time password, then change that password in the admin account screen.
3. A private browser with no session: `curl -sI https://YOUR_DOMAIN/api/admin/rooms` contains `401`.
4. `https://YOUR_DOMAIN/sitemap.xml` and `/robots.txt` load. Robots disallows `/admin` and `/api`.
5. `sudo ss -tlnp | grep 3000` shows `127.0.0.1:3000` only, not `0.0.0.0:3000`.

Remove `BOOTSTRAP_ADMIN_EMAIL` from `/etc/peacock/production.env` after the owner exists, then `sudo systemctl restart peacock`.

## 11. Later releases

On your Mac, commit and push. On the server, as `peacock`:

```bash
cd /var/www/peacock
git fetch --prune
git checkout main
git pull --ff-only
pnpm install --frozen-lockfile
set -a && source /etc/peacock/production.env && set +a
export NODE_OPTIONS=--max-old-space-size=2048
pnpm build
sudo systemctl restart peacock
curl -fsS http://127.0.0.1:3000/api/ready
```

Run indexes only when a release adds indexes:

```bash
PEACOCK_ENV_FILE=/etc/peacock/production.env PEACOCK_ALLOW_PRODUCTION=1 pnpm db:indexes
```

Rollback is `git checkout` of the previous commit, `pnpm install --frozen-lockfile`, `pnpm build`, and `sudo systemctl restart peacock`. That does not undo database writes. Restore those from an Atlas snapshot.

## 12. Optional notification cron

Guest email and reminder jobs are not inside the web process. After you have set the notification secret the app expects, run the processor from cron as `peacock`:

```bash
crontab -e
```

```
*/5 * * * * cd /var/www/peacock && set -a && . /etc/peacock/production.env && set +a && /usr/bin/pnpm notifications:process >> /var/log/peacock-notifications.log 2>&1
# `notifications:process` POSTs to http://127.0.0.1:3000/api/admin/notifications/process — the peacock systemd service must be running.
15 * * * * cd /var/www/peacock && set -a && . /etc/peacock/production.env && set +a && /usr/bin/pnpm notifications:reminders >> /var/log/peacock-notifications.log 2>&1
```

Create the log once: `sudo touch /var/log/peacock-notifications.log && sudo chown peacock:peacock /var/log/peacock-notifications.log`.

Skip this cron until notification delivery is configured. The public site and admin do not depend on it to boot.

After deploy, optional media integrity checks on the server checkout (read-only):

```bash
pnpm media:verify-slots
pnpm media:verify-original-checksums
```

These compare the repo `public/` tree to committed manifest data; they do not modify assets.

## Security rules that match this app

- SSH keys only. Root login off. App user is `peacock`.
- Incoming ports are 22, 80, and 443. Node is not on a public port.
- Secrets stay in `/etc/peacock/production.env`. `.gitignore` already ignores every `.env*` file except the `*.example` templates.
- Atlas allows only this VPS address, and the database user is limited to `peacock_beach_prod`.
- One Nginx hop, so `TRUSTED_PROXY_HOPS=1`. A wrong value makes rate limits trust the client-supplied `X-Forwarded-For` header.
- `AUTH_SECRET` is unique, at least 32 characters, and not a placeholder. The app refuses to boot otherwise when `PEACOCK_ENV=production`.
- HSTS is sent by the app when `APP_URL` starts with `https://`.
- Do not switch the Content-Security-Policy header from report-only to enforcing until a nonce setup is tested. The app still needs inline scripts and styles.
- Do not seed demo data on this server. `pnpm db:seed-demo` is for development.
- Rotate the Cloudinary API secret and the Atlas password if they have appeared in a chat, a screenshot, or a shell history file.
