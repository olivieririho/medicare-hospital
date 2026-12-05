const pool = require("../config/database");
const { text, date, positiveId, time, oneOf } = require("../middleware/validation");

async function list(req, res) {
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
}

async function create(req, res) {
  const { patientId, doctorId, appointmentDate, appointmentTime, reason } = req.body;
  const result = await pool.query(`
    INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, reason)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING id, patient_id, doctor_id, appointment_date, appointment_time, status, reason
  `, [
    positiveId(patientId, "Patient"),
    positiveId(doctorId, "Doctor"),
    date(appointmentDate, "Appointment date"),
    time(appointmentTime, "Appointment time"),
    text(reason, "Reason", { optional: true, max: 2000 })
  ]);
  res.status(201).json(result.rows[0]);
}

async function update(req, res) {
  const { patientId, doctorId, appointmentDate, appointmentTime, status, reason } = req.body;
  const result = await pool.query(`
    UPDATE appointments SET patient_id=$1, doctor_id=$2, appointment_date=$3,
      appointment_time=$4, status=$5, reason=$6
    WHERE id=$7
    RETURNING id, patient_id, doctor_id, appointment_date, appointment_time, status, reason
  `, [
    positiveId(patientId, "Patient"),
    positiveId(doctorId, "Doctor"),
    date(appointmentDate, "Appointment date"),
    time(appointmentTime, "Appointment time"),
    oneOf(status, "Appointment status", ["scheduled", "completed", "cancelled"]),
    text(reason, "Reason", { optional: true, max: 2000 }),
    positiveId(req.params.id, "Appointment ID")
  ]);
  if (!result.rows.length) return res.status(404).json({ error: "Appointment not found" });
  res.json(result.rows[0]);
}

async function cancel(req, res) {
  const result = await pool.query(
    "UPDATE appointments SET status='cancelled' WHERE id=$1 RETURNING id",
    [positiveId(req.params.id, "Appointment ID")]
  );
  if (!result.rows.length) return res.status(404).json({ error: "Appointment not found" });
  res.status(204).end();
}

module.exports = { list, create, update, cancel };
