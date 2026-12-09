# Decision Rules

Budget threshold: INR 50,000.

## Deterministic recommendation priority

| Priority | Condition | Recommendation |
|---|---|---|
| 1 | Required information missing | REQUEST_INFO |
| 2 | Budget unavailable or amount exceeds threshold | BUDGET_REVIEW |
| 3 | Preferred supplier and no exception | PREFERRED_SUPPLIER |
| 4 | Exception reason provided | EXCEPTION_REVIEW |
| 5 | No earlier condition applies | STANDARD_PROCUREMENT |

The first applicable rule determines the recommendation. The purchase-routing decision agent is the sole authority for this decision.

Example: INR 15,000, budget available, no preferred supplier, no exception -> STANDARD_PROCUREMENT.

## LangGraph conditional routing

After the deterministic recommendation is produced, LangGraph selects a workflow route. This routing layer does not modify the recommendation or introduce additional business decision rules.

| Route condition | Recommendation | Route node |
|---|---|---|
| MISSING_DATA | REQUEST_INFO | `request_info_route` |
| BUDGET_FLAG | BUDGET_REVIEW | `budget_review_route` |
| EXCEPTION | EXCEPTION_REVIEW | `exception_review_route` |
| CLEAN | STANDARD_PROCUREMENT or PREFERRED_SUPPLIER | `clean_procurement_route` |

All four route nodes converge on `explanation_audit`.

The workflow records `selected_route`, `route_condition`, and the ordered `node_trace` in the workflow result and audit record.

## Scope

The system recommends procurement routes; it does not authorize, approve, place, or execute purchases. The deterministic recommendation priority above remains unchanged by conditional routing.
