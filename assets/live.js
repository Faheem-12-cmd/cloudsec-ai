// ============================================================
// LIVE BACKEND INTEGRATION
// Connects to the Express API for real-time events & stats
// ============================================================

const API = "";  // same origin; change to "https://your-domain.com" if hosted separately

// ─── Live Event Feed (Server-Sent Events) ───────────────────
let liveEventSource = null;
let liveEventLog = [];   // most recent live events, newest first

function startLiveFeed() {
  if (liveEventSource) return;
  liveEventSource = new EventSource(`${API}/api/events/stream`);

  liveEventSource.onmessage = (e) => {
    try {
      const event = JSON.parse(e.data);
      liveEventLog.unshift(event);
      if (liveEventLog.length > 100) liveEventLog = liveEventLog.slice(0, 100);
      appendTerminalLine(event);
      refreshLiveStats();
    } catch {}
  };

  liveEventSource.onerror = () => {
    // Reconnects automatically; show indicator
    const dot = document.querySelector(".dot");
    if (dot) dot.style.background = "#ef4444";
    setTimeout(() => { if (dot) dot.style.background = ""; }, 3000);
  };
}

function appendTerminalLine(event) {
  const el = document.getElementById("hero-terminal");
  if (!el) return;
  const line = document.createElement("div");
  line.className = "term-line live-line";
  line.innerHTML = `
    <span class="t-time">${event.time}</span>
    <span class="t-tag ${event.label}">${event.label}</span>
    <span class="t-msg">${event.eventName} <span class="dim">— ${event.userShort} · ${event.region}</span></span>
    <span class="t-live-badge">LIVE</span>`;
  el.prepend(line);
  // Keep terminal to last 30 lines
  while (el.children.length > 30) el.removeChild(el.lastChild);
}

// ─── Refresh stats from API ────────────────────────────────
async function refreshLiveStats() {
  try {
    const res = await fetch(`${API}/api/stats`);
    if (!res.ok) return;
    const stats = await res.json();
    updateStatCard("stat-accuracy",  stats.aiRecall + "%");
    updateStatCard("stat-fp",        stats.ruleRecall + "%");
    // Re-render metric cards with live numbers
    const grid = document.getElementById("metrics-grid");
    if (grid) {
      grid.innerHTML = `
        <div class="metric-card">
          <div class="label">Total Live Events</div>
          <div class="value">${stats.total}</div>
          <div class="compare">${stats.anomalies} confirmed anomalies</div>
        </div>
        <div class="metric-card">
          <div class="label">Anomalies Caught</div>
          <div class="value" style="color:var(--ai)">${stats.aiCaught}/${stats.anomalies}</div>
          <div class="compare">AI <span class="ai-num">${stats.aiCaught}</span> vs Rule <span class="rule-num">${stats.ruleCaught}</span></div>
        </div>
        <div class="metric-card">
          <div class="label">Detection Recall</div>
          <div class="value" style="color:var(--ai)">${stats.aiRecall}%</div>
          <div class="compare">Rule engine: <span class="rule-num">${stats.ruleRecall}%</span></div>
        </div>
        <div class="metric-card">
          <div class="label">False Positives</div>
          <div class="value">${stats.aiFalsePositives}</div>
          <div class="compare">AI <span class="ai-num">${stats.aiFalsePositives}</span> vs Rule <span class="rule-num">${stats.ruleFalsePositives}</span></div>
        </div>
        <div class="metric-card live-card">
          <div class="label">Last Hour Anomalies</div>
          <div class="value" style="color:var(--critical)">${stats.recentAnomalies}</div>
          <div class="compare"><span class="live-dot"></span> ${stats.liveConnections} live viewer${stats.liveConnections !== 1 ? "s" : ""}</div>
        </div>`;
    }
    // Update bar chart
    const barAiRecall = document.getElementById("bar-ai-recall");
    const barRuleRecall = document.getElementById("bar-rule-recall");
    if (barAiRecall) barAiRecall.style.width = stats.aiRecall + "%";
    if (barRuleRecall) barRuleRecall.style.width = stats.ruleRecall + "%";
    const valAi = document.getElementById("val-ai-recall");
    const valRule = document.getElementById("val-rule-recall");
    if (valAi) valAi.textContent = stats.aiRecall + "%";
    if (valRule) valRule.textContent = stats.ruleRecall + "%";
    const maxFP = Math.max(stats.aiFalsePositives, stats.ruleFalsePositives, 1);
    const barAiFP = document.getElementById("bar-ai-fp");
    const barRuleFP = document.getElementById("bar-rule-fp");
    if (barAiFP) barAiFP.style.width = (stats.aiFalsePositives / maxFP * 100) + "%";
    if (barRuleFP) barRuleFP.style.width = (stats.ruleFalsePositives / maxFP * 100) + "%";
    const valAiFP = document.getElementById("val-ai-fp");
    const valRuleFP = document.getElementById("val-rule-fp");
    if (valAiFP) valAiFP.textContent = stats.aiFalsePositives;
    if (valRuleFP) valRuleFP.textContent = stats.ruleFalsePositives;
  } catch {}
}

function updateStatCard(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ─── Live Event Log panel ─────────────────────────────────
async function loadLiveEventLog(page = 1, filter = "") {
  const panel = document.getElementById("live-log-panel");
  if (!panel) return;
  panel.innerHTML = `<div class="log-loading">Loading…</div>`;
  try {
    const url = `${API}/api/events?page=${page}&limit=20${filter ? "&filter=" + filter : ""}`;
    const res = await fetch(url);
    const data = await res.json();
    const rows = data.events.map(e => `
      <div class="log-row ${e.label}" data-id="${e.id}" tabindex="0" role="button">
        <span class="log-time">${e.time || new Date(e.timestamp).toLocaleTimeString("en-US",{hour12:false})}</span>
        <span class="log-badge ${e.label}">${e.label}</span>
        <span class="log-event">${e.eventName}</span>
        <span class="log-user">${e.userShort || e.user.split("/").pop()}</span>
        <span class="log-region">${e.region}</span>
        <span class="log-score">AI: ${e.aiScore}</span>
      </div>`).join("");
    const pager = `
      <div class="log-pager">
        ${page > 1 ? `<button onclick="loadLiveEventLog(${page-1},'${filter}')">← Prev</button>` : ""}
        <span>Page ${data.page} of ${data.pages} · ${data.total} events</span>
        ${page < data.pages ? `<button onclick="loadLiveEventLog(${page+1},'${filter}')">Next →</button>` : ""}
      </div>`;
    panel.innerHTML = rows + pager;
    panel.querySelectorAll(".log-row").forEach(r => {
      r.addEventListener("click", () => {
        const evt = data.events.find(e => e.id === r.dataset.id);
        if (evt) showLiveDetail(evt);
      });
    });
  } catch {
    panel.innerHTML = `<div class="log-error">Could not load events. Is the server running?</div>`;
  }
}

function showLiveDetail(e) {
  const panel = document.getElementById("detail-panel");
  if (!panel) return;
  panel.classList.add("show");
  document.getElementById("d-id").textContent = e.id;
  document.getElementById("d-user").textContent = e.userShort || e.user.split("/").pop();
  document.getElementById("d-ip").textContent = `${e.sourceIp} · ${e.region}`;
  document.getElementById("d-event").textContent = e.eventName;
  document.getElementById("d-service").textContent = e.service;
  document.getElementById("d-time").textContent = e.time || new Date(e.timestamp).toLocaleTimeString();
  const aiBar = document.getElementById("d-ai-bar");
  if (aiBar) { aiBar.style.width = `${Math.round(e.aiScore * 100)}%`; aiBar.style.background = e.aiVerdict === "anomaly" ? "var(--critical)" : "var(--ai)"; }
  const dAiV = document.getElementById("d-ai-verdict");
  if (dAiV) { dAiV.innerHTML = `${e.aiVerdict === "anomaly" ? "⚠ Anomaly" : "✓ Normal"} <span style="color:var(--text-dim)">· score ${e.aiScore}</span>`; dAiV.style.color = e.aiVerdict === "anomaly" ? "var(--critical)" : "var(--normal)"; }
  const ruleBar = document.getElementById("d-rule-bar");
  if (ruleBar) { ruleBar.style.width = e.ruleVerdict === "anomaly" ? "100%" : "15%"; ruleBar.style.background = e.ruleVerdict === "anomaly" ? "var(--critical)" : "var(--rule)"; }
  const dRuleV = document.getElementById("d-rule-verdict");
  if (dRuleV) { dRuleV.innerHTML = e.ruleVerdict === "anomaly" ? "⚠ Anomaly (rule triggered)" : "✓ No rule triggered"; dRuleV.style.color = e.ruleVerdict === "anomaly" ? "var(--critical)" : "var(--normal)"; }
  const narrative = document.getElementById("d-narrative");
  if (narrative) narrative.textContent = e.detail || `Live event: ${e.eventName} by ${e.userShort || "unknown"} from ${e.sourceIp}.`;
  const remEl = document.getElementById("d-remediation");
  if (remEl) { if (e.remediation) { remEl.style.display = "inline-flex"; remEl.textContent = `⚡ Auto-remediation: ${e.remediation}`; } else { remEl.style.display = "none"; } }
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ─── Simulate event button ─────────────────────────────────
async function simulateEvent(type) {
  const btn = document.getElementById("sim-btn-" + type);
  if (btn) { btn.disabled = true; btn.textContent = "Firing…"; }
  try {
    await fetch(`${API}/api/events/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    setTimeout(() => loadLiveEventLog(1), 500);
  } catch {}
  if (btn) { btn.disabled = false; btn.textContent = type === "anomaly" ? "⚡ Fire Anomaly" : "✓ Fire Normal"; }
}

// ─── Contact form ──────────────────────────────────────────
async function submitContact(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  const status = document.getElementById("contact-status");
  btn.disabled = true;
  btn.textContent = "Sending…";
  const body = {
    name: form.name.value,
    email: form.email.value,
    company: form.company?.value || "",
    message: form.message.value,
  };
  try {
    const res = await fetch(`${API}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.success) {
      status.textContent = "✓ Message received — I'll be in touch.";
      status.style.color = "var(--normal)";
      form.reset();
    } else {
      status.textContent = data.error || "Something went wrong.";
      status.style.color = "var(--critical)";
    }
  } catch {
    status.textContent = "Network error — please try again.";
    status.style.color = "var(--critical)";
  }
  btn.disabled = false;
  btn.textContent = "Send Message";
}

// ─── Init backend features ──────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Start live SSE feed
  startLiveFeed();
  // Fetch initial stats
  refreshLiveStats();
  setInterval(refreshLiveStats, 15000);

  // Wire up contact form if present
  const contactForm = document.getElementById("contact-form");
  if (contactForm) contactForm.addEventListener("submit", submitContact);

  // Wire up simulate buttons
  const simA = document.getElementById("sim-btn-anomaly");
  const simN = document.getElementById("sim-btn-normal");
  if (simA) simA.addEventListener("click", () => simulateEvent("anomaly"));
  if (simN) simN.addEventListener("click", () => simulateEvent("normal"));

  // Wire up log filter buttons
  const filterBtns = document.querySelectorAll("[data-log-filter]");
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      loadLiveEventLog(1, btn.dataset.logFilter);
    });
  });

  // Load live event log
  loadLiveEventLog(1);
});
