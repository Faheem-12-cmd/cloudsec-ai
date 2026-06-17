# AI-Assisted Cloud Security Automation — Demo Site

A complete, static, interactive website demonstrating an AI-driven AWS threat
detection and auto-remediation system, benchmarked against a traditional
rule-based SIEM.

This is a **demo/portfolio site**: every event, score, and verdict on the
page is a realistic, hand-built dataset (`assets/data.js`) — not a live
connection to AWS. It's built this way so you can deploy it instantly,
for free, with no AWS account wired up to the website itself, while still
accurately representing the architecture and results of the real project
described in your project doc.

## What's on the site

- A live-feeling CloudTrail event terminal in the hero
- The full 8-service AWS architecture (CloudTrail → Kinesis → S3 →
  SageMaker → Lambda → IAM → SNS/CloudWatch)
- A side-by-side AI engine vs. rule-based SIEM comparison over 32 realistic
  events, with a click-through detail panel explaining *why* each engine
  scored each event the way it did
- Real computed metrics (recall, false positives) derived directly from
  the dataset, not hardcoded
- The SOAR auto-remediation pipeline, the algorithms used, the tool stack,
  and the full 14-week build plan from your project document

## Files

```
index.html          — the whole page structure
assets/style.css     — all styling (dark "ops console" theme)
assets/data.js        — the realistic event dataset + computed stats
assets/app.js          — renders everything and handles click interactions
```

No build step. No dependencies. No server required — it's plain HTML/CSS/JS.

## Deploy it live — GitHub Pages (free, ~2 minutes)

You said you already have GitHub, so this is the fastest path:

1. Create a new repository on GitHub (e.g. `cloud-security-ai-demo`).
2. Unzip this folder and push its contents to that repo:
   ```bash
   cd cloudsec-demo
   git init
   git add .
   git commit -m "Initial site"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/cloud-security-ai-demo.git
   git push -u origin main
   ```
3. On GitHub: go to **Settings → Pages**. Under "Build and deployment",
   set Source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
   Save.
4. Wait ~1 minute. Your site will be live at:
   `https://YOUR_USERNAME.github.io/cloud-security-ai-demo/`

That's it — no AWS hosting needed for the website itself.

## Optional — hosting on AWS instead

Since you mentioned you have AWS too, you can alternatively host this as a
static site on **S3 + CloudFront**, which is arguably more on-theme for a
cloud security project:

1. Create an S3 bucket, enable static website hosting, upload these files.
2. Set `index.html` as the index document.
3. (Optional but recommended) put a CloudFront distribution in front of the
   bucket for HTTPS and a CDN.
4. Make the bucket contents public via a bucket policy (read-only), or use
   CloudFront Origin Access Control if you want the bucket itself private.

GitHub Pages is simpler and free with zero config; S3/CloudFront is more
work but ties the deployment itself into the AWS skills the project
showcases.

## Customizing

- Edit `assets/data.js` to change any event, score, or verdict — the
  metrics, bars, and lists all recompute automatically from that file.
- Section copy lives directly in `index.html`.
- Colors/fonts are defined as CSS variables at the top of `assets/style.css`.

## Note on the real system vs. this demo

The actual project (per your document) requires live AWS services —
CloudTrail, Kinesis, SageMaker endpoints, Lambda, IAM — running in your AWS
account with real data flowing through them. That part can't be packaged
into a static website; it needs to be built and deployed in AWS directly
(the 14-week plan in this site walks through exactly that build). This site
is the **presentation layer**: the architecture explainer, comparison
report, and demo dashboard you'd show alongside the real implementation.
