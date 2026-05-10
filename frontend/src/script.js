let queueData = [
  {
    id: 1,
    name: "Ananya Rao",
    test: "CBC",
    type: "Booked",
    priority: "normal",
    wait: 8,
    eta: "10:25 AM",
    lab: "A",
  },
  {
    id: 2,
    name: "Vikram Singh",
    test: "Lipid Profile",
    type: "Booked",
    priority: "urgent",
    wait: 12,
    eta: "10:29 AM",
    lab: "A",
  },
  {
    id: 3,
    name: "Meera Nair",
    test: "TSH",
    type: "Walk-in",
    priority: "senior",
    wait: 15,
    eta: "10:32 AM",
    lab: "B",
  },
  {
    id: 4,
    name: "Rohit Joshi",
    test: "Blood Glucose",
    type: "Booked",
    priority: "normal",
    wait: 22,
    eta: "10:39 AM",
    lab: "A",
  },
  {
    id: 5,
    name: "Priya Iyer",
    test: "HbA1c",
    type: "Walk-in",
    priority: "normal",
    wait: 28,
    eta: "10:45 AM",
    lab: "B",
  },
  {
    id: 6,
    name: "Suresh Kumar",
    test: "LFT",
    type: "Booked",
    priority: "normal",
    wait: 35,
    eta: "10:52 AM",
    lab: "C",
  },
  {
    id: 7,
    name: "Lakshmi Devi",
    test: "KFT",
    type: "Walk-in",
    priority: "urgent",
    wait: 18,
    eta: "10:35 AM",
    lab: "A",
  },
  {
    id: 8,
    name: "Arjun Patel",
    test: "Urine Routine",
    type: "Booked",
    priority: "normal",
    wait: 42,
    eta: "10:59 AM",
    lab: "B",
  },
];

let walkinQueue = [...queueData.filter((q) => q.type === "Walk-in")];
let currentToken = 42;
let checkinLog = [];
let notifLog = [];
let voiceListening = false;
let selectedSlot = null;
let bookingCounter = 1847;
let chatStarted = false;

function safe(id) {
  return document.getElementById(id);
}

function showPage(id, el = null) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".nav-tab")
    .forEach((t) => t.classList.remove("active"));
  const page = safe("page-" + id);
  if (page) page.classList.add("active");

  if (el) {
    el.classList.add("active");
  } else {
    const btn = [...document.querySelectorAll(".nav-tab")].find((b) =>
      (b.getAttribute("onclick") || "").includes(`showPage('${id}')`),
    );
    if (btn) btn.classList.add("active");
  }

  if (id === "dashboard") renderDashboard();
  if (id === "walkin") renderWalkin();
  if (id === "notifications") renderNotifications();
  if (id === "qr") renderQR();
  if (id === "slots") renderSlots();
  if (id === "ai") renderAI();
  if (id === "heatmap") renderHeatmap();
  if (id === "nlp") initNLP();
  if (id === "booking") renderBookingSlots();
}

document.addEventListener("click", function (e) {
  const tab = e.target.closest(".nav-tab");
  if (!tab) return;
  const onclick = tab.getAttribute("onclick") || "";
  const m = onclick.match(/showPage\('([^']+)'\)/);
  if (m) {
    e.preventDefault();
    showPage(m[1], tab);
  }
});

function renderDashboard() {
  renderQueue();
  renderLabStatus();
  renderThroughput();
  renderDelayReasons();
  renderRiskAlerts();
  updateStats();
}

function updateStats() {
  const patients = 247 + Math.floor(Math.random() * 8);
  const avgWait = Math.round(
    queueData.reduce((a, b) => a + b.wait, 0) / queueData.length,
  );
  const depth = queueData.length;
  const util = Math.min(95, 65 + depth);

  if (safe("s-patients")) safe("s-patients").textContent = patients;
  if (safe("s-wait"))
    safe("s-wait").innerHTML =
      `${avgWait}<span style="font-size:14px">min</span>`;
  if (safe("s-queue")) safe("s-queue").textContent = depth;
  if (safe("s-util"))
    safe("s-util").innerHTML = `${util}<span style="font-size:14px">%</span>`;
  if (safe("queue-count-badge"))
    safe("queue-count-badge").textContent = `${depth} waiting`;
}

function renderQueue() {
  const c = safe("queue-list");
  if (!c) return;

  const colors = {
    normal: "var(--blue)",
    urgent: "var(--red)",
    senior: "var(--purple)",
  };

  c.innerHTML = queueData
    .map(
      (q, i) => `
    <div class="queue-item animate-in" style="animation-delay:${i * 0.04}s">
      <div class="queue-num" style="background:rgba(99,179,237,0.1);color:${colors[q.priority]}">${String(i + 1).padStart(2, "0")}</div>
      <div class="queue-info">
        <div class="queue-name">${q.name}</div>
        <div class="queue-sub">${q.test} · ${q.type} · Lab ${q.lab}</div>
        <div class="prog-bar"><div class="prog-fill" style="width:${Math.min(100, q.wait * 2)}%;background:${colors[q.priority]}"></div></div>
      </div>
      <div class="queue-time">
        <div class="queue-wait">${q.wait} min</div>
        <div class="queue-eta">${q.eta}</div>
      </div>
    </div>
  `,
    )
    .join("");
}

function renderLabStatus() {
  const el = safe("lab-status");
  if (!el) return;

  const labs = [
    { name: "Lab A", load: 84, state: "Busy", color: "var(--red)" },
    { name: "Lab B", load: 63, state: "Stable", color: "var(--green)" },
    { name: "Lab C", load: 71, state: "Moderate", color: "var(--amber)" },
  ];

  el.innerHTML = labs
    .map(
      (l) => `
    <div style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <div style="font-size:13px;font-weight:600">${l.name}</div>
        <div class="badge ${l.state === "Busy" ? "badge-red" : l.state === "Stable" ? "badge-green" : "badge-amber"}">${l.state}</div>
      </div>
      <div class="prog-bar"><div class="prog-fill" style="width:${l.load}%;background:${l.color}"></div></div>
      <div style="font-size:11px;color:var(--muted);margin-top:4px">${l.load}% utilization</div>
    </div>
  `,
    )
    .join("");
}

function renderThroughput() {
  const svg = safe("throughput-chart");
  if (!svg) return;

  const points = [30, 42, 38, 56, 61, 48, 72, 68];
  const max = 80;
  const width = 300;
  const height = 80;
  const step = width / (points.length - 1);

  const line = points
    .map((p, i) => {
      const x = i * step;
      const y = height - (p / max) * (height - 10);
      return `${x},${y}`;
    })
    .join(" ");

  svg.innerHTML = `
    <polyline fill="none" stroke="var(--blue)" stroke-width="3" points="${line}" />
    ${points
      .map((p, i) => {
        const x = i * step;
        const y = height - (p / max) * (height - 10);
        return `<circle cx="${x}" cy="${y}" r="3" fill="var(--blue2)" />`;
      })
      .join("")}
  `;
}

function renderDelayReasons() {
  const el = safe("delay-reasons");
  if (!el) return;

  const items = [
    ["Sample overload", 38, "var(--red)"],
    ["Staff handoff gap", 22, "var(--amber)"],
    ["Machine calibration", 18, "var(--purple)"],
    ["Late walk-ins", 14, "var(--blue)"],
    ["Payment hold", 8, "var(--green)"],
  ];

  el.innerHTML = items
    .map(
      ([label, val, color]) => `
    <div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
        <span>${label}</span><span style="color:var(--muted)">${val}%</span>
      </div>
      <div class="prog-bar"><div class="prog-fill" style="width:${val}%;background:${color}"></div></div>
    </div>
  `,
    )
    .join("");
}

function renderRiskAlerts() {
  const el = safe("risk-alerts");
  if (!el) return;

  const alerts = [
    ["High queue spike likely in Lab A within 45 min", "red"],
    ["Walk-in overflow risk moderate from 11:30 AM", "amber"],
    ["Senior-priority patients rising in Lab B", "purple"],
  ];

  el.innerHTML = alerts
    .map(
      (a) => `
    <div class="notif notif-${a[1] === "purple" ? "blue" : a[1]}">
      <div class="notif-icon">⚠</div>
      <div>
        <div class="notif-title">${a[0]}</div>
        <div class="notif-body">AI-generated early warning based on live queue, staff count, and slot saturation.</div>
      </div>
    </div>
  `,
    )
    .join("");
}

function simulatePressure() {
  queueData.push(
    {
      id: Date.now(),
      name: "Emergency Walk-in",
      test: "CBC",
      type: "Walk-in",
      priority: "urgent",
      wait: 12,
      eta: "11:12 AM",
      lab: "A",
    },
    {
      id: Date.now() + 1,
      name: "Senior Citizen",
      test: "TSH",
      type: "Walk-in",
      priority: "senior",
      wait: 16,
      eta: "11:18 AM",
      lab: "B",
    },
  );
  walkinQueue = [...queueData.filter((q) => q.type === "Walk-in")];
  renderDashboard();
  renderWalkin();
  renderSlots();
  renderNotifications();
}

function callNext() {
  if (!queueData.length) return;
  const served = queueData.shift();
  walkinQueue = [...queueData.filter((q) => q.type === "Walk-in")];
  queueData.forEach((q, i) => {
    q.wait = Math.max(3, q.wait - 4);
  });
  renderDashboard();
  renderWalkin();
  pushNotif(`Called next patient: ${served.name}`, "green");
}

function renderBookingSlots() {
  const picker = safe("slot-picker");
  if (!picker) return;

  const times = [
    "08:30",
    "09:00",
    "09:30",
    "10:00",
    "10:30",
    "11:00",
    "11:30",
    "12:00",
    "12:30",
    "01:00",
  ];
  picker.innerHTML = `
    <div class="slot-row">
      <div class="slot-label">Lab A</div>
      ${times
        .map((t, i) => {
          const cls =
            i === 2 || i === 6
              ? "slot-busy"
              : i % 3 === 0
                ? "slot-booked"
                : "slot-free";
          return `<div class="slot ${cls}" onclick="pickSlot('${t}', 'Lab A', this)">${t}</div>`;
        })
        .join("")}
    </div>
    <div class="slot-row">
      <div class="slot-label">Lab B</div>
      ${times
        .map((t, i) => {
          const cls =
            i === 1 || i === 7
              ? "slot-walkin"
              : i % 4 === 0
                ? "slot-booked"
                : "slot-free";
          return `<div class="slot ${cls}" onclick="pickSlot('${t}', 'Lab B', this)">${t}</div>`;
        })
        .join("")}
    </div>
    <div class="slot-row">
      <div class="slot-label">Lab C</div>
      ${times
        .map((t, i) => {
          const cls =
            i === 5 ? "slot-busy" : i % 5 === 0 ? "slot-booked" : "slot-free";
          return `<div class="slot ${cls}" onclick="pickSlot('${t}', 'Lab C', this)">${t}</div>`;
        })
        .join("")}
    </div>
  `;
}

function updateSlots() {
  renderBookingSlots();
}

function pickSlot(time, lab, el) {
  document.querySelectorAll("#slot-picker .slot").forEach((s) => {
    s.style.outline = "none";
    s.style.boxShadow = "none";
  });
  el.style.outline = "2px solid var(--blue)";
  el.style.boxShadow = "0 0 0 2px rgba(99,179,237,0.15)";
  selectedSlot = { time, lab };
}

function confirmBooking() {
  const name = safe("b-name")?.value.trim();
  const phone = safe("b-phone")?.value.trim();
  const dob = safe("b-dob")?.value;
  const test = safe("b-test")?.value;
  const date = safe("b-date")?.value;
  const priority = safe("b-priority")?.value;

  if (!name || !phone || !dob || !date || !selectedSlot) {
    alert("Please fill all fields and select a slot.");
    return;
  }

  const bookingId = `MQ-2024-${bookingCounter++}`;
  const area = safe("booking-confirm-area");
  const details = safe("booking-details");

  if (details) {
    details.innerHTML = `
      <div style="font-size:13px;line-height:1.8">
        <div><strong>ID:</strong> ${bookingId}</div>
        <div><strong>Name:</strong> ${name}</div>
        <div><strong>Test:</strong> ${test}</div>
        <div><strong>Date:</strong> ${date}</div>
        <div><strong>Time:</strong> ${selectedSlot.time}</div>
        <div><strong>Lab:</strong> ${selectedSlot.lab}</div>
        <div><strong>Priority:</strong> ${priority}</div>
      </div>
      <div class="tip">QR code will be sent to ${phone} for kiosk check-in.</div>
    `;
  }

  if (area) area.style.display = "block";
  safe("qr-input").value = bookingId;
  pushNotif(`Booking confirmed for ${name} at ${selectedSlot.time}`, "blue");
}

function renderWalkin() {
  const list = safe("walkin-list");
  if (!list) return;

  walkinQueue = queueData.filter((q) => q.type === "Walk-in");
  if (safe("walkin-count"))
    safe("walkin-count").textContent = `${walkinQueue.length} waiting`;

  list.innerHTML = walkinQueue
    .map(
      (q, i) => `
    <div class="queue-item">
      <div class="queue-num" style="background:rgba(246,173,85,0.12);color:var(--amber)">T${String(40 + i + 1).padStart(3, "0")}</div>
      <div class="queue-info">
        <div class="queue-name">${q.name}</div>
        <div class="queue-sub">${q.test} · ${q.priority}</div>
      </div>
      <div class="queue-time">
        <div class="queue-wait">${q.wait} min</div>
        <div class="queue-eta">${q.lab}</div>
      </div>
    </div>
  `,
    )
    .join("");

  const current = walkinQueue[0];
  if (current) {
    if (safe("serving-token"))
      safe("serving-token").textContent =
        `T${String(currentToken).padStart(3, "0")}`;
    if (safe("serving-name"))
      safe("serving-name").textContent = `${current.name} · ${current.test}`;
  }
}

function issueToken() {
  const name = safe("w-name")?.value.trim();
  const test = safe("w-test")?.value;
  const cat = safe("w-cat")?.value;

  if (!name) {
    alert("Enter patient name.");
    return;
  }

  const item = {
    id: Date.now(),
    name,
    test,
    type: "Walk-in",
    priority: cat,
    wait: 15 + walkinQueue.length * 5,
    eta: "Soon",
    lab: ["A", "B", "C"][Math.floor(Math.random() * 3)],
  };

  queueData.push(item);
  walkinQueue.push(item);
  currentToken++;
  renderWalkin();
  renderDashboard();
  renderSlots();
  pushNotif(`Token issued for ${name}`, "green");
  safe("w-name").value = "";
}

function completeService() {
  if (!walkinQueue.length) return;
  const first = walkinQueue.shift();
  queueData = queueData.filter((q) => q.id !== first.id);
  currentToken++;
  renderWalkin();
  renderDashboard();
  pushNotif(`Completed service for ${first.name}`, "green");
}

function skipToken() {
  if (!walkinQueue.length) return;
  const first = walkinQueue.shift();
  walkinQueue.push(first);
  const idx = queueData.findIndex((q) => q.id === first.id);
  if (idx !== -1) {
    const temp = queueData.splice(idx, 1)[0];
    queueData.push(temp);
  }
  renderWalkin();
  renderDashboard();
  pushNotif(`Skipped token for ${first.name}`, "amber");
}

function renderNotifications() {
  const alerts = [
    {
      title: "Lab A delayed by 18 min",
      body: "Reagent reload in progress. Patients auto-notified.",
      cls: "notif-red",
      time: "2 min ago",
    },
    {
      title: "Walk-in queue rising",
      body: "Smart insertion triggered for urgent/senior patients.",
      cls: "notif-amber",
      time: "6 min ago",
    },
    {
      title: "Lab B stabilized",
      body: "Average wait returned to target range.",
      cls: "notif-green",
      time: "12 min ago",
    },
  ];

  if (safe("alerts-list")) {
    safe("alerts-list").innerHTML = alerts
      .map(
        (a) => `
      <div class="notif ${a.cls}">
        <div class="notif-icon">🔔</div>
        <div>
          <div class="notif-title">${a.title}</div>
          <div class="notif-body">${a.body}</div>
          <div class="notif-time">${a.time}</div>
        </div>
      </div>
    `,
      )
      .join("");
  }

  if (safe("alert-count"))
    safe("alert-count").textContent = `${alerts.length} active`;

  if (safe("notif-log")) {
    const merged = [...notifLog].reverse();
    safe("notif-log").innerHTML = merged.length
      ? merged
          .map(
            (n) => `
      <div class="notif notif-${n.type}">
        <div class="notif-icon">📨</div>
        <div>
          <div class="notif-title">${n.title}</div>
          <div class="notif-body">${n.body}</div>
          <div class="notif-time">${n.time}</div>
        </div>
      </div>
    `,
          )
          .join("")
      : `<div class="tip">No manual notifications sent yet.</div>`;
  }
}

function sendAlert() {
  const target = safe("n-target")?.value || "All Patients Today";
  const msg = safe("n-msg")?.value.trim();
  if (!msg) {
    alert("Enter a message.");
    return;
  }
  notifLog.push({
    title: `Manual alert to ${target}`,
    body: msg,
    type: "blue",
    time: new Date().toLocaleTimeString(),
  });
  safe("n-msg").value = "";
  renderNotifications();
}

function renderQR() {
  const qr = safe("qr-visual");
  if (!qr) return;

  qr.innerHTML = Array.from({ length: 49 })
    .map((_, i) => {
      const dark = [
        0, 1, 2, 5, 6, 7, 8, 9, 13, 14, 16, 20, 21, 24, 27, 28, 30, 34, 35, 36,
        40, 41, 42, 46, 47, 48,
      ].includes(i);
      return `<div class="qr-cell" style="background:${dark ? "#111" : "#fff"}"></div>`;
    })
    .join("");

  renderCheckinLog();
}

function scanQR() {
  const val = safe("qr-input")?.value.trim();
  if (!val) {
    alert("Enter booking ID.");
    return;
  }
  checkinLog.unshift({
    id: val,
    status: "Checked-in",
    time: new Date().toLocaleTimeString(),
  });
  renderCheckinLog();
  pushNotif(`Patient checked in: ${val}`, "green");
}

function renderCheckinLog() {
  if (safe("checkin-log")) {
    safe("checkin-log").innerHTML = checkinLog.length
      ? checkinLog
          .map(
            (c) => `
      <div class="queue-item">
        <div class="queue-num" style="background:rgba(72,187,120,0.12);color:var(--green)">✓</div>
        <div class="queue-info">
          <div class="queue-name">${c.id}</div>
          <div class="queue-sub">${c.status}</div>
        </div>
        <div class="queue-time"><div class="queue-eta">${c.time}</div></div>
      </div>
    `,
          )
          .join("")
      : `<div class="tip">No QR check-ins yet.</div>`;
  }

  if (safe("checkin-stats")) {
    const total = checkinLog.length;
    safe("checkin-stats").innerHTML = `
      <div class="grid-2">
        <div class="stat-card"><div class="stat-label">Checked in</div><div class="stat-val" style="color:var(--green)">${total}</div></div>
        <div class="stat-card"><div class="stat-label">Pending</div><div class="stat-val" style="color:var(--amber)">${Math.max(0, 8 - total)}</div></div>
      </div>
    `;
  }
}

function renderSlots() {
  const wrap = safe("slot-timeline");
  if (!wrap) return;

  const rows = ["08:00", "09:00", "10:00", "11:00", "12:00", "01:00"];
  wrap.innerHTML = rows
    .map(
      (hour) => `
    <div class="slot-row">
      <div class="slot-label">${hour}</div>
      <div class="slot slot-free">Free</div>
      <div class="slot slot-booked">Booked</div>
      <div class="slot slot-walkin">Walk-in</div>
      <div class="slot slot-busy">Delay</div>
    </div>
  `,
    )
    .join("");

  const score = 74 + Math.floor(Math.random() * 15);
  if (safe("efficiency-score")) {
    safe("efficiency-score").innerHTML = `
      <div class="token-display">
        <div class="token-number" style="font-size:54px">${score}%</div>
        <div class="token-serving">Balanced slot efficiency</div>
      </div>
    `;
  }
}

function rebalanceSlots() {
  renderSlots();
  pushNotif("Slot engine rebalanced using current controls", "blue");
}

function renderAI() {
  runAI();
}

function runAI() {
  const q = Number(safe("ai-queue")?.value || 23);
  const staff = Number(safe("ai-staff")?.value || 3);
  const day = safe("ai-day")?.value || "Wednesday";

  const svg = safe("ai-chart");
  if (svg) {
    const vals = Array.from({ length: 8 }, (_, i) =>
      Math.max(10, q + i * 3 - staff * 2 + Math.floor(Math.random() * 6)),
    );
    const max = 70;
    const w = 400;
    const h = 120;
    const step = w / (vals.length - 1);
    const pts = vals
      .map((v, i) => `${i * step},${h - (v / max) * 90 - 10}`)
      .join(" ");
    svg.innerHTML = `
      <line x1="0" y1="42" x2="400" y2="42" stroke="var(--red)" stroke-dasharray="4 4"/>
      <polyline fill="none" stroke="var(--blue)" stroke-width="3" points="${pts}" />
      ${vals.map((v, i) => `<circle cx="${i * step}" cy="${h - (v / max) * 90 - 10}" r="3" fill="var(--blue2)"/>`).join("")}
    `;
  }

  const risk = q > 35 ? "High" : q > 20 ? "Moderate" : "Low";
  if (safe("risk-matrix")) {
    safe("risk-matrix").innerHTML = `
      <div class="grid-2">
        <div class="stat-card"><div class="stat-label">Crowding Risk</div><div class="stat-val" style="color:${risk === "High" ? "var(--red)" : risk === "Moderate" ? "var(--amber)" : "var(--green)"}">${risk}</div></div>
        <div class="stat-card"><div class="stat-label">Staff Readiness</div><div class="stat-val" style="color:var(--blue)">${Math.min(99, 55 + staff * 9)}%</div></div>
      </div>
    `;
  }

  if (safe("ai-recs")) {
    safe("ai-recs").innerHTML = `
      <div class="notif notif-${risk === "High" ? "red" : risk === "Moderate" ? "amber" : "green"}">
        <div class="notif-icon">🤖</div>
        <div>
          <div class="notif-title">Recommendation for ${day}</div>
          <div class="notif-body">${risk === "High" ? "Add one extra phlebotomist and reserve urgent-only slots for 60 minutes." : risk === "Moderate" ? "Hold 20% walk-in buffer and notify late-morning patients proactively." : "Current staffing is adequate. Maintain standard slot distribution."}</div>
        </div>
      </div>
    `;
  }

  if (safe("model-metrics")) {
    safe("model-metrics").innerHTML = `
      <div class="tbl-wrap">
        <table class="tbl">
          <tr><th>Metric</th><th>Value</th></tr>
          <tr><td>MAE</td><td>4.8 min</td></tr>
          <tr><td>Accuracy</td><td>89.2%</td></tr>
          <tr><td>F1 Risk Score</td><td>0.84</td></tr>
          <tr><td>Last Updated</td><td>2 min ago</td></tr>
        </table>
      </div>
    `;
  }
}

function renderHeatmap() {
  const wrap = safe("heatmap-wrap");
  if (!wrap) return;

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const hours = ["8", "9", "10", "11", "12", "1", "2", "3", "4", "5", "6", "7"];

  const labels = `
    <div></div>
    <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:3px;font-size:10px;color:var(--muted)">
      ${hours.map((h) => `<div style="text-align:center">${h}</div>`).join("")}
    </div>
  `;

  const rows = days
    .map((day) => {
      const cells = hours
        .map(() => {
          const v = Math.floor(Math.random() * 100);
          let color = "rgba(72,187,120,0.25)";
          if (v > 75) color = "rgba(252,129,129,0.85)";
          else if (v > 55) color = "rgba(252,129,129,0.5)";
          else if (v > 35) color = "rgba(246,173,85,0.6)";
          else if (v > 20) color = "rgba(246,173,85,0.3)";
          return `<div class="hm-cell" style="background:${color}" title="${day}: ${v}"></div>`;
        })
        .join("");
      return `
      <div style="font-size:11px;color:var(--muted);padding-top:6px">${day}</div>
      <div class="heatmap-grid">${cells}</div>
    `;
    })
    .join("");

  wrap.innerHTML = labels + rows;

  if (safe("peak-hours"))
    safe("peak-hours").innerHTML =
      `<div class="tip">Peak crowd occurs between 10 AM and 12 PM on weekdays.</div>`;
  if (safe("busiest-day"))
    safe("busiest-day").innerHTML =
      `<div class="token-display"><div class="token-number" style="font-size:46px">Wed</div><div class="token-serving">Highest patient density</div></div>`;
  if (safe("capacity-rec"))
    safe("capacity-rec").innerHTML =
      `<div class="tip">Increase staff coverage by 1 during mid-morning and reserve more walk-in buffer on Wednesday and Friday.</div>`;
}

function initNLP() {
  if (chatStarted) return;
  chatStarted = true;
  const chat = safe("chat-area");
  if (chat) {
    addChat(
      "bot",
      "Hello. Ask me about queue size, delays, booking, alerts, peak hours, or lab status.",
    );
  }
  analyzeIntent("How many patients are waiting?");
}

function addChat(role, text) {
  const chat = safe("chat-area");
  if (!chat) return;
  chat.innerHTML += `
    <div class="chat-msg ${role}">
      <div class="bubble">${text}</div>
    </div>
  `;
  chat.scrollTop = chat.scrollHeight;
}

function quickQuery(q) {
  if (safe("chat-input")) safe("chat-input").value = q;
  sendChat();
}

function sendChat() {
  const input = safe("chat-input");
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  addChat("user", text);
  input.value = "";

  const reply = generateNLPReply(text);
  setTimeout(() => addChat("bot", reply), 250);
  analyzeIntent(text);
}

function generateNLPReply(text) {
  const t = text.toLowerCase();
  if (t.includes("how many") || t.includes("queue"))
    return `There are currently ${queueData.length} patients waiting, with an average wait of ${Math.round(queueData.reduce((a, b) => a + b.wait, 0) / queueData.length)} minutes.`;
  if (t.includes("delay"))
    return "Lab A currently has the longest delay, mainly due to sample overload and walk-in pressure.";
  if (t.includes("book"))
    return "Booking intent detected. Please switch to the Booking tab to confirm patient details and choose a live slot.";
  if (t.includes("alert"))
    return "Alert workflow recognized. You can send a manual notification from the Alerts tab.";
  if (t.includes("peak"))
    return "Peak hours are between 10 AM and 12 PM, especially on Wednesday and Friday.";
  return "I understood part of that. Try asking about queue size, delays, booking, lab status, or peak hours.";
}

function analyzeIntent(text) {
  const t = text.toLowerCase();
  let intent = "general_query";
  const entities = [];

  if (t.includes("queue") || t.includes("waiting")) intent = "queue_status";
  if (t.includes("delay")) intent = "delay_lookup";
  if (t.includes("book")) intent = "booking_intent";
  if (t.includes("alert")) intent = "alert_intent";
  if (t.includes("peak") || t.includes("heatmap")) intent = "heatmap_insight";

  if (t.includes("lab a")) entities.push("Lab A");
  if (t.includes("cbc")) entities.push("CBC");
  if (t.includes("tomorrow")) entities.push("Tomorrow");
  if (t.includes("9am")) entities.push("9 AM");

  if (safe("nlp-analysis")) {
    safe("nlp-analysis").innerHTML = `
      <div class="notif notif-blue">
        <div class="notif-icon">🧠</div>
        <div>
          <div class="notif-title">Intent: <span class="keyword">${intent}</span></div>
          <div class="notif-body">Confidence: 0.${82 + Math.floor(Math.random() * 12)}</div>
        </div>
      </div>
    `;
  }

  if (safe("nlp-entities")) {
    safe("nlp-entities").innerHTML = entities.length
      ? entities
          .map(
            (e) =>
              `<span class="badge badge-purple" style="margin-right:6px">${e}</span>`,
          )
          .join("")
      : `<span style="font-size:12px;color:var(--muted)">No strong entities recognized.</span>`;
  }
}

function toggleVoice() {
  voiceListening = !voiceListening;
  const ring = safe("voice-ring");
  const status = safe("voice-status");
  const icon = safe("voice-icon");
  const transcript = safe("voice-transcript");
  const response = safe("voice-response");

  if (voiceListening) {
    if (ring) ring.classList.add("listening");
    if (status) status.textContent = "Listening...";
    if (icon) icon.textContent = "🔴";
    if (transcript) transcript.textContent = "...";
    if (response) response.style.display = "none";

    setTimeout(() => {
      if (!voiceListening) return;
      simulateVoice("How many patients are waiting?");
      voiceListening = false;
      if (ring) ring.classList.remove("listening");
      if (status) status.textContent = "Click mic to speak";
      if (icon) icon.textContent = "🎤";
    }, 1800);
  } else {
    if (ring) ring.classList.remove("listening");
    if (status) status.textContent = "Click mic to speak";
    if (icon) icon.textContent = "🎤";
  }
}

function simulateVoice(text) {
  const transcript = safe("voice-transcript");
  const response = safe("voice-response");
  if (transcript) transcript.textContent = `"${text}"`;
  const reply = generateNLPReply(text);
  if (response) {
    response.style.display = "block";
    response.textContent = reply;
  }

  const log = safe("voice-log");
  if (log) {
    log.innerHTML =
      `
      <div class="notif notif-blue">
        <div class="notif-icon">🎤</div>
        <div>
          <div class="notif-title">${text}</div>
          <div class="notif-body">${reply}</div>
          <div class="notif-time">${new Date().toLocaleTimeString()}</div>
        </div>
      </div>
    ` + log.innerHTML;
  }
}

function pushNotif(message, type = "blue") {
  notifLog.push({
    title: "System update",
    body: message,
    type,
    time: new Date().toLocaleTimeString(),
  });
}

function boot() {
  const today = new Date().toISOString().split("T")[0];
  if (safe("b-date")) safe("b-date").value = today;
  if (safe("b-dob")) safe("b-dob").value = "1998-01-01";
  renderDashboard();
  renderBookingSlots();
  renderWalkin();
  renderNotifications();
  renderQR();
  renderSlots();
  renderAI();
  renderHeatmap();
}

document.addEventListener("DOMContentLoaded", boot);
