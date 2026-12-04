const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { app, pool } = require("../app/server");

test("authentication, dashboard, and management APIs work end to end", async t => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let patientId;
  let doctorId;
  let appointmentId;
  let recordId;
  let adminCookie;

  t.after(async () => {
    if (patientId) {
      await pool.query("DELETE FROM medical_records WHERE patient_id=$1", [patientId]);
      await pool.query("DELETE FROM appointments WHERE patient_id=$1", [patientId]);
      await pool.query("DELETE FROM patients WHERE id=$1", [patientId]);
    }
    if (doctorId) await pool.query("DELETE FROM doctors WHERE id=$1", [doctorId]);
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  });

  async function request(path, { method = "GET", body, cookie } = {}) {
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (cookie) headers.Cookie = cookie;
    return fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual"
    });
  }

  async function signIn(username) {
    const response = await request("/api/auth/login", {
      method: "POST",
      body: { username, password: "Admin123!" }
    });
    assert.equal(response.status, 200);
    return response.headers.getSetCookie()[0].split(";")[0];
  }

  const health = await request("/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), {
    status: "healthy",
    application: "MediCare API",
    database: "connected"
  });

  assert.equal((await request("/api/patients")).status, 401);
  assert.equal((await request("/dashboard.html")).status, 303);
  assert.equal((await request("/api/auth/login", {
    method: "POST",
    body: { username: "admin", password: "" }
  })).status, 400);

  adminCookie = await signIn("admin");
  const meResponse = await request("/api/auth/me", { cookie: adminCookie });
  assert.equal((await meResponse.json()).user.role, "admin");

  const dashboardResponse = await request("/api/dashboard", { cookie: adminCookie });
  assert.equal(dashboardResponse.status, 200);
  const dashboard = await dashboardResponse.json();
  assert.equal(typeof dashboard.totals.patients, "number");
  assert.equal(typeof dashboard.totals.doctors, "number");
  assert.equal(typeof dashboard.totals.appointments, "number");
  assert.ok(dashboard.recentAppointments.length >= 1);
  assert.ok(Object.hasOwn(dashboard.totals, "appointmentStatuses"));

  const today = new Date().toISOString().slice(0, 10);
  const invalidPatient = await request("/api/patients", {
    method: "POST",
    cookie: adminCookie,
    body: { patientNumber: "BAD", fullName: "Bad Date", gender: "Other", dateOfBirth: "2025-02-30", telephone: "1", address: "test" }
  });
  assert.equal(invalidPatient.status, 400);

  const patientResponse = await request("/api/patients", {
    method: "POST",
    cookie: adminCookie,
    body: {
      patientNumber: `T${Date.now()}`,
      fullName: "Fictional Integration Patient",
      gender: "Female",
      dateOfBirth: "2001-06-15",
      telephone: "+250788999991",
      address: "Fictional integration-test address",
      registrationDate: today
    }
  });
  assert.equal(patientResponse.status, 201);
  const patient = await patientResponse.json();
  patientId = patient.id;
  assert.equal(patient.date_of_birth, "2001-06-15");

  const searchResponse = await request("/api/patients?search=Integration", { cookie: adminCookie });
  assert.ok((await searchResponse.json()).some(row => row.id === patientId));

  const patientUpdate = await request(`/api/patients/${patientId}`, {
    method: "PUT",
    cookie: adminCookie,
    body: {
      patientNumber: patient.patient_number,
      fullName: "Updated Fictional Patient",
      gender: "Female",
      dateOfBirth: "2001-06-15",
      telephone: "+250788999992",
      address: "Updated fictional address",
      registrationDate: today
    }
  });
  assert.equal(patientUpdate.status, 200);
  assert.equal((await patientUpdate.json()).full_name, "Updated Fictional Patient");

  const doctorResponse = await request("/api/doctors", {
    method: "POST",
    cookie: adminCookie,
    body: {
      doctorNumber: `D${Date.now()}`,
      fullName: "Dr Fictional Integration",
      specialty: "Integration Testing",
      telephone: "+250788999993",
      email: `doctor-${Date.now()}@medicare.test`
    }
  });
  assert.equal(doctorResponse.status, 201);
  const doctor = await doctorResponse.json();
  doctorId = doctor.id;
  const doctorUpdate = await request(`/api/doctors/${doctorId}`, {
    method: "PUT",
    cookie: adminCookie,
    body: {
      doctorNumber: doctor.doctor_number,
      fullName: doctor.full_name,
      specialty: "Updated Integration Testing",
      telephone: doctor.telephone,
      email: doctor.email,
      isActive: true
    }
  });
  assert.equal((await doctorUpdate.json()).specialty, "Updated Integration Testing");

  const appointmentResponse = await request("/api/appointments", {
    method: "POST",
    cookie: adminCookie,
    body: {
      patientId,
      doctorId: 1,
      appointmentDate: "2099-12-10",
      appointmentTime: "10:30",
      reason: "Fictional integration appointment"
    }
  });
  assert.equal(appointmentResponse.status, 201);
  const appointment = await appointmentResponse.json();
  appointmentId = appointment.id;

  const appointmentUpdate = await request(`/api/appointments/${appointmentId}`, {
    method: "PUT",
    cookie: adminCookie,
    body: {
      patientId,
      doctorId: 1,
      appointmentDate: "2099-12-10",
      appointmentTime: "11:00",
      status: "completed",
      reason: "Updated fictional appointment"
    }
  });
  assert.equal((await appointmentUpdate.json()).status, "completed");
  assert.ok((await (await request("/api/appointments", { cookie: adminCookie })).json())
    .some(row => row.id === appointmentId));

  const recordResponse = await request("/api/medical-records", {
    method: "POST",
    cookie: adminCookie,
    body: {
      patientId,
      doctorId: 1,
      appointmentId,
      diagnosis: "Fictional test diagnosis",
      treatment: "Fictional test treatment",
      notes: "Academic test data",
      recordDate: today
    }
  });
  assert.equal(recordResponse.status, 201);
  const record = await recordResponse.json();
  recordId = record.id;
  const recordUpdate = await request(`/api/medical-records/${recordId}`, {
    method: "PUT",
    cookie: adminCookie,
    body: {
      patientId,
      doctorId: 1,
      appointmentId,
      diagnosis: "Updated fictional diagnosis",
      treatment: "Updated fictional treatment",
      notes: "Updated academic test data",
      recordDate: today
    }
  });
  assert.equal((await recordUpdate.json()).diagnosis, "Updated fictional diagnosis");
  assert.ok((await (await request("/api/medical-records", { cookie: adminCookie })).json())
    .some(row => row.id === recordId));

  const staffCookie = await signIn("staff");
  assert.equal((await request(`/api/patients/${patientId}`, {
    method: "DELETE",
    cookie: staffCookie
  })).status, 403);
  assert.equal((await request(`/api/medical-records/${recordId}`, {
    method: "DELETE",
    cookie: staffCookie
  })).status, 403);

  assert.equal((await request(`/api/appointments/${appointmentId}`, {
    method: "DELETE",
    cookie: adminCookie
  })).status, 204);
  assert.equal((await request(`/api/medical-records/${recordId}`, {
    method: "DELETE",
    cookie: adminCookie
  })).status, 204);
  recordId = undefined;

  assert.equal((await request(`/api/patients/${patientId}`, {
    method: "DELETE",
    cookie: adminCookie
  })).status, 204);
  patientId = undefined;

  assert.equal((await request(`/api/doctors/${doctorId}`, {
    method: "DELETE",
    cookie: adminCookie
  })).status, 204);
  doctorId = undefined;

  assert.equal((await request("/api/auth/logout", {
    method: "POST",
    cookie: adminCookie
  })).status, 200);
  assert.equal((await request("/api/auth/me", { cookie: adminCookie })).status, 401);
});
