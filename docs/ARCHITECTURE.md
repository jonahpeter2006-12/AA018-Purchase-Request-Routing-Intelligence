# Architecture

React frontend -> FastAPI backend -> LangGraph StateGraph -> five specialized agents -> deterministic recommendation -> conditional route -> explanation and audit.

## Five agents

1. Purchase Intake Agent (`purchase_intake`)
2. Budget Agent (`budget`)
3. Supplier Path Agent (`supplier_path`)
4. Exception Agent (`exception`)
5. Purchase Routing Decision Agent (`routing_decision`)

The existing agents retain their responsibilities. The purchase-routing decision agent remains the sole authority for the deterministic business recommendation.

## Graph execution

The graph initializes a run-scoped workflow context and executes the five agents in order:

`initialize_context` -> `purchase_intake` -> `budget` -> `supplier_path` -> `exception` -> `routing_decision`

After `routing_decision`, LangGraph selects one conditional route based on `final_recommendation`.

| Route | Recommendation | Route node |
|---|---|---|
| MISSING_DATA | REQUEST_INFO | `request_info_route` |
| BUDGET_FLAG | BUDGET_REVIEW | `budget_review_route` |
| EXCEPTION | EXCEPTION_REVIEW | `exception_review_route` |
| CLEAN | STANDARD_PROCUREMENT or PREFERRED_SUPPLIER | `clean_procurement_route` |

All route nodes converge on `explanation_audit`, followed by END.

Route nodes record the selected workflow path. They do not change the recommendation or authorize or execute purchases.

## Workflow context and audit

The workflow context and API response include:

- `selected_route`
- `route_condition`
- `node_trace`

The ordered node trace records completed graph nodes, workflow ID, and output summary. The `explanation_audit` node is appended before the audit record is created.

Audit records include workflow ID, request reference, timestamp, agent execution sequence and outputs, triggered rules, final recommendation, selected route, route condition, complete node trace, errors, and fallback information.

Audit storage is in memory. Records are lost when the backend restarts or is redeployed.

## API

- GET /
- GET /health
- POST /api/purchase-requests/route
- GET /api/audits/{audit_reference}

## Scope boundaries

The workflow preserves deterministic procurement decision rules. No LLM, RAG, vector database, MCP, external ERP integration, automatic purchase authorization, or purchase execution is included.
