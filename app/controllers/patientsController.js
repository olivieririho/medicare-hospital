const pool = require("../config/database");
const { text, date, positiveId, oneOf } = require("../middleware/validation");

async function list(req, res) {
  const search = String(req.query.search || "").trim();
  const params = [];
  let query = `
    SELECT id, patient_number, full_name, gender, date_of_birth,
           telephone, address, registration_date
    FROM patients
  `;
  if (search) {
    params.push(`%${search}%`);
    query += " WHERE full_name ILIKE $1 OR patient_number ILIKE $1 OR telephone ILIKE $1";
  }
  query += " ORDER BY id DESC";
  const result = await pool.query(query, params);
  res.json(result.rows);
}

async function create(req, res) {
  const { patientNumber, fullName, gender, dateOfBirth, telephone, address, registrationDate } = req.body;
  const result = await pool.query(`
    INSERT INTO patients
      (patient_number, full_name, gender, date_of_birth, telephone, address, registration_date)
    VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7,CURRENT_DATE))
    RETURNING id, patient_number, full_name, gender, date_of_birth, telephone, address, registration_date
  `, [
    text(patientNumber, "Patient ID", { max: 20 }),
    text(fullName, "Full name", { max: 120 }),
    oneOf(gender, "Gender", ["Female", "Male", "Other"]),
    date(dateOfBirth, "Date of birth", { notFuture: true }),
    text(telephone, "Telephone", { max: 30 }),
    text(address, "Address", { max: 2000 }),
    date(registrationDate, "Registration date", { optional: true })
  ]);
  res.status(201).json(result.rows[0]);
}

async function update(req, res) {
  const { patientNumber, fullName, gender, dateOfBirth, telephone, address, registrationDate } = req.body;
  const result = await pool.query(`
    UPDATE patients SET patient_number=$1, full_name=$2, gender=$3, date_of_birth=$4,
      telephone=$5, address=$6, registration_date=$7
    WHERE id=$8
    RETURNING id, patient_number, full_name, gender, date_of_birth, telephone, address, registration_date
  `, [
    text(patientNumber, "Patient ID", { max: 20 }),
    text(fullName, "Full name", { max: 120 }),
    oneOf(gender, "Gender", ["Female", "Male", "Other"]),
    date(dateOfBirth, "Date of birth", { notFuture: true }),
    text(telephone, "Telephone", { max: 30 }),
    text(address, "Address", { max: 2000 }),
    date(registrationDate, "Registration date"),
    positiveId(req.params.id, "Patient ID")
  ]);
  if (!result.rows.length) return res.status(404).json({ error: "Patient not found" });
  res.json(result.rows[0]);
}

async function remove(req, res) {
  const result = await pool.query(
    "DELETE FROM patients WHERE id=$1 RETURNING id",
    [positiveId(req.params.id, "Patient ID")]
  );
  if (!result.rows.length) return res.status(404).json({ error: "Patient not found" });
  res.status(204).end();
}

module.exports = { list, create, update, remove };
