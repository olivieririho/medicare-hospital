const pool = require("../config/database");
const { text, positiveId, email } = require("../middleware/validation");

async function list(req, res) {
  const search = String(req.query.search || "").trim();
  const params = search ? [`%${search}%`] : [];
  const where = search
    ? "WHERE d.full_name ILIKE $1 OR d.specialty ILIKE $1 OR d.doctor_number ILIKE $1"
    : "";
  const result = await pool.query(`
    SELECT d.id, d.doctor_number, d.full_name, d.specialty, d.telephone, d.email, d.is_active
    FROM doctors d ${where} ORDER BY d.id DESC
  `, params);
  res.json(result.rows);
}

async function create(req, res) {
  const { doctorNumber, fullName, specialty, telephone, email: doctorEmail } = req.body;
  const result = await pool.query(`
    INSERT INTO doctors (doctor_number, full_name, specialty, telephone, email)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING id, doctor_number, full_name, specialty, telephone, email, is_active
  `, [
    text(doctorNumber, "Doctor ID", { max: 20 }),
    text(fullName, "Full name", { max: 120 }),
    text(specialty, "Specialty", { max: 80 }),
    text(telephone, "Telephone", { max: 30 }),
    email(doctorEmail)
  ]);
  res.status(201).json(result.rows[0]);
}

async function update(req, res) {
  const { doctorNumber, fullName, specialty, telephone, email: doctorEmail, isActive } = req.body;
  const result = await pool.query(`
    UPDATE doctors SET doctor_number=$1, full_name=$2, specialty=$3, telephone=$4,
      email=$5, is_active=$6
    WHERE id=$7
    RETURNING id, doctor_number, full_name, specialty, telephone, email, is_active
  `, [
    text(doctorNumber, "Doctor ID", { max: 20 }),
    text(fullName, "Full name", { max: 120 }),
    text(specialty, "Specialty", { max: 80 }),
    text(telephone, "Telephone", { max: 30 }),
    email(doctorEmail),
    isActive === false || isActive === "false" ? false : true,
    positiveId(req.params.id, "Doctor ID")
  ]);
  if (!result.rows.length) return res.status(404).json({ error: "Doctor not found" });
  res.json(result.rows[0]);
}

async function remove(req, res) {
  const result = await pool.query(
    "DELETE FROM doctors WHERE id=$1 RETURNING id",
    [positiveId(req.params.id, "Doctor ID")]
  );
  if (!result.rows.length) return res.status(404).json({ error: "Doctor not found" });
  res.status(204).end();
}

module.exports = { list, create, update, remove };
