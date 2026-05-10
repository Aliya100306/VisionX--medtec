import React, { useEffect, useMemo, useState } from "react";

const API = "http://localhost:4000/api";

const pages = [
  ["dashboard", "📊 Dashboard"],
  ["booking", "📅 Booking"],
  ["walkin", "🚶 Walk-in"],
  ["notifications", "🔔 Alerts"],
  ["qr", "📱 QR Check-in"],
  ["slots", "⏱ Dynamic Slots"],
  ["ai", "🤖 AI Predict"],
  ["heatmap", "🌡 Heatmap"],
  ["nlp", "💬 NLP Assistant"],
  ["voice", "🎤 Voice"],
];

const defaultDashboard = {
  patientsToday: 0,
  avgWait: 0,
  queueDepth: 0,
  utilization: 0,
  delayAlerts: [],
  queue: [],
  labStatus: [],
};

const defaultAi = {
  risk: "low",
  summary: "No prediction yet.",
  forecast: [],
};

const defaultHeatmap = {
  hours: [],
  days: [],
  grid: [],
};

function App() {
  const today = new Date().toISOString().slice(0, 10);

  const [activePage, setActivePage] = useState("dashboard");
  const [dashboard, setDashboard] = useState(defaultDashboard);
  const [labs, setLabs] = useState([]);
  const [slots, setSlots] = useState({ labs: [] });
  const [notifications, setNotifications] = useState([]);
  const [ai, setAi] = useState(defaultAi);
  const [heatmap, setHeatmap] = useState(defaultHeatmap);
  const [bookings, setBookings] = useState([]);
  const [walkins, setWalkins] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [demoStatus, setDemoStatus] = useState("");

  const [chat, setChat] = useState([
    {
      role: "bot",
      text: "Ask me about queue status, delays, labs, walk-ins, or slots.",
    },
  ]);
  const [voiceResult, setVoiceResult] = useState(
    "Click mic to speak or type a command.",
  );
  const [checkinResult, setCheckinResult] = useState("");
  const [bookingResult, setBookingResult] = useState(null);
  const [walkinResult, setWalkinResult] = useState(null);

  const [slotDate, setSlotDate] = useState(today);
  const [bookingForm, setBookingForm] = useState({
    patientName: "",
    phone: "",
    testType: "Blood Test",
    priority: "normal",
    bookingDate: today,
    slotTime: "09:00",
    labId: 1,
  });
  const [walkinForm, setWalkinForm] = useState({
    patientName: "",
    testType: "Blood Test",
    severity: "normal",
  });
  const [alertForm, setAlertForm] = useState({
    title: "",
    message: "",
    type: "amber",
    audience: "patients",
  });

  const [qrCode, setQrCode] = useState("");
  const [nlpInput, setNlpInput] = useState("");
  const [voiceInput, setVoiceInput] = useState("queue status");
  const [listening, setListening] = useState(false);

  const fetchJson = async (url, options = {}) => {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed: ${res.status}`);
    }
    return data;
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setError("");

      const [d, l, s, n, a, h, b, w] = await Promise.all([
        fetchJson(`${API}/dashboard`),
        fetchJson(`${API}/labs`),
        fetchJson(`${API}/slots?date=${slotDate}`),
        fetchJson(`${API}/notifications`),
        fetchJson(`${API}/ai/predict`),
        fetchJson(`${API}/heatmap`),
        fetchJson(`${API}/bookings`),
        fetchJson(`${API}/walkins`),
      ]);

      setDashboard(d || defaultDashboard);
      setLabs(Array.isArray(l) ? l : []);
      setSlots(s || { labs: [] });
      setNotifications(Array.isArray(n) ? n : []);
      setAi(a || defaultAi);
      setHeatmap(h || defaultHeatmap);
      setBookings(Array.isArray(b) ? b : []);
      setWalkins(Array.isArray(w) ? w : []);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [slotDate]);

  useEffect(() => {
    const id = setInterval(loadAll, 5000);
    return () => clearInterval(id);
  }, [slotDate]);

  const loadDemo = async () => {
    try {
      const result = await fetchJson(`${API}/demo/load`, { method: "POST" });
      setDemoStatus(result.message || "Demo data loaded.");
      await loadAll();
    } catch (err) {
      setDemoStatus(err.message);
    }
  };

  const resetDemo = async () => {
    try {
      const result = await fetchJson(`${API}/demo/reset`, { method: "POST" });
      setDemoStatus(result.message || "Demo reset.");
      setBookingResult(null);
      setWalkinResult(null);
      setCheckinResult("");
      await loadAll();
    } catch (err) {
      setDemoStatus(err.message);
    }
  };

  const createBooking = async (e) => {
    e.preventDefault();
    try {
      const data = await fetchJson(`${API}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bookingForm,
          labId: Number(bookingForm.labId),
        }),
      });
      setBookingResult(data);
      if (data.qrCode) setQrCode(data.qrCode);
      setBookingForm((prev) => ({
        ...prev,
        patientName: "",
        phone: "",
        testType: "Blood Test",
        priority: "normal",
        bookingDate: today,
        slotTime: "09:00",
        labId: labs[0]?.id || 1,
      }));
      await loadAll();
      setActivePage("dashboard");
    } catch (err) {
      setBookingResult({ error: err.message });
    }
  };

  const createWalkin = async (e) => {
    e.preventDefault();
    try {
      const data = await fetchJson(`${API}/walkins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(walkinForm),
      });
      setWalkinResult(data);
      setWalkinForm({
        patientName: "",
        testType: "Blood Test",
        severity: "normal",
      });
      await loadAll();
      setActivePage("dashboard");
    } catch (err) {
      setWalkinResult({ error: err.message });
    }
  };

  const callNext = async () => {
    try {
      await fetchJson(`${API}/queue/call-next`, { method: "POST" });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const completeQueue = async (id) => {
    try {
      await fetchJson(`${API}/queue/${id}/complete`, { method: "POST" });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const sendAlert = async (e) => {
    e.preventDefault();
    try {
      await fetchJson(`${API}/notifications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(alertForm),
      });
      setAlertForm({
        title: "",
        message: "",
        type: "amber",
        audience: "patients",
      });
      await loadAll();
      setActivePage("notifications");
    } catch (err) {
      setError(err.message);
    }
  };

  const checkIn = async () => {
    if (!qrCode.trim()) return;
    try {
      const data = await fetchJson(`${API}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: qrCode }),
      });
      setCheckinResult(`${data.patient} checked in successfully.`);
      await loadAll();
    } catch (err) {
      setCheckinResult(err.message);
    }
  };

  const askNlp = async () => {
    if (!nlpInput.trim()) return;
    const q = nlpInput;
    setChat((prev) => [...prev, { role: "user", text: q }]);
    setNlpInput("");

    try {
      const data = await fetchJson(`${API}/nlp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      setChat((prev) => [...prev, { role: "bot", text: data.reply }]);
    } catch (err) {
      setChat((prev) => [...prev, { role: "bot", text: err.message }]);
    }
  };

  const runVoice = async () => {
    try {
      setListening(true);
      const data = await fetchJson(`${API}/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: voiceInput }),
      });

      setTimeout(async () => {
        setVoiceResult(data.result);
        setListening(false);
        if (data.action === "call-next") {
          await loadAll();
        }
      }, 600);
    } catch (err) {
      setListening(false);
      setVoiceResult(err.message);
    }
  };

  const queueCountBadge = useMemo(
    () => `${dashboard.queueDepth || 0} waiting`,
    [dashboard],
  );

  const currentServing = [...bookings, ...walkins].find(
    (item) => item.status === "serving",
  );

  return (
    <div>
      <div className="nav">
        <div className="nav-brand">
          <span></span> MediQueue
        </div>
        <div className="nav-tabs">
          {pages.map(([key, label]) => (
            <button
              key={key}
              className={`nav-tab ${activePage === key ? "active" : ""}`}
              onClick={() => setActivePage(key)}
            >
              {activePage === key ? <span className="dot"></span> : null}
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="page active">
        <div className="hero-row">
          <div>
            <h1>MediQueue AI</h1>
            <p>
              <span className="live-dot"></span>Real-time diagnostic queue
              orchestration
            </p>
          </div>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={loadDemo}>
              Load Demo Data
            </button>
            <button className="btn btn-outline" onClick={resetDemo}>
              Reset Demo
            </button>
            <button className="btn btn-green" onClick={callNext}>
              Call Next
            </button>
          </div>
        </div>

        {demoStatus ? (
          <div className="tip section-gap">{demoStatus}</div>
        ) : null}
        {error ? (
          <div className="notif notif-red section-gap">
            <div className="notif-icon">⚠️</div>
            <div>
              <div className="notif-title">Backend Error</div>
              <div className="notif-body">{error}</div>
            </div>
          </div>
        ) : null}
        {loading ? (
          <div className="tip section-gap">
            Loading latest data from backend...
          </div>
        ) : null}

        <div className="nav-tabs section-gap" style={{ marginBottom: 20 }}>
          {pages.map(([key, label]) => (
            <button
              key={key}
              className={`nav-tab ${activePage === key ? "active" : ""}`}
              onClick={() => setActivePage(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {activePage === "dashboard" && (
          <>
            <div className="grid-4 section-gap">
              <Stat
                label="Patients Today"
                value={dashboard.patientsToday || 0}
                color="var(--blue)"
                sub="Bookings + walk-ins today"
              />
              <Stat
                label="Avg Wait Time"
                value={`${dashboard.avgWait || 0} min`}
                color="var(--amber)"
                sub="Calculated from queue order"
              />
              <Stat
                label="Queue Depth"
                value={dashboard.queueDepth || 0}
                color="var(--purple)"
                sub="Total waiting patients"
              />
              <Stat
                label="Lab Utilization"
                value={`${dashboard.utilization || 0}%`}
                color="var(--green)"
                sub="Based on active lab capacity"
              />
            </div>

            <div className="grid-2 section-gap">
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Live Queue</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="badge badge-amber">{queueCountBadge}</span>
                    <button className="btn btn-sm btn-green" onClick={callNext}>
                      ▶ Call Next
                    </button>
                  </div>
                </div>

                <div style={{ maxHeight: 320, overflowY: "auto" }}>
                  {dashboard.queue?.length ? (
                    dashboard.queue.map((q, i) => (
                      <div key={q.id} className="queue-item">
                        <div className="queue-num">{i + 1}</div>
                        <div className="queue-info">
                          <div className="queue-name">{q.patient_name}</div>
                          <div className="queue-sub">
                            {q.test_type} · {q.source_type}
                          </div>
                        </div>
                        <div className="queue-time">
                          <div className="queue-wait">
                            {q.estimated_wait} min
                          </div>
                          <div className="queue-eta">ETA</div>
                        </div>
                        <div className="queue-actions">
                          <button
                            className="btn btn-sm btn-outline"
                            onClick={() => completeQueue(q.id)}
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="tip">
                      No queue yet. Load demo data or add bookings/walk-ins.
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Lab Status</span>
                  <span className="badge badge-blue">
                    {dashboard.labStatus?.length || 0} Labs Active
                  </span>
                </div>

                <div>
                  {dashboard.labStatus?.length ? (
                    dashboard.labStatus.map((lab) => (
                      <div key={lab.id} className="queue-item">
                        <div className="queue-info">
                          <div className="queue-name">{lab.name}</div>
                          <div className="queue-sub">
                            Capacity {lab.capacity_per_hour}/hour · Avg service{" "}
                            {lab.avg_service_minutes} min
                          </div>
                          <div className="prog-bar">
                            <div
                              className="prog-fill"
                              style={{
                                width: `${Math.min(100, (lab.activeQueue || 0) * 15)}%`,
                                background: "var(--blue)",
                              }}
                            ></div>
                          </div>
                        </div>
                        <span className="badge badge-amber">
                          {lab.activeQueue || 0} waiting
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="tip">No active lab data returned yet.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid-2 section-gap">
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Delay Breakdown</span>
                </div>
                {(dashboard.delayAlerts?.length
                  ? dashboard.delayAlerts
                  : [
                      {
                        level: "low",
                        text: "No critical delay detected right now.",
                      },
                    ]
                ).map((a, idx) => (
                  <div
                    key={idx}
                    className={`notif ${a.level === "high" ? "notif-red" : a.level === "medium" ? "notif-amber" : "notif-green"}`}
                  >
                    <div className="notif-icon">⏱</div>
                    <div>
                      <div className="notif-title">Delay Signal</div>
                      <div className="notif-body">{a.text}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">AI Risk Alert</span>
                </div>
                <div
                  className={`notif ${ai.risk === "high" ? "notif-red" : ai.risk === "medium" ? "notif-amber" : "notif-green"}`}
                >
                  <div className="notif-icon">🤖</div>
                  <div>
                    <div className="notif-title">
                      Prediction Risk: {ai.risk || "low"}
                    </div>
                    <div className="notif-body">{ai.summary}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid-2 section-gap">
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Available Slots</span>
                  <span className="badge badge-green">{slotDate}</span>
                </div>
                <div>
                  {slots.labs?.length ? (
                    slots.labs.map((lab) => (
                      <div
                        key={lab.id}
                        className="slot-row"
                        style={{ marginBottom: 12, alignItems: "stretch" }}
                      >
                        <div className="slot-label" style={{ width: 72 }}>
                          {lab.name}
                        </div>
                        {lab.slots.slice(0, 6).map((s) => (
                          <div
                            key={s.time}
                            className={`slot slot-${s.state}`}
                            title={`${s.time}: ${s.booked}/${s.capacity}`}
                          >
                            {s.time}
                          </div>
                        ))}
                      </div>
                    ))
                  ) : (
                    <div className="tip">Slot engine has no data yet.</div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Current Token</span>
                </div>
                <div className="token-display">
                  <div className="token-number">
                    {currentServing
                      ? currentServing.patient_name.split(" ")[0]
                      : "--"}
                  </div>
                  <div className="token-serving">
                    {currentServing
                      ? `Serving ${currentServing.test_type}`
                      : "No active serving token. Use Call Next."}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Active Alerts</span>
                </div>
                {notifications.slice(0, 4).length ? (
                  notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className={`notif notif-${n.type}`}>
                      <div className="notif-icon">🔔</div>
                      <div>
                        <div className="notif-title">{n.title}</div>
                        <div className="notif-body">{n.message}</div>
                        <div className="notif-time">Audience: {n.audience}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="tip">No active notifications.</div>
                )}
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Notification Log</span>
                </div>
                <div style={{ maxHeight: 280, overflowY: "auto" }}>
                  {notifications.length ? (
                    notifications.map((n) => (
                      <div key={n.id} className="queue-item">
                        <div className="queue-info">
                          <div className="queue-name">{n.title}</div>
                          <div className="queue-sub">{n.message}</div>
                        </div>
                        <div className="queue-time">
                          <div className="queue-eta">{n.type}</div>
                          <div className="queue-eta">{n.audience}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="tip">No notification history yet.</div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {activePage === "booking" && (
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <span className="card-title">Create Booking</span>
              </div>
              <form onSubmit={createBooking}>
                <div className="form-group">
                  <label className="form-label">Patient Name</label>
                  <input
                    className="form-input"
                    value={bookingForm.patientName}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        patientName: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    className="form-input"
                    value={bookingForm.phone}
                    onChange={(e) =>
                      setBookingForm({ ...bookingForm, phone: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Test Type</label>
                  <select
                    className="form-select"
                    value={bookingForm.testType}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        testType: e.target.value,
                      })
                    }
                  >
                    {[
                      "Blood Test",
                      "X-Ray",
                      "MRI",
                      "CT Scan",
                      "ECG",
                      "Ultrasound",
                      "Thyroid Panel",
                      "Diabetes Panel",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select
                      className="form-select"
                      value={bookingForm.priority}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          priority: e.target.value,
                        })
                      }
                    >
                      {["normal", "high", "urgent"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Booking Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={bookingForm.bookingDate}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          bookingDate: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Slot Time</label>
                    <select
                      className="form-select"
                      value={bookingForm.slotTime}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          slotTime: e.target.value,
                        })
                      }
                    >
                      {[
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
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Lab</label>
                    <select
                      className="form-select"
                      value={bookingForm.labId}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          labId: Number(e.target.value),
                        })
                      }
                    >
                      {(labs.length ? labs : [{ id: 1, name: "Lab A" }]).map(
                        (l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>
                <button className="btn btn-primary" type="submit">
                  Create Booking
                </button>
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Booking Result</span>
              </div>
              {bookingResult?.error ? (
                <div className="notif notif-red">
                  <div className="notif-icon">❌</div>
                  <div>
                    <div className="notif-title">Booking failed</div>
                    <div className="notif-body">{bookingResult.error}</div>
                  </div>
                </div>
              ) : bookingResult ? (
                <>
                  <div className="notif notif-green">
                    <div className="notif-icon">✅</div>
                    <div>
                      <div className="notif-title">Booking created</div>
                      <div className="notif-body">
                        Booking ID: {bookingResult.bookingId}
                      </div>
                    </div>
                  </div>
                  <div className="qr-box" style={{ marginTop: 16 }}>
                    <div>
                      <div
                        className="center"
                        style={{
                          color: "#000",
                          fontWeight: 700,
                          marginBottom: 10,
                        }}
                      >
                        {bookingResult.qrCode}
                      </div>
                      <div className="qr-grid">
                        {Array.from({ length: 49 }).map((_, i) => (
                          <div
                            key={i}
                            className="qr-cell"
                            style={{
                              background:
                                Math.random() > 0.45 ? "#000" : "#fff",
                            }}
                          ></div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="tip">
                    Use this QR code on the check-in page to simulate kiosk
                    arrival.
                  </div>
                </>
              ) : (
                <div className="tip">
                  Create a booking to generate queue + QR data.
                </div>
              )}

              <div className="card-header" style={{ marginTop: 20 }}>
                <span className="card-title">Recent Bookings</span>
              </div>
              <div style={{ maxHeight: 240, overflowY: "auto" }}>
                {bookings.length ? (
                  bookings.slice(0, 8).map((b) => (
                    <div key={b.id} className="queue-item">
                      <div className="queue-info">
                        <div className="queue-name">{b.patient_name}</div>
                        <div className="queue-sub">
                          {b.test_type} · {b.slot_time} · {b.lab_name}
                        </div>
                      </div>
                      <span className="badge badge-blue">{b.status}</span>
                    </div>
                  ))
                ) : (
                  <div className="tip">No bookings yet.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {activePage === "walkin" && (
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <span className="card-title">Register Walk-in</span>
              </div>
              <form onSubmit={createWalkin}>
                <div className="form-group">
                  <label className="form-label">Patient Name</label>
                  <input
                    className="form-input"
                    value={walkinForm.patientName}
                    onChange={(e) =>
                      setWalkinForm({
                        ...walkinForm,
                        patientName: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Test Type</label>
                  <select
                    className="form-select"
                    value={walkinForm.testType}
                    onChange={(e) =>
                      setWalkinForm({ ...walkinForm, testType: e.target.value })
                    }
                  >
                    {[
                      "Blood Test",
                      "X-Ray",
                      "MRI",
                      "CT Scan",
                      "ECG",
                      "Ultrasound",
                      "Thyroid Panel",
                      "Diabetes Panel",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Severity</label>
                  <select
                    className="form-select"
                    value={walkinForm.severity}
                    onChange={(e) =>
                      setWalkinForm({ ...walkinForm, severity: e.target.value })
                    }
                  >
                    {["low", "normal", "urgent", "emergency"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <button className="btn btn-primary" type="submit">
                  Add Walk-in
                </button>
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Walk-in Queue</span>
              </div>
              {walkinResult?.error ? (
                <div className="notif notif-red">
                  <div className="notif-icon">❌</div>
                  <div>
                    <div className="notif-title">Walk-in failed</div>
                    <div className="notif-body">{walkinResult.error}</div>
                  </div>
                </div>
              ) : walkinResult ? (
                <div className="notif notif-green">
                  <div className="notif-icon">✅</div>
                  <div>
                    <div className="notif-title">Walk-in added</div>
                    <div className="notif-body">
                      Token: {walkinResult.tokenCode}
                    </div>
                  </div>
                </div>
              ) : null}

              <div style={{ maxHeight: 320, overflowY: "auto" }}>
                {walkins.length ? (
                  walkins.slice(0, 12).map((w) => (
                    <div key={w.id} className="queue-item">
                      <div className="queue-num">
                        {w.token_code?.split("-")[1] || w.id}
                      </div>
                      <div className="queue-info">
                        <div className="queue-name">{w.patient_name}</div>
                        <div className="queue-sub">
                          {w.test_type} · {w.severity}
                        </div>
                      </div>
                      <span
                        className={`badge ${w.status === "served" ? "badge-green" : w.status === "serving" ? "badge-amber" : "badge-blue"}`}
                      >
                        {w.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="tip">No walk-ins yet.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {activePage === "notifications" && (
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <span className="card-title">Send Manual Alert</span>
              </div>
              <form onSubmit={sendAlert}>
                <div className="form-group">
                  <label className="form-label">Title</label>
                  <input
                    className="form-input"
                    value={alertForm.title}
                    onChange={(e) =>
                      setAlertForm({ ...alertForm, title: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Message</label>
                  <textarea
                    className="form-input"
                    rows="4"
                    value={alertForm.message}
                    onChange={(e) =>
                      setAlertForm({ ...alertForm, message: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Type</label>
                    <select
                      className="form-select"
                      value={alertForm.type}
                      onChange={(e) =>
                        setAlertForm({ ...alertForm, type: e.target.value })
                      }
                    >
                      {["amber", "red", "green", "blue"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Audience</label>
                    <select
                      className="form-select"
                      value={alertForm.audience}
                      onChange={(e) =>
                        setAlertForm({ ...alertForm, audience: e.target.value })
                      }
                    >
                      {["patients", "staff", "all"].map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button className="btn btn-primary" type="submit">
                  Send Alert
                </button>
              </form>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Notification Log</span>
              </div>
              <div style={{ maxHeight: 420, overflowY: "auto" }}>
                {notifications.length ? (
                  notifications.map((n) => (
                    <div key={n.id} className={`notif notif-${n.type}`}>
                      <div className="notif-icon">🔔</div>
                      <div>
                        <div className="notif-title">{n.title}</div>
                        <div className="notif-body">{n.message}</div>
                        <div className="notif-time">
                          {new Date(n.created_at).toLocaleString()} ·{" "}
                          {n.audience}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="tip">
                    No notifications yet. Create one from the form.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activePage === "qr" && (
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <span className="card-title">QR / Token Check-in</span>
              </div>
              <div className="form-group">
                <label className="form-label">QR Code or Walk-in Token</label>
                <input
                  className="form-input"
                  value={qrCode}
                  onChange={(e) => setQrCode(e.target.value)}
                  placeholder="Example: QR-XXXXXX"
                />
              </div>
              <button className="btn btn-primary" onClick={checkIn}>
                Check In
              </button>
              {checkinResult ? (
                <div className="tip mt-16">{checkinResult}</div>
              ) : null}
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Latest Generated Code</span>
              </div>
              <div className="qr-box">
                <div>
                  <div
                    className="center"
                    style={{ color: "#000", fontWeight: 700, marginBottom: 10 }}
                  >
                    {qrCode || "NO-CODE"}
                  </div>
                  <div className="qr-grid">
                    {Array.from({ length: 49 }).map((_, i) => (
                      <div
                        key={i}
                        className="qr-cell"
                        style={{
                          background: (i * 7 + 3) % 5 > 1 ? "#000" : "#fff",
                        }}
                      ></div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="tip">
                Create a booking first, then use the generated QR code here.
              </div>
            </div>
          </div>
        )}

        {activePage === "slots" && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Dynamic Slots</span>
              <input
                type="date"
                className="form-input"
                style={{ width: 180 }}
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
              />
            </div>
            {slots.labs?.length ? (
              slots.labs.map((lab) => (
                <div key={lab.id} className="section-gap">
                  <div className="queue-name mb-10">{lab.name}</div>
                  <div
                    className="slot-row"
                    style={{ alignItems: "stretch", flexWrap: "wrap" }}
                  >
                    {lab.slots.map((s) => (
                      <div
                        key={s.time}
                        className={`slot slot-${s.state}`}
                        title={`${s.time} · booked ${s.booked}/${s.capacity}`}
                        style={{ minWidth: 70 }}
                      >
                        {s.time}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="tip">No slots available for this date.</div>
            )}
          </div>
        )}

        {activePage === "ai" && (
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <span className="card-title">AI Predictive Risk</span>
              </div>
              <div
                className={`notif ${ai.risk === "high" ? "notif-red" : ai.risk === "medium" ? "notif-amber" : "notif-green"}`}
              >
                <div className="notif-icon">🧠</div>
                <div>
                  <div className="notif-title">Risk Level: {ai.risk}</div>
                  <div className="notif-body">{ai.summary}</div>
                </div>
              </div>
              <div className="tip">
                This page uses backend-generated predictive simulation, not a
                trained ML model.
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title">Two-Hour Forecast</span>
              </div>
              {ai.forecast?.length ? (
                ai.forecast.map((f, i) => (
                  <div key={i} className="queue-item">
                    <div className="queue-info">
                      <div className="queue-name">{f.slot}</div>
                      <div className="queue-sub">Predicted wait window</div>
                    </div>
                    <span className="badge badge-blue">
                      {f.predicted_wait} min
                    </span>
                  </div>
                ))
              ) : (
                <div className="tip">No forecast yet.</div>
              )}
            </div>
          </div>
        )}

        {activePage === "heatmap" && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Patient Density Heatmap</span>
            </div>
            <div className="heatmap-grid">
              {heatmap.grid?.flat()?.length ? (
                heatmap.grid.flat().map((c, i) => (
                  <div
                    key={i}
                    className="hm-cell"
                    style={{
                      background: `rgba(99,179,237,${Math.max(0.15, c.level / 100)})`,
                    }}
                    title={`${c.day} ${c.hour}:00`}
                  >
                    {c.level}
                  </div>
                ))
              ) : (
                <div className="tip">Heatmap data unavailable.</div>
              )}
            </div>
          </div>
        )}

        {activePage === "nlp" && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">NLP Assistant</span>
            </div>
            <div className="chat-area">
              {chat.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-msg ${msg.role === "bot" ? "bot" : "user"}`}
                >
                  <div className="bubble">{msg.text}</div>
                </div>
              ))}
            </div>
            <div className="chat-input-row">
              <input
                className="form-input"
                value={nlpInput}
                onChange={(e) => setNlpInput(e.target.value)}
                placeholder="Ask about queue, delays, lab load, or slots"
              />
              <button className="btn btn-primary" onClick={askNlp}>
                Ask
              </button>
            </div>
          </div>
        )}

        {activePage === "voice" && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Voice Command Center</span>
            </div>
            <div
              className={`voice-ring ${listening ? "listening" : ""}`}
              onClick={runVoice}
            >
              🎤
            </div>
            <div className="form-group mt-16">
              <label className="form-label">Command</label>
              <input
                className="form-input"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                placeholder='Try "queue status" or "call next patient"'
              />
            </div>
            <button className="btn btn-primary" onClick={runVoice}>
              Run Command
            </button>
            <div className="tip mt-16">{voiceResult}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color, sub }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-val" style={{ color }}>
        {value}
      </div>
      <div className="stat-change">{sub}</div>
    </div>
  );
}

export default App;
