# AA018 - Purchase Request Routing Intelligence

Explainable procurement routing using five specialized agents and deterministic rules.

## Project overview

A deterministic agentic AI MVP that recommends procurement routes and review levels.

Business Input -> Run-scoped Shared Workflow Context -> Five Agents -> Deterministic Decision -> Explanation -> Audit

The system recommends routes; it does not authorize or execute purchases.

## Technology

- React, TypeScript, Vite
- Python 3.11, FastAPI, Pydantic
- Docker and Docker Compose
- Nginx reverse proxy
- Render cloud hosting

## Five agents

1. Purchase Intake Agent
2. Budget Agent
3. Supplier Path Agent
4. Exception Agent
5. Purchase Routing Decision Agent

Budget review threshold: INR 50,000.

## Deterministic decision priority

1. Missing required category, amount, or cost center -> REQUEST_INFO
2. Budget unavailable or amount above INR 50,000 -> BUDGET_REVIEW
3. Preferred supplier available and no exception -> PREFERRED_SUPPLIER
4. Configured exception reason -> EXCEPTION_REVIEW
5. Otherwise -> STANDARD_PROCUREMENT

The recommendation is a routing suggestion, not a purchase approval.

## Public cloud deployment

The application is deployed using two Render services.

- Public frontend: https://aa018-purchase-routing-frontend.onrender.com
- Backend API: https://aa018-purchase-routing-api.onrender.com
- Backend health: https://aa018-purchase-routing-api.onrender.com/health

### Render backend service

- Service name: aa018-purchase-routing-api
- Runtime: Python 3
- Python version: 3.11.0
- Repository branch: master
- Root directory: repository root
- Build command: `pip install -r backend/requirements.txt`
- Start command: `uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT`

Environment variable:

- `CORS_ORIGINS=https://aa018-purchase-routing-frontend.onrender.com`

### Render frontend static site

- Service name: aa018-purchase-routing-frontend
- Repository branch: master
- Root directory: `frontend`
- Build command: `npm install && npm run build`
- Publish directory: `dist`

Environment variable:

- `VITE_API_BASE_URL=https://aa018-purchase-routing-api.onrender.com`

The frontend uses this configured backend URL for health checks, workflow submission, and audit retrieval. The backend CORS configuration allows the deployed frontend origin.

No credentials or API secrets are required in the repository. Deployment configuration is supplied through the hosting service environment settings.

### Cloud validation evidence

A workflow was submitted through the public frontend and its audit was retrieved from the deployed backend.

- Request ID: `PR-2026-001`
- Workflow ID: `WF-D711BA3D`
- Audit reference: `AUDIT-WF-D711BA3D`
- Final recommendation: `PREFERRED_SUPPLIER`
- Explanation: Preferred supplier is available and no exception was identified.
- Triggered rule: `PREFERRED_SUPPLIER_ROUTE`
- Agent execution: all five agents completed in the defined sequence
- Errors: none (`[]`)
- Fallback information: `null`
- Audit retrieval through the public backend: passed

The frontend displayed API Connected and showed the workflow result, agent outputs, shared workflow context, decision explanation, and audit details.

Note: Render free services may spin down when inactive. The first request after inactivity can take longer while the service starts.

## Run locally with Docker

From the project root:

- Build: `docker compose build`
- Start: `docker compose up -d`
- Status: `docker compose ps`
- Stop: `docker compose down`

Local URLs:

- Frontend: http://localhost:3010/
- Backend health: http://localhost:8010/health
- Frontend health: http://localhost:3010/health
- API documentation: http://localhost:8010/docs

### Docker port mapping

| Service | Host port | Container port |
|---|---:|---:|
| Frontend / Nginx | 3010 | 80 |
| Backend / FastAPI | 8010 | 8000 |

Nginx forwards API and health requests to the backend service inside the Docker Compose network.

## Local development

Backend:

`.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000`

Frontend (run inside the frontend directory):

`npm run dev`

For local Vite development, leave `VITE_API_BASE_URL` empty so the Vite development proxy is used. For a hosted frontend, set it to the public backend API URL.

## Validation

- Backend automated tests: 7 passed
- API routing scenarios: 5/5 passed
- API audit retrieval scenarios: 5/5 passed
- Frontend production build: passed
- npm audit: 0 vulnerabilities
- Docker Compose configuration: valid
- Backend and frontend Docker images: built successfully
- Both Docker containers: healthy
- Frontend through Nginx: passed
- Five-agent Docker workflow: passed
- Docker audit retrieval: passed
- Public cloud frontend: loaded successfully
- Public backend health endpoint: healthy
- Hosted frontend-to-backend connection: passed
- Public cloud five-agent workflow: passed
- Public cloud audit retrieval: passed

## Docker workflow evidence

- Workflow ID: `WF-C5A0A48D`
- Audit reference: `AUDIT-WF-C5A0A48D`
- Recommendation: `PREFERRED_SUPPLIER`
- Triggered rule: `PREFERRED_SUPPLIER_ROUTE`
- Errors: none

## Limitations

- Routing is deterministic and rule-based.
- Audit records are stored in memory and are lost when the backend restarts or is redeployed.
- No live ERP or supplier integration is implemented.
- The application does not authorize, place, or execute purchases.
- The system provides procurement routing recommendations only.
- Cloud deployment and successful validation do not constitute production security certification or formal program acceptance.
- No LangGraph or LLM-based workflow features are included in this phase.
