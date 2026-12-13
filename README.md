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

## Current Validation — Phase 3.1

- Backend automated tests: 37 passed.
- Frontend lint: passed with zero warnings and zero errors.
- TypeScript/Vite production build: passed.
- Deterministic recommendation outcomes covered by backend tests: `REQUEST_INFO`, `BUDGET_REVIEW`, `PREFERRED_SUPPLIER`, `EXCEPTION_REVIEW`, and `STANDARD_PROCUREMENT`.
- Live Render frontend: HTTP 200; deployed JavaScript bundle contains the Phase 3.1 workspace labels.
- Live Render backend health: healthy (`AA018`, version `0.1.0`).

The live checks above confirm that the public frontend is serving the Phase 3.1 workspace labels and that the backend health endpoint responds successfully. They do not represent a new end-to-end cloud purchase-routing test.

Historical Docker and earlier cloud validation evidence is retained in the sections below.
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
- Phase 1 used sequential orchestration. Phase 2.1 migrated the workflow to LangGraph linear orchestration. Phase 2.2 added conditional routing. Phase 2.3 adds optional LLM-based procurement-justification summarization. The deterministic decision agent remains the sole authority for procurement recommendations and routing.

## Phase 2.1 - LangGraph Linear Orchestration

The existing deterministic purchase-routing workflow now executes through a compiled LangGraph StateGraph. The existing five agents and procurement decision rules are reused without changing their business logic.

### Component mapping

| Existing component | LangGraph implementation |
|---|---|
| Run-scoped WorkflowContext | PurchaseWorkflowGraphState |
| Sequential workflow service | Compiled StateGraph |
| Purchase Intake Agent | purchase_intake node |
| Budget Agent | budget node |
| Supplier Path Agent | supplier_path node |
| Exception Agent | exception node |
| Purchase Routing Decision Agent | routing_decision node |
| Explanation and audit creation | explanation_audit node |

### Linear execution order

START -> initialize_context -> purchase_intake -> budget -> supplier_path -> exception -> routing_decision -> explanation_audit -> END

Each completed node adds an entry to `node_trace`, including the node name, completion status, workflow ID, and output summary. The trace is included in the workflow API response.

### Phase 2.1 scope

- Existing five agent implementations are reused.
- Existing deterministic procurement rules are preserved.
- The graph uses linear edges only; conditional routing has not been introduced.
- No LLM, RAG, vector database, or MCP features are included.
- Existing recommendation, explanation, and audit behavior is preserved.
- The frontend continues to use the existing workflow response fields.

### Local validation

- LangGraph dependency: `langgraph==1.3.0`
- Graph compilation and node execution: passed
- Original backend tests: 7 passed
- Additional graph tests: 3 passed
- Combined backend tests: 10 passed
- Preferred supplier recommendation parity: passed
- Five-agent audit sequence and audit retrieval: passed
- Local FastAPI health and workflow API validation: passed
- Frontend production build: passed

Phase 2.1 migration validation was performed locally. The subsequent Phase 2.2 implementation was successfully deployed to Render; see the Phase 2.2 cloud validation section below.

## Phase 2.2 - LangGraph Conditional Routing

Phase 2.2 evolves the Phase 2.1 LangGraph workflow by adding meaningful conditional routing after the `routing_decision` node.

The five existing agents and the deterministic purchase-routing decision logic remain unchanged. The decision agent remains the sole authority for determining the business recommendation. LangGraph uses that recommendation to select the appropriate workflow route.

### Conditional route mapping

| Route condition | Final recommendation | LangGraph route node |
|---|---|---|
| MISSING_DATA | REQUEST_INFO | `request_info_route` |
| BUDGET_FLAG | BUDGET_REVIEW | `budget_review_route` |
| EXCEPTION | EXCEPTION_REVIEW | `exception_review_route` |
| CLEAN | STANDARD_PROCUREMENT or PREFERRED_SUPPLIER | `clean_procurement_route` |

All four route nodes converge on `explanation_audit`, which creates the explanation and stores the audit record.

### Workflow execution

START -> initialize_context -> purchase_intake -> budget -> supplier_path -> exception -> routing_decision -> conditional route -> explanation_audit -> END

The selected route does not authorize, approve, place, or execute a purchase. It records the workflow path corresponding to the recommendation already produced by the deterministic decision agent.

### Workflow context and audit trace

The workflow response exposes:

- `selected_route`: selected route identifier.
- `route_condition`: explanation of the condition that selected the route.
- `node_trace`: ordered execution trace containing completed graph nodes and their output summaries.

The audit record also stores `selected_route`, `route_condition`, and the complete `node_trace`. The `explanation_audit` node is included in the trace before the audit record is created, so the stored trace includes the final workflow node.

### Frontend changes

The frontend displays the four conditional route branches, the selected route, its condition, and the actual graph node execution trace. Audit lookup also displays the stored route metadata and trace.

### Phase 2.2 local validation

- Backend Python compilation: passed.
- Backend automated tests: 15 passed.
- Frontend TypeScript and production build: passed.
- Git whitespace check: passed.
- Conditional route scenarios: covered by graph tests.
- Audit route metadata and node trace: covered by graph tests and workflow inspection.

Phase 2.2 was successfully deployed to the public Render services.

### Phase 2.2 cloud deployment validation

- Frontend: https://aa018-purchase-routing-frontend.onrender.com
- Backend: https://aa018-purchase-routing-api.onrender.com
- API documentation: https://aa018-purchase-routing-api.onrender.com/docs
- Backend health endpoint: healthy.
- Backend root phase label: Phase 2.2 - LangGraph Conditional Routing.
- Frontend HTTP response: 200.
- Frontend phase label and API connection: verified.
- Live API routing scenarios: 5/5 passed.
- Selected route and routing condition: verified for all five scenarios.
- Audit route metadata and complete node trace: verified.
- Deployed commit: `be5dbb143957b76d62d0d4c86ada94907ad55715`.

The Render deployment was validated against the Phase 2.2 conditional-routing implementation.

### Phase 2.2 scope boundaries

- Existing five agent implementations and responsibilities are preserved.
- Existing deterministic recommendation priority is preserved.
- Conditional routing is based on the final recommendation.
- All four route nodes converge on `explanation_audit`.
- No LLM, RAG, vector database, or MCP functionality is introduced.
- No external ERP or supplier integration is introduced.
- The application continues to recommend procurement routes; it does not authorize or execute purchases.

## Phase 2.3 - Controlled LLM Justification Summarization

Phase 2.3 introduces an optional LLM capability that summarizes the
requester's procurement justification. It does not replace or influence
the deterministic procurement decision.

### LLM responsibility and boundaries

- The requester can provide an optional justification of up to 1,000 characters.
- A dedicated LangGraph `summarize_justification` node processes the text.
- The LLM is instructed to return a concise JSON summary.
- The response is validated for JSON structure, required key, string type,
  non-empty content, and a maximum length of 500 characters.
- If the provider is unavailable, times out, or returns invalid output,
  the workflow uses a deterministic text-normalization fallback.
- If no justification is supplied, summarization is skipped.
- The LLM cannot select a procurement recommendation, conditional route,
  approval level, or authorize a purchase.

### Workflow execution

The existing five agents and conditional routing remain in place.
Each conditional route now proceeds through:

`summarize_justification` -> `explanation_audit`

The actual graph node is named `summarize_justification`.
The node trace records its execution before the explanation and audit node.

### LLM metadata and auditability

The workflow response and audit record include:

- `llm_summary`
- `llm_status`
- `llm_provider`
- `llm_model`
- `llm_fallback_used`
- `llm_validation_status`

The audit record also retains the graph node trace. Raw provider credentials
are not included in the workflow response or audit metadata.

### Phase 2.3 local validation

- Backend automated tests: 20 passed.
- Python compilation: passed.
- Frontend TypeScript and production build: passed.
- Workflow API test: HTTP 200.
- Deterministic recommendation: `PREFERRED_SUPPLIER`.
- Selected conditional route: `CLEAN`.
- Safe fallback behavior: passed.
- LLM metadata persistence in audit record: passed.
- Summarization node appears before `explanation_audit`: passed.
- Offline provider tests use mocked responses and do not make external API calls.

### Phase 2.3 live deployment validation

Live Gemini summarization was successfully verified against the deployed Render backend.

- Backend URL: https://aa018-purchase-routing-api.onrender.com
- Backend deployment commit: `82aeec6` (`Add Gemini provider support`).
- Request ID: `PR-GEMINI-20261211-004`.
- Workflow ID: `WF-77CB23D7`.
- Audit reference: `AUDIT-WF-77CB23D7`.
- Provider: `gemini`.
- Model: `gemini-3.5-flash-lite`.
- LLM status: `success`.
- Fallback used: `false`.
- Validation status: `passed`.
- Procurement recommendation: `PREFERRED_SUPPLIER`.
- Selected route: `CLEAN`.
- Graph execution: all nine nodes completed.
- Workflow errors: none.
- Audit retrieval: HTTP 200; LLM metadata and node trace confirmed.

The live audit record confirms that `summarize_justification` completed successfully before `explanation_audit`. The deterministic procurement recommendation and conditional route remained unchanged.

### Phase 2.3 deployment status

The Phase 2.3 backend is deployed on Render and live Gemini provider summarization has been verified. The audit record confirms successful summarization, output validation, and complete graph execution.
### Phase 2.3 scope boundaries

- The five existing procurement agents are retained.
- The deterministic decision rules and conditional route selection remain authoritative.
- LLM functionality is limited to optional justification summarization.
- Provider failures do not stop procurement routing.
- No LLM-based procurement decisions, approvals, or purchase execution are introduced.
- No RAG, vector database, or external ERP integration is introduced.

## Phase 3.1 — Productized Procurement Workspace

Phase 3.1 presents the existing procurement-routing workflow as a business-facing workspace while preserving the Phase 2.3 workflow engine and its deterministic decision authority.

### Business workspaces

1. **New Request / Overview** — enter a purchase request and review the workflow outcome.
2. **Routing Decision** — view the authoritative recommendation, policy reasoning, supporting evidence, and next action.
3. **Cases & Audit Lookup** — review browser-local case history and retrieve backend audit records using an audit reference.
4. **Advanced Explainability** — inspect the five-agent workflow, LangGraph execution trace, conditional routing, LLM diagnostics, and audit details.

### Decision and orchestration boundaries

The five deterministic recommendation outcomes remain:

| Condition | Recommendation |
|---|---|
| Required request information is missing | `REQUEST_INFO` |
| Budget is unavailable or the amount exceeds INR 50,000 | `BUDGET_REVIEW` |
| A preferred supplier is available and no exception exists | `PREFERRED_SUPPLIER` |
| An exception reason is present | `EXCEPTION_REVIEW` |
| No preceding condition applies | `STANDARD_PROCUREMENT` |

The deterministic procurement decision and LangGraph conditional route remain authoritative. Optional Gemini functionality is limited to informational procurement-justification summarization; it does not select recommendations, approve requests, or execute purchases.

### Storage and scope limitations

- Case history is stored in browser `localStorage` and is capped at 12 cases.
- Backend audit records are stored in memory and are lost when the backend restarts or is redeployed.
- Local review statuses are workspace notes, not backend approvals or procurement authorization.
- No live ERP integration, purchase authorization, or purchase execution is provided.

### Phase 3.1 verification

- Backend automated tests: 37 passed.
- Frontend lint: zero warnings and zero errors.
- TypeScript/Vite production build: passed.
- Live Render frontend: HTTP 200; the served bundle contains the four Phase 3.1 workspace labels.
- Live Render backend health endpoint: healthy, case ID `AA018`, version `0.1.0`.

The public frontend and backend health checks confirm the deployed services are responding. A new end-to-end cloud routing transaction was not performed as part of this verification.
