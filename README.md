# AA018 – Purchase Request Routing Intelligence

Explainable procurement routing using five specialized agents and deterministic rules.

## Technology
- React, TypeScript, Vite
- Python, FastAPI

## Five agents
1. Purchase Intake Agent
2. Budget Agent
3. Supplier Path Agent
4. Exception Agent
5. Purchase Routing Decision Agent

Budget threshold: ₹50,000.

## Run backend
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

## Run frontend
```powershell
cd "$env:USERPROFILE\Downloads\AA018-Purchase-Request-Routing-Intelligence\frontend"
npm run dev
```

Frontend: http://localhost:5173/
Backend: http://127.0.0.1:8000/
API docs: http://127.0.0.1:8000/docs

## Validation
- Backend tests: 7 passed
- API routing: 5/5 passed
- API audit retrieval: 5/5 passed
- Browser workflow: passed
- Browser audit retrieval: passed
- Frontend production build: passed
- npm audit: 0 vulnerabilities

## Limitations
Deterministic routing, in-memory audit records, no live ERP integration. Local validation does not establish cloud deployment or formal certification.
