INSERT INTO users (username, password_hash, role, full_name)
VALUES
  ('admin', '$2b$12$aSxYRF2rl07Qb.qdii4.ROXSQI83M52fMwzFPnjY/lFwIOGqYANNy', 'admin', 'Academic Administrator'),
  ('staff', '$2b$12$aSxYRF2rl07Qb.qdii4.ROXSQI83M52fMwzFPnjY/lFwIOGqYANNy', 'staff', 'Hospital Staff Member')
ON CONFLICT (username) DO NOTHING;

INSERT INTO patients (patient_number, full_name, gender, date_of_birth, telephone, address)
VALUES
  ('PAT-001', 'Alice Example', 'Female', '1992-05-14', '+250788000001', 'Fictional Address 1, Kigali'),
  ('PAT-002', 'Brian Example', 'Male', '1985-11-02', '+250788000002', 'Fictional Address 2, Kigali')
ON CONFLICT (patient_number) DO NOTHING;

INSERT INTO doctors (doctor_number, full_name, specialty, telephone, email)
VALUES
  ('DOC-001', 'Dr. Grace Example', 'General Medicine', '+250788000101', 'grace.example@medicare.test'),
  ('DOC-002', 'Dr. David Example', 'Pediatrics', '+250788000102', 'david.example@medicare.test')
ON CONFLICT (doctor_number) DO NOTHING;

INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, status, reason)
SELECT p.id, d.id, CURRENT_DATE + 1, '09:30', 'scheduled', 'Routine fictional consultation'
FROM patients p CROSS JOIN doctors d
WHERE p.patient_number = 'PAT-001' AND d.doctor_number = 'DOC-001'
ON CONFLICT DO NOTHING;

INSERT INTO medical_records (patient_id, doctor_id, diagnosis, treatment, notes)
SELECT p.id, d.id, 'Fictional routine-check diagnosis', 'Fictional observation and advice',
       'Sample academic medical record'
FROM patients p CROSS JOIN doctors d
WHERE p.patient_number = 'PAT-002' AND d.doctor_number = 'DOC-002'
  AND NOT EXISTS (
    SELECT 1
    FROM medical_records existing
    WHERE existing.patient_id = p.id
      AND existing.doctor_id = d.id
      AND existing.diagnosis = 'Fictional routine-check diagnosis'
  )
ON CONFLICT DO NOTHING;
