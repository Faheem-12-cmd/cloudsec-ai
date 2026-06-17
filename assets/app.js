// ============================================================
// Render the hero terminal stream (first ~10 events, looping label)
// ============================================================
function renderHeroTerminal() {
  const el = document.getElementById("hero-terminal");
  const sample = EVENTS.slice(0, 14);
  el.innerHTML = sample.map(e => {
    const userShort = e.user.split("/").pop();
    return `
      <div class="term-line">
        <span class="t-time">${e.time}</span>
        <span class="t-tag ${e.label}">${e.label}</span>
        <span class="t-msg">${e.eventName} <span class="dim">— ${userShort} · ${e.region}</span></span>
      </div>`;
  }).join("");
}

// ============================================================
// Architecture flow nodes
// ============================================================
const ARCH_NODES = [
  { name: "CloudTrail", role: "Captures API events & user activity" },
  { name: "Kinesis", role: "Streams logs in real time" },
  { name: "S3", role: "Stores historical logs for training" },
  { name: "SageMaker", role: "Runs the anomaly detection models" },
  { name: "Lambda", role: "Processes results, triggers remediation" },
  { name: "IAM", role: "Enforces policy, disables compromised users" },
  { name: "SNS / CloudWatch", role: "Alerts and visualizes everything" },
];

function renderArchFlow() {
  const el = document.getElementById("arch-flow");
  el.innerHTML = ARCH_NODES.map((n, i) => {
    const arrow = i < ARCH_NODES.length - 1 ? `<div class="arch-arrow">→</div>` : "";
    return `
      <div class="arch-node">
        <div class="icon-bar"></div>
        <div class="name">${n.name}</div>
        <div class="role">${n.role}</div>
      </div>${arrow}`;
  }).join("");
}

// ============================================================
// Metrics grid
// ============================================================
function renderMetrics() {
  const el = document.getElementById("metrics-grid");
  el.innerHTML = `
    <div class="metric-card">
      <div class="label">Total Events</div>
      <div class="value">${STATS.total}</div>
      <div class="compare">${STATS.actualAnomalies} confirmed anomalies</div>
    </div>
    <div class="metric-card">
      <div class="label">Anomalies Caught</div>
      <div class="value" style="color:var(--ai)">${STATS.aiCaught}/${STATS.actualAnomalies}</div>
      <div class="compare">AI <span class="ai-num">${STATS.aiCaught}</span> vs Rule <span class="rule-num">${STATS.ruleCaught}</span></div>
    </div>
    <div class="metric-card">
      <div class="label">Detection Recall</div>
      <div class="value" style="color:var(--ai)">${STATS.aiRecall}%</div>
      <div class="compare">Rule engine: <span class="rule-num">${STATS.ruleRecall}%</span></div>
    </div>
    <div class="metric-card">
      <div class="label">False Positives</div>
      <div class="value">${STATS.aiFalsePositives}</div>
      <div class="compare">AI <span class="ai-num">${STATS.aiFalsePositives}</span> vs Rule <span class="rule-num">${STATS.ruleFalsePositives}</span></div>
    </div>
  `;

  document.getElementById("ai-caught-pill").textContent = `${STATS.aiCaught} / ${STATS.actualAnomalies} caught`;
  document.getElementById("rule-caught-pill").textContent = `${STATS.ruleCaught} / ${STATS.actualAnomalies} caught`;
}

// ============================================================
// Split lists (AI engine / Rule engine)
// ============================================================
function verdictTagHtml(verdict, label) {
  if (verdict === "anomaly") return `<span class="row-verdict v-anomaly">Anomaly</span>`;
  if (label === "anomaly" && verdict === "normal") return `<span class="row-verdict v-miss">Missed</span>`;
  return `<span class="row-verdict v-normal">Normal</span>`;
}

function renderSplitLists() {
  const aiEl = document.getElementById("ai-list");
  const ruleEl = document.getElementById("rule-list");

  aiEl.innerHTML = EVENTS.map(e => `
    <div class="split-row" data-id="${e.id}" tabindex="0" role="button" aria-label="View details for ${e.id}">
      <div class="row-top">
        <span class="row-id">${e.id}</span>
        ${verdictTagHtml(e.aiVerdict, e.label)}
      </div>
      <div class="row-event">${e.eventName}</div>
      <div class="row-meta">${e.time} · score ${e.aiScore.toFixed(2)}</div>
    </div>`).join("");

  ruleEl.innerHTML = EVENTS.map(e => `
    <div class="split-row" data-id="${e.id}" tabindex="0" role="button" aria-label="View details for ${e.id}">
      <div class="row-top">
        <span class="row-id">${e.id}</span>
        ${verdictTagHtml(e.ruleVerdict, e.label)}
      </div>
      <div class="row-event">${e.eventName}</div>
      <div class="row-meta">${e.time}</div>
    </div>`).join("");

  document.querySelectorAll(".split-row").forEach(row => {
    row.addEventListener("click", () => showDetail(row.dataset.id));
    row.addEventListener("keydown", ev => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); showDetail(row.dataset.id); }
    });
  });
}

// ============================================================
// Detail panel
// ============================================================
function showDetail(id) {
  const e = EVENTS.find(ev => ev.id === id);
  if (!e) return;

  document.querySelectorAll(".split-row").forEach(r => {
    r.classList.toggle("active", r.dataset.id === id);
  });

  const panel = document.getElementById("detail-panel");
  panel.classList.add("show");

  document.getElementById("d-id").textContent = e.id;
  document.getElementById("d-user").textContent = e.user.split("/").pop();
  document.getElementById("d-ip").textContent = `${e.sourceIp} · ${e.region}`;
  document.getElementById("d-event").textContent = e.eventName;
  document.getElementById("d-service").textContent = e.service;
  document.getElementById("d-time").textContent = e.time;

  const aiBar = document.getElementById("d-ai-bar");
  aiBar.style.width = `${Math.round(e.aiScore * 100)}%`;
  aiBar.style.background = e.aiVerdict === "anomaly" ? "var(--critical)" : "var(--ai)";
  document.getElementById("d-ai-verdict").innerHTML = `${e.aiVerdict === "anomaly" ? "⚠ Anomaly" : "✓ Normal"} <span style="color:var(--text-dim)">· score ${e.aiScore.toFixed(2)}</span>`;
  document.getElementById("d-ai-verdict").style.color = e.aiVerdict === "anomaly" ? "var(--critical)" : "var(--normal)";

  const ruleBar = document.getElementById("d-rule-bar");
  ruleBar.style.width = e.ruleVerdict === "anomaly" ? "100%" : "15%";
  ruleBar.style.background = e.ruleVerdict === "anomaly" ? "var(--critical)" : "var(--rule)";
  document.getElementById("d-rule-verdict").innerHTML = e.ruleVerdict === "anomaly" ? "⚠ Anomaly (rule triggered)" : "✓ No rule triggered";
  document.getElementById("d-rule-verdict").style.color = e.ruleVerdict === "anomaly" ? "var(--critical)" : "var(--normal)";

  document.getElementById("d-narrative").textContent = e.detail;

  const remEl = document.getElementById("d-remediation");
  if (e.remediation) {
    remEl.style.display = "inline-flex";
    remEl.textContent = `⚡ Auto-remediation: ${e.remediation}`;
  } else {
    remEl.style.display = "none";
  }

  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ============================================================
// Comparison bars
// ============================================================
function renderBars() {
  document.getElementById("bar-ai-recall").style.width = `${STATS.aiRecall}%`;
  document.getElementById("val-ai-recall").textContent = `${STATS.aiRecall}%`;
  document.getElementById("bar-rule-recall").style.width = `${STATS.ruleRecall}%`;
  document.getElementById("val-rule-recall").textContent = `${STATS.ruleRecall}%`;

  const maxFp = Math.max(STATS.aiFalsePositives, STATS.ruleFalsePositives, 1);
  document.getElementById("bar-ai-fp").style.width = `${(STATS.aiFalsePositives / maxFp) * 100}%`;
  document.getElementById("val-ai-fp").textContent = STATS.aiFalsePositives;
  document.getElementById("bar-rule-fp").style.width = `${(STATS.ruleFalsePositives / maxFp) * 100}%`;
  document.getElementById("val-rule-fp").textContent = STATS.ruleFalsePositives;
}

// ============================================================
// Remediation pipeline steps
// ============================================================
const PIPELINE_STEPS = [
  { name: "Event captured", detail: "User performs a suspicious API call; CloudTrail logs the event with full request context." },
  { name: "Streamed for analysis", detail: "Kinesis delivers the event to both S3 (for storage) and the Lambda processing path simultaneously." },
  { name: "Anomaly scoring", detail: "The SageMaker endpoint runs Isolation Forest, Autoencoder, and LSTM scoring and returns a composite confidence value.", branch: true },
  { name: "Threshold check", detail: "Lambda compares the composite score against the remediation threshold. Below threshold, the event is logged and ignored." },
  { name: "Auto-remediation fires", detail: "Above threshold: disable the IAM user, revoke access keys, or attach a restrictive deny policy — matched to the specific anomaly type.", branch: true },
  { name: "Alert published", detail: "SNS sends a notification and CloudWatch logs the action for the dashboard." },
];

function renderPipeline() {
  const el = document.getElementById("pipeline-steps");
  el.innerHTML = PIPELINE_STEPS.map((s, i) => `
    <div class="pl-step ${s.branch ? "branch" : ""}">
      <div class="pl-num">STEP ${String(i + 1).padStart(2, "0")}</div>
      <div>
        <div class="pl-name">${s.name}</div>
        <div class="pl-detail">${s.detail}</div>
      </div>
    </div>`).join("");
}

// ============================================================
// Tools tags
// ============================================================
const TOOLS = [
  "AWS CloudTrail", "Amazon Kinesis", "Amazon S3", "Amazon SageMaker",
  "AWS Lambda", "AWS IAM", "Amazon SNS", "Amazon CloudWatch",
  "Python", "Boto3", "Scikit-learn", "TensorFlow / Keras", "Pandas", "NumPy",
];

function renderTools() {
  document.getElementById("tool-tags").innerHTML = TOOLS.map(t => `<span class="tool-tag">${t}</span>`).join("");
}

// ============================================================
// Weekly plan
// ============================================================
const WEEKS = [
  { num: 1, title: "Project Setup & AWS Fundamentals", deliverable: "AWS environment ready" },
  { num: 2, title: "CloudTrail Deep Dive", deliverable: "CloudTrail logging active" },
  { num: 3, title: "Kinesis Streaming", deliverable: "Real-time log streaming" },
  { num: 4, title: "Data Preprocessing", deliverable: "Feature dataset in S3" },
  { num: 5, title: "SIEM Fundamentals", deliverable: "Working rule engine" },
  { num: 6, title: "ML Basics for Security", deliverable: "Trained baseline model" },
  { num: 7, title: "Deep Learning Models", deliverable: "Advanced models trained" },
  { num: 8, title: "SageMaker Integration", deliverable: "Production endpoint ready" },
  { num: 9, title: "Lambda Development", deliverable: "Lambda functions deployed" },
  { num: 10, title: "SOAR Automation", deliverable: "Automated response active" },
  { num: 11, title: "CloudWatch Dashboards", deliverable: "Live dashboard" },
  { num: 12, title: "AI vs SIEM Comparison", deliverable: "Comparison report" },
  { num: 13, title: "Testing & Tuning", deliverable: "Tuned production system" },
  { num: 14, title: "Documentation & Demo", deliverable: "All deliverables complete" },
];

function renderWeeks() {
  document.getElementById("week-grid").innerHTML = WEEKS.map(w => `
    <div class="week-card">
      <div class="wk-num">WEEK ${w.num}</div>
      <div class="wk-title">${w.title}</div>
      <div class="wk-deliverable">→ ${w.deliverable}</div>
    </div>`).join("");
}

// ============================================================
// Init
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  renderHeroTerminal();
  renderArchFlow();
  renderMetrics();
  renderSplitLists();
  renderBars();
  renderPipeline();
  renderTools();
  renderWeeks();

  // Open the first real disagreement by default so the panel isn't empty on load
  showDetail("EVT-10233");
});
