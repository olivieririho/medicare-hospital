const pool = require("../config/database");
const { text, date, positiveId } = require("../middleware/validation");

async function list(req, res) {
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
}

async function create(req, res) {
  const { patientId, doctorId, appointmentId, diagnosis, treatment, notes, recordDate } = req.body;
  const result = await pool.query(`
    INSERT INTO medical_records
      (patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date)
    VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7,CURRENT_DATE))
    RETURNING id, patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date
  `, [
    positiveId(patientId, "Patient"),
    positiveId(doctorId, "Doctor"),
    appointmentId ? positiveId(appointmentId, "Appointment") : null,
    text(diagnosis, "Diagnosis", { max: 4000 }),
    text(treatment, "Treatment", { max: 4000 }),
    text(notes, "Notes", { optional: true, max: 4000 }),
    date(recordDate, "Record date", { optional: true })
  ]);
  res.status(201).json(result.rows[0]);
}

async function update(req, res) {
  const { patientId, doctorId, appointmentId, diagnosis, treatment, notes, recordDate } = req.body;
  const result = await pool.query(`
    UPDATE medical_records SET patient_id=$1, doctor_id=$2, appointment_id=$3,
      diagnosis=$4, treatment=$5, notes=$6, record_date=$7
    WHERE id=$8
    RETURNING id, patient_id, doctor_id, appointment_id, diagnosis, treatment, notes, record_date
  `, [
    positiveId(patientId, "Patient"),
    positiveId(doctorId, "Doctor"),
    appointmentId ? positiveId(appointmentId, "Appointment") : null,
    text(diagnosis, "Diagnosis", { max: 4000 }),
    text(treatment, "Treatment", { max: 4000 }),
    text(notes, "Notes", { optional: true, max: 4000 }),
    date(recordDate, "Record date"),
    positiveId(req.params.id, "Medical record ID")
  ]);
  if (!result.rows.length) return res.status(404).json({ error: "Medical record not found" });
  res.json(result.rows[0]);
}

async function remove(req, res) {
  const result = await pool.query(
    "DELETE FROM medical_records WHERE id=$1 RETURNING id",
    [positiveId(req.params.id, "Medical record ID")]
  );
  if (!result.rows.length) return res.status(404).json({ error: "Medical record not found" });
  res.status(204).end();
}

module.exports = { list, create, update, remove };
