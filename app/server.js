require("dotenv").config();

const path = require("path");
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const pool = require("./config/database");

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"]
    }
  }
}));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-session-secret-change-me",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000
  }
}));
app.use(express.static(path.join(__dirname, "public")));

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Administrator access required" });
  }
  next();
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.get("/health", async (req, res) => {
  let database = "disconnected";
  try {
    await pool.query("SELECT 1");
    database = "connected";
  } catch (error) {
    console.error("Database health check failed:", error.message);
  }

  res.status(database === "connected" ? 200 : 503).json({
    status: database === "connected" ? "healthy" : "degraded",
    application: "MediCare API",
    database
  });
});

app.post("/api/auth/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  try {
    const result = await pool.query(
      "SELECT id, username, password_hash, role, full_name FROM users WHERE username = $1",
      [username]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name
    };
    res.json({ user: req.session.user });
  } catch (error) {
    console.error("Login failed:", error.message);
    res.status(503).json({ error: "Authentication service unavailable" });
  }
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out" });
  });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.session.user });
});

app.get("/api", requireAuth, (req, res) => {
  res.json({ application: "MediCare API", user: req.session.user });
});

app.get("/api/dashboard", requireAuth, asyncRoute(async (req, res) => {
  const [patients, doctors, appointments, recent] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS count FROM patients"),
    pool.query("SELECT COUNT(*)::int AS count FROM doctors WHERE is_active = TRUE"),
    pool.query("SELECT COUNT(*)::int AS count FROM appointments"),
    pool.query(`
      SELECT a.id, p.full_name AS patient_name, d.full_name AS doctor_name,
             a.appointment_date, a.appointment_time, a.status
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      ORDER BY a.appointment_date DESC, a.appointment_time DESC
      LIMIT 5
    `)
  ]);
  res.json({
    totals: {
      patients: patients.rows[0].count,
      doctors: doctors.rows[0].count,
      appointments: appointments.rows[0].count
    },
    recentAppointments: recent.rows
  });
}));

app.get("/api/patients", requireAuth, asyncRoute(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const params = [];
  let query = `
    SELECT id, patient_number, full_name, gender, date_of_birth,
           telephone, address, registration_date
    FROM patients
  `;
  if (search) {
    params.push(`%${search}%`);
    query += ` WHERE full_name ILIKE $1 OR patient_number ILIKE $1 OR telephone ILIKE $1`;
  }
  query += " ORDER BY id DESC";
  const result = await pool.query(query, params);
  res.json(result.rows);
}));

app.post("/api/patients", requireAuth, asyncRoute(async (req, res) => {
  const { patientNumber, fullName, gender, dateOfBirth, telephone, address, registrationDate } = req.body;
  if (!patientNumber || !fullName || !gender || !dateOfBirth || !telephone || !address) {
    return res.status(400).json({ error: "All patient fields are required" });
  }
  const result = await pool.query(`
    INSERT INTO patients
      (patient_number, full_name, gender, date_of_birth, telephone, address, registration_date)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING id, patient_number, full_name, gender, date_of_birth, telephone, address, registration_date
  `, [patientNumber.trim(), fullName.trim(), gender, dateOfBirth, telephone.trim(), address.trim(), registrationDate || new Date().toISOString().slice(0, 10)]);
  res.status(201).json(result.rows[0]);
}));

app.put("/api/patients/:id", requireAuth, asyncRoute(async (req, res) => {
  const { patientNumber, fullName, gender, dateOfBirth, telephone, address, registrationDate } = req.body;
  const result = await pool.query(`
    UPDATE patients SET patient_number=$1, full_name=$2, gender=$3, date_of_birth=$4,
      telephone=$5, address=$6, registration_date=$7
    WHERE id=$8
    RETURNING id, patient_number, full_name, gender, date_of_birth, telephone, address, registration_date
  `, [patientNumber, fullName, gender, dateOfBirth, telephone, address, registrationDate, req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Patient not found" });
  res.json(result.rows[0]);
}));

app.delete("/api/patients/:id", requireAdmin, asyncRoute(async (req, res) => {
  const result = await pool.query("DELETE FROM patients WHERE id=$1 RETURNING id", [req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Patient not found" });
  res.status(204).end();
}));

app.get("/api/doctors", requireAuth, asyncRoute(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const params = search ? [`%${search}%`] : [];
  const where = search ? "WHERE d.full_name ILIKE $1 OR d.specialty ILIKE $1 OR d.doctor_number ILIKE $1" : "";
  const result = await pool.query(`
    SELECT d.id, d.doctor_number, d.full_name, d.specialty, d.telephone, d.email, d.is_active
    FROM doctors d ${where} ORDER BY d.id DESC
  `, params);
  res.json(result.rows);
}));

app.post("/api/doctors", requireAuth, asyncRoute(async (req, res) => {
  const { doctorNumber, fullName, specialty, telephone, email } = req.body;
  if (!doctorNumber || !fullName || !specialty || !telephone || !email) {
    return res.status(400).json({ error: "All doctor fields are required" });
  }
  const result = await pool.query(`
    INSERT INTO doctors (doctor_number, full_name, specialty, telephone, email)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING id, doctor_number, full_name, specialty, telephone, email, is_active
  `, [doctorNumber.trim(), fullName.trim(), specialty.trim(), telephone.trim(), email.trim()]);
  res.status(201).json(result.rows[0]);
}));

app.put("/api/doctors/:id", requireAuth, asyncRoute(async (req, res) => {
  const { doctorNumber, fullName, specialty, telephone, email, isActive } = req.body;
  const result = await pool.query(`
    UPDATE doctors SET doctor_number=$1, full_name=$2, specialty=$3, telephone=$4,
      email=$5, is_active=$6
    WHERE id=$7
    RETURNING id, doctor_number, full_name, specialty, telephone, email, is_active
  `, [doctorNumber, fullName, specialty, telephone, email, isActive !== false, req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Doctor not found" });
  res.json(result.rows[0]);
}));

app.delete("/api/doctors/:id", requireAdmin, asyncRoute(async (req, res) => {
  const result = await pool.query("DELETE FROM doctors WHERE id=$1 RETURNING id", [req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Doctor not found" });
  res.status(204).end();
}));

app.get("/api/appointments", requireAuth, asyncRoute(async (req, res) => {
  const result = await pool.query(`
    SELECT a.id, a.patient_id, p.full_name AS patient_name,
           a.doctor_id, d.full_name AS doctor_name,
           a.appointment_date, a.appointment_time, a.status, a.reason
    FROM appointments a
    JOIN patients p ON p.id=a.patient_id
    JOIN doctors d ON d.id=a.doctor_id
    ORDER BY a.appointment_date DESC, a.appointment_time DESC
  `);
  res.json(result.rows);
}));

app.post("/api/appointments", requireAuth, asyncRoute(async (req, res) => {
  const { patientId, doctorId, appointmentDate, appointmentTime, reason } = req.body;
  if (!patientId || !doctorId || !appointmentDate || !appointmentTime) {
    return res.status(400).json({ error: "Patient, doctor, date and time are required" });
  }
  const result = await pool.query(`
    INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, reason)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING id, patient_id, doctor_id, appointment_date, appointment_time, status, reason
  `, [patientId, doctorId, appointmentDate, appointmentTime, reason || null]);
  res.status(201).json(result.rows[0]);
}));

app.put("/api/appointments/:id", requireAuth, asyncRoute(async (req, res) => {
  const { patientId, doctorId, appointmentDate, appointmentTime, status, reason } = req.body;
  if (!["scheduled", "completed", "cancelled"].includes(status)) {
    return res.status(400).json({ error: "Invalid appointment status" });
  }
  const result = await pool.query(`
    UPDATE appointments SET patient_id=$1, doctor_id=$2, appointment_date=$3,
      appointment_time=$4, status=$5, reason=$6
    WHERE id=$7
    RETURNING id, patient_id, doctor_id, appointment_date, appointment_time, status, reason
  `, [patientId, doctorId, appointmentDate, appointmentTime, status, reason, req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Appointment not found" });
  res.json(result.rows[0]);
}));

app.delete("/api/appointments/:id", requireAuth, asyncRoute(async (req, res) => {
  const result = await pool.query(
    "UPDATE appointments SET status='cancelled' WHERE id=$1 RETURNING id",
    [req.params.id]
  );
  if (!result.rows.length) return res.status(404).json({ error: "Appointment not found" });
  res.status(204).end();
}));

app.get("/api/medical-records", requireAuth, asyncRoute(async (req, res) => {
  const result = await pool.query(`
    SELECT m.id, m.patient_id, p.full_name AS patient_name,
           m.doctor_id, d.full_name AS doctor_name, m.appointment_id,
           m.diagnosis, m.treatment, m.notes, m.record_date
    FROM medical_records m
    JOIN patients p ON p.id=m.patient_id
    JOIN doctors d ON d.id=m.doctor_id
    ORDER BY m.record_date DESC, m.id DESC
  `);
  res.json(result.rows);
}));

app.post("/api/medical-records", requireAuth, asyncRoute(async (req, res) => {
  const { patientId, doctorId, appointmentId, diagnosis, treatment, notes, recordDate } = req.body;
  if (!patientId || !doctorId || !diagnosis || !treatment) {
    return res.status(400).json({ error: "Patient, doctor, diagnosis and treatment are required" });
  }
  const result = await pool.query(`
    INSERT INTO medical_records
      (patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING id, patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date
  `, [patientId, doctorId, appointmentId || null, diagnosis, treatment, notes || null, recordDate || new Date().toISOString().slice(0, 10)]);
  res.status(201).json(result.rows[0]);
}));

app.put("/api/medical-records/:id", requireAuth, asyncRoute(async (req, res) => {
  const { patientId, doctorId, appointmentId, diagnosis, treatment, notes, recordDate } = req.body;
  const result = await pool.query(`
    UPDATE medical_records SET patient_id=$1, doctor_id=$2, appointment_id=$3,
      diagnosis=$4, treatment=$5, notes=$6, record_date=$7
    WHERE id=$8
    RETURNING id, patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date
  `, [patientId, doctorId, appointmentId || null, diagnosis, treatment, notes, recordDate, req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Medical record not found" });
  res.json(result.rows[0]);
}));

app.delete("/api/medical-records/:id", requireAdmin, asyncRoute(async (req, res) => {
  const result = await pool.query("DELETE FROM medical_records WHERE id=$1 RETURNING id", [req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: "Medical record not found" });
  res.status(204).end();
}));

app.use((err, req, res, next) => {
  console.error("Unhandled application error:", err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, "0.0.0.0", () => {
  console.log(`MediCare listening on port ${port}`);
});

function shutdown(signal) {
  console.log(`${signal} received; shutting down gracefully`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
