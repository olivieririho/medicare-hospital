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
