import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 4000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());

const dataDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "mediqueue.db"));

db.exec(`
CREATE TABLE IF NOT EXISTS labs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  capacity_per_hour INTEGER NOT NULL,
  active INTEGER DEFAULT 1,
  avg_service_minutes INTEGER DEFAULT 12
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  test_type TEXT NOT NULL,
  priority TEXT NOT NULL,
  booking_date TEXT NOT NULL,
  slot_time TEXT NOT NULL,
  lab_id INTEGER NOT NULL,
  status TEXT DEFAULT 'booked',
  qr_code TEXT NOT NULL,
  checked_in INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (lab_id) REFERENCES labs(id)
);
CREATE TABLE IF NOT EXISTS walkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_name TEXT NOT NULL,
  test_type TEXT NOT NULL,
  severity TEXT DEFAULT 'normal',
  token_code TEXT NOT NULL,
  status TEXT DEFAULT 'waiting',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS queue_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_type TEXT NOT NULL,
  source_id INTEGER NOT NULL,
  patient_name TEXT NOT NULL,
  test_type TEXT NOT NULL,
  priority_score INTEGER NOT NULL,
  status TEXT DEFAULT 'waiting',
  estimated_wait INTEGER DEFAULT 0,
  lab_id INTEGER,
  checked_in INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  audience TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const labCount = db.prepare("SELECT COUNT(*) as count FROM labs").get().count;
if (labCount === 0) {
  const insertLab = db.prepare(
    "INSERT INTO labs (name, capacity_per_hour, active, avg_service_minutes) VALUES (?, ?, ?, ?)",
  );
  insertLab.run("Lab A", 6, 1, 12);
  insertLab.run("Lab B", 5, 1, 15);
  insertLab.run("Lab C", 4, 1, 18);
}

function randomCode(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function priorityValue(priority) {
  if (priority === "urgent") return 100;
  if (priority === "high") return 75;
  if (priority === "normal") return 50;
  return 40;
}

function refreshQueueWaitTimes() {
  const waiting = db
    .prepare(
      `
    SELECT * FROM queue_events
    WHERE status='waiting'
    ORDER BY priority_score DESC, created_at ASC
  `,
    )
    .all();

  const update = db.prepare(
    "UPDATE queue_events SET estimated_wait = ? WHERE id = ?",
  );
  waiting.forEach((row, index) => update.run(index * 8, row.id));
}

function autoInsertQueueFromBooking(bookingId) {
  const booking = db
    .prepare(
      `
    SELECT b.*, l.id as resolved_lab_id
    FROM bookings b
    JOIN labs l ON b.lab_id = l.id
    WHERE b.id=?
  `,
    )
    .get(bookingId);

  if (!booking) return;

  db.prepare(
    `
    INSERT INTO queue_events
    (source_type, source_id, patient_name, test_type, priority_score, lab_id, checked_in)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    "booking",
    booking.id,
    booking.patient_name,
    booking.test_type,
    priorityValue(booking.priority),
    booking.lab_id,
    booking.checked_in,
  );

  refreshQueueWaitTimes();
}

function autoInsertQueueFromWalkin(walkinId) {
  const item = db.prepare("SELECT * FROM walkins WHERE id=?").get(walkinId);
  if (!item) return;

  const severityMap = { emergency: 110, urgent: 85, normal: 55, low: 35 };

  db.prepare(
    `
    INSERT INTO queue_events
    (source_type, source_id, patient_name, test_type, priority_score, checked_in)
    VALUES (?, ?, ?, ?, ?, 1)
  `,
  ).run(
    "walkin",
    item.id,
    item.patient_name,
    item.test_type,
    severityMap[item.severity] || 55,
  );

  refreshQueueWaitTimes();
}

function getDashboard() {
  refreshQueueWaitTimes();

  const patientsToday =
    db
      .prepare(
        `SELECT COUNT(*) as count FROM bookings WHERE date(created_at)=date('now')`,
      )
      .get().count +
    db
      .prepare(
        `SELECT COUNT(*) as count FROM walkins WHERE date(created_at)=date('now')`,
      )
      .get().count;

  const waiting = db
    .prepare(
      `
    SELECT * FROM queue_events
    WHERE status='waiting'
    ORDER BY priority_score DESC, created_at ASC
  `,
    )
    .all();

  const avgWait = waiting.length
    ? Math.round(
        waiting.reduce((a, b) => a + b.estimated_wait, 0) / waiting.length,
      )
    : 0;

  const served = db
    .prepare(`SELECT COUNT(*) as count FROM queue_events WHERE status='served'`)
    .get().count;
  const labs = db.prepare("SELECT * FROM labs WHERE active=1").all();

  const utilization = Math.min(
    100,
    Math.round(
      ((waiting.length + served) /
        Math.max(
          1,
          labs.reduce((a, l) => a + l.capacity_per_hour, 0),
        )) *
        15,
    ),
  );

  const delayAlerts = [];
  if (avgWait > 25)
    delayAlerts.push({
      level: "high",
      text: "Average wait time is above target.",
    });
  if (waiting.length > 15)
    delayAlerts.push({
      level: "medium",
      text: "Queue depth is high and may delay bookings.",
    });

  const labStatus = labs.map((l) => ({
    ...l,
    activeQueue: db
      .prepare(
        `
      SELECT COUNT(*) as count
      FROM queue_events
      WHERE status='waiting' AND (lab_id=? OR lab_id IS NULL)
    `,
      )
      .get(l.id).count,
  }));

  return {
    patientsToday,
    avgWait,
    queueDepth: waiting.length,
    utilization,
    delayAlerts,
    queue: waiting,
    labStatus,
  };
}

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.get("/api/labs", (req, res) => {
  res.json(db.prepare("SELECT * FROM labs ORDER BY id").all());
});

app.get("/api/slots", (req, res) => {
  const { date } = req.query;
  const targetDate = date || new Date().toISOString().slice(0, 10);

  const labs = db
    .prepare("SELECT * FROM labs WHERE active=1 ORDER BY id")
    .all();
  const bookingRows = db
    .prepare(
      `
    SELECT lab_id, slot_time, COUNT(*) as total
    FROM bookings
    WHERE booking_date=? AND status IN ("booked", "checked-in")
    GROUP BY lab_id, slot_time
  `,
    )
    .all(targetDate);

  const walkinCount = db
    .prepare(
      `
    SELECT COUNT(*) as count
    FROM walkins
    WHERE date(created_at)=date(?) AND status='waiting'
  `,
    )
    .get(targetDate).count;

  const times = [
    "08:00",
    "08:30",
    "09:00",
    "09:30",
    "10:00",
    "10:30",
    "11:00",
    "11:30",
    "12:00",
    "12:30",
    "14:00",
    "14:30",
    "15:00",
    "15:30",
    "16:00",
    "16:30",
  ];

  const result = labs.map((lab) => ({
    id: lab.id,
    name: lab.name,
    slots: times.map((time, idx) => {
      const booked =
        bookingRows.find((r) => r.lab_id === lab.id && r.slot_time === time)
          ?.total || 0;
      const dynamicCapacity = Math.max(
        1,
        lab.capacity_per_hour - Math.floor(walkinCount / 6) + (idx > 8 ? 1 : 0),
      );
      const state =
        booked >= dynamicCapacity ? "busy" : booked > 0 ? "booked" : "free";
      return { time, booked, capacity: dynamicCapacity, state };
    }),
  }));

  res.json({ date: targetDate, labs: result });
});

app.post("/api/bookings", (req, res) => {
  const {
    patientName,
    phone,
    testType,
    priority,
    bookingDate,
    slotTime,
    labId,
  } = req.body;
  if (
    !patientName ||
    !phone ||
    !testType ||
    !priority ||
    !bookingDate ||
    !slotTime ||
    !labId
  ) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const qrCode = randomCode("QR");
  const info = db
    .prepare(
      `
    INSERT INTO bookings
    (patient_name, phone, test_type, priority, booking_date, slot_time, lab_id, qr_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(
      patientName,
      phone,
      testType,
      priority,
      bookingDate,
      slotTime,
      labId,
      qrCode,
    );

  autoInsertQueueFromBooking(info.lastInsertRowid);
  res.json({ success: true, bookingId: info.lastInsertRowid, qrCode });
});

app.get("/api/bookings", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT b.*, l.name as lab_name
    FROM bookings b
    JOIN labs l ON b.lab_id=l.id
    ORDER BY b.created_at DESC
  `,
    )
    .all();

  res.json(rows);
});

app.post("/api/walkins", (req, res) => {
  const { patientName, testType, severity } = req.body;
  if (!patientName || !testType)
    return res.status(400).json({ error: "Missing required fields" });

  const tokenCode = randomCode("W");
  const info = db
    .prepare(
      `
    INSERT INTO walkins
    (patient_name, test_type, severity, token_code)
    VALUES (?, ?, ?, ?)
  `,
    )
    .run(patientName, testType, severity || "normal", tokenCode);

  autoInsertQueueFromWalkin(info.lastInsertRowid);
  res.json({ success: true, walkinId: info.lastInsertRowid, tokenCode });
});

app.get("/api/walkins", (req, res) => {
  const rows = db
    .prepare("SELECT * FROM walkins ORDER BY created_at DESC")
    .all();
  res.json(rows);
});

app.get("/api/dashboard", (req, res) => {
  res.json(getDashboard());
});

app.post("/api/queue/call-next", (req, res) => {
  refreshQueueWaitTimes();

  const next = db
    .prepare(
      `
    SELECT * FROM queue_events
    WHERE status='waiting'
    ORDER BY priority_score DESC, created_at ASC
    LIMIT 1
  `,
    )
    .get();

  if (!next) return res.status(404).json({ error: "No waiting patients" });

  db.prepare(`UPDATE queue_events SET status='serving' WHERE id=?`).run(
    next.id,
  );
  if (next.source_type === "walkin")
    db.prepare(`UPDATE walkins SET status='serving' WHERE id=?`).run(
      next.source_id,
    );
  if (next.source_type === "booking")
    db.prepare(`UPDATE bookings SET status='serving' WHERE id=?`).run(
      next.source_id,
    );

  refreshQueueWaitTimes();
  res.json({ success: true, next });
});

app.post("/api/queue/:id/complete", (req, res) => {
  const row = db
    .prepare("SELECT * FROM queue_events WHERE id=?")
    .get(req.params.id);
  if (!row) return res.status(404).json({ error: "Queue item not found" });

  db.prepare(`UPDATE queue_events SET status='served' WHERE id=?`).run(row.id);
  if (row.source_type === "walkin")
    db.prepare(`UPDATE walkins SET status='served' WHERE id=?`).run(
      row.source_id,
    );
  if (row.source_type === "booking")
    db.prepare(`UPDATE bookings SET status='served' WHERE id=?`).run(
      row.source_id,
    );

  refreshQueueWaitTimes();
  res.json({ success: true });
});

app.post("/api/notifications", (req, res) => {
  const { title, message, type, audience } = req.body;
  if (!title || !message || !type || !audience) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const info = db
    .prepare(
      `
    INSERT INTO notifications
    (title, message, type, audience)
    VALUES (?, ?, ?, ?)
  `,
    )
    .run(title, message, type, audience);

  res.json({ success: true, id: info.lastInsertRowid });
});

app.get("/api/notifications", (req, res) => {
  res.json(
    db.prepare("SELECT * FROM notifications ORDER BY created_at DESC").all(),
  );
});

app.post("/api/checkin", (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: "Code required" });

  const booking = db
    .prepare("SELECT * FROM bookings WHERE qr_code=?")
    .get(code);
  if (booking) {
    db.prepare(
      `UPDATE bookings SET checked_in=1, status='checked-in' WHERE id=?`,
    ).run(booking.id);
    db.prepare(
      `UPDATE queue_events SET checked_in=1 WHERE source_type='booking' AND source_id=?`,
    ).run(booking.id);
    refreshQueueWaitTimes();
    return res.json({
      success: true,
      type: "booking",
      patient: booking.patient_name,
      id: booking.id,
    });
  }

  const walkin = db
    .prepare("SELECT * FROM walkins WHERE token_code=?")
    .get(code);
  if (walkin) {
    return res.json({
      success: true,
      type: "walkin",
      patient: walkin.patient_name,
      id: walkin.id,
    });
  }

  res.status(404).json({ error: "Code not found" });
});

app.get("/api/ai/predict", (req, res) => {
  const dashboard = getDashboard();
  const risk =
    dashboard.avgWait > 25 || dashboard.queueDepth > 14
      ? "high"
      : dashboard.avgWait > 15
        ? "medium"
        : "low";

  const nextTwoHours = Array.from({ length: 8 }).map((_, i) => {
    const base =
      dashboard.queueDepth + Math.max(0, Math.round(Math.sin(i / 2) * 4)) + i;
    return {
      slot: `${8 + Math.floor(i / 2)}:${i % 2 === 0 ? "00" : "30"}`,
      predicted_wait: Math.max(8, base),
    };
  });

  res.json({
    risk,
    summary: `Predicted wait remains ${risk} with queue depth ${dashboard.queueDepth} and average wait ${dashboard.avgWait} minutes.`,
    forecast: nextTwoHours,
  });
});

app.get("/api/heatmap", (req, res) => {
  const hours = ["8", "9", "10", "11", "12", "1", "2", "3", "4", "5", "6", "7"];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const grid = days.map((day, d) =>
    hours.map((hour, h) => ({
      day,
      hour,
      level: Math.min(
        100,
        Math.max(10, 20 + h * 6 + d * 3 + ((h + d) % 3) * 10),
      ),
    })),
  );

  res.json({ hours, days, grid });
});

app.post("/api/nlp", (req, res) => {
  const { message } = req.body;
  const text = (message || "").toLowerCase();
  const dashboard = getDashboard();

  let response =
    "I can answer queue status, delays, lab load, booking pressure, and walk-in impact.";

  if (text.includes("queue")) {
    response = `There are ${dashboard.queueDepth} patients waiting and average wait is ${dashboard.avgWait} minutes.`;
  } else if (text.includes("delay")) {
    response = dashboard.delayAlerts.length
      ? dashboard.delayAlerts.map((a) => a.text).join(" ")
      : "Current delay risk is under control.";
  } else if (text.includes("lab")) {
    response = dashboard.labStatus
      .map((l) => `${l.name} has ${l.activeQueue} patients in queue.`)
      .join(" ");
  } else if (text.includes("walk")) {
    response =
      "Walk-ins are inserted into the shared queue with priority-based ordering to reduce disruption.";
  } else if (text.includes("slot")) {
    response =
      "Dynamic slots are recalculated from lab capacity, booking load, and waiting walk-ins.";
  }

  res.json({ reply: response });
});

app.post("/api/voice", (req, res) => {
  const { command } = req.body;
  const text = (command || "").toLowerCase();

  if (text.includes("call next")) {
    refreshQueueWaitTimes();
    const next = db
      .prepare(
        `
      SELECT * FROM queue_events
      WHERE status='waiting'
      ORDER BY priority_score DESC, created_at ASC
      LIMIT 1
    `,
      )
      .get();

    return res.json({
      action: "call-next",
      result: next
        ? `Next patient is ${next.patient_name} for ${next.test_type}.`
        : "No patient waiting.",
    });
  }

  const dashboard = getDashboard();

  if (text.includes("queue")) {
    return res.json({
      action: "queue-status",
      result: `Queue has ${dashboard.queueDepth} patients and average wait is ${dashboard.avgWait} minutes.`,
    });
  }

  if (text.includes("alert")) {
    return res.json({
      action: "send-alert",
      result: "Open the alerts page to broadcast a delay message.",
    });
  }

  if (text.includes("book")) {
    return res.json({
      action: "book",
      result: "Open the booking page to create a new diagnostic appointment.",
    });
  }

  res.json({
    action: "none",
    result:
      "Command not recognized. Try queue status, call next patient, or send alert.",
  });
});

app.listen(PORT, () => {
  console.log(`MediQueue backend running on http://localhost:${PORT}`);
});
