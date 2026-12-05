# MediCare Hospital Management System

MediCare is a fictional hospital management application for an academic DevOps project.

## Student information
- Name: Iriho Olivier
- Registration number: 26RP01132
- Project: Design and Implementation of a Containerized Hospital Management System Using DevOps Practices with Docker and Kubernetes

## Current implementation stage
Frontend and backend implementation is complete. Docker, Kubernetes, and the remaining DevOps work are intentionally deferred until this stage is confirmed.

## Project structure
- `app/server.js` composes middleware and mounts API routes.
- `app/routes/` defines auth, dashboard, patient, doctor, appointment, and medical-record endpoints.
- `app/controllers/` contains the corresponding request handlers.
- `app/config/database.js` configures PostgreSQL using `DATABASE_URL` or local DB variables.
- `app/public/` contains the login entry page, dashboard, styles, and browser scripts.
- `app/package.json` defines the application package; the root `package.json` manages the workspace, shared scripts, and tests.
- `app/.env` is preferred for local application settings. The root `.env` remains a fallback for existing setups. Both are ignored by Git.
- Database SQL and operational scripts remain at the repository root.

## Requirements
- Ubuntu/Linux or WSL2
- Node.js 22 and npm
- PostgreSQL (for database-connected operation)
- Docker (for containerized deployment)
- Kubernetes and Minikube (for later orchestration stage)

## Environment setup
```bash
cd ~/MediCare
cp -n app/.env.example app/.env
npm install
```

The app loads `app/.env` first and the repository-root `.env` as fallback. Change values locally; neither `.env` file should be committed.

### Connect to Neon PostgreSQL
1. In Neon Console, open the project and select **Connect**. Choose the database and role used by MediCare, then copy the **pooled** connection string (the hostname commonly contains `-pooler`).
2. Put the complete string in `app/.env` as `DATABASE_URL=...`, and set `DB_SSL=true`. Keep the connection string private; never paste it into source code, issues, or commits.
3. Keep `DB_SSL_REJECT_UNAUTHORIZED=true` so the server validates Neon’s TLS certificate. Only change that setting if your provider explicitly requires it and you understand the security trade-off.
4. Apply the schema and fictional seed data using the app's local `.env`:

```bash
cd ~/MediCare
/usr/bin/node scripts/init-db.js
```

Then start the app as usual and verify `curl -i http://127.0.0.1:3000/health` reports `"database":"connected"`. This Neon connection has not been tested until that health check succeeds.

When `DATABASE_URL` is empty, the app continues using the local `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` settings.

## Run the application
Because WSL may expose a Windows Node/npm path, explicitly prefer Linux Node:

```bash
cd ~/MediCare
PATH=/usr/bin:$PATH /usr/bin/node app/server.js
```

Open `http://127.0.0.1:3000/login.html`.

## Health verification
```bash
curl -i http://127.0.0.1:3000/health
```

Before PostgreSQL is running, the current verified response is:

```json
HTTP/1.1 503 Service Unavailable
{"status":"degraded","application":"MediCare API","database":"disconnected"}
```

## Stage 3: local PostgreSQL
Install PostgreSQL on Ubuntu/WSL:

```bash
sudo apt-get update
sudo apt-get install -y postgresql postgresql-client
sudo pg_ctlcluster 18 main start
pg_lsclusters
```

Create and initialize the database:

```bash
sudo -u postgres psql -c "CREATE ROLE medicare LOGIN PASSWORD 'change-this-local-development-password';"
sudo -u postgres createdb -O medicare medicare
PGPASSWORD='change-this-local-development-password' psql -h 127.0.0.1 \
  -U medicare -d medicare -f database/schema.sql
PGPASSWORD='change-this-local-development-password' psql -h 127.0.0.1 \
  -U medicare -d medicare -f database/seed.sql
```

Start the application:

```bash
PATH=/usr/bin:$PATH /usr/bin/node app/server.js
curl -i http://127.0.0.1:3000/health
```

The verified healthy response is:

```json
{"status":"healthy","application":"MediCare API","database":"connected"}
```

Fictional development login: `admin` / `Admin123!`.

## Frontend and backend functionality
- Authentication: bcrypt-hashed credentials, login/logout, regenerated sessions on login, admin/staff roles, and protected dashboard/API routes.
- Dashboard: patient/doctor/appointment totals, scheduled/completed/cancelled counts, and recent appointments.
- Patients: register, list, search by name/ID/telephone, edit, and administrator-only deletion. Inputs are validated server-side.
- Doctors: register, list, search, update contact details and specialties, and administrator-only deletion.
- Appointments: assign a patient and doctor, record date/time/reason, update status, cancel while retaining history, and list history.
- Medical records: add fictional consultation records linked to patients/doctors/appointments, view records, update details, and administrator-only deletion.
- System health: `/health` reports application and PostgreSQL connectivity. Database failures return HTTP 503; errors are logged without exposing stack traces to clients.
- User interface: responsive blue-and-white dashboard, sidebar navigation, data tables, search controls, dialogs, validation feedback, and logout.

The sample accounts are fictional: `admin` / `Admin123!` and `staff` / `Admin123!`. Change these before any public deployment; this is an academic demonstration, not a production clinical system.

Run the app and tests:

```bash
PATH=/usr/bin:$PATH /usr/bin/node app/server.js
curl -i http://127.0.0.1:3000/health
/usr/bin/node --test tests/*.test.js
```

Open `http://127.0.0.1:3000/login.html` and sign in with either sample account. The dashboard route redirects unauthenticated users to the login page.

The integration test covers health, login/logout, protected routes, dashboard summaries, patient/doctor CRUD, appointments, medical records, input validation, and role restrictions. Validation test cases cover bad dates, IDs, times, enums, lengths, and email values.

The tests cover login/logout, protected routes, dashboard summaries, management API CRUD, input validation, and role restrictions. The integration suite creates and removes fictional test rows; run it against an isolated test database, not production data.

Latest structural-refactor verification: **4 tests passed** against an isolated local PostgreSQL test database; five route smoke checks passed. Neon connectivity was not tested. Do not treat Docker or Kubernetes as tested/deployed at this stage.
