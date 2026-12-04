# Architecture

React frontend → FastAPI backend → five sequential agents → deterministic recommendation → explanation → audit record.

## Agents
1. Purchase Intake Agent
2. Budget Agent
3. Supplier Path Agent
4. Exception Agent
5. Purchase Routing Decision Agent

## API
- GET /
- GET /health
- POST /api/purchase-requests/route
- GET /api/audits/{audit_reference}

Audit records include workflow ID, request reference, timestamp, agent execution sequence and outputs, triggered rules, recommendation, errors and fallback information.

Audit storage is in memory. No external ERP integration or automatic purchasing is included.
