# AA018 – Purchase Request Routing Intelligence

Explainable procurement routing using five specialized agents and deterministic rules.

## Project overview

A deterministic agentic AI MVP that recommends procurement routes and review levels.

Business Input → Run-scoped Shared Workflow Context → Five Agents → Deterministic Decision → Explanation → Audit

The system recommends routes; it does not authorize or execute purchases.

## Technology

- React, TypeScript, Vite
- Python 3.11, FastAPI, Pydantic
- Docker and Docker Compose
- Nginx reverse proxy

## Five agents

1. Purchase Intake Agent
2. Budget Agent
3. Supplier Path Agent
4. Exception Agent
5. Purchase Routing Decision Agent

Budget threshold: ₹50,000.

## Run with Docker

From the project root:

- Build: docker compose build
- Start: docker compose up -d
- Status: docker compose ps
- Stop: docker compose down

Frontend: http://localhost:3010/
Backend health: http://localhost:8010/health
Frontend health: http://localhost:3010/health
API documentation: http://localhost:8010/docs

## Docker port mapping

| Service | Host port | Container port |
|---|---:|---:|
| Frontend / Nginx | 3010 | 80 |
| Backend / FastAPI | 8010 | 8000 |

Nginx forwards API and health requests to the backend service.

## Local development

Backend: .\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

Frontend: npm run dev (run inside the frontend directory).

## Validation

- Backend tests: 7 passed
- API routing scenarios: 5/5 passed
- API audit retrieval: 5/5 passed
- Frontend production build: passed
- npm audit: 0 vulnerabilities
- Backend and frontend Docker images: built successfully
- Docker Compose configuration: valid
- Both Docker containers: healthy
- Frontend through Nginx: passed
- Five-agent Docker workflow: passed
- Audit retrieval: passed

## Docker workflow evidence

- Workflow ID: WF-C5A0A48D
- Audit reference: AUDIT-WF-C5A0A48D
- Recommendation: PREFERRED_SUPPLIER
- Triggered rule: PREFERRED_SUPPLIER_ROUTE
- Errors: none

## Limitations

- Deterministic, rule-based routing.
- Audit records are stored in memory and lost when the backend restarts.
- No live ERP or supplier integration.
- No automatic purchase authorization or placement.
- Local Docker validation does not establish cloud deployment, production security certification, or formal program acceptance.
- No LangGraph or LLM-based workflow features in this phase.