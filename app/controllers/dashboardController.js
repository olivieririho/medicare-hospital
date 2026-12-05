const pool = require("../config/database");

async function summary(req, res) {
  const [patients, doctors, appointments, appointmentStatuses, recent] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS count FROM patients"),
    pool.query("SELECT COUNT(*)::int AS count FROM doctors WHERE is_active = TRUE"),
    pool.query("SELECT COUNT(*)::int AS count FROM appointments"),
    pool.query(`
      SELECT status, COUNT(*)::int AS count
      FROM appointments
      GROUP BY status
    `),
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
      appointments: appointments.rows[0].count,
      appointmentStatuses: Object.fromEntries(
        appointmentStatuses.rows.map(row => [row.status, row.count])
      )
    },
    recentAppointments: recent.rows
  });
}

module.exports = { summary };
