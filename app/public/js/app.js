let currentUser = null;
let cache = { patients: [], doctors: [], appointments: [], records: [] };
const dialog = document.getElementById("editor-dialog");
const form = document.getElementById("editor-form");
const fields = document.getElementById("editor-fields");
const message = document.getElementById("editor-message");
const pageMessage = document.getElementById("page-message");

function showPageMessage(text = "") {
  pageMessage.textContent = text;
  pageMessage.classList.toggle("visible", Boolean(text));
}

async function loadSafely(loader) {
  try {
    showPageMessage();
    await loader();
  } catch (error) {
    if (error.message !== "Authentication required") showPageMessage(error.message);
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  if (response.status === 401) {
    window.location.assign("/login.html");
    throw new Error("Authentication required");
  }
  if (response.status === 204) return null;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

function dateOnly(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

async function loadDashboard() {
  const data = await api("/api/dashboard");
  document.getElementById("patient-total").textContent = data.totals.patients;
  document.getElementById("doctor-total").textContent = data.totals.doctors;
  document.getElementById("appointment-total").textContent = data.totals.appointments;
  document.getElementById("scheduled-total").textContent = data.totals.appointmentStatuses.scheduled || 0;
  document.getElementById("completed-total").textContent = data.totals.appointmentStatuses.completed || 0;
  document.getElementById("cancelled-total").textContent = data.totals.appointmentStatuses.cancelled || 0;
  document.getElementById("recent-appointments").innerHTML = data.recentAppointments.map(row => `
    <tr><td>${escapeHtml(row.patient_name)}</td><td>${escapeHtml(row.doctor_name)}</td>
    <td>${escapeHtml(dateOnly(row.appointment_date))}</td><td>${escapeHtml(row.appointment_time)}</td>
    <td>${escapeHtml(row.status)}</td></tr>`).join("") || "<tr><td colspan=\"5\">No appointments yet</td></tr>";
}

async function loadPatients() {
  const search = document.getElementById("patient-search").value;
  cache.patients = await api(`/api/patients?search=${encodeURIComponent(search)}`);
  document.getElementById("patients-table").innerHTML = cache.patients.map(row => `
    <tr><td>${escapeHtml(row.patient_number)}</td><td>${escapeHtml(row.full_name)}</td>
    <td>${escapeHtml(row.gender)}</td><td>${escapeHtml(dateOnly(row.date_of_birth))}</td>
    <td>${escapeHtml(row.telephone)}</td><td>${escapeHtml(row.address)}</td>
    <td><button class="action" data-edit="patient" data-id="${row.id}">Edit</button>
    ${currentUser.role === "admin" ? `<button class="action danger" data-delete="patient" data-id="${row.id}">Delete</button>` : ""}</td></tr>
  `).join("") || "<tr><td colspan=\"7\">No patients found</td></tr>";
}

async function loadDoctors() {
  const search = document.getElementById("doctor-search").value;
  cache.doctors = await api(`/api/doctors?search=${encodeURIComponent(search)}`);
  document.getElementById("doctors-table").innerHTML = cache.doctors.map(row => `
    <tr><td>${escapeHtml(row.doctor_number)}</td><td>${escapeHtml(row.full_name)}</td>
    <td>${escapeHtml(row.specialty)}</td><td>${escapeHtml(row.telephone)}</td>
    <td>${escapeHtml(row.email)}</td><td>${row.is_active ? "Active" : "Inactive"}</td>
    <td><button class="action" data-edit="doctor" data-id="${row.id}">Edit</button>
    ${currentUser.role === "admin" ? `<button class="action danger" data-delete="doctor" data-id="${row.id}">Delete</button>` : ""}</td></tr>
  `).join("") || "<tr><td colspan=\"7\">No doctors found</td></tr>";
}

async function loadAppointments() {
  cache.appointments = await api("/api/appointments");
  document.getElementById("appointments-table").innerHTML = cache.appointments.map(row => `
    <tr><td>${escapeHtml(row.patient_name)}</td><td>${escapeHtml(row.doctor_name)}</td>
    <td>${escapeHtml(dateOnly(row.appointment_date))}</td><td>${escapeHtml(row.appointment_time)}</td>
    <td>${escapeHtml(row.status)}</td>
    <td><button class="action" data-edit="appointment" data-id="${row.id}">Edit/status</button>
    <button class="action danger" data-delete="appointment" data-id="${row.id}">Cancel</button></td></tr>
  `).join("") || "<tr><td colspan=\"6\">No appointments found</td></tr>";
}

async function loadRecords() {
  cache.records = await api("/api/medical-records");
  document.getElementById("records-table").innerHTML = cache.records.map(row => `
    <tr><td>${escapeHtml(dateOnly(row.record_date))}</td><td>${escapeHtml(row.patient_name)}</td>
    <td>${escapeHtml(row.doctor_name)}</td><td>${escapeHtml(row.diagnosis)}</td>
    <td>${escapeHtml(row.treatment)}</td>
    <td><button class="action" data-edit="record" data-id="${row.id}">Edit</button>
    ${currentUser.role === "admin" ? `<button class="action danger" data-delete="record" data-id="${row.id}">Delete</button>` : ""}</td></tr>
  `).join("") || "<tr><td colspan=\"6\">No medical records found</td></tr>";
}

async function loadSystem() {
  const response = await fetch("/health");
  const health = await response.json();
  document.getElementById("system-db").textContent = health.database;
  document.getElementById("system-health").textContent = `${health.status} (HTTP ${response.status})`;
}

function field(name, label, type = "text", value = "", required = true) {
  return `<label>${escapeHtml(label)}<input name="${name}" type="${type}" value="${escapeHtml(value)}" ${required ? "required" : ""}></label>`;
}

function select(name, label, options, value = "") {
  return `<label>${escapeHtml(label)}<select name="${name}">${options.map(option => {
    const [optionValue, optionLabel] = Array.isArray(option) ? option : [option, option];
    return `<option value="${escapeHtml(optionValue)}" ${String(optionValue) === String(value) ? "selected" : ""}>${escapeHtml(optionLabel)}</option>`;
  }).join("")}</select></label>`;
}

async function openEditor(type, item = null) {
  const isEdit = Boolean(item);
  document.getElementById("editor-title").textContent = `${isEdit ? "Edit" : "Add"} ${type === "record" ? "medical record" : type}`;
  message.textContent = "";
  form.dataset.type = type;
  form.dataset.id = item?.id || "";
  let html = "";

  if (type === "patient") {
    html = field("patientNumber", "Patient ID", "text", item?.patient_number)
      + field("fullName", "Full name", "text", item?.full_name)
      + select("gender", "Gender", ["Female", "Male", "Other"], item?.gender)
      + field("dateOfBirth", "Date of birth", "date", dateOnly(item?.date_of_birth))
      + field("telephone", "Telephone", "tel", item?.telephone)
      + field("address", "Address", "text", item?.address)
      + field("registrationDate", "Registration date", "date", dateOnly(item?.registration_date), false);
  } else if (type === "doctor") {
    html = field("doctorNumber", "Doctor ID", "text", item?.doctor_number)
      + field("fullName", "Full name", "text", item?.full_name)
      + field("specialty", "Specialty", "text", item?.specialty)
      + field("telephone", "Telephone", "tel", item?.telephone)
      + field("email", "Email", "email", item?.email)
      + select("isActive", "Status", [["true", "Active"], ["false", "Inactive"]], String(item?.is_active ?? true));
  } else if (type === "appointment") {
    const patientOptions = cache.patients.map(row => [row.id, row.full_name]);
    const doctorOptions = cache.doctors.map(row => [row.id, row.full_name]);
    html = select("patientId", "Patient", patientOptions, item?.patient_id)
      + select("doctorId", "Doctor", doctorOptions, item?.doctor_id)
      + field("appointmentDate", "Date", "date", dateOnly(item?.appointment_date))
      + field("appointmentTime", "Time", "time", item?.appointment_time)
      + select("status", "Status", ["scheduled", "completed", "cancelled"], item?.status || "scheduled")
      + field("reason", "Reason", "text", item?.reason || "", false);
  } else if (type === "record") {
    const patientOptions = cache.patients.map(row => [row.id, row.full_name]);
    const doctorOptions = cache.doctors.map(row => [row.id, row.full_name]);
    html = select("patientId", "Patient", patientOptions, item?.patient_id)
      + select("doctorId", "Doctor", doctorOptions, item?.doctor_id)
      + `<label>Diagnosis<textarea name="diagnosis" required>${escapeHtml(item?.diagnosis || "")}</textarea></label>`
      + `<label>Treatment<textarea name="treatment" required>${escapeHtml(item?.treatment || "")}</textarea></label>`
      + `<label>Notes<textarea name="notes">${escapeHtml(item?.notes || "")}</textarea></label>`
      + field("recordDate", "Record date", "date", dateOnly(item?.record_date), false);
  }
  fields.innerHTML = html;
  dialog.showModal();
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "";
  const type = form.dataset.type;
  const id = form.dataset.id;
  const payload = Object.fromEntries(new FormData(form).entries());
  if (payload.isActive !== undefined) payload.isActive = payload.isActive === "true";
  const endpoints = {
    patient: "/api/patients",
    doctor: "/api/doctors",
    appointment: "/api/appointments",
    record: "/api/medical-records"
  };
  try {
    await api(id ? `${endpoints[type]}/${id}` : endpoints[type], {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    dialog.close();
    if (type === "patient") loadPatients();
    if (type === "doctor") loadDoctors();
    if (type === "appointment") loadAppointments();
    if (type === "record") loadRecords();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("editor-cancel").addEventListener("click", () => dialog.close());
document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  button.classList.add("active");
  document.getElementById(`${button.dataset.view}-view`).classList.add("active");
  document.getElementById("page-title").textContent = button.textContent;
  const loaders = {
    dashboard: loadDashboard,
    patients: loadPatients,
    doctors: loadDoctors,
    appointments: loadAppointments,
    records: loadRecords,
    system: loadSystem
  };
  loadSafely(loaders[button.dataset.view]);
}));

document.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", async () => {
  try {
    showPageMessage();
    if (button.dataset.add === "appointment" || button.dataset.add === "record") {
      cache.patients = await api("/api/patients");
      cache.doctors = await api("/api/doctors");
    }
    openEditor(button.dataset.add);
  } catch (error) {
    if (error.message !== "Authentication required") showPageMessage(error.message);
  }
}));

document.addEventListener("click", async event => {
  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");
  if (edit) {
    try {
      const type = edit.dataset.edit;
      if (type === "appointment" || type === "record") {
        cache.patients = await api("/api/patients");
        cache.doctors = await api("/api/doctors");
      }
      const item = cache[type === "record" ? "records" : `${type}s`].find(row => row.id === Number(edit.dataset.id));
      openEditor(type, item);
    } catch (error) {
      if (error.message !== "Authentication required") showPageMessage(error.message);
    }
  }
  if (remove) {
    const type = remove.dataset.delete;
    if (!window.confirm(`Delete/cancel this ${type}?`)) return;
    const endpoints = { patient: "/api/patients", doctor: "/api/doctors", appointment: "/api/appointments", record: "/api/medical-records" };
    try {
      await api(`${endpoints[type]}/${remove.dataset.id}`, { method: "DELETE" });
      if (type === "patient") loadPatients();
      if (type === "doctor") loadDoctors();
      if (type === "appointment") loadAppointments();
      if (type === "record") loadRecords();
    } catch (error) {
      showPageMessage(error.message);
    }
  }
});

document.getElementById("patient-search").addEventListener("input", () => loadSafely(loadPatients));
document.getElementById("doctor-search").addEventListener("input", () => loadSafely(loadDoctors));
document.getElementById("logout-button").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) throw new Error("Could not log out. Please try again.");
    window.location.assign("/login.html");
  } catch (error) {
    showPageMessage(error.message);
  }
});

async function initialize() {
  try {
    const result = await api("/api/auth/me");
    currentUser = result.user;
    document.getElementById("current-user").textContent = `${currentUser.fullName} (${currentUser.role})`;
    await loadDashboard();
  } catch (error) {
    if (error.message !== "Authentication required") showPageMessage(error.message);
  }
}

initialize();
