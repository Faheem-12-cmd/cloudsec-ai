# CloudSec AI — Full-Stack Deployment Guide

## What's new vs the static demo

| Feature | Before | Now |
|---|---|---|
| Event data | Hardcoded in JS | Live SQLite database |
| Event feed | Static list | Real-time Server-Sent Events (new event every 8s) |
| Stats cards | Hardcoded numbers | Computed live from DB |
| Simulate button | None | POST /api/events/simulate |
| Contact form | None | POST /api/contact → DB (+ optional email) |
| Hosting | GitHub Pages (free) | Node.js server required |

---

## Option 1 — Railway (Recommended, Free tier available)

1. Push this folder to a GitHub repo
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Select your repo
4. Railway auto-detects Node.js and runs `npm start`
5. Add env vars in Railway dashboard (copy from `.env.example`)
6. Click **Deploy** → live in ~2 minutes at a `*.railway.app` URL

Cost: Free tier gives 500 hours/month (enough for a demo). $5/month for always-on.

---

## Option 2 — Render (Free tier, sleeps after inactivity)

1. Push to GitHub
2. https://render.com → New → Web Service → connect repo
3. Build command: `npm install`
4. Start command: `npm start`
5. Add env vars
6. Deploy → live at `*.onrender.com`

Note: Free tier sleeps after 15 min of inactivity (cold start ~30s).

---

## Option 3 — VPS (DigitalOcean / Linode / Hetzner)

```bash
# On your server (Ubuntu 22+)
git clone https://github.com/YOUR/REPO cloudsec
cd cloudsec
cp .env.example .env
# Edit .env with your settings
npm install --omit=dev

# Install PM2 for process management
npm install -g pm2
pm2 start server.js --name cloudsec-ai
pm2 startup && pm2 save

# Optional: Nginx reverse proxy
# sudo apt install nginx
# Point port 80/443 → localhost:3000
```

Hetzner CX11 (cheapest): €3.29/month, plenty for this.

---

## Option 4 — AWS (on-theme for a cloud security project)

Elastic Beanstalk (easiest):
```bash
npm install -g eb-cli
eb init
eb create cloudsec-ai-env
eb setenv PORT=3000 NODE_ENV=production
eb deploy
```

Or: EC2 t3.micro (free tier 12 months) + Nginx + PM2 — same as VPS above.

---

## Local development

```bash
cp .env.example .env
npm install
npm start
# Open http://localhost:3000
```

Hot reload (Node 18+):
```bash
npm run dev
```

---

## API reference

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/events | Paginated event log (`?page=1&limit=20&filter=anomaly`) |
| GET | /api/events/stream | SSE stream — subscribe for live events |
| POST | /api/events/simulate | Fire a new event (`{"type":"anomaly"\|"normal"}`) |
| GET | /api/stats | Live dashboard metrics |
| POST | /api/contact | Submit contact form |
| GET | /api/health | Uptime check |

---

## Optional: Custom domain + HTTPS

On Railway/Render: add a custom domain in their dashboard (they handle SSL automatically via Let's Encrypt).

On VPS:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

---

## Contact form emails (optional)

Set these in `.env` to receive an email on each form submission:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-char-app-password   # Gmail: Security → App Passwords
CONTACT_EMAIL=you@gmail.com
```

Form submissions are always saved to `data/contacts.db` regardless.
