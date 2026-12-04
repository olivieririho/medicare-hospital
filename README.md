# MediCare Hospital Management System

MediCare is a fictional hospital management application for an academic DevOps project.

## Student information
- Name: Iriho Olivier
- Registration number: 26RP01132
- Project: Design and Implementation of a Containerized Hospital Management System Using DevOps Practices with Docker and Kubernetes

## Current implementation stage
Stage 2 provides the application foundation:
- Node.js and Express server
- PostgreSQL schema and fictional seed data
- Environment-variable template
- Secure password hashing dependency
- Session-based login and logout
- Protected-session API
- Login page
- Health endpoint
- Git ignore and Docker ignore files

## Requirements
- Ubuntu/Linux or WSL2
- Node.js 22 and npm
- PostgreSQL (for database-connected operation)
- Docker (for containerized deployment)
- Kubernetes and Minikube (for later orchestration stage)

## Environment setup
```bash
cd ~/MediCare
cp -n .env.example .env
npm install
```

Change the values in `.env` locally. Never commit `.env`.

## Run the foundation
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

## Stage 4: application modules
The application now includes:
- Session login, logout, protected APIs, and administrator/staff roles
- Dashboard totals and recent appointment history
- Patient registration, search, update, and administrator deletion
- Doctor registration, specialty management, update, and administrator deletion
- Appointment creation, patient/doctor assignment, status updates, and cancellation
- Fictional medical record creation, linking, viewing, updates, and administrator deletion
- Responsive sidebar frontend and system-health view

Start and verify:

```bash
PATH=/usr/bin:$PATH /usr/bin/node app/server.js
curl -i http://127.0.0.1:3000/health
curl -i http://127.0.0.1:3000/dashboard.html
```

Open `http://127.0.0.1:3000/login.html` and sign in with `admin` / `Admin123!`.
The verified live dashboard showed:
- 2 patients
- 2 doctors
- 2 appointments after validation
- Recent appointment history

Authorization verification:
- Staff can use application APIs but receives HTTP 403 when attempting administrator-only delete operations.
- Unauthenticated API requests receive HTTP 401.
