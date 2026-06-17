require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const Datastore = require("nedb-promises");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Database ────────────────────────────────────────────────────────────────
const db = {
  events: Datastore.create({ filename: "./data/events.db", autoload: true }),
  contacts: Datastore.create({ filename: "./data/contacts.db", autoload: true }),
  sessions: Datastore.create({ filename: "./data/sessions.db", autoload: true }),
};

// Index for faster queries
db.events.ensureIndex({ fieldName: "timestamp" });
db.events.ensureIndex({ fieldName: "label" });

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com", "fonts.gstatic.com"],
        fontSrc: ["'self'", "fonts.gstatic.com"],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "*" }));
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: "Too many requests, please slow down." },
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: "Too many contact submissions, please try again later." },
});

app.use("/api", apiLimiter);

// ─── Event generator (realistic CloudTrail-style) ────────────────────────────
const USERS = [
  "j.alvarez", "r.chen", "svc-deploy-bot", "m.okafor",
  "k.petrova", "lambda-exec-role", "t.nguyen", "contractor-temp-22",
];
const SERVICES = ["S3", "IAM", "EC2", "Lambda", "SecretsManager", "CloudTrail", "RDS"];
const EVENTS_NORMAL = [
  "GetObject", "DescribeInstances", "InvokeFunction", "PutObject",
  "DescribeSecurityGroups", "ListBuckets", "ConsoleLogin",
];
const EVENTS_SUSPICIOUS = [
  "AttachUserPolicy", "CreateAccessKey", "GetSecretValue",
  "DeleteBucket", "PutBucketPolicy", "ListObjects", "AccessDenied:DeleteBucket",
];
const REGIONS = ["us-east-1", "us-west-2", "eu-west-1", "ap-southeast-1"];
const RARE_REGIONS = ["ap-northeast-3", "sa-east-1", "af-south-1"];

function randomIp(internal = true) {
  if (internal) return `10.20.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 254) + 1}`;
  return `${Math.floor(Math.random() * 200) + 50}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 254) + 1}`;
}

function generateEvent(forceAnomaly = false) {
  const isAnomaly = forceAnomaly || Math.random() < 0.28;
  const user = USERS[Math.floor(Math.random() * USERS.length)];
  const useRareRegion = isAnomaly && Math.random() < 0.4;
  const region = useRareRegion
    ? RARE_REGIONS[Math.floor(Math.random() * RARE_REGIONS.length)]
    : REGIONS[Math.floor(Math.random() * REGIONS.length)];
  const eventName = isAnomaly
    ? EVENTS_SUSPICIOUS[Math.floor(Math.random() * EVENTS_SUSPICIOUS.length)]
    : EVENTS_NORMAL[Math.floor(Math.random() * EVENTS_NORMAL.length)];
  const service = SERVICES[Math.floor(Math.random() * SERVICES.length)];
  const aiScore = isAnomaly ? 0.55 + Math.random() * 0.44 : Math.random() * 0.3;
  const aiVerdict = aiScore > 0.55 ? "anomaly" : "normal";
  const ruleVerdict =
    isAnomaly && Math.random() < 0.35 ? "anomaly" :
    !isAnomaly && Math.random() < 0.12 ? "anomaly" : "normal";

  return {
    id: `EVT-${Math.floor(10000 + Math.random() * 90000)}`,
    timestamp: new Date().toISOString(),
    time: new Date().toLocaleTimeString("en-US", { hour12: false }),
    user: `arn:aws:iam::482910334:user/${user}`,
    userShort: user,
    region,
    sourceIp: randomIp(!isAnomaly),
    eventName,
    service,
    label: isAnomaly ? "anomaly" : "normal",
    aiScore: Math.round(aiScore * 100) / 100,
    aiVerdict,
    ruleVerdict,
    remediation: isAnomaly && aiVerdict === "anomaly"
      ? ["Disable IAM user immediately", "Revoke access keys", "Send SNS alert", "Attach deny policy"][Math.floor(Math.random() * 4)]
      : null,
    live: true,
  };
}

// ─── Seed live events on start ────────────────────────────────────────────────
async function seedInitialEvents() {
  const count = await db.events.count({});
  if (count === 0) {
    const seed = Array.from({ length: 20 }, () => generateEvent(false));
    for (const e of seed) await db.events.insert(e);
    console.log("Seeded 20 initial live events.");
  }
}

// Generate a new live event every 8 seconds
let liveClients = [];
setInterval(async () => {
  const event = generateEvent();
  await db.events.insert(event);
  // Keep last 500 events only
  const all = await db.events.find({}).sort({ timestamp: 1 });
  if (all.length > 500) {
    const toDelete = all.slice(0, all.length - 500);
    for (const e of toDelete) await db.events.remove({ _id: e._id });
  }
  // Push to SSE clients
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  liveClients = liveClients.filter((res) => {
    try { res.write(payload); return true; } catch { return false; }
  });
}, 8000);

// ─── API Routes ───────────────────────────────────────────────────────────────

// GET /api/events — paginated event log
app.get("/api/events", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const filter = req.query.filter; // "anomaly" | "normal" | undefined
    const query = filter ? { label: filter } : {};
    const total = await db.events.count(query);
    const events = await db.events
      .find(query)
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    res.json({ events, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

// GET /api/events/stream — Server-Sent Events for live feed
app.get("/api/events/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  res.write(`: connected\n\n`);
  liveClients.push(res);
  req.on("close", () => {
    liveClients = liveClients.filter((c) => c !== res);
  });
});

// GET /api/stats — dashboard metrics
app.get("/api/stats", async (req, res) => {
  try {
    const total = await db.events.count({});
    const anomalies = await db.events.count({ label: "anomaly" });
    const aiCaught = await db.events.count({ label: "anomaly", aiVerdict: "anomaly" });
    const ruleCaught = await db.events.count({ label: "anomaly", ruleVerdict: "anomaly" });
    const aiFP = await db.events.count({ label: "normal", aiVerdict: "anomaly" });
    const ruleFP = await db.events.count({ label: "normal", ruleVerdict: "anomaly" });
    const lastHour = new Date(Date.now() - 3600000).toISOString();
    const recentAnomalies = await db.events.count({ label: "anomaly", timestamp: { $gt: lastHour } });

    res.json({
      total,
      anomalies,
      normals: total - anomalies,
      aiCaught,
      ruleCaught,
      aiRecall: anomalies ? Math.round((aiCaught / anomalies) * 100) : 0,
      ruleRecall: anomalies ? Math.round((ruleCaught / anomalies) * 100) : 0,
      aiFalsePositives: aiFP,
      ruleFalsePositives: ruleFP,
      recentAnomalies,
      liveConnections: liveClients.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Stats error" });
  }
});

// POST /api/events/simulate — manually trigger a simulated event
app.post("/api/events/simulate", async (req, res) => {
  try {
    const { type } = req.body; // "anomaly" | "normal" | undefined (random)
    const event = generateEvent(type === "anomaly");
    if (type === "normal") event.label = "normal";
    await db.events.insert(event);
    const payload = `data: ${JSON.stringify(event)}\n\n`;
    liveClients.forEach((c) => { try { c.write(payload); } catch {} });
    res.json({ success: true, event });
  } catch (err) {
    res.status(500).json({ error: "Simulation error" });
  }
});

// POST /api/contact — contact / inquiry form
app.post("/api/contact", contactLimiter, async (req, res) => {
  try {
    const { name, email, company, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: "name, email, and message are required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Invalid email address." });
    }
    const record = {
      id: uuidv4(),
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 200),
      company: (company || "").trim().slice(0, 200),
      message: message.trim().slice(0, 2000),
      ip: req.ip,
      createdAt: new Date().toISOString(),
    };
    await db.contacts.insert(record);
    // Optional: send email via SMTP if configured
    if (process.env.SMTP_HOST) {
      try {
        const nodemailer = require("nodemailer");
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT) || 587,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || "noreply@cloudsec-ai.dev",
          to: process.env.CONTACT_EMAIL || process.env.SMTP_USER,
          subject: `[CloudSec AI] Inquiry from ${name}`,
          text: `Name: ${name}\nEmail: ${email}\nCompany: ${company || "N/A"}\n\n${message}`,
        });
      } catch (emailErr) {
        console.warn("Email send failed (contact still saved):", emailErr.message);
      }
    }
    res.json({ success: true, id: record.id });
  } catch (err) {
    res.status(500).json({ error: "Could not save contact." });
  }
});

// GET /api/health — uptime check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime(), ts: new Date().toISOString() });
});

// ─── Serve index.html for all non-API routes ──────────────────────────────────
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ─── Start ────────────────────────────────────────────────────────────────────
const { mkdirSync } = require("fs");
mkdirSync("./data", { recursive: true });

seedInitialEvents().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🛡  CloudSec AI backend running → http://localhost:${PORT}`);
    console.log(`   API:    http://localhost:${PORT}/api/events`);
    console.log(`   Stats:  http://localhost:${PORT}/api/stats`);
    console.log(`   Stream: http://localhost:${PORT}/api/events/stream\n`);
  });
});
