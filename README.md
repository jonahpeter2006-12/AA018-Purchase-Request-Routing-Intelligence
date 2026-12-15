# AA018 — Purchase Request Routing Intelligence

An explainable, agentic AI procurement-routing application that evaluates purchase requests, recommends the appropriate review path, and records an auditable workflow trace.

**Live application:** https://aa018-purchase-routing-frontend.onrender.com
**Backend health:** https://aa018-purchase-routing-api.onrender.com/health
**Repository:** https://github.com/jonahpeter2006-12/AA018-Purchase-Request-Routing-Intelligence

## Business problem

Purchase requests often arrive with incomplete information, budget constraints, supplier preferences, or exception conditions. Manually identifying the appropriate next step can create inconsistent reviews and limited visibility into why a request was routed.

AA018 demonstrates an explainable workflow that evaluates these conditions and recommends a procurement route.

## Product solution

The application provides four workspaces:

- **New Purchase Request:** submit a request or load a sample scenario.
- **Routing Decision:** inspect the recommendation, policy reasoning, triggered rules, and next action.
- **Cases & Audit Lookup:** revisit browser-local cases and retrieve workflow audit records.
- **Advanced Explainability:** inspect agent outputs, LangGraph execution order, route selection, shared context, and LLM diagnostics.

The system recommends a route. It does not approve, authorize, place, or execute purchases.

## How it works

Business input → shared workflow context → five specialized agents → deterministic decision → conditional route → optional justification summary → explanation and audit.

### Five specialized agents

1. Purchase Intake Agent
2. Budget Agent
3. Supplier Path Agent
4. Exception Agent
5. Purchase Routing Decision Agent

The Purchase Routing Decision Agent applies the deterministic business rules. LangGraph records and controls workflow orchestration; it does not replace the decision policy.

### Deterministic decision priority

The configured budget threshold is **₹50,000**.

| Priority | Condition | Recommendation |
|---|---|---|
| 1 | Category, amount, or cost center is missing | `REQUEST_INFO` |
| 2 | Budget is unavailable or amount exceeds ₹50,000 | `BUDGET_REVIEW` |
| 3 | Preferred supplier is available and no exception exists | `PREFERRED_SUPPLIER` |
| 4 | An exception reason is present | `EXCEPTION_REVIEW` |
| 5 | No earlier condition applies | `STANDARD_PROCUREMENT` |

The priority order matters. For example, a ₹75,000 request is routed to budget review even when a preferred supplier is selected.

### LangGraph conditional routing

| Condition | Recommendation | Route node |
|---|---|---|
| `MISSING_DATA` | `REQUEST_INFO` | `request_info_route` |
| `BUDGET_FLAG` | `BUDGET_REVIEW` | `budget_review_route` |
| `EXCEPTION` | `EXCEPTION_REVIEW` | `exception_review_route` |
| `CLEAN` | `STANDARD_PROCUREMENT` or `PREFERRED_SUPPLIER` | `clean_procurement_route` |

All route paths converge on the explanation and audit stage.

## Controlled LLM contribution

The optional Gemini integration summarizes the purchase justification. It is deliberately outside the authoritative procurement decision.

- It does not select a recommendation or conditional route.
- It cannot approve or authorize a purchase.
- Its output is validated and bounded.
- Missing credentials, invalid responses, or provider errors use a fallback.
- Provider, model, status, fallback, and validation metadata are exposed for inspection and audit.

The deterministic rules remain authoritative whether Gemini succeeds or falls back.

## Demonstrated scenarios

The following two scenarios were submitted to the public cloud backend on **15 December 2026**, and both audit records were retrieved successfully.

| Request | Input | Recommendation | Route |
|---|---|---|---|
| `PR-POST32-001` | ₹32,000; preferred supplier; budget available | `PREFERRED_SUPPLIER` | `CLEAN` |
| `PR-POST32-002` | ₹75,000; preferred supplier; budget available | `BUDGET_REVIEW` | `BUDGET_FLAG` |

Cloud evidence:

- `PR-POST32-001` — workflow `WF-6537FE20`, audit `AUDIT-WF-6537FE20`.
- `PR-POST32-002` — workflow `WF-88C4C41E`, audit `AUDIT-WF-88C4C41E`.
- Both runs reported Gemini success, validation passed, no fallback, and no workflow errors.
- Both audit retrieval requests returned the corresponding recommendation and selected route.

The first scenario's generated summary was identical to its submitted justification. The successful provider and validation status are verified; this example should not be interpreted as evidence of a materially improved summary.

Additional built-in scenarios cover standard procurement, exception review, and missing information. The five deterministic outcomes are also covered by backend tests.

See [DEMO_GUIDE.md](DEMO_GUIDE.md) for the reviewer walkthrough.

## Technical architecture

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python 3.11, FastAPI, Pydantic
- **Orchestration:** LangGraph StateGraph
- **LLM:** Google Gemini through the Google GenAI SDK; optional OpenAI provider support
- **Deployment and local packaging:** Render, Docker, Docker Compose, Nginx

The API exposes:

- `GET /`
- `GET /health`
- `POST /api/purchase-requests/route`
- `GET /api/audits/{audit_reference}`

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISION_RULES.md](docs/DECISION_RULES.md).

## Run locally

### Docker Compose

From the repository root:

```powershell
docker compose build
docker compose up -d
docker compose ps
```

Open:

- Frontend: http://localhost:3010/
- Backend health: http://localhost:8010/health
- API documentation: http://localhost:8010/docs

Stop the services:

```powershell
docker compose down
```

### Local development

Install backend dependencies from the repository root:

```powershell
python -m pip install -r backend/requirements.txt
```

Start the backend in one terminal:

```powershell
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend in another terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

For local Vite development, leave `VITE_API_BASE_URL` empty to use the Vite proxy. For hosted deployment, configure it with the backend URL.

For Gemini summarization, configure `GEMINI_API_KEY` in the backend environment. See `backend/.env.example` for optional LLM settings. Never commit real credentials.

## Validation evidence

Fresh local validation on 15 December 2026:

| Check | Result |
|---|---|
| Backend automated tests | 37 passed |
| Frontend lint | 0 warnings, 0 errors |
| TypeScript check | Passed |
| Vite production build | Passed |

Live cloud validation on 15 December 2026:

- Public frontend returned HTTP 200.
- Backend `/health` returned `healthy`, case ID `AA018`, version `0.1.0`.
- Two purchase-routing requests completed successfully.
- Both corresponding audit records were retrieved.
- Both live requests reported Gemini success, validation passed, and no fallback.

These checks describe the tests and cloud transactions actually performed; they are not a production security certification.

## Screenshots

The following Phase 3.1 workspace screenshots are included as product UI evidence:

![Desktop dashboard](evidence/phase3-1-01-desktop-dashboard.png)

![Routing decision](evidence/phase3-1-02-routing-decision.png)

![Cases and audit](evidence/phase3-1-03-cases-and-audit.png)

![Advanced explainability](evidence/phase3-1-04-advanced-explainability.png)

![Mobile dashboard](evidence/phase3-1-05-mobile-dashboard.png)

## Technical evolution

- **Phase 1:** deterministic procurement-routing workflow.
- **Phase 2.1:** LangGraph linear orchestration and shared workflow context.
- **Phase 2.2:** conditional routing based on the deterministic recommendation.
- **Phase 2.3:** controlled LLM-based justification summarization with validation and fallback.
- **Phase 3.1:** productized procurement workspace with decision, case/audit, and explainability views.
- **Post 3.2:** reviewer-focused documentation, demo scenarios, and final validation evidence.

The evolution adds orchestration, explainability, and a bounded language-model capability without transferring procurement decision authority to an LLM.

## Limitations and non-goals

- Recommendations are deterministic routing suggestions, not purchase approvals.
- No ERP, accounting, or live supplier integration is implemented.
- The application does not place orders or execute purchases.
- Backend audit records are stored in memory and are lost when the backend restarts or is redeployed.
- Recent cases are stored in browser `localStorage` (up to 12 cases); they are not a shared persistent case database.
- Local review statuses are notes, not formal procurement authorization.
- Gemini summarization is optional and depends on provider availability and configuration.
- Render free services may take time to wake after inactivity.

## Project status

Phase 3.1 was accepted by the RealRails reviewer. Post 3.2 packages the product for final demonstration and portfolio presentation.
