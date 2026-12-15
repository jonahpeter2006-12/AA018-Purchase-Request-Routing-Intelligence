# Architecture

## System overview

AA018 is an explainable procurement-routing application. The React frontend submits purchase requests to a FastAPI backend. The backend validates the request and runs a LangGraph StateGraph containing five specialized agents, deterministic recommendation logic, conditional route nodes, optional LLM justification summarization, and explanation/audit creation.

```text
React + TypeScript frontend
          |
          v
FastAPI request validation
          |
          v
LangGraph workflow context
          |
          v
Five specialized agents
          |
          v
Deterministic routing decision
          |
          v
Conditional route selection
          |
          v
Optional justification summarization
          |
          v
Explanation and audit record
```

The LLM does not make procurement decisions. The deterministic routing policy remains authoritative.

## Five agents

1. Purchase Intake Agent (`purchase_intake`)
2. Budget Agent (`budget`)
3. Supplier Path Agent (`supplier_path`)
4. Exception Agent (`exception`)
5. Purchase Routing Decision Agent (`routing_decision`)

The Purchase Routing Decision Agent is the sole authority for the deterministic business recommendation.

## Graph execution

The graph initializes a run-scoped workflow context and executes the five agents in order:

`initialize_context` -> `purchase_intake` -> `budget` -> `supplier_path` -> `exception` -> `routing_decision`

After `routing_decision`, LangGraph selects a conditional route based on the already-produced recommendation.

| Route condition | Recommendation | Route node |
|---|---|---|
| `MISSING_DATA` | `REQUEST_INFO` | `request_info_route` |
| `BUDGET_FLAG` | `BUDGET_REVIEW` | `budget_review_route` |
| `EXCEPTION` | `EXCEPTION_REVIEW` | `exception_review_route` |
| `CLEAN` | `STANDARD_PROCUREMENT` or `PREFERRED_SUPPLIER` | `clean_procurement_route` |

All route nodes converge on `summarize_justification`, followed by `explanation_audit` and END.

Route nodes record the selected workflow path. They do not change the recommendation or authorize or execute purchases.

## Controlled LLM summarization

The `summarize_justification` node invokes the optional LLM service to summarize the request's justification.

The LLM is informational only:

- It does not choose or modify `final_recommendation`.
- It does not select the conditional route.
- It cannot approve, authorize, or execute a purchase.
- It receives bounded justification text and is instructed not to add facts or decisions.
- Its output is validated before being accepted.
- Missing credentials, provider errors, timeouts, unsupported providers, or invalid output use a fallback path.

The workflow records LLM status, provider, model, fallback usage, validation status, and summary in the workflow context and audit record.

The LLM node runs after the deterministic decision and route selection. The recommendation remains authoritative regardless of LLM success or fallback.

## Workflow context and audit

The workflow context and API response include:

- `selected_route`
- `route_condition`
- `node_trace`
- `llm_summary`
- `llm_status`
- `llm_provider`
- `llm_model`
- `llm_fallback_used`
- `llm_validation_status`

The ordered node trace records completed graph nodes, workflow ID, and output summary. The `explanation_audit` node creates the audit record after the workflow trace and LLM diagnostics are available.

Audit records include workflow ID, request reference, timestamp, agent execution sequence and outputs, triggered rules, final recommendation, selected route, route condition, node trace, LLM diagnostics, errors, and fallback information.

Audit storage is in memory. Records are lost when the backend restarts or is redeployed.

## API

- `GET /`
- `GET /health`
- `POST /api/purchase-requests/route`
- `GET /api/audits/{audit_reference}`

## Frontend workspaces

- New Purchase Request / Overview
- Routing Decision
- Cases & Audit Lookup
- Advanced Explainability

Recent cases are stored in browser `localStorage` (maximum 12 cases). They are not a shared persistent backend case store.

## Technology

- React, TypeScript, Vite
- Python 3.11, FastAPI, Pydantic
- LangGraph StateGraph
- Google Gemini through the Google GenAI SDK
- Optional OpenAI provider support
- Docker, Docker Compose, Nginx
- Render hosting

## Scope boundaries

- Deterministic rules remain authoritative for procurement recommendations.
- LLM use is limited to optional justification summarization.
- No RAG or vector database is implemented.
- No ERP, accounting, or live supplier integration is implemented.
- No purchase authorization, order placement, or purchase execution is implemented.
- Audit records are in-memory and do not survive backend restarts or redeployments.
